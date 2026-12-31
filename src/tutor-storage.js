import { bucket, files, totalBytes } from './tutor-files.js';

// Files are split only on disk. Reading the next uncommitted byte on resume
// avoids requesting whole shards again on a slow or metered connection.
export const partSize = 4 * 1024 * 1024;
const partKey = (file, start) => file.url + '?slidequest-part=' + start;
const keySet = async (cache) => new Set((await cache.keys()).map((key) => key.url));
const ready = (keys, file) => keys.has(file.url) && storedBytes(keys, file) === file.size;
function storedBytes(keys, file) {
  let n = 0;
  while (n < file.size && keys.has(partKey(file, n))) n += Math.min(partSize, file.size - n);
  return n;
}
export async function inventory(store = globalThis.caches, list = files) {
  if (!(await store.has(bucket))) return { saved: 0, complete: false };
  const keys = await keySet(await store.open(bucket));
  return {
    saved: list.reduce((sum, file) => sum + storedBytes(keys, file), 0),
    complete: list.every((file) => ready(keys, file)),
  };
}

export class TutorError extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}

async function verify(bytes, file) {
  const git = file.hash.length === 40;
  const source = git ? await new Blob(['blob ' + file.size + '\0', bytes]).arrayBuffer() : bytes;
  const digest = await crypto.subtle.digest(git ? 'SHA-1' : 'SHA-256', source);
  const hex = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  if (hex !== file.hash) throw new TutorError('integrity');
}
async function readChecked(cache, file, signal) {
  const buffer = new Uint8Array(file.size);
  for (let offset = 0; offset < file.size; offset += partSize) {
    signal?.throwIfAborted();
    const result = await cache.match(partKey(file, offset));
    if (!result) throw new TutorError('missing');
    const piece = await result.arrayBuffer();
    if (piece.byteLength !== Math.min(partSize, file.size - offset)) throw new TutorError('integrity');
    buffer.set(new Uint8Array(piece), offset);
  }
  await verify(buffer, file);
  return buffer.buffer;
}
async function forgetFile(cache, file) {
  await cache.delete(file.url);
  for (let offset = 0; offset < file.size; offset += partSize) await cache.delete(partKey(file, offset));
}

// WebLLM's Cache API calls run in an isolated worker. Give it only verified
// bytes from this app's store. A miss never calls Cache.add() or the network.
export async function localModelReader(store = globalThis.caches, list = files) {
  if (!(await store.has(bucket))) throw new TutorError('missing');
  const cache = await store.open(bucket);
  const keys = await keySet(cache);
  const complete = list.filter((file) => ready(keys, file));
  const read = async (file) => {
    try {
      return await readChecked(cache, file);
    } catch (error) {
      if (error.code === 'integrity') await forgetFile(cache, file);
      throw error;
    }
  };
  return {
    async keys() {
      return complete.map((file) => new Request(file.url));
    },
    async match(request) {
      const file = complete.find((f) => f.url === request.url);
      if (!file) throw new TutorError('missing');
      // Matching is also used as a presence check. Read only on consumption.
      return {
        arrayBuffer: () => read(file),
        json: async () => JSON.parse(new TextDecoder().decode(await read(file))),
      };
    },
    async add() {
      throw new TutorError('missing');
    },
  };
}

