import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  norm,
  promptKey,
  playableBank,
  joinTiles,
  questionBank,
  makeLessons,
  stageQuestions,
  learn,
  canPlay,
  earned,
  stages,
  textPages,
  freshProgress,
  beginFight,
  advanceFight,
  answerFight,
} from '../src/engine.js';

const courses = readdirSync('content').map((name) =>
  JSON.parse(readFileSync(resolve('content', name), 'utf8')),
);
const decks = courses.flatMap((c) => c.decks);
const lessons = decks.flatMap((d) => d.lessons);
const unique = (values) => new Set(values).size === values.length;
const sample =
  'Planets\nMercury is the smallest planet in the solar system.\n---\nMars is a rocky world often called the red planet.\n---\nSaturn is a planet with prominent rings of rock and ice.';
test('Every source has a distinct quest and valid, location-specific teaching material', () => {
  assert.equal(courses.length, 8);
  assert.equal(decks.length, 47);
  assert.equal(
    decks.reduce((sum, d) => sum + d.count, 0),
    1871,
  );
  assert.ok(unique(decks.map((d) => d.id)));
  assert.ok(unique(lessons.map((l) => l.id)));
  assert.equal(lessons.length, 119);
  assert.equal(lessons.flatMap((l) => l.questions).length, 244);
  assert.equal(lessons.flatMap((l) => l.glossary).length, 244);
  assert.ok(unique(lessons.flatMap((l) => [...l.questions, l.finale].map((q) => norm(q.q)))));
  for (const c of courses)
    for (const d of c.decks) {
      assert.equal(d.course, c.id);
      assert.ok(d.lessons.length >= 1);
      assert.match(d.id, /^[a-z]+-\d+$/);
      for (const l of d.lessons) {
        const [a, b] = l.range;
        assert.ok(a >= 1 && b >= a && b <= d.count, d.id + ' ' + l.id);
        assert.ok(l.cue && l.answer && l.body.length && l.example && l.steps.length >= 2, l.id);
        assert.ok(l.intro.length > 40 && l.finale, l.id);
        const n = d.lessons.length === 1 ? 4 : 2;
        assert.equal(l.questions.length, n, l.id);
        assert.equal(l.glossary.length, n, l.id);
        for (const { term, meaning } of l.glossary) assert.ok(term && meaning.length >= 8, l.id);
        for (const q of [...l.questions, l.finale]) {
          assert.equal(q.choices.length, 3, l.id);
          assert.ok(q.choices.every((s) => s.trim()));
          assert.ok(unique(q.choices.map(norm)), l.id);
          assert.ok(q.why?.length >= 10 && q.q.length >= 8, l.id);
        }
      }
    }
});
test('Every authored stage is playable and awards points once only', () => {
  for (const d of decks) {
    const bank = questionBank(d.lessons);
    assert.ok(playableBank(bank));
    assert.ok(unique(bank.map(promptKey)), d.id);
    assert.ok(unique(bank.map((q) => q.uid)), d.id);
    const shown = new Set();
    const n = d.lessons.length,
      p = freshProgress();
    assert.ok(!canPlay(p, n, 0));
    assert.equal(beginFight(bank, p, n, 3, 1), null);
    for (let i = 0; i < n; i++) {
      learn(p, i, n);
      learn(p, i, n);
    }
    assert.equal(p.read.length, n);
    for (let stage = 0; stage < 4; stage++) {
      assert.ok(canPlay(p, n, stage));
      assert.ok(!canPlay(p, n, stage + 1));
      const f = beginFight(bank, p, n, stage, 1);
      assert.ok(f.total >= 2, d.id);
      while (!f.won && !f.lost) {
        const q = f.queue[0];
        assert.ok(d.lessons[q.lesson]);
        assert.ok(q.why);
        assert.ok(!shown.has(promptKey(q)), d.id);
        shown.add(promptKey(q));
        assert.equal(q.stage, stage);
        if (stage === 0) assert.equal(q.kind, 'recall');
        if (stage === 1) assert.equal(q.kind, 'spell');
        if (stage === 2) assert.equal(q.kind, 'apply');
        if (stage === 3) assert.ok(q.kind === 'case' || q.kind === 'spell');
        if (q.kind === 'spell') {
          assert.ok(
            d.lessons[q.lesson].glossary.some((t) => t.term === q.answer && t.meaning === q.clue),
            q.uid,
          );
          assert.notEqual(norm(q.options.join('')), norm(q.answer));
          assert.equal([...q.options.join('')].sort().join(''), [...q.answer].sort().join(''));
        } else {
          assert.ok(q.options.length >= 2);
          assert.ok(q.options.includes(q.answer));
          assert.ok(unique(q.options.map(norm)));
        }
        assert.equal(answerFight(f, p, q.answer), true);
        assert.equal(answerFight(f, p, q.answer), false);
        advanceFight(f);
      }
      assert.equal(p.best[stage], 100);
      assert.equal(f.gained, stages[stage].xp);
      assert.ok(f.won);
      assert.equal(p.unlocked, stage + 1);
    }
    assert.equal(earned(p), 200);
    const replay = beginFight(bank, p, n, 3, 2);
    while (replay.queue.length) {
      answerFight(replay, p, replay.queue[0].answer);
      advanceFight(replay);
    }
    assert.equal(replay.gained, 0);
    assert.equal(earned(p), 200);
  }
});
test('Unknown topics get source-grounded clues, shuffled tiles and definitions', () => {
  const pages = textPages(sample);
  assert.equal(pages.length, 3);
  const ls = makeLessons(pages),
    bank = questionBank(ls);
  assert.ok(bank.some((q) => q.kind === 'spell'));
  assert.ok(bank.some((q) => q.choices[0] === 'Mars' && q.clue.includes('rocky')));
  for (const q of bank.filter((q) => q.kind !== 'link'))
    assert.ok(norm(pages[q.lesson].lines.join(' ')).includes(norm(q.why)));
  for (let s = 0; s < 4; s++) {
    const qs = stageQuestions(bank, s, 9);
    assert.ok(qs.length >= 2);
    assert.deepEqual(qs, stageQuestions(bank, s, 9));
  }
  assert.equal(questionBank(makeLessons([{ lines: [] }])).length, 0);
});
test('Defeat never unlocks the next level. A different task repairs a missed answer.', () => {
  const ls = makeLessons(textPages(sample)),
    bank = questionBank(ls),
    p = freshProgress();
  ls.forEach((_, i) => learn(p, i, ls.length));
  const f = beginFight(bank, p, ls.length, 0, 1),
    first = f.queue[0].uid;
  for (let i = 0; i < 3; i++) {
    answerFight(f, p, 'wrong');
    advanceFight(f);
    if (i === 0) {
      const replacement = f.queue.at(-1);
      assert.notEqual(replacement.uid, first);
      assert.equal(replacement.repairs, first);
      assert.equal(replacement.lesson, f.log[0].lesson);
      assert.notEqual(promptKey(replacement), f.log[0].prompt);
    }
  }
  assert.equal(f.lost, true);
  assert.equal(f.lives, 0);
  assert.equal(earned(p), 0);
  assert.equal(p.unlocked, 0);
  const second = beginFight(bank, p, ls.length, 0, 1);
  assert.equal(second.lives, 3);
  while (second.queue.length) {
    answerFight(second, p, second.queue[0].answer);
    advanceFight(second);
  }
  assert.ok(second.won);
  assert.equal(p.missed.length, 0);
  assert.equal(earned(p), 30);
});
test('No private file references or contact records in the public library', () => {
  const privateData =
    /[\w.-]+@[\w.-]+\.|[a-z]:[\\/]|\\Users\\|(?:\+233|0)\d{9}\b|2[0-9]{9}\b|attendance sheet|student id|\.ppt[xm]|\b[\w-]+\.pdf\b/i;
  for (const d of decks) {
    // notes.pdf is a fictional filename in the file extensions exercise.
    const text = JSON.stringify(d).replaceAll('notes.pdf', '');
    assert.ok(!privateData.test(text), 'Review private data in ' + d.id);
  }
});
test('Course administration stays in the reader and out of the challenges', () => {
  const pages = [
    { lines: ['FACULTY OF COMPUTING AND INFORMATION SYSTEMS', 'Dr Ada Sample', 'Office hours: Thursdays'] },
    { lines: ['Learning objectives', 'Explain two important processes in a leaf.'] },
    { lines: ['A chloroplast is an organelle that captures light energy.'] },
    { lines: ['Stomata are tiny openings in the leaf surface.'] },
    { lines: ['Chlorophyll is a pigment that absorbs light.'] },
    { lines: ['References', 'Smith and Jones, Foundations of Biology, 9th ed.'] },
  ];
  const lessons = makeLessons(pages),
    bank = questionBank(lessons);
  assert.equal(lessons.length, pages.length);
  assert.ok(bank.length >= 6);
  assert.ok(bank.every((q) => [2, 3, 4].includes(q.lesson)));
  assert.ok(bank.some((q) => q.mode === 'apply' && q.clue === 'Chlorophyll'));
  assert.ok(pages[0].lines.includes('Dr Ada Sample'));
  assert.equal(questionBank(makeLessons([{ lines: ['Weekly lecture'] }])).length, 0);
});
test('The boss revisits a repaired mistake and the word tiles start scrambled', () => {
  const ls = makeLessons(textPages(sample)),
    bank = questionBank(ls),
    p = freshProgress();
  ls.forEach((_, i) => learn(p, i, ls.length));
  const f = beginFight(bank, p, ls.length, 0, 42),
    missed = f.queue[0].uid;
  answerFight(f, p, 'wrong');
  advanceFight(f);
  while (f.queue.length) {
    answerFight(f, p, f.queue[0].answer);
    advanceFight(f);
  }
  assert.equal(p.missed.length, 0);
  assert.ok(p.practice.includes(missed));
  for (let stage = 1; stage < 4; stage++) {
    const run = beginFight(bank, p, ls.length, stage, 123 + stage);
    if (stage === 3) {
      assert.ok(run.queue.some((q) => q.lesson === f.log[0].lesson));
      assert.ok(run.queue.every((q) => q.uid !== missed));
    }
    while (run.queue.length) {
      const q = run.queue[0];
      if (q.kind === 'spell') assert.notEqual(norm(q.options.join('')), norm(q.answer));
      answerFight(run, p, q.answer);
      advanceFight(run);
    }
  }
  assert.equal(p.practice.length, 0);
  assert.equal(p.wins, 1);
});
test('A deck can be read out of order without losing unread pages', () => {
  const p = freshProgress();
  learn(p, 2, 3);
  assert.equal(p.cursor, 0);
  learn(p, 0, 3);
  learn(p, 0, 3);
  assert.deepEqual(p.read, [2, 0]);
  assert.equal(p.cursor, 1);
  assert.equal(canPlay(p, 3, 0), false);
  learn(p, 1, 3);
  assert.equal(canPlay(p, 3, 0), true);
  assert.equal(canPlay(p, 3, 1), false);
});
test('Formula cards preserve exponents and use expressions from the notes', () => {
  const notes = 'Energy\nE = mc²\n---\nForce\nF = ma\n---\nVoltage\nV = IR';
  const ls = makeLessons(textPages(notes)),
    bank = questionBank(ls);
  assert.ok(bank.some((q) => q.clue === 'E = ____' && q.choices[0] === 'mc²'));
  assert.ok(bank.some((q) => q.clue === '____ = IR' && q.choices[0] === 'V'));
  for (const q of bank) assert.ok(notes.includes(q.why));
  assert.equal(canPlay({ read: [0], unlocked: 3 }, 1, 1.5), false);
});

