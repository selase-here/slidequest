import { field, motion, motionButton } from './arena.js';
import { notebookHome, notebookEditor, isNote, linkedNotes } from './notebook.js';
import { teachingHTML, modeBar, showGuide, standardView, visibleGuide } from './study.js';
import { tutorButton, openTutor } from './tutor.js';
import { lessonContext } from './tutor-study.js';
import { courses } from './catalog.js';
import {
  stages,
  norm,
  recallTerms,
  refText,
  canPlay,
  beginFight,
  answerFight,
  advanceFight,
  learn,
  earned,
  freshProgress,
  questionBank,
  clamp,
  joinTiles,
  playableBank,
  makeLessons,
} from './engine.js';
import { sourceReader, hasSource, privateEdition } from './reader.js';
import { removeFile, getFile, state, save, temporary, storeFile } from './store.js';
import { upload, uploadAction } from './upload.js';
import { h, ic, $, all, modal, pop, close, say, sprite, item, bar, plural } from './ui.js';
import { openPDF, renderPDF } from './imports.js';

const library = courses.flatMap((c) => c.decks);
const find = (id) => library.find((d) => d.id === id) || state.list.find((d) => d.id === id);
const courseOf = (d) => courses.find((c) => c.id === d.course);
const main = $('#main');
$('.skip').onclick = (e) => {
  e.preventDefault();
  main.focus();
};
let deck,
  p,
  lessonIndex = 0,
  bank,
  fight,
  pieces = [],
  view = '',
  turn = 0,
  doc = null,
  urls = [],
  back = '',
  search = '';
const records = () =>
  Object.entries(state.progress)
    .filter(([id]) => find(id))
    .sort((a, b) => b[1].last - a[1].last);
const xp = () => records().reduce((sum, [, s]) => sum + earned(s), 0);
const nextRoute = (d) =>
  !isNote(d) && state.progress[d.id]?.read.length === (d.lessons?.length || d.count)
    ? 'map/' + d.id
    : 'study/' + d.id;
const openNew = () =>
  upload((d) => {
    deck = d;
    go('study/' + d.id);
  });