export async function checkDevice(alreadySaved) {
  const noGPU =
    'This browser cannot use WebGPU here. Try a recent Chrome or Edge browser with graphics acceleration on.';
  if (!globalThis.isSecureContext || !navigator.gpu) return noGPU;
  if (!globalThis.Worker || !globalThis.WebAssembly || !globalThis.crypto?.subtle)
    return 'This browser is missing local AI features. Try a recent Chrome or Edge browser.';
  let adapter;
  try {
    adapter = await navigator.gpu.requestAdapter();
  } catch {}
  if (!adapter || adapter.info?.isFallbackAdapter) return noGPU;
  const limits = adapter.limits;
  if (
    !adapter.features.has('shader-f16') ||
    limits.maxBufferSize < 2 ** 28 ||
    limits.maxStorageBufferBindingSize < 2 ** 30 ||
    limits.maxComputeWorkgroupStorageSize < 32768 ||
    limits.maxStorageBuffersPerShaderStage < 10
  ) {
    return 'This graphics device does not support the memory or precision this model needs. Try a different device.';
  }
  const estimate = await navigator.storage?.estimate?.().catch(() => null);
  const remaining = totalBytes - alreadySaved;
  if (
    remaining > 0 &&
    estimate?.quota &&
    estimate.quota - (estimate.usage || 0) < remaining + 16 * 1024 * 1024
  )
    return 'There is too little browser storage for the model. Free up space and check again.';
  return '';
}

// This is the only path allowed to make network requests. It accepts no
// question, course title, uploaded text or learner identifier.
async function downloadFile(cache, file, start, signal, progress, request) {
  const abort = new AbortController();
  const cancel = () => abort.abort();
  signal.addEventListener('abort', cancel, { once: true });
  let timer, reader;
  const watchdog = () => {
    clearTimeout(timer);
    timer = setTimeout(cancel, 90000);
  };
  try {
    signal.throwIfAborted();
    watchdog();
    const res = await request(file.url, {
      method: 'GET',
      mode: 'cors',
      credentials: 'omit',
      cache: 'no-store',
      referrerPolicy: 'no-referrer',
      headers: start ? { Range: 'bytes=' + start + '-' } : {},
      signal: abort.signal,
    });
    if (!res.ok || !res.body) throw new TutorError('network');
    if (start && res.status !== 206) {
      await res.body.cancel();
      throw new TutorError('range');
    }
    const range = res.headers.get('Content-Range');
    if (range && !range.startsWith('bytes ' + start + '-')) throw new TutorError('range');
    reader = res.body.getReader();
    let offset = start,
      used = 0;
    let buf = new Uint8Array(Math.min(partSize, file.size - offset));
    while (offset < file.size) {
      watchdog();
      const { done, value } = await reader.read();
      signal.throwIfAborted();
      if (done) throw new TutorError('network');
      if (offset + used + value.length > file.size) throw new TutorError('integrity');
      for (let pos = 0; pos < value.length;) {
        const n = Math.min(value.length - pos, buf.length - used);
        buf.set(value.subarray(pos, pos + n), used);
        used += n;
        pos += n;
        if (used === buf.length) {
          signal.throwIfAborted();
          await cache.put(partKey(file, offset), new Response(buf));
          offset += used;
          used = 0;
          buf = new Uint8Array(Math.min(partSize, file.size - offset));
        }
      }
      progress(offset + used);
    }
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', cancel);
    abort.abort();
    if (reader) await reader.cancel().catch(() => {});
  }
}

export async function installModel(
  signal,
  progress,
  store = globalThis.caches,
  list = files,
  request = globalThis.fetch.bind(globalThis),
) {
  signal.throwIfAborted();
  const cache = await store.open(bucket);
  const keys = await keySet(cache);
  let saved = list.reduce((n, f) => n + storedBytes(keys, f), 0);
  for (const file of list) {
    signal.throwIfAborted();
    if (ready(keys, file)) continue;
    const start = storedBytes(keys, file);
    const base = saved - start;
    try {
      if (start < file.size)
        await downloadFile(cache, file, start, signal, (n) => progress(base + n, false), request);
      signal.throwIfAborted();
      progress(base + file.size, true);
      await readChecked(cache, file, signal);
      signal.throwIfAborted();
      await cache.put(file.url, new Response(file.hash));
      saved = base + file.size;
    } catch (err) {
      if (['integrity', 'missing', 'range'].includes(err.code)) await forgetFile(cache, file);
      throw err;
    }
  }
}
