import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
const root = fileURLToPath(new URL('../', import.meta.url));
const read = (file, format) => readFile(resolve(root, file), format);
const weights = {
  detector: 'a431985659dc921974177a95adcfbb90fd9e51989a5e04d70d0b75f597b6e61d',
  recognizer: 'b5f833dfc5d0eb71da397b4efa06ebeee9b431b690a47d6af40d77d8eabc557f',
};
const zip = (data) => gzipSync(data, { level: 6 }).toString('base64');
export async function inkData() {
  const yml = await read('models/recognizer.yml', 'utf8');
  const symbols = yml
    .split('character_dict:')[1]
    .split(/\r?\n/)
    .filter((t) => t.startsWith('  - '))
    .map((t) => {
      const value = t.slice(4);
      return value.startsWith("'") ? value.slice(1, -1).replaceAll("''", "'") : value;
    });
  if (symbols.some((s) => [...s].length !== 1) || symbols.length < 400)
    throw Error('Unexpected recognition alphabet');
  const lib = 'node_modules/onnxruntime-web/dist/';
  const pack = {
    symbols,
    runtime: zip(await read(lib + 'ort.wasm.bundle.min.mjs')),
    wasm: zip(await read(lib + 'ort-wasm-simd-threaded.wasm')),
  };
  for (const [key, hash] of Object.entries(weights)) {
    const bytes = await read('models/' + key + '.onnx');
    if (createHash('sha256').update(bytes).digest('hex') !== hash) throw Error('Unexpected model ' + key);
    pack[key] = zip(bytes);
  }
  return pack;
}