const hero = () => `<span class="avatar">${sprite(0, 33)}</span>`;
function header() {
  const links = [
    ['home', 'Library', 'Library'],
    ['notebook', 'Notebook', 'NotebookPen'],
    ['progress', 'Progress', 'Trophy'],
    ['labs', 'Labs', 'FlaskConical'],
  ];
  const dark = state.theme === 'dark';
  document.documentElement.dataset.theme = state.theme;
  $('#header').innerHTML = `<div class="shell nav">
    <a href="#home" class="brand" aria-label="SlideQuest home">${item(1, 39)}<span>Slide<b>Quest</b></span></a>
    <nav>${links.map(([url, name, icon]) => `<a href="#${url}" class="${view === url || (url === 'home' && !['progress', 'labs', 'notebook'].includes(view)) ? 'active' : ''}">${ic(icon, 17)}${name}</a>`).join('')}${tutorButton()}</nav>
    <div class="right"><button class="icon-btn" data-do="theme" aria-label="Use ${dark ? 'light' : 'dark'} theme">${ic(dark ? 'Sun' : 'Moon', 20)}</button>
    <a class="xp" href="#progress" aria-label="Progress, ${xp()} XP">${ic('Zap', 16)} ${xp()} XP</a>
    <a href="#progress" class="player" aria-label="Player level ${Math.floor(xp() / 100) + 1}">${hero()}<b>${Math.floor(xp() / 100) + 1}</b></a></div>
    </div>`;
}
function crumb(name, path = 'home') {
  return `<a class="crumb" href="#${h(path)}">${ic('ArrowLeft', 16)} ${h(name)}</a>`;
}
function deckRow(d) {
  const s = state.progress[d.id],
    n = d.lessons?.length || d.count;
  const progress = d.studyOnly
    ? 'Study'
    : s?.unlocked >= 4
      ? 'Won'
      : s?.read.length === n
        ? 'Level ' + (s.unlocked + 1)
        : s?.read.length
          ? Math.round((100 * s.read.length) / n) + '% read'
          : '';
  return `<a href="#${nextRoute(d)}" class="deckrow">
    <span class="emblem" style="--tint:${courseOf(d)?.tint || '#eae7ff'}">${courseOf(d) ? item(courseOf(d).art, 36) : ic(isNote(d) ? 'NotebookPen' : 'FileText', 24)}</span>
    <span class="grow"><strong>${h(d.title)}</strong><span class="quiet small">${h(d.label || 'My slides')} · ${plural(n, d.lessons ? 'lesson' : d.format === 'pdf' || isNote(d) ? 'page' : d.format === 'text' ? 'section' : 'slide')}</span></span>
    ${progress ? `<span class="pill">${progress}</span>` : ''}${ic('ChevronRight')}</a>`;
}
function drawSearch() {
  const term = norm(search);
  if (!term) {
    $('#match').innerHTML = `<div class="cards">${courses
      .map((c) => {
        const wins = c.decks.filter((d) => state.progress[d.id]?.unlocked === 4).length;
        return `<a class="course-card" href="#course/${c.id}" style="--tint:${c.tint}"><div class="between"><span class="emblem">${item(c.art, 50)}</span>${ic('ArrowUpRight', 21)}</div><h3>${h(c.short)}</h3>
        <div class="between small quiet">${plural(c.decks.length, 'quest')}<span>${wins}/${c.decks.length} won</span></div>${bar(wins, c.decks.length)}</a>`;
      })
      .join('')}</div>`;
    return;
  }
  const list = [...state.list, ...library].filter((d) =>
    norm(
      [
        d.title,
        d.label,
        courseOf(d)?.title,
        ...(d.lessons || []).flatMap((l) => [
          l.title,
          l.answer,
          l.intro,
          ...(l.glossary || []).map((t) => t.term),
          ...l.body,
        ]),
      ].join(' '),
    ).includes(term),
  );
  $('#match').innerHTML = list.length
    ? `<div class="list">${list.map(deckRow).join('')}</div>`
    : '<p class="quiet">No match. Search for a subject or try a different keyword.</p>';
}
function home() {
  const recent = records().find(([, s]) => s.unlocked < 4)?.[0],
    resume = recent && find(recent);
  main.innerHTML = `<section class="banner">
    <div class="banner-copy"><div class="pixel">${ic('Sparkles', 17)} ${privateEdition ? 'Private study copy' : 'Study adventure'}</div>
    <h1>Turn your slides <br>into <em>a quest.</em></h1>
    <p>Study your slides or class notes, clear each level and defeat the final boss.</p>
    <div class="actions"><button class="btn bright" data-do="upload">${ic('Upload', 19)} Upload slides</button>
    <a class="btn glass" href="#${resume ? nextRoute(resume) : 'study/cs-47'}">${ic('CirclePlay')} ${resume ? 'Continue' : 'Try a quest'}</a></div></div>
    </section>
    ${state.list.length ? `<div class="section-title"><h2>My decks</h2><button class="link" data-do="upload">${ic('Plus')} Add slides</button></div><div class="list">${state.list.map(deckRow).join('')}</div>` : ''}
    ${resume && !state.list.some((d) => d.id === resume.id) ? `<div class="section-title"><h2>Continue studying</h2></div><div class="list">${deckRow(resume)}</div>` : ''}
    <div class="section-title"><div><h2>Course library</h2><span class="small quiet">${plural(courses.length, 'subject')} · ${plural(library.length, 'quest')}</span></div>
    <label class="search">${ic('Search')}<input type="search" id="search" aria-label="Search courses" placeholder="Search courses or topics" value="${h(search)}"></label></div>
    <div id="match"></div>
    <div class="foot">${ic('ShieldCheck', 16)} ${temporary() ? 'Temporary session. Browser storage unavailable.' : 'Your decks and progress stay on this device.'}<button data-do="help" class="link">How to play</button></div>`;
  drawSearch();
  $('#search').oninput = (e) => {
    search = e.target.value;
    drawSearch();
  };
}
function course(c) {
  if (!c) return home();
  main.innerHTML =
    crumb('Library') +
    `<div class="titleline"><span class="emblem" style="--tint:${c.tint}">${item(c.art, 62)}</span><div><h1>${h(c.title)}</h1><p class="quiet">${h(c.description)}</p></div></div><div class="list">${c.decks.map(deckRow).join('')}</div>`;
}
function parentLink() {
  return isNote(deck)
    ? crumb('Notebook', 'notebook')
    : deck.course
      ? crumb(courseOf(deck).short, 'course/' + deck.course)
      : crumb('Library');
}
function pathBar() {
  return `<div class="between bread">${parentLink()}
    <div class="actions">${deck.personal ? `<button class="icon-btn" data-do="remove" aria-label="Remove ${isNote(deck) ? 'notebook' : 'deck'}">${ic('Trash2')}</button>` : ''}
    ${deck.studyOnly ? '' : `<a href="#map/${deck.id}" class="link">${ic('Map')} Quest map</a>`}</div></div>`;
}
const originHere = () => ({ id: deck.id, index: lessonIndex, title: deck.lessons[lessonIndex].title });
function showLinked(n, at) {
  release();
  read(lessonIndex, true, n.id, at);
  $('#class-panel')?.scrollIntoView({ block: 'nearest' });
}
function editBook(note, start = 0, origin = note?.origin, sample = false) {
  const context = turn;
  notebookEditor({
    note,
    start,
    origin,
    sample,
    done: (n, i) => {
      if (context !== turn) return;
      if (deck && n.origin?.id === deck.id && lessonIndex === n.origin.index) return showLinked(n, i);
      if (doc) doc.then((x) => x.destroy()).catch(() => {});
      doc = null;
      deck = n;
      go('study/' + n.id + '/' + i);
    },
  });
}
function linkNote() {
  const unlinked = state.list.filter((d) => isNote(d) && (!d.origin || !find(d.origin.id)));
  if (!unlinked.length) return editBook(null, 0, originHere());
  pop(
    'Explain it my way',
    `<div class="modal-body"><p>Use your teacher’s wording and examples for <b>${h(deck.lessons[lessonIndex].title)}</b>.</p>
    <button class="btn primary full" data-do="write-linked">${ic('Plus')} Add new notes</button>
    <p class="small quiet">Or link a saved notebook</p><div class="list">${unlinked.map((n) => `<button class="deckrow" data-do="attach-existing" data-id="${h(n.id)}">${ic('NotebookPen')}<span class="grow">${h(n.title)}</span>${ic('ChevronRight')}</button>`).join('')}</div></div>`,
  );
}
function saveProgress() {
  p.last = Date.now();
  state.progress[deck.id] = p;
  save();
}
function read(i, myWay = isNote(deck), selected, at = 0) {
  const lessons = deck.lessons,
    n = lessons.length;
  lessonIndex = p.cursor = clamp(Number.isInteger(i) ? i : p.cursor, 0, n - 1);
  saveProgress();
  const l = lessons[lessonIndex],
    isRead = p.read.includes(lessonIndex),
    last = p.read.length + Number(!isRead) >= n;
  const format = deck.personal
    ? deck.format === 'pdf' || isNote(deck)
      ? 'Page'
      : deck.format === 'text'
        ? 'Section'
        : 'Slide'
    : 'Lesson';
  main.innerHTML =
    pathBar() +
    `<div class="book">
    <aside class="toc box"><div class="tiny">${h(deck.label)}</div><h2>${h(deck.title)}</h2>
      <div class="between small quiet"><span>Study progress</span><b>${p.read.length} / ${n}</b></div>${bar(p.read.length, n)}
      <div class="toc-list">${lessons.map((u, j) => `<a class="${j === lessonIndex ? 'active' : ''}" href="#study/${deck.id}/${j}"><span class="index ${p.read.includes(j) ? 'done' : ''}">${p.read.includes(j) ? ic('Check', 13) : j + 1}</span>${h(u.title)}</a>`).join('')}</div>
      ${deck.studyOnly ? `<button class="btn full" data-do="${isNote(deck) ? 'edit-note' : 'my-way'}">${ic('Pencil')} Add more material</button>` : `<a class="btn full" href="#map/${deck.id}">${ic(p.read.length === n ? 'Swords' : 'LockKeyhole')} Levels & boss</a>`}
      ${isNote(deck) ? `<button class="link original-link" data-do="download-notes">${ic('Download', 16)} Save text copy</button>` : ''}
      ${deck.origin && find(deck.origin.id) ? `<a class="link original-link" href="#study/${h(deck.origin.id)}/${deck.origin.index}/notes">${ic('BookOpen', 16)} Back to ${h(deck.origin.title)}</a>` : ''}</aside>
    <article class="box sheet">
      <div class="between"><span class="tiny">${format} ${lessonIndex + 1} / ${n}</span>
      ${hasSource(deck.id) ? `<button class="link read-original" data-do="source">${ic('BookOpen', 16)} Open ${h(refText(deck, l))}</button>` : `<span class="small quiet">${deck.personal ? h(deck.format.toUpperCase()) : h(refText(deck, l))}</span>`}</div>
      <h1>${h(l.title)}</h1>
      ${modeBar(deck, lessonIndex)}
      <section id="standard-panel">${teachingHTML(l, deck.personal)}</section>
      ${deck.personal ? `<details ${isNote(deck) ? '' : 'open'} class="source"><summary>${ic('FileText')} ${isNote(deck) ? 'Reviewed text and photo' : 'Your original material'}</summary><div id="original"></div></details>` : ''}
      ${deck.studyOnly ? `<div class="hint">${isNote(deck) ? 'This notebook is ready to read. Add a few different facts to unlock all four battles.' : 'Keep this material for reading. Use Explain it my way to make a notebook with more facts for practice.'}</div>` : ''}
      ${l.lab ? `<button class="btn explore" data-do="lab" data-id="${l.lab}">${ic('Gamepad2')} Try ${l.lab === 'bits' ? 'Bit Lab' : 'QueueLab'} ${ic('ArrowRight', 16)}</button>` : ''}
      ${l.cue ? `<button class="self challenge-memory" data-do="recall">${ic('BookOpen')}<span>${h(l.cue)}<small>Try from memory</small></span>${ic('ArrowRight')}</button>` : ''}
      <div class="pagefoot"><button class="btn" data-do="prev" ${lessonIndex === 0 ? 'disabled' : ''}>${ic('ChevronLeft')} Previous</button>
      <button class="btn primary" data-do="read">${last ? (deck.studyOnly ? 'Finish reading' : isRead ? 'Go to levels' : 'Finish & play') : isRead ? 'Next' : 'Mark read & next'} ${ic('ArrowRight')}</button></div>
    </article></div>`;
  const active = $('.toc-list .active');
  if (active)
    active.parentElement.scrollTop = Math.max(0, active.offsetTop - active.parentElement.offsetTop - 40);
  if (deck.personal) showOriginal(deck, lessonIndex);
  if (myWay) showGuide(deck, lessonIndex, selected, at);
}
function recall() {
  const l = deck.lessons[lessonIndex];
  pop(
    'Try from memory',
    `<div class="modal-body"><div class="tiny">${h(refText(deck, l))}</div><h3>${h(l.cue)}</h3>
    <p class="quiet small">Say your answer aloud or write it below. Your draft disappears when you close this window.</p>
    <textarea id="draft" aria-label="Your explanation" rows="4" maxlength="1500" placeholder="In my own words…"></textarea>
    <button class="btn primary full" id="compare">Compare with the lesson</button><div id="comparison" aria-live="polite"></div></div>`,
    'recall-dialog',
  );
  $('#draft').focus();
  $('#compare').onclick = () => {
    const draft = $('#draft').value.trim();
    const { found, remaining } = recallTerms(l, draft);
    $('#comparison').innerHTML =
      `<div class="idea"><div class="tiny">Reference answer</div><p>${h(l.answer)}</p></div>
      ${draft && found.length ? `<p><strong>Words you used</strong><br>${found.map(h).join(' · ')}</p>` : ''}
      ${draft && remaining.length ? `<p><strong>Other words to check</strong><br>${remaining.map(h).join(' · ')}</p>` : ''}
      <p class="quiet small">${draft ? 'This checks wording only. Synonyms can be correct. ' : ''}Did your explanation capture the same idea? Try giving a different example.</p>
      <button class="btn full" data-do="close">Back to studying</button>`;
    $('#draft').readOnly = true;
    $('#compare').hidden = true;
    $('#comparison').scrollIntoView({ block: 'nearest' });
  };
}
async function showOriginal(d, i) {
  const el = $('#original'),
    page = d.pages[i];
  const text = `<div class="extracted">${page.lines.map((t) => `<div>${h(t)}</div>`).join('') || 'No text on this page.'}</div>`;
  if (d.pdf) {
    el.innerHTML = '<p>Loading page…</p>';
    try {
      if (!doc) doc = openPDF(new Uint8Array(await d.pdf.arrayBuffer()));
      const canvas = document.createElement('canvas');
      await renderPDF(await doc, i + 1, canvas);
      if (!el.isConnected) return;
      el.innerHTML = `<details><summary>View text</summary>${text}</details>`;
      el.prepend(canvas);
    } catch {
      el.innerHTML = text;
    }
  } else {
    el.innerHTML = text;
    if (page.photo) {
      const img = new Image(),
        url = URL.createObjectURL(page.photo);
      urls.push(url);
      img.alt = 'Reviewed notebook page ' + (i + 1);
      img.src = url;
      el.append(img);
    }
    for (const key of page.figures || []) {
      const img = new Image(),
        url = URL.createObjectURL(d.media[key]);
      urls.push(url);
      img.alt = 'Figure from slide ' + (i + 1);
      img.src = url;
      el.append(img);
    }
  }
}
function mapView() {
  if (deck.studyOnly) return read(p.cursor);
  const n = deck.lessons.length,
    complete = p.read.length === n;
  main.innerHTML = `<div class="narrow">${parentLink()}
    <div class="quest-title"><div class="tiny">Quest map</div><h1>${h(deck.title)}</h1></div>
    <div class="trail">
    <a class="gate box ${!complete ? 'next' : ''}" href="#study/${deck.id}">${sprite(0, 66)}<div class="grow"><span class="tiny">Study first</span><h3>${complete ? 'Review your material' : 'Study your material'}</h3><span class="small quiet">${p.read.length} of ${n} read</span></div>${ic(complete ? 'CheckCircle2' : 'ArrowRight', 23)}</a>
    ${stages
      .map((stage, i) => {
        const open = canPlay(p, n, i),
          done = i < p.unlocked;
        return `<a ${open ? 'href="#battle/' + deck.id + '/' + i + '"' : 'aria-disabled="true"'} class="gate box ${open ? (done ? 'won' : 'next') : 'locked'} ${i === 3 ? 'dragon' : ''}">${sprite(stage.sprite, 66)}<div class="grow"><div class="tiny">${i === 3 ? 'Boss battle' : 'Level ' + (i + 1)} · ${stage.xp} XP</div><h3>${stage.name}</h3><span class="small quiet">${done ? 'Best score ' + p.best[i] + '% · Replay' : stage.kind}</span></div>${ic(!open ? 'LockKeyhole' : done ? 'CheckCircle2' : 'Swords', 22)}</a>`;
      })
      .join('')}</div>
    ${!complete ? '<p class="quiet small">Mark each section as read to unlock the first level.</p>' : ''}</div>`;
}
function progress() {
  const list = records(),
    total = list.reduce((n, [, s]) => n + s.total, 0),
    correct = list.reduce((n, [, s]) => n + s.correct, 0);
  main.innerHTML = `${crumb('Library')}<div class="titleline">${sprite(5, 75)}<div><h1>My progress</h1><p class="quiet">Level ${Math.floor(xp() / 100) + 1} · ${100 - (xp() % 100)} XP to level up</p></div></div>
  <div class="stats">${[
    [xp(), 'Total XP'],
    [list.filter(([, s]) => s.unlocked === 4).length, 'Bosses beaten'],
    [total ? Math.round((correct / total) * 100) + '%' : '—', 'Accuracy'],
  ]
    .map(([v, t]) => `<div class="box"><strong>${v}</strong>${t}</div>`)
    .join('')}</div>
  <h2>Recent quests</h2>${list.length ? `<div class="list">${list.map(([id]) => deckRow(find(id))).join('')}</div>` : `<div class="empty box">${sprite(1, 74)}<h3>No quests started yet</h3><a class="btn primary" href="#home">Explore the library</a></div>`}`;
}

