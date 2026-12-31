import { inkData } from './ink.mjs';
import { build } from 'esbuild';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

export const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (file, encoding = 'utf8') => readFile(resolve(root, file), encoding);
const base64 = (file) => read(file, 'base64');
const packed = async (file) => gzipSync(await read(file, null), { level: 7 }).toString('base64');
const font = (name, v) =>
  base64(
    'node_modules/@fontsource' +
      (v ? '-variable' : '') +
      '/' +
      name +
      '/files/' +
      name +
      '-latin-' +
      (v ? 'wght' : '600') +
      '-normal.woff2',
  );
const safeScript = (s) => s.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '\\x3c!--');

async function tutorRuntime() {
  const { outputFiles } = await build({
    absWorkingDir: root,
    entryPoints: ['src/tutor-worker.js'],
    inject: ['./src/tutor-local.js'],
    bundle: true,
    platform: 'browser',
    format: 'iife',
    target: 'es2022',
    minify: true,
    write: false,
    legalComments: 'inline',
    define: { 'process.env.NODE_ENV': '"production"' },
  });
  return gzipSync(outputFiles[0].contents, { level: 7 }).toString('base64');
}

async function resources() {
  const deps = 'node_modules/';
  return {
    tutorWorker: await tutorRuntime(),
    ink: await inkData(),
    inkWorker: await read('src/ink-worker.js'),
    samplePage: await base64('art/handwriting.webp'),
    pdf: await packed(deps + 'pdfjs-dist/build/pdf.min.mjs'),
    pdfWorker: await packed(deps + 'pdfjs-dist/build/pdf.worker.min.mjs'),
    ocrCore: await packed(deps + 'tesseract.js-core/tesseract-core-lstm.wasm.js'),
    ocrWorker: await packed(deps + 'tesseract.js/dist/worker.min.js'),
    english: await base64(deps + '@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz'),
  };
}
export async function pack({
  entry = 'src/main.js',
  destination = resolve(root, 'index.html'),
  test = false,
  extra = '',
} = {}) {
  const { outputFiles } = await build({
    absWorkingDir: root,
    entryPoints: [entry],
    charset: 'utf8',
    format: 'iife',
    bundle: true,
    write: false,
    target: ['chrome115', 'firefox120', 'safari17'],
    platform: 'browser',
    minify: !test,
    legalComments: 'inline',
    define: { 'process.env.NODE_ENV': '"production"' },
  });
  const binary = await resources();
  let template = test
    ? '<!DOCTYPE html><html><head><meta charset="utf-8"></head><body><!--APP--></body></html>'
    : await read('src/template.html');
  if (!test) {
    const notices = await read('THIRD_PARTY_NOTICES.txt');
    template = template.replace('<!--NOTICES-->', () =>
      notices.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;'),
    );
    const css = (
      await Promise.all(['style', 'notebook', 'arena', 'tutor'].map((s) => read('src/' + s + '.css')))
    ).join('\n');
    const vars = {
      dm: await font('dm-sans', true),
      plus: await font('plus-jakarta-sans', true),
      pixel: await font('pixelify-sans', false),
      academy: await base64('art/academy.webp'),
      party: await base64('art/party.webp'),
      poses: await base64('art/poses.webp'),
      items: await base64('art/items.webp'),
    };
    template = template.replace('/*STYLE*/', () =>
      css.replace(/@@(\w+)@@/g, (_, id) => {
        if (!vars[id]) throw Error('Missing asset ' + id);
        return vars[id];
      }),
    );
  }
  const js = 'const assets=' + JSON.stringify(binary) + ';\n' + extra + '\n' + outputFiles[0].text;
  const html = template.replace('<!--APP-->', () => '<script>' + safeScript(js) + '</script>');
  await writeFile(destination, html);
  console.log('Built ' + destination + ' (' + (Buffer.byteLength(html) / 1048576).toFixed(1) + ' MiB)');
}
