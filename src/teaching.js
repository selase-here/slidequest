import { elapsedExample } from './examples.js';
import { makeLessons, questionBank, playableBank, tidy, definition, norm } from './engine.js';

// Keep the teacher's examples, units, spelling and order. Hints are separate
// from quotations. Never evaluate an expression from an uploaded page.
function hintFor(line, previous) {
  const text = line.replace(/^(?:step\s*)?\d+[.):]\s*/i, '');
  const elapsed = elapsedExample(previous, text);
  if (elapsed)
    return [
      'Check the subtraction',
      `${elapsed.calculation}. Subtract the time already used from the starting time. Add it back to check the result.`,
    ];
  const called = text.match(/^(.{2,75}?)\s+(?:is|are)\s+called\s+(.{2,55}?)[.!]?$/i);
  if (called)
    return [
      'Name the idea',
      `Hide the end of the line and name ${called[1].toLowerCase()}. Then explain what that name describes.`,
    ];
  if (/^(?:example|e\.g\.|for example|suppose|imagine|case|par exemple)\b/i.test(text)) {
    const data = text.match(
      /[-+−]?\d+(?:[.,]\d+)?(?:\s*(?:%|seconds?|minutes?|hours?|days?|[kcmµ]?Ω|mA|kV|volts?|amperes?|joules?|watts?|kg|cm|ms|[AVWs]))?(?!\p{L})/gu,
    );
    return [
      'Work the example',
      data?.length
        ? `Start with ${data.slice(0, 6).join(', ')}. Say what each value measures before using the rule.`
        : 'Identify what you are given. Which part of the rule above does this example illustrate?',
    ];
  }
  const formula = text.match(/^([^=]{1,45})\s*=\s*([^=]{1,100})$/u);
  if (formula)
    return [
      'Read the relationship',
      `Read “${formula[0]}” aloud. Cover the right side and write what equals ${formula[1].trim()}. Keep the signs, powers and units in place.`,
    ];
  const causal = text.match(/^(.{2,130}?)\s+because\s+(.{2,150})$/i);
  if (causal)
    return ['Cause and effect', `The reason is “${causal[2]}”. Use it to explain why “${causal[1]}”.`];
  const conditional = text.match(/^(?:when|if)\s+(.{1,130}?),\s+(.{1,140})$/i);
  if (conditional)
    return [
      'Follow the condition',
      `Start with “${conditional[1]}”. What follows if that condition holds? Check your prediction against the second half of the line.`,
    ];
  const d = definition(text);
  if (d)
    return [
      'Define the term',
      `“${d.term}” is the idea to explain. Cover the rest of the line, define it and give a new example.`,
    ];
  if (/^(?:next|then|finally|after|now|step\s*\d|first|second|last|before|\d+[.)])\b/i.test(line))
    return [
      'Follow the method',
      previous
        ? 'Use the result of the previous step here. What changes at this point?'
        : 'Identify the starting condition before moving on.',
    ];
  return [
    previous ? 'Make the connection' : 'Start here',
    previous
      ? 'How does this add to the previous line? Close your notes and explain the link.'
      : 'Say this in your own words. Which detail would you keep when teaching it to a friend?',
  ];
}

// Only link words that actually occur on both sides. The label identifies
// the source of a matching definition or sentence, never an inferred quote.
export function connectLesson(lines, lesson) {
  if (!lesson) return [];
  const tokens = (s) => norm(s).match(/[\p{L}\p{N}]+/gu) || [];
  const words = new Set(tokens(lines.join(' ')));
  const definitions = (lesson.glossary || lesson.concepts || []).filter(
    (g) => tokens(g.term).length && tokens(g.term).every((t) => words.has(t)),
  );
  const results = definitions.map((g) => ({ key: g.term, text: g.meaning }));
  const pairs = new Map();
  for (const line of lines) {
    const tokensHere = tokens(line);
    for (let i = 1; i < tokensHere.length; i++) {
      const a = tokensHere[i - 1],
        b = tokensHere[i];
      if (
        a.length >= 4 &&
        b.length >= 4 &&
        !/^(?:from|with|that|when|this|then|time|will|have|each|next|into|used|they|same|what|your|using|which|some|only|other|more)$/.test(
          a,
        ) &&
        !/^(?:from|with|that|when|this|then|will|have|each|next|into|used|they|same|what|your|using|which|some|only|other|more)$/.test(
          b,
        )
      ) {
        pairs.set(a + ' ' + b, a + ' ' + b);
      }
    }
  }
  const material = [lesson.intro, ...lesson.body, lesson.answer].filter(Boolean);
  for (const p of material)
    for (const sentence of p.split(/(?<=[.!?])\s+/)) {
      const normalized = ' ' + tokens(sentence).join(' ') + ' ';
      const hit = [...pairs.keys()].find((k) => normalized.includes(' ' + k + ' '));
      if (
        hit &&
        !lines.some((x) => norm(x) === norm(sentence)) &&
        !results.some((r) => norm(r.key) === hit || norm(r.text) === norm(sentence))
      ) {
        const display = sentence.match(new RegExp(hit.replace(' ', '\\s+'), 'iu'))?.[0] || hit;
        results.push({ key: display, text: sentence });
        pairs.delete(hit);
      }
      if (results.length >= 3) return results.slice(0, 3);
    }
  return results.slice(0, 3);
}

export function classGuide(lines, title) {
  const clean = lines.map(tidy).filter(Boolean);
  if (clean.length > 1 && norm(clean[0]) === norm(title)) clean.shift();
  return clean.map((line, i) => {
    const [label, hint] = hintFor(line, clean[i - 1]);
    return { line, label, hint };
  });
}

export function notebookDeck({ id, title, origin, pages }) {
  const lessons = makeLessons(pages);
  for (const [i, l] of lessons.entries()) {
    const lines = pages[i].lines;
    if (!l.answer) {
      l.title = (lines[0] || 'Note ' + (i + 1)).slice(0, 85);
      l.prompt =
        'You can study this page now. Add complete sentences or definitions to make more practice questions.';
    }
    if (l.prompt)
      l.prompt = l.prompt.replaceAll('the slide', 'your page').replaceAll('this slide', 'this page');
    if (l.cue) l.cue = l.cue.replaceAll('this slide', 'this page');
    l.questions.forEach((q) => (q.q = q.q.replace('the slide', 'your notes')));
  }
  return {
    id,
    title,
    origin,
    pages,
    lessons,
    format: 'notebook',
    personal: true,
    label: 'Notebook',
    count: lessons.length,
    studyOnly: !playableBank(questionBank(lessons)),
  };
}

// Recheck changed pages, preserving previously earned XP and best scores.
export function refreshReading(progress, before, after) {
  if (!progress) return;
  const changed = after.pages.map(
    (page, i) => JSON.stringify(page.lines) !== JSON.stringify(before.pages[i]?.lines),
  );
  if (!changed.some(Boolean) && before.pages.length === after.pages.length) return;
  progress.read = progress.read.filter((i) => i < after.pages.length && !changed[i]);
  progress.cursor = changed.indexOf(true) >= 0 ? changed.indexOf(true) : 0;
  progress.missed = [];
  progress.practice = [];
  progress.recent = [];
  progress.corrections = [];
}
