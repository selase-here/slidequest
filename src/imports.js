import { unzipSync, strFromU8, gunzipSync } from 'fflate';
import { tidy, textPages } from './engine.js';

const maxPages = 350,
  MB = 1024 * 1024;
const bytesFrom64 = (str) => {
  const binary = atob(str),
    result = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) result[i] = binary.charCodeAt(i);
  return result;
};
const unpack = (text) => strFromU8(gunzipSync(bytesFrom64(text)));
export function checkPages(pages) {
  if (!pages.length) throw Error('There are no pages to study. Try another file or paste some notes.');
  if (pages.length > maxPages)
    throw Error('Choose up to ' + maxPages + ' pages at once. Split a longer file into chapters.');
  if (
    pages.some((p) => p.lines.join(' ').length > 50000) ||
    pages.reduce((n, p) => n + p.lines.join(' ').length, 0) > 1000000
  )
    throw Error('This deck contains too much text. Divide it into smaller lectures before importing.');
  return pages;
}
function parseXml(bytes) {
  if (!bytes) throw Error('Part of the presentation is missing. Try exporting it as a PDF.');
  const source = strFromU8(bytes);
  if (/<!DOCTYPE|<!ENTITY/i.test(source)) throw Error('This XML format is unsupported.');
  const xml = new DOMParser().parseFromString(source, 'application/xml');
  if (xml.getElementsByTagName('parsererror').length)
    throw Error('This presentation could not be read. Export a PDF copy and try again.');
  return xml;
}
const children = (el, tag) => Array.from(el.getElementsByTagNameNS('*', tag));
function relationships(files, path) {
  const map = new Map(),
    parts = path.split('/'),
    name = parts.pop();
  const rel = files[[...parts, '_rels', name + '.rels'].join('/')];
  if (!rel) return map;
  for (const e of children(parseXml(rel), 'Relationship')) {
    const target = e.getAttribute('Target') || '';
    if (
      !target ||
      e.getAttribute('TargetMode') === 'External' ||
      target.includes(':') ||
      target.includes('\\')
    )
      continue;
    let resolved = target.startsWith('/') ? [] : parts.slice();
    for (const item of target.split('/')) {
      if (item === '..') resolved.pop();
      else if (item && item !== '.') resolved.push(item);
    }
    map.set(e.getAttribute('Id'), resolved.join('/'));
  }
  return map;
}
const readRel = (node, attr) =>
  Array.from(node.attributes).find((a) => a.localName === attr && a.prefix)?.value;
