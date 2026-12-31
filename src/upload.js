import { h, ic, $, modal, pop, say, close, plural } from './ui.js';
import { readFile, checkPages, readImages, emptyPages } from './imports.js';
import { textPages, makeLessons, questionBank, playableBank, tidy } from './engine.js';
import { storeFile } from './store.js';

let pending,
  session,
  active = 0,
  openDeck;
modal.addEventListener('close', () => {
  session?.abort();
  pending = null;
});
function message(msg) {
  const el = $('#notice');
  if (el) {
    el.textContent = msg;
    el.hidden = !msg;
  }
}
export function upload(callback) {
  openDeck = callback;
  session?.abort();
  session = new AbortController();
  pending = null;
  active = 0;
  pop(
    'Add your slides',
    `<div class="modal-body"><div class="switcher"><button data-do="browse" class="chosen">Upload file</button><button data-do="paste">Paste notes</button></div>
    <div id="upload-file">
      <input id="file" type="file" accept=".pptx,.pptm,.ppsx,.pdf,.txt,.md,.png,.jpg,.jpeg,.webp" hidden>
      <button class="drop" id="drop" data-do="choose"><span class="dot-icon">${ic('Upload', 26)}</span><strong>Choose or drop a file here</strong><span>PPTX, PDF, text or image · Up to 60 MB</span></button>
      <p class="quiet small">Using Google Slides or Keynote? Export your presentation as a PDF or PPTX first.</p>
    </div>
    <div id="upload-notes" hidden>
      <label>Quest name<input id="paste-title" maxlength="100" placeholder="e.g. Earth science"></label>
      <label>Notes<textarea id="note-text" rows="8" placeholder="Paste the main points of your lesson. Put --- on its own line between slides."></textarea></label>
      <button class="btn primary full" data-do="parse">Review notes ${ic('ArrowRight')}</button>
    </div>
    <button class="link notebook-entry" data-do="new-note">${ic('NotebookPen')} Photograph or write class notes</button><p id="notice" role="alert" hidden></p>
    <div class="privacy">${ic('ShieldCheck', 17)} Your slides stay in this browser.</div>
  </div>`,
  );
  const drop = $('#drop');
  drop.ondragover = (e) => {
    e.preventDefault();
    drop.classList.add('hover');
  };
  drop.ondragleave = () => drop.classList.remove('hover');
  drop.ondrop = (e) => {
    e.preventDefault();
    drop.classList.remove('hover');
    startFile(e.dataTransfer.files[0]);
  };
  $('#file').onchange = (e) => startFile(e.target.files[0]);
}
async function startFile(file) {
  if (!file) return;
  const signal = session.signal;
  pop(
    'Reading slides',
    `<div class="modal-body centered"><div class="spinner"></div><p id="work" role="status">Opening ${h(file.name)}…</p></div>`,
  );
  try {
    const input = await readFile(file, (n, t) => {
      if (!signal.aborted && $('#work'))
        $('#work').textContent = t ? 'Reading ' + n + ' of ' + t + '…' : 'Finding the slides…';
    });
    if (signal.aborted) return;
    pending = input;
    active = 0;
    review();
    if (input.format === 'image') await scan();
  } catch (e) {
    if (!signal.aborted) {
      upload(openDeck);
      message(e.message);
    }
  }
}
function review() {
  const pages = pending.pages,
    empty = emptyPages(pending);
  pop(
    'Review your deck',
    `<div class="modal-body">
   <label>Quest name<input id="deck-title" value="${h(pending.name)}" maxlength="140"></label>
   <div class="between"><label for="page-chooser">Study text</label>
   <select id="page-chooser">${pages.map((p, i) => `<option value="${i}" ${active === i ? 'selected' : ''}>${pending.format === 'pdf' ? 'Page' : 'Slide'} ${i + 1} of ${pages.length}${p.ocr ? ' · OCR' : ''}</option>`).join('')}</select></div>
   <textarea id="edit-text" aria-label="Edit slide text" rows="7" placeholder="Type the main idea for this slide.">${h(pages[active].lines.join('\n'))}</textarea>
   <p class="small quiet">Fix any missing words or formulas here. The game uses the text you keep.</p>
   ${empty.length && pending.format !== 'text' ? `<div class="hint">${plural(empty.length, 'page')} with little text. ${pending.format === 'pdf' || Object.keys(pending.media || {}).length ? `<button class="link" data-do="scan">Read images in English</button>` : 'Add notes for diagrams.'}</div>` : ''}
   <p id="notice" role="alert" hidden></p>
   <div class="between"><button data-do="different" class="btn">Back</button><button data-do="create" class="btn primary">Start studying ${ic('ArrowRight')}</button></div>
   </div>`,
  );
  $('#deck-title').oninput = (e) => (pending.name = e.target.value);
  $('#edit-text').oninput = (e) =>
    (pages[active].lines = e.target.value.split('\n').map(tidy).filter(Boolean));
  $('#page-chooser').onchange = (e) => {
    active = Number(e.target.value);
    review();
    $('#page-chooser').focus();
  };
}
async function scan() {
  const signal = session.signal;
  pop(
    'Reading images',
    `<div class="modal-body centered"><div class="spinner"></div><p id="work" role="status">Starting the offline reader…</p><p class="small">Diagrams and handwriting may need corrections.</p></div>`,
  );
  try {
    await readImages(
      pending,
      emptyPages(pending),
      (n, t) => {
        if ($('#work') && !signal.aborted) $('#work').textContent = 'Reading image ' + n + ' of ' + t + '…';
      },
      signal,
    );
    if (!signal.aborted) review();
  } catch {
    if (!signal.aborted) {
      review();
      message('The image reader could not recover this text. Type the main points above.');
    }
  }
}
async function create() {
  const signal = session.signal;
  const title = tidy(pending.name);
  if (!title) return message('Give this quest a name.');
  $('#modal [data-do="create"]').disabled = true;
  try {
    checkPages(pending.pages);
    const lessons = makeLessons(pending.pages);
    const bank = questionBank(lessons);
    if (!playableBank(bank))
      throw Error(
        'Add two or three different facts to unlock all four levels. For a shorter note, use the Notebook to study it on its own.',
      );
    const id = 'u-' + crypto.randomUUID(),
      deck = { ...pending, id, title, lessons, count: lessons.length, personal: true, label: 'My slides' };
    const ok = await storeFile(deck);
    if (signal.aborted) return;
    close();
    openDeck(deck);
    if (!ok) say('Storage is unavailable. This deck will only last for this session.');
  } catch (e) {
    message(e.message);
    if ($('#modal [data-do="create"]')) $('#modal [data-do="create"]').disabled = false;
  }
}
export function uploadAction(a) {
  if (a === 'choose') $('#file').click();
  if (a === 'different') upload(openDeck);
  if (a === 'scan') scan();
  if (a === 'create') create();
  if (a === 'browse' || a === 'paste') {
    $('#upload-file').hidden = a !== 'browse';
    $('#upload-notes').hidden = a !== 'paste';
    for (const el of modal.querySelectorAll('.switcher button'))
      el.classList.toggle('chosen', el.dataset.do === a);
    message('');
    if (a === 'paste') $('#paste-title').focus();
  }
  if (a === 'parse') {
    try {
      const pages = checkPages(textPages($('#note-text').value));
      pending = { name: tidy($('#paste-title').value) || 'My notes', format: 'text', pages };
      review();
    } catch (e) {
      message(e.message);
    }
  }
}