function startBattle(stage) {
  if (!canPlay(p, deck.lessons.length, stage)) {
    say('Finish studying or clear the previous level first.');
    return mapView();
  }
  bank = questionBank(deck.lessons);
  fight = beginFight(bank, p, deck.lessons.length, stage, Math.floor(Math.random() * 2 ** 32));
  if (!fight) {
    say('Add more study text to generate a battle.');
    return mapView();
  }
  saveProgress();
  pieces = [];
  battle();
}
function battle() {
  const f = fight,
    s = stages[f.stage],
    q = f.queue[0],
    feedback = f.feedback;
  if ((f.won && !feedback) || (f.lost && !feedback)) return result();
  const lesson = deck.lessons[q.lesson];
  const tileGame = q.kind === 'spell' || q.kind === 'order',
    order = q.kind === 'order';
  const label = q.recovery
    ? 'Second chance'
    : order
      ? 'Sentence puzzle'
      : q.kind === 'spell'
        ? 'Word forge'
        : q.kind === 'case'
          ? 'Boss scenario'
          : q.kind === 'link' || q.kind === 'apply'
            ? 'Connect the ideas'
            : 'Choose an answer';
  const answer = joinTiles(q, pieces);
  const choice = (o, i) =>
    `<button data-do="answer" data-i="${i}" class="option"><b>${'ABCDE'[i]}</b><span>${h(o)}</span></button>`;
  main.innerHTML = `<div class="arena"><div class="between bread">${crumb('Leave battle', 'map/' + deck.id)}<span class="tiny">${f.stage === 3 ? 'Final boss · ' + s.foe : 'Level ' + (f.stage + 1) + ' · ' + s.name}</span>${motionButton()}</div>
    ${field(f, s)}
    <section class="box challenge"><div class="between"><span class="tiny">${label}</span><span class="small quiet">${f.done} / ${f.total} cleared</span></div>
      <h2>${h(q.q)}</h2>${q.clue ? `<div class="clue">${h(q.clue)}</div>` : ''}
      ${
        feedback
          ? `<div class="feedback ${feedback.right ? 'ok' : 'wrong'}" role="status">
          <strong>${feedback.right ? 'Correct! −1 enemy HP' : f.lost ? 'Last heart lost' : 'One heart lost'}</strong>
          ${!feedback.right ? `<p class="guess">You chose <b>${h(feedback.guess)}</b></p>` : ''}
          <p>Answer · <b>${h(q.answer)}</b></p>${q.glossary && q.explain === q.clue ? '' : `<p>${h(q.explain || q.why)}</p>`}
          ${!feedback.right && !f.lost ? '<p class="small">You’ll try a different challenge on this topic before the round ends.</p>' : ''}
          <div class="actions tutor-review"><button class="link" data-do="reference">${ic('BookOpen', 16)} Review ${h(refText(deck, lesson))}</button>
            <button class="link" data-do="tutor" aria-haspopup="dialog">${ic('Sparkles', 16)} Ask AI Tutor</button></div></div>
          <button id="continue" class="btn primary full" data-do="advance">${f.won || f.lost ? 'See results' : 'Next challenge'} ${ic('ArrowRight')}</button>`
          : tileGame
            ? `<div class="spell ${order ? 'sequence' : ''}">
          <div class="slots" aria-live="polite">${h(answer) || (order ? 'Choose the phrases in order' : 'Choose the tiles in order')}</div>
          <div class="tiles">${q.options.map((o, i) => `<button class="tile" data-do="piece" data-i="${i}" ${pieces.includes(i) ? 'disabled' : ''}>${h(o)}</button>`).join('')}</div>
          <div class="actions center"><button class="btn" data-do="undo" ${pieces.length ? '' : 'disabled'}>Undo</button>
          <button class="btn primary" data-do="confirm" ${pieces.length === q.options.length ? '' : 'disabled'}>${order ? 'Check order' : 'Check word'}</button></div></div>`
            : `<div class="options">${q.options.map(choice).join('')}</div>`
      }
    </section></div>`;
  if (feedback) $('#continue').focus({ preventScroll: true });
}
function refreshTiles(q) {
  const buttons = all('.spell .tile');
  for (const [i, b] of buttons.entries()) b.disabled = pieces.includes(i);
  $('.slots').textContent =
    joinTiles(q, pieces) ||
    (q.kind === 'order' ? 'Choose the phrases in order' : 'Choose the tiles in order');
  const confirm = $('[data-do="confirm"]');
  $('[data-do="undo"]').disabled = !pieces.length;
  confirm.disabled = pieces.length !== q.options.length;
  if (!confirm.disabled) confirm.focus({ preventScroll: true });
}
function answer(guess) {
  if (fight.feedback) return;
  answerFight(fight, p, guess);
  saveProgress();
  header();
  battle();
  // Keep both fighters in view while the spell travels. The continue
  // button stays available immediately, including with motion switched off.
  const box = $('.field')?.getBoundingClientRect();
  if (box && (box.top < 0 || box.bottom > innerHeight))
    $('.field').scrollIntoView({ block: 'start', behavior: 'instant' });
}
function result() {
  const f = fight,
    final = f.stage === 3,
    win = f.won;
  // Reloading a completed battle returns to its map instead of starting a new attempt.
  if (location.hash.startsWith('#battle/')) history.replaceState(null, '', '#result/' + deck.id);
  const missed = Array.from(new Set(f.log.filter((q) => !q.right).map((q) => q.lesson)));
  const level = Math.floor(xp() / 100) + 1,
    rankUp = level > Math.floor((xp() - f.gained) / 100) + 1;
  main.innerHTML = `<section class="box narrow result">${sprite(win ? 5 : stages[f.stage].sprite, 125)}
  <div class="tiny">${h(deck.title)}</div>
  <h1>${win ? (final ? 'Boss defeated!' : 'Level cleared!') : 'Time for a rematch'}</h1>
  ${rankUp ? `<div class="level-up">${ic('Crown', 19)} Level up! You reached player level ${level}.</div>` : ''}
  <p>${f.correct} of ${f.log.length} answers correct${f.gained ? ' · +' + f.gained + ' XP' : ''}</p>
  <p class="quiet">${win ? (final ? 'You cleared every challenge in this run. Try explaining the key ideas without looking.' : 'The next battle is unlocked.') : 'You ran out of hearts. Review the tricky parts and try again with three fresh hearts.'}</p>
  ${missed.length ? `<h3>Worth a second look</h3><div class="list">${missed.map((j) => `<a class="deckrow" href="#study/${deck.id}/${j}"><span class="grow">${h(deck.lessons[j].title)}</span>${ic('ChevronRight')}</a>`).join('')}</div>` : ''}
  <div class="actions center"><a class="btn" href="#map/${deck.id}">Quest map</a>
    ${!win ? `<button class="btn primary" data-do="retry">${ic('RotateCcw')} Try again</button>` : `<a class="btn primary" href="#${final ? 'home' : 'battle/' + deck.id + '/' + (f.stage + 1)}">${final ? 'Back to library' : f.stage === 2 ? 'Face the boss' : 'Next level'} ${ic('ArrowRight')}</a>`}</div></section>`;
}
function help() {
  pop(
    'How to play',
    `<div class="modal-body"><p><strong>1. Read.</strong> Upload a deck, open a course or review a photo in Notebook. Use Explain it my way for class notes in the order you wrote them. Study the key ideas and mark every section as read.</p><p><strong>2. Battle.</strong> Each correct answer takes one point from the opponent. A mistake costs a heart. Read the explanation and try a different challenge on that topic. The motion button switches off attacks.</p><p><strong>3. Level up.</strong> Beat three opponents to unlock the dragon. Each first victory earns XP. Every 100 XP raises your player level.</p><p><strong>Optional AI Tutor.</strong> Open AI Tutor to check your device and choose whether to download Qwen3. Open a lesson to ask questions. You can pause, switch it off or remove the download in its settings.</p><p>Your progress and uploaded material stay in this browser. Clearing its site data removes them. Keep your original files.</p><p class="small quiet">SlideQuest works offline. For uploads, it uses the words and definitions it can read. Review formulas, scans and automatic questions against your original.</p><p><button class="link" data-do="credits">Third-party notices</button></p><button class="btn primary full" data-do="close">Got it</button></div>`,
  );
}
function go(to) {
  if (location.hash === '#' + to) render();
  else location.hash = to;
}
function release() {
  urls.forEach((u) => URL.revokeObjectURL(u));
  urls = [];
}
async function render() {
  const epoch = ++turn;
  release();
  close();
  fight = null;
  if (!location.hash || !location.hash.startsWith('#labs/')) back = '';
  const [name, id, idx, mode] = location.hash.slice(1).split('/');
  view = name || 'home';
  header();
  window.scrollTo(0, 0);
  try {
    if (deck && deck.id !== id) {
      if (doc) doc.then((x) => x.destroy()).catch(() => {});
      doc = null;
      deck = null;
    }
    if (view === 'home') return home();
    if (view === 'course') return course(courses.find((c) => c.id === id));
    if (view === 'notebook') return notebookHome(main, deckRow);
    if (view === 'progress') return progress();
    if (view === 'labs') return labs(id);
    if (!find(id)) return home();
    const current = deck || library.find((d) => d.id === id) || (await getFile(id));
    if (epoch !== turn) return;
    if (!current) {
      say('This deck is no longer stored here. Import it again.');
      return home();
    }
    deck = current;
    // Older imports may lack support text and the new stage allocation.
    if (deck.personal && !isNote(deck) && !deck.lessons[0]?.support) {
      deck.lessons = makeLessons(deck.pages);
      deck.studyOnly = !playableBank(questionBank(deck.lessons));
    }
    p = state.progress[id] || freshProgress();
    if (view === 'study' || deck.studyOnly)
      return read(idx === undefined ? undefined : Number(idx), mode === 'notes' || isNote(deck));
    if (view === 'battle') return startBattle(Number(idx));
    return mapView();
  } catch (err) {
    console.error(err);
    say('Could not open this view. Try returning to the library.');
    home();
  }
}
document.addEventListener('click', async (event) => {
  const el = event.target.closest('[data-do]');
  if (!el || el.disabled) return;
  const a = el.dataset.do,
    i = Number(el.dataset.i);
  if (a === 'close') return close();
  if (a === 'tutor') {
    const review = $('.feedback') && fight?.feedback;
    const canAsk = !!(deck && ($('.sheet') || review));
    return openTutor(
      canAsk
        ? () => {
            const practice = new Set([...(p.practice || []), ...(p.missed || [])]);
            const topics = practice.size
              ? [
                  ...new Set(
                    questionBank(deck.lessons)
                      .filter((q) => practice.has(q.uid))
                      .map((q) => q.lesson),
                  ),
                ]
              : [];
            return lessonContext(deck, review ? review.question.lesson : lessonIndex, {
              linked: visibleGuide(),
              feedback: review,
              practice: topics,
            });
          }
        : null,
      !!$('.challenge'),
    );
  }
  if (a === 'upload') return openNew();
  if (a === 'new-note' || a === 'sample-note') return editBook(null, 0, null, a === 'sample-note');
  if (a === 'edit-note' && isNote(deck)) return editBook(deck, lessonIndex);
  if (a === 'download-notes' && isNote(deck)) {
    const text = deck.pages.map((pg) => pg.lines.join('\n')).join('\n---\n') + '\n';
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
    link.download = deck.title.replace(/[\\/:*?"<>|]/g, '-').slice(0, 100) + '.txt';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 20000);
    return;
  }
  if (a === 'edit-linked') {
    try {
      const n = await getFile(el.dataset.id);
      if (n) return editBook(n, i, n.origin);
    } catch {}
    return say('Could not open those notes.');
  }
  if (a === 'standard') return standardView();
  if (a === 'my-way' && (isNote(deck) || linkedNotes(deck.id, lessonIndex).length))
    return showGuide(deck, lessonIndex);
  if (a === 'my-way' || a === 'link-note') return linkNote();
  if (a === 'write-linked') return editBook(null, 0, originHere());
  if (a === 'attach-existing') {
    try {
      const note = await getFile(el.dataset.id);
      if (!note) return say('Could not find that notebook.');
      note.origin = originHere();
      const ok = await storeFile(note);
      close();
      showLinked(note, 0);
      if (!ok) say('Storage unavailable. Your changes are temporary.');
    } catch {
      say('Could not link that notebook.');
    }
    return;
  }
  if (a === 'theme') {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    save();
    return header();
  }
  if (a === 'help') return help();
  if (a === 'credits')
    return pop(
      'Third-party notices',
      '<div class="modal-body"><pre class="notices">' + h($('#attributions').textContent) + '</pre></div>',
      'reader',
    );
  if (a === 'recall') return recall();
  if (a === 'source') return sourceReader(deck, deck.lessons[lessonIndex]);
  if (a === 'read') {
    learn(p, lessonIndex, deck.lessons.length);
    saveProgress();
    return go(
      p.read.length === deck.lessons.length
        ? deck.studyOnly
          ? isNote(deck)
            ? 'notebook'
            : 'home'
          : 'map/' + deck.id
        : 'study/' + deck.id + '/' + p.cursor,
    );
  }
  if (a === 'prev') return go('study/' + deck.id + '/' + (lessonIndex - 1));
  if (a === 'lab') {
    back = 'study/' + deck.id + '/' + lessonIndex;
    return go('labs/' + el.dataset.id);
  }
  if (a === 'remove')
    return pop(
      isNote(deck) ? 'Remove this notebook?' : 'Remove this deck?',
      `<div class="modal-body"><p>This removes ${h(deck.title)} and its progress from this browser. ${isNote(deck) ? 'This also removes the saved photos and text.' : 'Your original file stays where it is.'}</p><div class="actions"><button class="btn" data-do="close">Cancel</button><button class="btn danger" data-do="confirm-remove">Remove ${isNote(deck) ? 'notebook' : 'deck'}</button></div></div>`,
    );
  if (a === 'confirm-remove') {
    try {
      await removeFile(deck.id);
      close();
      go(isNote(deck) ? 'notebook' : 'home');
    } catch {
      say('Unable to remove the saved deck.');
    }
    return;
  }
  if (fight) {
    const q = fight.queue[0];
    if (a === 'answer') return answer(q.options[i]);
    if (a === 'piece' && !pieces.includes(i)) {
      pieces.push(i);
      refreshTiles(q);
      const remaining = all('.spell .tile:enabled');
      if (remaining.length)
        (remaining.find((b) => Number(b.dataset.i) > i) || remaining[0]).focus({ preventScroll: true });
      return;
    }
    if (a === 'undo') {
      const undone = pieces.pop();
      refreshTiles(q);
      all('.spell .tile')[undone]?.focus({ preventScroll: true });
      return;
    }
    if (a === 'confirm' && pieces.length === q.options.length) return answer(joinTiles(q, pieces));
    if (a === 'motion') {
      state.motion = !motion();
      save();
      const fieldEl = $('.field');
      fieldEl.classList.remove('hit', 'hurt');
      fieldEl.classList.toggle('still', !motion());
      fieldEl.classList.toggle('animated', motion());
      el.outerHTML = motionButton();
      $('[data-do="motion"]').focus({ preventScroll: true });
      return;
    }
    if (a === 'advance') {
      advanceFight(fight);
      pieces = [];
      battle();
      window.scrollTo(0, 0);
      return;
    }
    if (a === 'retry') return go('battle/' + deck.id + '/' + fight.stage);
    if (a === 'reference') {
      const l = deck.lessons[q.lesson];
      pop(
        l.title,
        `<div class="modal-body battle-review"><div class="tiny">${h(refText(deck, l))}</div>
          <p class="review-answer">${h(q.explain || q.why)}</p>
          ${teachingHTML(l, deck.personal)}
          ${deck.pages ? `<details class="source" open><summary>Reviewed text</summary>${deck.pages[q.lesson].lines.map((line) => `<p>${h(line)}</p>`).join('')}</details>` : ''}
          <button class="btn primary full" data-do="close">Back to battle</button></div>`,
        'reader',
      );
      return;
    }
  }
  uploadAction(a);
});
window.addEventListener('hashchange', render);
window.addEventListener('dragover', (e) => e.preventDefault());
window.addEventListener('drop', (e) => e.preventDefault());
render();

function labs(id) {
  const label = back ? 'Back to lesson' : 'Library';
  main.innerHTML = `<div class="narrow">${crumb(label, back || 'home')}<h1>Practice labs</h1>
    <div class="switcher"><a href="#labs/queue" class="${id !== 'bits' ? 'chosen' : ''}">QueueLab</a><a href="#labs/bits" class="${id === 'bits' ? 'chosen' : ''}">Bit Lab</a></div><section id="lab" class="box sheet"></section></div>`;
  const panel = $('#lab');
  if (id === 'bits') {
    let value = 70;
    function bits() {
      panel.innerHTML = `<div class="tiny">8-bit number lab</div><h2>Build a byte</h2><p>Switch the bits on or off to change the number.</p><div class="tiles bitrow">${[128, 64, 32, 16, 8, 4, 2, 1].map((n) => `<button class="tile" data-bit="${n}" aria-pressed="${Boolean(value & n)}"><small>${n}</small>${value & n ? 1 : 0}</button>`).join('')}</div>
        <p>${[128, 64, 32, 16, 8, 4, 2, 1].filter((x) => x & value).join(' + ') || '0'} = <b>${value}</b></p>
        <div class="idea">Hex · ${value.toString(16).toUpperCase().padStart(2, '0')}<br>Signed · ${value > 127 ? value - 256 : value}<br>ASCII · ${value >= 32 && value < 127 ? (value === 32 ? 'Space' : h(String.fromCharCode(value))) : 'No printable ASCII character'}</div>`;
      for (const btn of all('[data-bit]'))
        btn.onclick = () => {
          value ^= Number(btn.dataset.bit);
          bits();
        };
    }
    bits();
  } else {
    const rows = [
      [
        'Round Robin',
        3,
        [4, 5, 2],
        1,
        'P1 used its 3-second turn. P2 arrived before P3, so P2 now runs.',
        'P1 → P1 → P1',
      ],
      [
        'Shortest remaining time',
        2,
        [6, 4, 2],
        2,
        'P3 only needs two seconds. It interrupts P2, which needs four more.',
        'P1 → P2',
      ],
      ['First come, first served', 2, [5, 5, 2], 0, 'P1 keeps the CPU until it finishes at 7 s.', 'P1 → P1'],
    ];
    let j = 0,
      score = 0;
    function round() {
      const [name, t, m, k, why, path] = rows[j];
      panel.innerHTML = `<div class="tiny">QueueLab · Round ${j + 1}/3</div><h2>${name}</h2>
        <p>P1, P2 and P3 arrive at 0, 1 and 2 seconds. They need 7, 5 and 2 seconds respectively.${j === 0 ? ' Each turn lasts up to 3 seconds.' : ''}</p>
        <div class="idea">${path} → ?</div><h3>Who gets the CPU at ${t} s?</h3>
        <div class="options">${m.map((x, i) => `<button class="option" data-process="${i}"><b>P${i + 1}</b> ${x} s left</button>`).join('')}</div><div id="why"></div>`;
      const btns = all('[data-process]');
      btns.forEach(
        (button, i) =>
          (button.onclick = () => {
            const ok = i === k;
            if (ok) score++;
            btns.forEach((el) => (el.disabled = true));
            btns[k].classList.add('good');
            if (!ok) button.classList.add('bad');
            $('#why').innerHTML =
              `<p>${ok ? 'Correct! ' : 'Try this rule. '}${why}</p><button id="another" class="btn primary">${j === 2 ? 'Score ' + score + '/3 · Play again' : 'Next round'}</button>`;
            $('#another').onclick = () => {
              j = (j + 1) % 3;
              if (!j) score = 0;
              round();
            };
          }),
      );
    }
    round();
  }
}