const mediaTypes = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  gif: 'image/gif',
  webp: 'image/webp',
};
function joinFormula(par) {
  // Preserve raised and lowered digits in common classroom formulas.
  return tidy(
    children(par, 't')
      .map((t) => {
        const text = t.textContent;
        const baseline = Number(children(t.parentElement, 'rPr')[0]?.getAttribute('baseline') || 0);
        if (!baseline || !/^[-+()0-9]+$/.test(text)) return text;
        const glyphs = baseline > 0 ? '⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺⁽⁾' : '₀₁₂₃₄₅₆₇₈₉₋₊₍₎';
        return [...text].map((c) => glyphs['0123456789-+()'.indexOf(c)]).join('');
      })
      .join(''),
  );
}
export async function parseSlides(bytes, report = () => {}) {
  let size = 0,
    files;
  try {
    files = unzipSync(bytes, {
      filter(entry) {
        if (
          !/^ppt\/(?:(?:presentation\.xml|_rels\/presentation\.xml\.rels)|slides\/(?:_rels\/)?slide[0-9]+\.xml(?:\.rels)?|media\/[^/]+\.(?:png|jpe?g|gif|webp))$/i.test(
            entry.name,
          )
        )
          return false;
        size += entry.originalSize;
        if (size > 190 * MB || entry.originalSize > 38 * MB) throw Error('large');
        return true;
      },
    });
  } catch (e) {
    throw Error(
      e.message === 'large'
        ? 'This presentation is too large after decompression. Split it into smaller files.'
        : 'Unable to open this PowerPoint. Save a fresh .pptx or export a PDF. Encrypted files are unsupported.',
    );
  }
  const manifest = parseXml(files['ppt/presentation.xml']);
  const rels = relationships(files, 'ppt/presentation.xml');
  // Sections can repeat every slide ID under a different namespace.
  const mainList = Array.from(manifest.documentElement.children).find((el) => el.localName === 'sldIdLst');
  const ids = mainList ? Array.from(mainList.children).filter((el) => el.localName === 'sldId') : [];
  const order = ids.map((el) => rels.get(readRel(el, 'id')));
  if (!ids.length || order.length > maxPages)
    throw Error('Choose a slide deck with 1–' + maxPages + ' slides.');
  const media = {},
    pages = [];
  for (const [i, path] of order.entries()) {
    const doc = parseXml(files[path]);
    const slideRels = relationships(files, path),
      lines = [],
      figures = [];
    for (const p of children(doc, 'p')) {
      const line = joinFormula(p);
      if (line && lines.at(-1) !== line) lines.push(line);
    }
    for (const img of children(doc, 'blip')) {
      const key = slideRels.get(readRel(img, 'embed'));
      const data = files[key],
        ext = key?.split('.').pop().toLowerCase();
      if (data && data.length >= 1600 && mediaTypes[ext] && !figures.includes(key)) {
        if (!media[key]) media[key] = new Blob([data], { type: mediaTypes[ext] });
        figures.push(key);
      }
    }
    pages.push({ lines, figures });
    if (i % 6 === 0) {
      report(i + 1, order.length);
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  }
  return { pages: checkPages(pages), media };
}

// pdf.js is loaded only when a PDF is read. The worker is embedded so the
// downloadable app works from file:// and never fetches a PDF or script.
let pdfModule, workerURL;
const urlJS = (source) => URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
export async function openPDF(bytes) {
  if (!pdfModule) {
    const url = urlJS(unpack(assets.pdf));
    try {
      pdfModule = await import(/* @vite-ignore */ url);
      workerURL = urlJS(unpack(assets.pdfWorker));
      pdfModule.GlobalWorkerOptions.workerSrc = workerURL;
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  return pdfModule.getDocument({
    data: bytes.slice(),
    isEvalSupported: false,
    useSystemFonts: true,
    useWasm: false,
    disableFontFace: false,
    disableAutoFetch: true,
    disableStream: true,
    enableXfa: false,
    disableRange: true,
    verbosity: 0,
    maxImageSize: 18000000,
  }).promise;
}
export function linesFromPDF(items) {
  const lines = [];
  let line = '',
    prev;
  function finish() {
    const s = tidy(line);
    if (s) lines.push(s);
    line = '';
    prev = null;
  }
  for (const i of items) {
    if (!i.transform || i.str === undefined) continue;
    const x = i.transform[4],
      y = i.transform[5],
      em = Math.max(2, Math.abs(i.height || i.transform[3] || 10));
    if (
      prev &&
      (Math.abs(y - prev.y) > Math.max(3, Math.min(em, prev.em) * 0.56) ||
        x < prev.x - em ||
        x - prev.right > em * 3.5)
    )
      finish();
    if (prev && x - prev.right > em * 0.13 && !/^\s|^[,.:;!?)]+/.test(i.str) && !line.endsWith(' '))
      line += ' ';
    line += i.str;
    prev = { x, y, em, right: x + Math.max(0, i.width) };
    if (i.hasEOL) finish();
  }
  finish();
  const merged = [];
  for (const line of lines) {
    const last = merged.at(-1);
    if (
      last &&
      last.length < 300 &&
      /[\p{L},]$/u.test(last) &&
      !/^[•▪●❖➢○➤✦]/.test(line) &&
      /^(\p{Ll}|\d+\s+(?:of|to|and)\b)/u.test(line) &&
      (last.length > 38 || /[•▪●]|(?:are|is|and|of|an|a|the|to)$/i.test(last))
    ) {
      merged[merged.length - 1] = last + ' ' + line;
    } else merged.push(line);
  }
  return merged;
}
export async function parsePDF(bytes, report = () => {}) {
  let doc;
  try {
    doc = await openPDF(bytes);
    if (doc.numPages > maxPages) throw Error('Choose up to ' + maxPages + ' pages. Try importing a chapter.');
    const pages = [];
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n),
        content = await page.getTextContent();
      pages.push({ lines: linesFromPDF(content.items) });
      page.cleanup();
      report(n, doc.numPages);
    }
    return { pages: checkPages(pages), pdf: new Blob([bytes], { type: 'application/pdf' }) };
  } catch (error) {
    if (error.name === 'PasswordException')
      throw Error('This PDF needs a password. Choose an unlocked copy.');
    if (error.message.startsWith('Choose up to') || error.message.startsWith('This deck')) throw error;
    throw Error('This PDF could not be opened. Select a readable, unlocked PDF or paste its text.');
  } finally {
    if (doc) await doc.destroy();
  }
}
export async function renderPDF(doc, num, canvas, width = 1350) {
  const pg = await doc.getPage(num),
    base = pg.getViewport({ scale: 1 });
  const scale = Math.min(width / base.width, 2050 / base.height, 4);
  const viewport = pg.getViewport({ scale });
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  try {
    await pg.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
  } finally {
    pg.cleanup();
  }
}
export async function readFile(file, report = () => {}) {
  if (!file.size) throw Error('This file is empty.');
  if (file.size > 60 * MB) throw Error('Choose a file smaller than 60 MB. Split large decks into chapters.');
  const ext = file.name.split('.').pop().toLowerCase();
  const name = file.name
    .replace(/\.[^.]+$/, '')
    .replace(/[_]+/g, ' ')
    .slice(0, 140);
  const data = new Uint8Array(await file.arrayBuffer());
  report(0, 0);
  if (ext === 'pdf') return { name, format: 'pdf', ...(await parsePDF(data, report)) };
  if (['pptx', 'pptm', 'ppsx'].includes(ext))
    return { name, format: 'pptx', ...(await parseSlides(data, report)) };
  if (['txt', 'md'].includes(ext))
    return { name, format: 'text', pages: checkPages(textPages(new TextDecoder().decode(data))) };
  if (['jpg', 'jpeg', 'png', 'webp'].includes(ext))
    return { name, format: 'image', media: { photo: file }, pages: [{ lines: [], figures: ['photo'] }] };
  throw Error(
    'Choose a PDF, PPTX, PPTM, PPSX, text file or image. For an older .ppt file, export a PDF or PPTX first.',
  );
}
export function emptyPages(deck) {
  return deck.pages.flatMap((p, i) => {
    const t = p.lines.join(' ');
    return t.replace(/[^\p{L}\p{N}]/gu, '').length < 16 ? [i] : [];
  });
}
export async function readImages(deck, ids, onProgress, signal) {
  // Resolve only the bundled English model inside this dedicated worker.
  // No connection or shared/global fetch override is needed.
  const local =
    'self.fetch = async url => { if (!String(url).endsWith("/eng.traineddata.gz")) throw Error("Unknown local model"); return new Response(Uint8Array.from(atob("' +
    assets.english +
    '"), c=>c.charCodeAt(0))); };';
  const url = urlJS(unpack(assets.ocrCore) + '\n;' + local + '\n' + unpack(assets.ocrWorker));
  let worker, doc;
  try {
    const { createWorker } = await import('tesseract.js');
    worker = await new Promise((resolve, reject) => {
      const timer = setTimeout(
        () => reject(Error('The image reader could not start. Type the main points instead.')),
        30000,
      );
      const fail = (err) => {
        clearTimeout(timer);
        reject(err);
      };
      createWorker('eng', 1, {
        workerPath: url,
        workerBlobURL: false,
        langPath: 'memory://local',
        cacheMethod: 'none',
        logging: false,
        errorHandler: fail,
      }).then((w) => {
        clearTimeout(timer);
        resolve(w);
      }, fail);
    });
    if (deck.pdf) doc = await openPDF(new Uint8Array(await deck.pdf.arrayBuffer()));
    for (const [j, id] of ids.entries()) {
      if (signal?.aborted) break;
      onProgress(j + 1, ids.length);
      const canvas = document.createElement('canvas');
      const page = deck.pages[id];
      const lines = [];
      let images = doc ? [null] : (page.figures || []).slice(0, 5);
      for (const key of images) {
        if (signal?.aborted) break;
        if (doc) await renderPDF(doc, id + 1, canvas, 1550);
        else {
          let img;
          try {
            img = await createImageBitmap(deck.media[key]);
          } catch {
            continue;
          }
          if (img.width < 100 || img.height < 48) {
            img.close();
            continue;
          }
          const scale = Math.min(2, 1650 / img.width, 2050 / img.height);
          canvas.width = Math.ceil(img.width * scale);
          canvas.height = Math.ceil(img.height * scale);
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#fff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          img.close();
        }
        const result = await worker.recognize(canvas);
        lines.push(
          ...result.data.text
            .split('\n')
            .map(tidy)
            .filter((s) => s.length > 1),
        );
      }
      if (lines.length) {
        page.lines = Array.from(new Set([...page.lines, ...lines]));
        page.ocr = true;
      }
    }
  } finally {
    if (doc) await doc.destroy();
    if (worker) await worker.terminate();
    URL.revokeObjectURL(url);
  }
}
