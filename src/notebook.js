import { h, ic, $, pop, modal, say, close, plural, item } from './ui.js';
import { scanInk, samplePhoto, preparePhoto, drawingPad } from './ink.js';
import { state, save, storeFile } from './store.js';
import { notebookDeck, refreshReading, classGuide } from './teaching.js';
import { checkPages } from './imports.js';
import { tidy } from './engine.js';

export const isNote = (d) => d?.format === 'notebook';
export const linkedNotes = (id, i) =>
  state.list.filter((d) => isNote(d) && d.origin?.id === id && d.origin.index === i);

export function notebookHome(target, deckRow) {
  const notes = state.list.filter(isNote);
  target.innerHTML = `<div class="notebook-home">
    <section class="notebook-cover box"><div>
      <div class="tiny">${ic('Pencil', 16)} My notebook</div>
      <h1>From class notes to a quest</h1>
      <p>Take a photo, write with a pen or type your notes. Check the words, then follow your teacher’s steps and practise them.</p>
      <div class="actions"><button class="btn primary" data-do="new-note">${ic('Plus')} New note</button>
      <button class="btn" data-do="sample-note">${ic('ScanText')} Try a sample</button></div>
    </div><div class="note-preview" aria-hidden="true"><img alt="" src="data:image/webp;base64,${assets.samplePage}">${item(1, 68)}</div></section>
    <div class="section-title"><h2>Saved notes</h2><span class="small quiet">${plural(notes.length, 'notebook')}</span></div>
    ${notes.length ? `<div class="list">${notes.map(deckRow).join('')}</div>` : `<div class="note-empty box">${ic('BookOpen', 25)}<div><h3>Your first page starts here</h3><p class="quiet">You can also open a lesson and choose <b>Explain it my way</b> to keep your notes beside it.</p></div></div>`}
    <div class="foot">${ic('ShieldCheck', 16)} Photos and transcriptions stay in this browser.</div>
  </div>`;
}

export function guideHTML(page, title) {
  const guide = classGuide(page.lines, title);
  return `<section class="my-guide"><div class="tiny">${ic('BookMarked', 16)} In your class order</div>
    <p class="guide-sub">Your words are in bold. The prompts underneath help you practise each step.</p>
    <ol>${guide.map(({ line, label, hint }, j) => `<li><span class="index">${j + 1}</span><div><strong>${h(line)}</strong><div class="guide-hint"><b>${h(label)}</b> · ${h(hint)}</div></div></li>`).join('')}</ol>
  </section>`;
}