test('Across all prepared quests, fresh follow-ups stay with the missed lesson and the boss prioritises it', () => {
  let attempts = 0;
  for (const d of decks) {
    const bank = questionBank(d.lessons),
      p = freshProgress(),
      shown = new Set();
    const n = d.lessons.length;
    d.lessons.forEach((_, i) => learn(p, i, n));
    let priority;
    for (let s = 0; s < 4; s++) {
      const f = beginFight(bank, p, n, s, 100 + s);
      if (s === 3)
        assert.ok(
          f.queue.some((q) => q.lesson === priority && q.kind === 'case'),
          d.id + ' boss topic',
        );
      if (s === 0) priority = f.queue[0].lesson;
      let misses = 0;
      while (f.queue.length) {
        const q = f.queue[0];
        assert.ok(!shown.has(promptKey(q)), d.id + ' duplicate ' + promptKey(q));
        shown.add(promptKey(q));
        attempts++;
        const wrong = misses < 2;
        assert.equal(answerFight(f, p, wrong ? 'Incorrect' : q.answer), !wrong);
        const source = q.uid;
        advanceFight(f);
        if (wrong) {
          misses++;
          assert.equal(f.queue.at(-1).lesson, q.lesson, d.id);
          assert.equal(f.queue.at(-1).repairs, source);
          assert.notEqual(f.queue.at(-1).uid, source);
        }
      }
      assert.equal(f.lives, 1);
      assert.ok(f.won);
    }
    assert.equal(earned(p), 200, d.id);
  }
  assert.ok(attempts > 900);
});

test('Each first-run prompt is unique across stages and shuffle seeds', () => {
  const cases = [...decks.map((d) => d.lessons), makeLessons(textPages(sample))];
  for (const ls of cases) {
    const bank = questionBank(ls);
    for (let seed = 1; seed <= 12; seed++) {
      const prompts = stages.flatMap((_, stage) =>
        stageQuestions(bank, stage, seed * 934 + stage).map(promptKey),
      );
      assert.equal(new Set(prompts).size, prompts.length, ls[0].id);
    }
  }
});
