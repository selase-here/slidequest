import test from 'node:test';
import assert from 'node:assert/strict';
import { classGuide, notebookDeck, refreshReading, connectLesson } from '../src/teaching.js';
import {
  questionBank,
  stageQuestions,
  beginFight,
  answerFight,
  advanceFight,
  freshProgress,
  learn,
  earned,
  joinTiles,
  promptKey,
  playableBank,
  textPages,
  makeLessons,
  canPlay,
  norm,
} from '../src/engine.js';

const sample = [
  'Round Robin',
  'One task runs at a time.',
  'Each turn is called a quantum.',
  'Example: a job needs 7 seconds.',
  'After 3 seconds it has 4 left.',
  'Now the next job gets a turn.',
];
const draft = (...pages) =>
  notebookDeck({ id: 'n-example', title: 'Class notes', pages: pages.map((lines) => ({ lines })) });
test('Class mode keeps the reviewed order and checks arithmetic against the written result', () => {
  const guide = classGuide(sample, sample[0]);
  assert.deepEqual(
    guide.map((q) => q.line),
    sample.slice(1),
  );
  assert.match(guide[1].line, /quantum/);
  assert.match(guide[1].hint, /each turn/);
  assert.doesNotMatch(guide[1].hint, /quantum/);
  assert.match(guide[3].hint, /7 − 3 = 4 seconds/);
  const revised = classGuide([...sample.slice(0, 4), 'After 3 seconds it has 9 left.'], sample[0]);
  assert.doesNotMatch(revised.at(-1).hint, /7 − 3/);
  const math = classGuide(
    ['E = mc²', 'V = IR', 'When voltage rises, current increases at fixed resistance.'],
    'Electricity',
  );
  assert.match(math[0].hint, /mc²/);
  assert.match(math[2].hint, /voltage rises/);
});
test('Short notebooks stay readable without leaving an empty encounter', () => {
  const short = draft(['Unit conversion']);
  assert.equal(short.studyOnly, true);
  assert.equal(short.lessons[0].title, 'Unit conversion');
  for (const line of [
    'Clouds melt.',
    'A tree is a connected acyclic graph.',
    'E = mc²',
    'A noun names a place.',
    'Moss is green.',
  ]) {
    const d = draft([line]);
    const bank = questionBank(d.lessons);
    assert.equal(d.studyOnly, !playableBank(bank));
    if (!d.studyOnly) for (let i = 0; i < 4; i++) assert.ok(stageQuestions(bank, i).length);
  }
});
test('A confirmed notebook produces a complete quest using only reviewed evidence', () => {
  const d = draft(sample),
    bank = questionBank(d.lessons),
    p = freshProgress();
  assert.equal(d.studyOnly, false);
  learn(p, 0, 1);
  const seen = new Set();
  for (let i = 0; i < 4; i++) {
    const f = beginFight(bank, p, 1, i, 9481 + i);
    assert.ok(f);
    while (f.queue.length) {
      const q = f.queue[0];
      assert.ok(sample.includes(q.why), q.why);
      assert.ok(!seen.has(promptKey(q)));
      seen.add(promptKey(q));
      assert.equal(answerFight(f, p, q.answer), true);
      advanceFight(f);
    }
    assert.ok(f.won);
  }
  assert.equal(earned(p), 200);
});
test('A notebook edit reopens only affected pages and preserves past XP', () => {
  const page = ['The CPU executes instructions.', 'A byte contains eight bits.'];
  const p = { ...freshProgress(), read: [0, 1], unlocked: 4, cursor: 1, practice: ['old'], missed: ['old'] };
  const before = draft(sample, page),
    after = draft(sample, [page[0], 'A byte is a group of eight bits.']);
  refreshReading(p, before, after);
  assert.deepEqual(p.read, [0]);
  assert.equal(p.cursor, 1);
  assert.deepEqual(p.practice, []);
  assert.equal(earned(p), 200);
  assert.equal(canPlay(p, 2, 3), false);
  learn(p, 1, 2);
  assert.ok(canPlay(p, 2, 3));
  assert.equal(beginFight(questionBank(after.lessons), p, 2, 3, 2).gained, 0);
});
test('Sentence tiles preserve spaces, accents, punctuation and undo order', () => {
  const ls = makeLessons(textPages('La lumière est une forme d’énergie visible.'));
  const bank = questionBank(ls);
  assert.ok(bank.some((q) => q.kind === 'order'));
  for (let seed = 0; seed < 12; seed++) {
    for (const q of [0, 1, 2, 3]
      .flatMap((i) => stageQuestions(bank, i, seed))
      .filter((q) => q.kind === 'order')) {
      const left = [...q.options];
      const indices = q.pieces.map((piece) => {
        const index = left.indexOf(piece);
        left[index] = null;
        return index;
      });
      assert.equal(joinTiles(q, indices), q.answer);
      assert.notEqual(norm(q.options.join(' ')), norm(q.answer));
      assert.ok(q.why.includes(joinTiles(q, indices)));
    }
  }
});

test('The boss changes the numbers and the application question uses the corrected example', () => {
  const corrected = draft([
    ...sample.slice(0, 3),
    'Example: a job needs 9 seconds.',
    'After 3 seconds it has 6 left.',
    sample.at(-1),
  ]);
  const bank = questionBank(corrected.lessons);
  const application = bank.find((q) => q.stage === 2 && q.kind === 'apply');
  const boss = bank.find((q) => q.stage === 3 && q.kind === 'case');
  assert.match(application.q, /9 seconds/);
  assert.equal(application.choices[0], '6 seconds');
  assert.match(boss.q, /12 seconds/);
  assert.equal(boss.choices[0], '9 seconds');
  assert.match(boss.explain, /12 − 3 = 9/);
  const inconsistent = draft([...sample.slice(0, 4), 'After 3 minutes it has 4 left.']);
  assert.ok(!questionBank(inconsistent.lessons).some((q) => q.pin != null));
  assert.ok(!bank.some((q) => /^(?:gets|runs|left|needs)$/.test(q.choices[0])));
});
test('Connections identify exact terms and cite only material from the linked lesson', () => {
  const lesson = {
    intro: 'Round Robin puts unfinished jobs back into the queue.',
    body: [],
    answer: 'Tasks share CPU time.',
    glossary: [{ term: 'quantum', meaning: 'The time allowed for one turn.' }],
  };
  const links = connectLesson(sample, lesson);
  assert.ok(links.some((l) => l.key === 'quantum' && l.text === lesson.glossary[0].meaning));
  assert.ok(links.some((l) => l.text === lesson.intro));
  assert.deepEqual(connectLesson(['A rose grows in the garden.'], lesson), []);
});
