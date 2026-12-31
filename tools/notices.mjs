import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
const read = async (path) =>
  (await readFile(resolve(root, 'node_modules', path), 'utf8')).trim().replaceAll('\r\n', '\n');
const names = [
  ['fflate', 'LICENSE'],
  ['lucide', 'LICENSE'],
  ['@mlc-ai/web-llm', 'LICENSE'],
  ['loglevel', 'LICENSE-MIT'],
  ['@fontsource-variable/dm-sans', 'LICENSE'],
  ['@fontsource-variable/plus-jakarta-sans', 'LICENSE'],
  ['@fontsource/pixelify-sans', 'LICENSE'],
  ['pdfjs-dist', 'LICENSE'],
  ['tesseract.js', 'LICENSE.md'],
  ['tesseract.js-core', 'LICENSE'],
  ['@tesseract.js-data/eng', null],
  ['bmp-js', 'LICENSE'],
  ['idb-keyval', 'LICENCE'],
  ['regenerator-runtime', 'LICENSE'],
  ['wasm-feature-detect', 'LICENSE'],
  ['is-url', 'LICENSE-MIT'],
  ['zlibjs', 'LICENSE'],
];
const onnxVersion = JSON.parse(await read('onnxruntime-web/package.json')).version;
const onnxNotices = await Promise.all(
  ['onnx-LICENSE', 'onnx-ThirdPartyNotices.txt'].map(async (name) =>
    (await readFile(resolve(root, 'licenses', name), 'utf8')).trim().replaceAll('\r\n', '\n'),
  ),
);
const credits = [
  'SlideQuest | Third-party software and fonts',
  'Optional AI tutor. WebLLM, TVM Web Runtime, Web Tokenizers and XGrammar (MLC contributors, Apache-2.0). https://github.com/mlc-ai/web-llm',
  'Qwen3-1.7B (Qwen Team, Apache-2.0) with MLC quantization and WebGPU library, downloaded separately on request. The model weights are not in this distribution. https://huggingface.co/Qwen/Qwen3-1.7B\nhttps://huggingface.co/mlc-ai/Qwen3-1.7B-q4f16_1-MLC\nhttps://github.com/mlc-ai/binary-mlc-llm-libs',
  'The offline build includes PDF.js (Copyright 2024 Mozilla Foundation), Tesseract.js, its WebAssembly core, English language data from the Tesseract OCR project (Apache-2.0), Lucide icons, fflate and three fonts. The license for each included component remains with its respective authors.',
  'PaddlePaddle PP-OCRv5 mobile detector and English recognizer. Apache-2.0, same license text as PDF.js below. Original ONNX weights and model configuration files, included without changes.\nhttps://huggingface.co/PaddlePaddle/PP-OCRv5_mobile_det_onnx\nhttps://huggingface.co/PaddlePaddle/en_PP-OCRv5_mobile_rec_onnx',
  'ONNX Runtime Web ' + onnxVersion + ' (Microsoft)\n' + onnxNotices.join('\n\n'),
  'Tesseract.js worker credits\n' + (await read('tesseract.js/dist/worker.min.js.LICENSE.txt')),
];
const licenses = new Map();
for (const [pkg, file] of names) {
  const meta = JSON.parse(await read(pkg + '/package.json'));
  const label = pkg + ' ' + meta.version + ' (' + (meta.license || 'see license') + ')';
  let license = file
    ? await read(pkg + '/' + file)
    : 'English traineddata package distributed under MIT by its contributors.\n\n' +
      (await read('fflate/LICENSE'))
        .split('Permission is hereby')
        .map((x, i) => (i ? 'Permission is hereby' + x : ''))
        .join('');
  if (!licenses.has(license)) licenses.set(license, []);
  licenses.get(license).push(label);
}
for (const [license, labels] of licenses) credits.push(labels.join('\n') + '\n\n' + license);
const notice = credits.join('\n\n' + '='.repeat(68) + '\n\n') + '\n';
await writeFile(resolve(root, 'THIRD_PARTY_NOTICES.txt'), notice);
