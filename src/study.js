import { h, ic, $, plural } from './ui.js';
import { isNote, guideHTML, linkedNotes } from './notebook.js';
import { connectLesson } from './teaching.js';
import { getFile } from './store.js';

const guides = new WeakMap();
export function visibleGuide() {
  const panel = $('#class-panel');
  return panel && !panel.hidden ? guides.get(panel) : undefined;
}

export function teachingHTML(l, personal = false) {
  const terms = l.glossary || [];
  return `${l.intro ? `<div class="intro"><div class="tiny">${ic('Compass', 16)} Start here</div><p>${h(l.intro)}</p></div>` : ''}
  ${l.answer ? `<div class="idea"><div class="tiny">${ic('Lightbulb', 17)} Key idea</div>${!personal && l.cue ? `<strong>${h(l.cue)}</strong>` : ''}<p>${h(l.answer)}</p></div>` : ''}
  ${l.body.map((s) => `<p>${h(s)}</p>`).join('')}
  ${l.focus?.length ? `<div class="chips">${l.focus.map((word) => `<span>${h(word)}</span>`).join('')}</div>` : ''}
  ${l.prompt ? `<p>${h(l.prompt)}</p>` : ''}
  ${l.example ? `<section class="worked"><div class="tiny">${personal ? 'From your material' : 'Worked example'}</div><h3>${h(l.example)}</h3>${l.steps.map((step, k) => `<div class="step"><span class="index">${k + 1}</span><span>${h(step)}</span></div>`).join('')}</section>` : ''}
  ${terms.length ? `<section class="terms"><div class="tiny">${ic('BookMarked', 15)} Words for the challenge</div><dl>${terms.map((t) => `<div><dt>${h(t.term)}</dt><dd>${h(t.meaning)}</dd></div>`).join('')}</dl></section>` : ''}
  ${l.support?.length ? `<section class="terms support"><div class="tiny">${ic('BookOpen', 16)} More from this page</div><ul>${l.support.map((line) => `<li>${h(line)}</li>`).join('')}</ul></section>` : ''}`;
}

export function modeBar(deck, index) {
  const note = isNote(deck),
    linked = linkedNotes(deck.id, index);
  return `<div class="lesson-modes"><div class="switcher">
    <button data-do="standard" aria-pressed="true" class="chosen">Standard lesson</button>
    <button data-do="my-way" aria-pressed="false">${ic('NotebookPen', 16)} Explain it my way</button></div>
    <button class="link tutor-lesson" data-do="tutor" aria-haspopup="dialog">${ic('Sparkles', 16)} Ask AI Tutor</button>
    ${note ? `<button class="link" data-do="edit-note">${ic('Pencil', 16)} Edit notes</button>` : linked.length ? `<button class="link" data-do="link-note">${ic('Plus', 16)} Add notes</button>` : ''}</div>
    <section id="class-panel" hidden></section>`;
}

function switchView(mine) {
  $('#class-panel').hidden = !mine;
  $('#standard-panel').hidden = mine;
  for (const b of document.querySelectorAll('.lesson-modes .switcher button')) {
    const selected = (b.dataset.do === 'my-way') === mine;
    b.classList.toggle('chosen', selected);
    b.setAttribute('aria-pressed', selected);
  }
}
export function standardView() {
  switchView(false);
}
export async function showGuide(deck, index, selected, at = 0) {
  const target = $('#class-panel'),
    own = isNote(deck),
    list = linkedNotes(deck.id, index);
  const meta = own ? deck : list.find((n) => n.id === selected) || list[0];
  if (!meta || !target) return;
  switchView(true);
  guides.delete(target);
  target.innerHTML = '<p role="status">Opening your notes…</p>';
  try {
    const note = own ? deck : await getFile(meta.id);
    if (!target.isConnected || target.hidden) return;
    if (!note) throw Error();
    const j = own ? index : Math.min(at, note.pages.length - 1);
    const page = note.pages[j];
    if (!own) guides.set(target, { deck: note, index: j });
    const matches = own ? [] : connectLesson(page.lines, deck.lessons[index]);
    target.innerHTML = `${
      own
        ? ''
        : `<div class="class-tools">
      ${list.length > 1 ? `<select aria-label="Linked notebook" id="class-book">${list.map((b) => `<option value="${h(b.id)}" ${b.id === note.id ? 'selected' : ''}>${h(b.title)}</option>`).join('')}</select>` : `<strong>${h(note.title)}</strong>`}
      ${note.count > 1 ? `<select aria-label="Linked page" id="class-page">${note.pages.map((p, i) => `<option value="${i}" ${i === j ? 'selected' : ''}>Page ${i + 1} of ${note.count}</option>`).join('')}</select>` : ''}
      <a href="#study/${h(note.id)}/${j}" class="link">Study notes ${ic('ArrowUpRight', 16)}</a>
      </div>`
    }
      ${guideHTML(page, note.lessons[j].title)}
      ${
        matches.length
          ? `<section class="terms connections"><div class="tiny">${ic('BookOpen', 15)} From the standard lesson</div>
        <dl>${matches.map((m) => `<div><dt>${h(m.key)}</dt><dd>${h(m.text)}</dd></div>`).join('')}</dl></section>`
          : ''
      }
      <div class="note-check"><b>Try it without looking</b><p>Explain the steps in order, then use your own example. Open the standard lesson to check the rule.</p></div>
      ${
        !own
          ? `<div class="actions class-foot"><button class="btn" data-do="edit-linked" data-id="${h(note.id)}" data-i="${j}">${ic('Pencil', 15)} Edit notes</button><a class="btn primary" href="#study/${h(note.id)}/${j}">${ic('BookOpen', 16)} ${note.studyOnly ? 'Read notebook' : 'Practise these notes'}</a></div>
      <p class="quiet mode-reminder">This lesson keeps its own questions. The notebook has separate practice based on your reviewed text.</p>`
          : ''
      }`;
    if ($('#class-book')) $('#class-book').onchange = (e) => showGuide(deck, index, e.target.value);
    if ($('#class-page'))
      $('#class-page').onchange = (e) => showGuide(deck, index, note.id, Number(e.target.value));
  } catch {
    if (target.isConnected)
      target.innerHTML = '<p>This notebook is unavailable. You can still read the standard lesson.</p>';
  }
}
