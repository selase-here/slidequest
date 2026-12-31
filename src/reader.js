import { parseSlides, openPDF, renderPDF } from './imports.js';
import { h, ic, $, modal, pop } from './ui.js';

// A private, offline copy can carry its own copies of the presentation files.
// The public app has no attachments. Only decode the one that is being read.
const attachment = (id) => document.getElementById('lecture-' + id);
export const hasSource = (id) => Boolean(attachment(id));
export const privateEdition = Boolean(document.querySelector('script[data-lecture]'));

let current = null,
  page = 0,
  generation = 0,
  pictureURLs = [];
function clearFigures() {
  for (const url of pictureURLs) URL.revokeObjectURL(url);
  pictureURLs = [];
}
function discard() {
  generation++;
  clearFigures();
  if (current?.pdf) current.pdf.destroy().catch(() => {});
  if (current?.fileURL) URL.revokeObjectURL(current.fileURL);
  current = null;
}
modal.addEventListener('close', discard);

export async function sourceReader(deck, lesson) {
  discard();
  const token = generation;
  const label = deck.format === 'pdf' ? 'Page' : 'Slide';
  const data = attachment(deck.id);
  if (!data) return;
  pop(
    deck.title,
    `<div class="modal-body"><div class="between reader-tools">
     <button class="btn" id="previous-page" aria-label="Previous page" disabled>${ic('ChevronLeft')}</button>
     <select id="source-page" aria-label="Original page" disabled>${Array.from({ length: deck.count }, (_, i) => `<option value="${i}">${label} ${i + 1} of ${deck.count}</option>`).join('')}</select>
     <button class="btn" id="next-page" aria-label="Next page" disabled>${ic('ChevronRight')}</button>
    </div><div class="source" id="source-body" aria-live="polite"><div class="spinner"></div></div>
    <div class="between reader-footer"><a class="link" id="source-file" hidden>${ic('Download')} Save original</a>
    <button class="btn primary" data-do="close">Back to lesson</button></div></div>`,
    'reader',
  );
  page = lesson.range[0] - 1;
  const picker = $('#source-page'),
    prev = $('#previous-page'),
    next = $('#next-page'),
    target = $('#source-body'),
    download = $('#source-file');
  picker.value = page;
  try {
    const binary = atob(data.textContent.trim()),
      bytes = new Uint8Array(binary.length);
    for (let i = 0; i < bytes.length; i++) bytes[i] = binary.charCodeAt(i);
    const isPDF = deck.format === 'pdf';
    const source = isPDF ? { pdf: await openPDF(bytes) } : await parseSlides(bytes);
    if (token !== generation || !target.isConnected) {
      source.pdf?.destroy().catch(() => {});
      return;
    }
    current = source;
    source.fileURL = URL.createObjectURL(
      new Blob([bytes], {
        type: isPDF
          ? 'application/pdf'
          : 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      }),
    );
    download.href = source.fileURL;
    download.download = deck.title.replace(/[\\/:*?"<>|]/g, '-') + '.' + (data.dataset.ext || deck.format);
    download.hidden = false;
    async function paint(index) {
      if (index < 0 || index >= deck.count || !target.isConnected) return;
      page = index;
      picker.value = index;
      clearFigures();
      picker.disabled = false;
      prev.disabled = index === 0;
      next.disabled = index === deck.count - 1;
      target.innerHTML = '<div class="spinner"></div>';
      modal.scrollTop = 0;
      if (isPDF) {
        try {
          const canvas = document.createElement('canvas');
          await renderPDF(source.pdf, index + 1, canvas, 1580);
          canvas.setAttribute('aria-label', label + ' ' + (index + 1));
          if (index === page && token === generation) target.replaceChildren(canvas);
        } catch {
          if (index === page && token === generation)
            target.textContent = 'This page could not be drawn. Save the original to view its layout.';
        }
        return;
      }
      const item = source.pages[index];
      target.innerHTML = `<div class="extracted">${item.lines.map((line) => `<div>${h(line)}</div>`).join('') || 'This slide has no readable text.'}</div>`;
      for (const key of item.figures) {
        const img = new Image(),
          url = URL.createObjectURL(source.media[key]);
        pictureURLs.push(url);
        img.src = url;
        img.alt = 'Figure from slide ' + (index + 1);
        target.append(img);
      }
      target.insertAdjacentHTML(
        'beforeend',
        '<p class="small quiet">PowerPoint text and pictures are shown in reading order. Save the original for the exact layout and equations.</p>',
      );
    }
    prev.onclick = () => paint(page - 1);
    next.onclick = () => paint(page + 1);
    picker.onchange = () => paint(Number(picker.value));
    await paint(page);
  } catch {
    if (target.isConnected)
      target.textContent = 'The original could not be displayed. The prepared lesson is still available.';
  }
}