const empty = () => ({ text: '', checked: true, photo: null });
const imageTypes = 'image/jpeg,image/png,image/webp,image/heic,image/heif';
export function notebookEditor({ note, origin = note?.origin, start = 0, sample = false, done }) {
  const pages = note
    ? note.pages.map((p) => ({ text: p.lines.join('\n'), photo: p.photo, checked: true }))
    : [empty()];
  let at = Math.max(0, Math.min(start, pages.length - 1)),
    title = note?.title || (sample ? 'Round Robin' : origin?.title || '');
  let task,
    url,
    pad,
    dirty = false,
    disposed = false;
  function release() {
    task?.abort();
    task = null;
    if (url) URL.revokeObjectURL(url);
    url = null;
  }
  function cleanup() {
    if (disposed) return;
    disposed = true;
    release();
    modal.removeEventListener('cancel', escape);
    modal.removeEventListener('close', cleanup);
    modal.onclick = null;
  }
  function escape(e) {
    if (dirty) {
      e.preventDefault();
      askClose();
    }
  }
  function askClose() {
    if (!dirty) {
      close();
      return;
    }
    $('#discard-note').hidden = false;
    $('#keep-note').focus();
  }
  modal.addEventListener('cancel', escape);
  modal.addEventListener('close', cleanup);
  function report(text, bad = false) {
    const status = $('#note-status');
    if (!status || disposed) return;
    status.classList.toggle('alert', bad);
    status.textContent = text;
  }
  function redraw() {
    release();
    pad = null;
    const page = pages[at];
    if (page.photo) url = URL.createObjectURL(page.photo);
    pop(
      note ? 'Edit notebook' : 'New notebook',
      `<div class="modal-body note-editor">
      <section id="discard-note" class="hint" hidden>Leave without saving your changes?
        <div class="actions"><button class="btn" id="keep-note">Keep writing</button><button class="btn danger" id="leave-note">Discard changes</button></div>
      </section>
      ${origin ? `<div class="note-linked">${ic('Bookmark', 16)} Linked to ${h(origin.title)}</div>` : ''}
      <label>Notebook title<input id="note-title" maxlength="120" value="${h(title)}" placeholder="e.g. CPU scheduling"></label>
      <div class="between note-toolbar">
        <div class="actions"><select id="note-pages" aria-label="Current notebook page">${pages.map((p, i) => `<option value="${i}" ${i === at ? 'selected' : ''}>Page ${i + 1} of ${pages.length}${!p.checked ? ' · Check' : ''}</option>`).join('')}</select>
        <button class="btn small" id="add-page">${ic('Plus', 16)} Add page</button></div>
        ${pages.length > 1 ? `<button class="link" id="delete-page">${ic('Trash2', 16)} Remove page</button>` : ''}
      </div>
      <div class="note-columns">
        <section class="note-media">
          <div class="tiny">${ic('Image', 16)} Notebook page</div>
          <input type="file" id="take-photo" capture="environment" accept="image/*" hidden>
          <input type="file" id="pick-photo" accept="${imageTypes}" hidden>
          <div class="note-actions">
          <button id="camera" class="btn">${ic('Camera', 17)} Camera</button>
          <button id="choose-photo" class="btn">${ic('Upload', 17)} Photo</button>
          <button id="draw-note" class="btn">${ic('Pencil', 16)} Write</button></div>
          <div id="photo-stage">
          ${
            page.photo
              ? `<div class="photo-frame"><img id="page-photo" src="${url}" alt="Notebook page ${at + 1}, compare with the text"></div>
            <div class="photo-controls"><button class="link" id="zoom-note">${ic('Search', 16)} Zoom</button><button class="link" id="rotate-note">${ic('RotateCw', 16)} Rotate</button><button class="link" id="clear-photo">${ic('X', 16)} Detach</button></div>
            <button class="btn full" id="repeat-scan">${ic('ScanText')} Read this page again</button>`
              : `<div id="note-drop" class="note-drop">${ic('ScanText', 38)}<b>Drop a notebook photo here</b><span>Use a clear, upright photo with one column of English writing.</span><button class="link" id="try-sample">Use the sample page ${ic('ArrowRight', 15)}</button></div>`
          }
          </div>
          <div id="ink-stage" hidden>
            <canvas width="1200" height="840" id="ink-pad" aria-label="Write using your finger, mouse or stylus"></canvas>
            <div class="photo-controls"><button id="ink-undo" class="link">Undo</button><button class="link" id="ink-clear">Clear</button><button class="link" id="ink-back">Cancel</button></div>
            <button class="btn full" id="read-ink">${ic('ScanText')} Read handwriting</button>
          </div>
          <button class="link" id="stop-ink" hidden>${ic('X')} Stop reading</button>
        </section>
        <section class="note-writing">
          <label for="transcript" class="tiny">${ic('Keyboard', 16)} Your transcription</label>
          <textarea id="transcript" maxlength="50000" rows="10" placeholder="Type or paste your notes here. Keep your teacher’s steps in order, one per line.">${h(page.text)}</textarea>
          <div id="note-status" class="small" role="status" aria-live="polite"></div>
          <div id="scan-result" hidden><p class="small">Your page already has text. Check the new reading before changing it.</p>
          <pre id="scan-words"></pre><div class="actions"><button class="btn" id="replace-words">Use scan</button><button class="btn" id="append-words">Append</button><button class="link" id="keep-words">Keep current text</button></div></div>
          <label class="ink-check" ${page.photo ? '' : 'hidden'}><input id="ink-checked" type="checkbox" ${page.checked ? 'checked' : ''}><span>I checked this page against the picture, including numbers and signs.</span></label>
        </section>
      </div>
      <div class="between save-note-row"><div class="quiet small">${ic('ShieldCheck', 16)} This browser saves the photo and reviewed text.</div>
      <button class="btn primary" id="save-note">Save & study ${ic('ArrowRight')}</button></div>
    </div>`,
      'notebook-dialog',
    );
    const on = (id, fn) => {
      const b = $('#' + id);
      if (b) b.onclick = fn;
    };
    const closer = modal.querySelector('[data-do="close"]');
    closer.removeAttribute('data-do');
    closer.onclick = askClose;
    on('keep-note', () => {
      $('#discard-note').hidden = true;
      $('#transcript').focus();
    });
    on('leave-note', close);
    $('#note-title').oninput = (e) => {
      dirty = true;
      title = e.target.value;
    };
    $('#transcript').oninput = (e) => {
      dirty = true;
      page.text = e.target.value;
      if (page.photo) {
        if (page.checked) report('Review your changes before saving this page.');
        page.checked = $('#ink-checked').checked = false;
        $('#note-pages').selectedOptions[0].textContent =
          'Page ' + (at + 1) + ' of ' + pages.length + ' · Check';
      }
    };
    $('#ink-checked').onchange = (e) => {
      page.checked = e.target.checked;
      dirty = true;
      const opt = $('#note-pages').selectedOptions[0];
      opt.textContent = 'Page ' + (at + 1) + ' of ' + pages.length + (page.checked ? '' : ' · Check');
      if (page.checked) report('Page checked. Your quiz will use the text above.');
    };
    $('#note-pages').onchange = (e) => {
      at = Number(e.target.value);
      redraw();
    };
    on('add-page', () => {
      if (pages.length >= 350) return report('Start another notebook for more than 350 pages.', true);
      dirty = true;
      at = pages.push(empty()) - 1;
      redraw();
      $('#transcript').focus();
    });
    on('delete-page', () => {
      if ((page.text || page.photo) && !confirm('Remove page ' + (at + 1) + ' from this notebook?')) return;
      dirty = true;
      pages.splice(at, 1);
      at = Math.min(at, pages.length - 1);
      redraw();
    });
    on('camera', () => $('#take-photo').click());
    on('choose-photo', () => $('#pick-photo').click());
    for (const id of ['#take-photo', '#pick-photo'])
      $(id).onchange = (e) => {
        const f = e.target.files[0];
        e.target.value = '';
        if (f) take(f);
      };
    const drop = $('#note-drop');
    if (drop) {
      drop.ondragover = (e) => {
        e.preventDefault();
        drop.classList.add('hover');
      };
      drop.ondragleave = () => drop.classList.remove('hover');
      drop.ondrop = (e) => {
        e.preventDefault();
        drop.classList.remove('hover');
        if (e.dataTransfer.files[0]) take(e.dataTransfer.files[0]);
      };
    }
    on('try-sample', () => {
      if (!title) title = 'Round Robin';
      take(samplePhoto(), true);
    });
    on('zoom-note', () => {
      const big = $('#page-photo').classList.toggle('zoom');
      $('#zoom-note').textContent = big ? 'Fit page' : 'Zoom';
    });
    on('rotate-note', () => take(page.photo, false, true));
    on('clear-photo', () => {
      dirty = true;
      page.photo = null;
      page.checked = true;
      redraw();
    });
    on('repeat-scan', () => recognise(page));
    on('stop-ink', () => {
      task?.abort();
      task = null;
      lock(false);
      report('Reading stopped. Type or edit your words to continue.');
    });
    on('draw-note', () => {
      if (pad) return;
      $('#photo-stage').hidden = true;
      $('#ink-stage').hidden = false;
      pad = drawingPad($('#ink-pad'), (n) => {
        if (n) dirty = true;
        for (const sel of ['#ink-undo', '#ink-clear', '#read-ink']) $(sel).disabled = !n;
      });
      for (const sel of [
        '#add-page',
        '#note-pages',
        '#delete-page',
        '#choose-photo',
        '#camera',
        '#save-note',
      ])
        if ($(sel)) $(sel).disabled = true;
      report('Write large letters, with a gap between each line. Then choose Read handwriting.');
    });
    on('ink-back', redraw);
    on('ink-undo', () => pad.undo());
    on('ink-clear', () => pad.clear());
    on('read-ink', async () => {
      const source = pad;
      try {
        const photo = await source.photo();
        if (source === pad && !disposed) take(photo, true);
      } catch {
        report('Could not read the pen pad. Type your text instead.', true);
      }
    });
    on('save-note', commit);
  }

  function lock(busy) {
    for (const el of modal.querySelectorAll(
      '.note-editor button, .note-editor select, #ink-checked, #transcript',
    )) {
      if (!['stop-ink', 'keep-note', 'leave-note', 'zoom-note'].includes(el.id)) el.disabled = busy;
    }
    $('#stop-ink').hidden = !busy;
  }

  async function take(file, prepared = false, rotate = false) {
    if (task || disposed) return;
    const page = pages[at],
      job = (task = new AbortController());
    lock(true);
    report('Opening the page…');
    try {
      const photo = prepared ? file : await preparePhoto(file, rotate);
      if (job.signal.aborted || disposed) return;
      page.photo = photo;
      page.checked = false;
      dirty = true;
      redraw();
      await recognise(page);
    } catch (e) {
      if (!job.signal.aborted && !disposed) {
        task = null;
        lock(false);
        report(e.message, true);
      }
    }
  }
  async function recognise(page) {
    if (task || disposed) return;
    const job = (task = new AbortController());
    lock(true);
    report('Starting the offline handwriting reader…');
    $('#scan-result').hidden = true;
    try {
      const result = await scanInk(page.photo, job.signal, (n, count) =>
        report('Reading line ' + n + ' of ' + count + '…'),
      );
      if (job.signal.aborted || disposed) return;
      const lines = result.lines,
        read = lines.map((l) => l.text).join('\n');
      const uncertain = lines.flatMap((l, i) => (l.confidence < 0.91 ? [i + 1] : []));
      page.checked = $('#ink-checked').checked = false;
      if (!read) return report('No clear writing found. Type the text or try another photo.', true);
      dirty = true;
      const info =
        plural(lines.length, 'line') +
        ' found. ' +
        (uncertain.length
          ? 'Check ' + (uncertain.length === 1 ? 'line ' : 'lines ') + uncertain.join(', ') + '. '
          : 'Check the words and numbers. ') +
        (result.truncated ? 'Only the first 120 lines were read. Add another page for the rest.' : '');
      report(info, !!uncertain.length || result.truncated);
      const apply = (result) => {
        if (result !== null) {
          page.text = $('#transcript').value = result;
          page.checked = $('#ink-checked').checked = false;
        }
        $('#scan-result').hidden = true;
        $('#transcript').focus();
        $('#transcript').scrollTop = 0;
      };
      if (!page.text.trim() || page.text === read) apply(read);
      else {
        $('#scan-words').textContent = read;
        $('#scan-result').hidden = false;
        $('#replace-words').onclick = () => apply(read);
        $('#append-words').onclick = () => apply(page.text.trimEnd() + '\n' + read);
        $('#keep-words').onclick = () => apply(null);
      }
    } catch (err) {
      if (!job.signal.aborted && !disposed) report(err.message, true);
    } finally {
      if (task === job && !disposed) {
        task = null;
        lock(false);
      }
    }
  }

  async function commit() {
    if (task || disposed) return;
    if (!$('#scan-result').hidden) return report('Choose which text to keep before saving.', true);
    const name = tidy(title) || tidy(pages[0].text.split('\n')[0]).slice(0, 100) || 'Class notes';
    const invalid = pages.findIndex((p) => !p.text.trim() || !p.checked);
    if (invalid !== -1) {
      if (at !== invalid) {
        at = invalid;
        redraw();
      }
      report(
        !pages[at].text.trim()
          ? 'Add a transcription or remove this blank page.'
          : 'Check the words against the photo, then tick the checkbox for this page.',
        true,
      );
      $(!pages[at].text.trim() ? '#transcript' : '#ink-checked').focus();
      return;
    }
    lock(true);
    $('#stop-ink').hidden = true;
    try {
      const reviewed = checkPages(
        pages.map((p) => ({ lines: p.text.split('\n').map(tidy).filter(Boolean), photo: p.photo })),
      );
      const built = notebookDeck({
        id: note?.id || 'n-' + crypto.randomUUID(),
        title: name,
        pages: reviewed,
        origin,
      });
      const stored = await storeFile(built);
      if (note) {
        refreshReading(state.progress[note.id], note, built);
        save();
      }
      if (disposed) return;
      dirty = false;
      cleanup();
      close();
      done(built, Math.min(at, built.count - 1));
      if (!stored) say('Storage unavailable. This version will last for this session only.');
    } catch (e) {
      if (!disposed) {
        lock(false);
        report(e.message || 'Could not save this notebook.', true);
      }
    }
  }
  redraw();
  if (sample) take(samplePhoto(), true);
  else if (!title) $('#note-title').focus();
}
