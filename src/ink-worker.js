// Offline, single-threaded line detection and English handwriting recognition.
// The worker holds one pair of local sessions. No image bytes leave this worker.
let detector, reader, ort, alphabet;
async function unpack(base64) {
  const bin = atob(base64),
    bytes = new Uint8Array(bin.length);
  for (let n = 0; n < bin.length; n++) bytes[n] = bin.charCodeAt(n);
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
async function init(pack) {
  if (reader) return;
  const js = URL.createObjectURL(new Blob([await unpack(pack.runtime)], { type: 'text/javascript' }));
  try {
    ort = await import(js);
  } finally {
    URL.revokeObjectURL(js);
  }
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.proxy = false;
  ort.env.wasm.wasmBinary = await unpack(pack.wasm);
  ort.env.logLevel = 'error';
  const opts = { executionProviders: ['wasm'], graphOptimizationLevel: 'all', enableCpuMemArena: false };
  detector = await ort.InferenceSession.create(await unpack(pack.detector), opts);
  reader = await ort.InferenceSession.create(await unpack(pack.recognizer), opts);
  alphabet = ['', ...pack.symbols, ' '];
}

function pixels(image, box, width, height, detect) {
  const out = new OffscreenCanvas(width, height),
    ctx = out.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(image, box.x, box.y, box.w, box.h, 0, 0, width, height);
  const data = ctx.getImageData(0, 0, width, height).data,
    n = width * height;
  const arr = new Float32Array(n * 3);
  const means = detect ? [0.485, 0.456, 0.406] : [0.5, 0.5, 0.5],
    deviations = detect ? [0.229, 0.224, 0.225] : [0.5, 0.5, 0.5];
  for (let c = 0; c < 3; c++) {
    const avg = means[c],
      std = deviations[c];
    for (let j = 0; j < n; j++) arr[c * n + j] = (data[4 * j + (2 - c)] / 255 - avg) / std;
  }
  out.width = out.height = 1;
  return new ort.Tensor('float32', arr, [1, 3, height, width]);
}
async function predict(session, input) {
  const result = await session.run({ [session.inputNames[0]]: input });
  input.dispose();
  return result[session.outputNames[0]];
}
function findLines(tensor, source) {
  const [h, w] = tensor.dims.slice(-2),
    n = w * h,
    map = tensor.data,
    seen = new Uint8Array(n),
    queue = new Int32Array(n);
  const groups = [];
  function visit(i) {
    if (i >= 0 && i < n && !seen[i] && map[i] > 0.29) {
      queue[end++] = i;
      seen[i] = 1;
    }
  }
  let end;
  for (let i = 0; i < n; i++) {
    if (seen[i] || map[i] < 0.3) continue;
    let left = w,
      right = 0,
      top = h,
      bottom = 0,
      total = 0;
    end = 0;
    visit(i);
    for (let k = 0; k < end; k++) {
      const p = queue[k],
        x = p % w,
        y = Math.floor(p / w);
      left = Math.min(x, left);
      right = Math.max(right, x);
      top = Math.min(y, top);
      bottom = Math.max(bottom, y);
      total += map[p];
      if (x > 0) visit(p - 1);
      if (x < w - 1) visit(p + 1);
      visit(p + w);
      visit(p - w);
    }
    if (end < 14 || total / end < 0.43 || right - left < 4 || bottom - top < 2) continue;
    const margin = Math.min((bottom - top) * 0.8, (0.72 * end) / (right - left + (bottom - top)));
    groups.push({ left, right, top, bottom, y: (top + bottom) / 2, margin });
  }
  groups.sort((a, b) => a.y - b.y || a.left - b.left);
  const rows = [];
  // Combine parts of a single line, but preserve blank gutters between columns.
  for (const box of groups.slice(0, 500)) {
    const row = rows.find((r) => {
      const height = Math.max(r.bottom - r.top, box.bottom - box.top);
      return (
        Math.abs(r.y - box.y) < height * 0.65 && Math.max(r.left - box.right, box.left - r.right) < height * 6
      );
    });
    if (row) {
      row.left = Math.min(row.left, box.left);
      row.right = Math.max(row.right, box.right);
      row.top = Math.min(row.top, box.top);
      row.bottom = Math.max(row.bottom, box.bottom);
      row.y = (row.top + row.bottom) / 2;
      row.margin = Math.max(row.margin, box.margin);
    } else rows.push({ ...box });
  }
  return rows
    .map((r, j) => {
      const before = rows[j - 1],
        after = rows[j + 1];
      let top = r.top - r.margin,
        bottom = r.bottom + r.margin;
      if (before && before.bottom < r.top) top = Math.max(top, (r.top + before.bottom) / 2);
      if (after && after.top > r.bottom) bottom = Math.min(bottom, (r.bottom + after.top) / 2);
      const sx = source.width / w,
        sy = source.height / h;
      const x = Math.max(0, (r.left - r.margin) * sx),
        y = Math.max(0, top * sy);
      return {
        x,
        y,
        w: Math.min(source.width, (r.right + r.margin) * sx) - x,
        h: Math.min(source.height, bottom * sy) - y,
      };
    })
    .filter((b) => b.w > 4 && b.h > 3);
}

function decode(tensor) {
  const [positions, classes] = tensor.dims.slice(-2),
    data = tensor.data;
  if (classes !== alphabet.length)
    throw Error('Unexpected character table. ' + classes + ' / ' + alphabet.length);
  let last = -1,
    confidence = 0,
    count = 0,
    line = '';
  for (let p = 0; p < positions; p++) {
    let best = 0,
      base = p * classes;
    for (let j = 1; j < classes; j++) if (data[base + j] > data[base + best]) best = j;
    if (best !== last && best > 0) {
      line += alphabet[best];
      confidence += data[base + best];
      count++;
    }
    last = best;
  }
  return { text: line.trim(), confidence: count ? confidence / count : 0 };
}
async function recognize(image) {
  const ratio = Math.min(1.65, 1152 / Math.max(image.width, image.height));
  const size = (n) => Math.max(32, Math.round((n * ratio) / 32) * 32);
  const all = { x: 0, y: 0, w: image.width, h: image.height };
  const map = await predict(detector, pixels(image, all, size(image.width), size(image.height), true));
  const boxes = findLines(map, image);
  map.dispose();
  if (boxes.length === 0 && image.width > 2 * image.height) boxes.push(all);
  const lines = [];
  for (const [i, box] of boxes.slice(0, 120).entries()) {
    self.postMessage({ progress: i + 1, count: Math.min(boxes.length, 120) });
    const width = Math.min(2784, Math.max(64, Math.round((48 * box.w) / box.h / 8) * 8));
    const out = await predict(reader, pixels(image, box, width, 48, false));
    const line = decode(out);
    out.dispose();
    if (line.text) lines.push({ ...line, box });
  }
  return { lines, truncated: boxes.length > 120 };
}
self.onmessage = async ({ data }) => {
  let bitmap;
  try {
    await init(data.pack);
    bitmap = await createImageBitmap(data.file);
    const result = await recognize(bitmap);
    self.postMessage({ result });
  } catch (error) {
    self.postMessage({ error: String(error?.message || error).slice(0, 360) });
  } finally {
    bitmap?.close();
  }
};
