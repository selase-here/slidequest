import { timePuzzles } from './examples.js';
// All study material is data. Nothing in a file is executed or evaluated.
export const stages = [
  { id: 'trail', name: 'Meadow trail', foe: 'Pip', sprite: 1, kind: 'Choose the answer', xp: 30, count: 4 },
  {
    id: 'tower',
    name: 'Owl tower',
    foe: 'Quill',
    sprite: 2,
    kind: 'Build words and phrases',
    xp: 40,
    count: 4,
  },
  {
    id: 'bridge',
    name: 'Crystal bridge',
    foe: 'Flint',
    sprite: 3,
    kind: 'Test the connection',
    xp: 50,
    count: 4,
  },
  {
    id: 'boss',
    name: 'The final boss',
    foe: 'Vesper',
    sprite: 4,
    kind: 'Mixed challenge',
    xp: 80,
    count: 6,
  },
];
export const tidy = (text) =>
  String(text || '')
    .normalize('NFC')
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f\u200b\ufeff]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
export const norm = (s) =>
  tidy(s)
    .toLowerCase()
    .replace(/[\s.!?,]+$/, '');
const cut = (s, n) => (s.length <= n ? s : s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…');
const distinct = (a) => Array.from(new Map(a.map((x) => [norm(x), x])).values());
export const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
export function random(seed) {
  let t = seed >>> 0;
  return () => {
    t = (Math.imul(t, 1664525) + 1013904223) >>> 0;
    return t / 4294967296;
  };
}
export function shuffle(list, rng = Math.random) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export function textPages(text) {
  const parts = String(text)
    .replace(/\r/g, '')
    .split(/^\s*(?:-{3,}|\*{3,}|={3,}|(?:slide|page) +\d+\s*[:.]?)\s*$|\f/gim);
  const blocks = [];
  for (const part of parts) {
    let block = '';
    for (const line of part.split(/\n/)) {
      if (!line.trim() && block.length > 140) {
        blocks.push(block);
        block = '';
      }
      if (block.length + line.length > 1250 && block) {
        blocks.push(block);
        block = '';
      }
      if (line.length > 1500) {
        for (const s of line.match(/.{1,1200}(?:\s+|$)|.{1,1200}/g) || []) blocks.push(s);
      } else block += line + '\n';
    }
    if (block.trim()) blocks.push(block);
  }
  return blocks.map((s) => ({
    lines: s
      .split('\n')
      .map((x) => tidy(x.replace(/^#+\s*/, '')))
      .filter(Boolean),
  }));
}
const exclude =
  /^(?:copyright\b|all rights reserved|learning (?:objectives|outcomes)\s*$|references\s*$|agenda\s*$|thank you[!. ]*$|questions\??\s*$|(?:page|slide|lecture|week|part|section)?\s*[\d .\/–-]+(?:of \d+)?$|(?:email|contact|lecturer|instructor|telephone|office hours|website)\s*[:.]|https?:\/\/|www\.)|[\w.-]+@[\w.-]+\.\w+|©\s*\d{4}/i;
const common = new Set(
  'about above according across actually after again against all almost along also always another any are around asked back based because been before begin being below between both but called can change check choose class common compare complete correct could course data define definition describe detail did does down each either end enough even every example examples exercise explain fact find first follow following for form from further general get give given good greater group had has have here how however important include includes including into its just know known large last learning lecture less like line made main make many may mean means might more most much must name need never new next note notes now number objective objectives often once one only other our out over own page part point provide question questions rather read same see several should show shown shows single slide slides small some such take than that the their them then there these they thing this those through time topic two under use used uses using usually very want was way well were what when where which while who why will with without would you your yours true false answer today chapter university technology department contd therefore contain required value values result solution process system another anything able already always around becomes called certain depending different easily either enough especially exist extra final finally function furthermore helps higher hence involves making method usually particular possible previously primarily properties remember represent several similar simply smaller someone sometimes specific statement still students stuff taking together towards types understand whether where within before after during part here text there next consider typically'.split(
    ' ',
  ),
);
const termPattern = /[\p{L}\p{N}][\p{L}\p{M}\p{N}]*(?:[-'’][\p{L}\p{M}\p{N}]+)*/gu;
const words = (text) => text.match(termPattern) || [];
const terms = (text) =>
  distinct(
    words(text).filter(
      (w) => !common.has(norm(w)) && (w.length >= 4 || /^[A-Z]{2,}$|^\d{1,6}$/.test(w)) && w.length <= 26,
    ),
  );
const clean = (line) =>
  tidy(line)
    .replace(/^[•·■◼○▪➢→✓❖➤●◆✦►\uf0b7\uf0d8*\s–-]+\s*/u, '')
    .replace(/^[0-9]{1,2}[.)]\s+/, '')
    .trim();
const boilerplate =
  /^(?:(?:faculty|department|school|college|university|ministry) of\b|(?:mr|mrs|dr|prof|professor|presented by|prepared by|compiled by|instructor|lecturer|tutor|author|course code|semester|credit hours|office hours|bibliography|main textbook|textbooks?|recommended reading|end of lecture)\b|[A-Z]{3,6}\s*[\d]{3}\b|b\.?sc\.?\b|(?:lecture|week|part|unit|chapter|section)\s+\d+\s*[·|–:])|(?:\b(?:attendance|syllabus|student id|course outline|office hours|learning outcomes|mini-project|lecturer|ph\.?d|mid-semester|isbn|et al\.|[0-9]+(?:st|nd|rd|th) ed(?:ition)?)\b|(?:https?:\/\/|www\.)\S+|©)/i;
const adminPage =
  /^(?:(?:about (?:the|this) course|course (?:overview|outline|requirements|structure)|learning (?:outcomes|objectives)|references|bibliography|further reading|recommended (?:texts|reading)|exam practice|review questions|acknowledg[e]?ments?|assessment (?:plan|criteria)|before the next lecture|end of lecture|thank you)(?:\b|$))/i;
const significant = (s) => s && !exclude.test(s) && !boilerplate.test(s) && /[\p{L}\p{N}]/u.test(s);
function usableFact(s) {
  if (!significant(s) || s.length > 350 || s.length < 10 || /[?:…]$/.test(s) || !terms(s).length)
    return false;
  if (
    /^(?:by the end\b|you (?:will|should|must)\b|students (?:should|will)\b|(?:activity|exercise|question|slide|answer|example|figure|table|diagram|topic|algorithm)\s*\d+\b|(?:choose|state|list|write|explain|define|outline|discuss|calculate|find|consider|identify|give|draw|show|describe|name)\s|\([a-z]\)\s)/i.test(
      s,
    )
  )
    return false;
  if (
    /\b(?:a|an|the|and|or|of|to|with|for|because|that|in|from|is|are|can|by|as|such|which|on|than)$|[=,+*/→]$/i.test(
      s,
    )
  )
    return false;
  const chunks = words(s);
  if (chunks.length < 3 || chunks.filter((t) => /\p{L}/u.test(t)).length < 2) return false;
  if (/^[^a-z]+$/.test(s) && !/[:=]/.test(s) && /[A-Z]/.test(s)) return false;
  if (
    /\b(?:recommended textbooks?|course textbook|subject outline|contact details|follow the instructions|recommended reading)\b/i.test(
      s,
    )
  )
    return false;
  if (chunks.length < 5 && !definition(s) && !/[.=±÷×→∑√]/.test(s)) return false;
  return true;
}
function sentences(lines) {
  let units = [];
  for (const line of lines) {
    const parts = line.split(
      /(?<=[?!。])\s+|(?<=[a-z]{2}\.)\s+(?=[\p{Lu}\d])|(?<=\.)\s+(?=[A-Z][a-z]{3,})|\s*[•▪●■]\s*/u,
    );
    for (const part of parts) {
      if (part.length > 350) {
        const phrases = part.split(/[,;]\s+/);
        units.push(...phrases.filter((p) => p.length < 351));
      } else units.push(part);
    }
  }
  return distinct(
    units.map(clean).filter((s) => significant(s) && s.length > 9 && s.length <= 350 && words(s).length >= 3),
  );
}
export function definition(line) {
  const hit = line.match(
    /^(.{2,62}?)\s*(?:\s+(?:is defined as|refers to|is known as|stands for|means|is|are|describes?|est|signifie|désigne)\s+|\s+[-–—]\s+|:\s+)(.{3,248})$/iu,
  );
  if (!hit) return null;
  const term = hit[1].replace(/^(?:a|an|the)\s+/i, '').trim(),
    meaning = hit[2].trim();
  if (
    !term ||
    words(term).length > 7 ||
    !terms(term).length ||
    !significant(term) ||
    /^(?:he|she|it|they|we|there|here|this|that|these|what|why|which|when|how|you|where|such|example|note|step|answer|exercise|objective|solution|in|if|as)\b/i.test(
      term,
    )
  )
    return null;
  // Discard sentence prefixes and equation fragments that resemble a term.
  const sentenceStart =
    /^(?:wk|week|problem|case|loop|example|rule|continue|key insight|key mechanism|format|textbooks?|only difference|method|after|before|due to|notice|uses?|because|once|so|hence|therefore|since|each|every|any|then|thus|one|two|three|all|suppose|given|let|either|knowing|another|first|second|third|last|finally|exercises?|apply|find|calculate|includes?|during|with|for|from|by|at|on|to|into|take|and|or|NB)\b/i;
  if (
    sentenceStart.test(term) ||
    /^[\d+(\[=]|\b(?:that|which|cannot|indicate|has|there|it|into|should|can|could|you|would|we|your|if|then|needs?|are|is|am|have)\b|\b(?:and|of|for|by|to|or|in|from|as|with|an?)$|[.=+*<>]|textbook/i.test(
      term,
    )
  )
    return null;
  if (term.includes('(') !== term.includes(')') || words(term).length > 5 || words(meaning).length < 2)
    return null;
  if (
    /^(?:analogy|objectives?|see also|other|next|purpose|history|examples?|summary|key idea|definitions?|also|data sheets?|why|where|advantages?|disadvantages?|answers?|problems?|applications?|hardware context|goals?|types?|features?|characteristics?|benefits?|results?|method|note|therefore|formula|steps?|rules?|risks?)$/i.test(
      term,
    ) ||
    /[,?!:;=]|https?:/i.test(term) ||
    /^(?:not|also|very|often|important|used to|called)\b/i.test(meaning) ||
    meaning.includes('?')
  )
    return null;
  return { term, meaning, quote: line };
}
// Pair only literal expressions found in the material. Never evaluate a formula.
function equation(s) {
  const m = s.match(/^([\p{L}][\p{L}\p{N} ()_₀-₉.]{0,31}?)\s*=\s*([^=;:?<>]{1,64})$/u);
  if (!m || words(m[1]).length > 4 || !/[\p{L}\p{N}]/u.test(m[2])) return null;
  return { left: m[1].trim(), right: m[2].trim(), quote: s };
}
function guide(lines, index) {
  const heading =
    lines.length > 1 &&
    lines[0].length < 98 &&
    !definition(lines[0]) &&
    !equation(lines[0]) &&
    !/[.?!]$/.test(lines[0])
      ? lines[0]
      : '';
  const formulas = lines.map(equation).filter(Boolean).slice(0, 8);
  const sentencesHere = distinct([
    ...sentences(heading ? lines.slice(1) : lines).filter(usableFact),
    ...formulas.map((f) => f.quote),
  ]);
  const defs = sentencesHere.map(definition).filter(Boolean);
  const best = defs[0];
  const first =
    best?.quote ||
    sentencesHere.find((s) => words(s).length >= 5 && s.length <= 270 && !s.endsWith('?')) ||
    sentencesHere[0] ||
    '';
  const title = heading || best?.term || cut(first || lines[0] || '', 76) || 'Slide ' + (index + 1);
  const extracted = terms([title, ...sentencesHere].join(' '));
  const key = best?.term || extracted[0] || title;
  const other = sentencesHere.filter((s) => s !== first);
  const example = other.find((s) =>
    /\b(?:for example|such as|e\.g\.|suppose|imagine|illustration|par exemple|consider)\b/i.test(s),
  );
  const analysis = guideStrategy(first, other, best, key);
  return {
    id: 'page-' + (index + 1),
    title: cut(title, 105),
    range: [index + 1, index + 1],
    source: lines,
    cue: analysis.cue,
    answer: first,
    body: other.filter((s) => s !== example).slice(0, 3),
    example: example || '',
    steps: [],
    prompt: analysis.prompt,
    focus: extracted.slice(0, 5),
    defs,
    formulas,
    facts: distinct([first, ...other].filter(Boolean)),
  };
}
function guideStrategy(first, other, def, key) {
  if (def)
    return {
      cue: 'How would you explain “' + def.term + '” in your own words?',
      prompt:
        'Start with “' +
        def.term +
        '”. Cover its definition, name the idea it belongs to and give one example. Then compare your version with the slide.',
    };
  if (/\b(if|when|because|leads? to|results? in|causes?|therefore|hence|due to)\b/i.test(first))
    return {
      cue: 'What causes the change described here?',
      prompt:
        'Separate the cause from its effect. Say what would change if the starting condition changed, then check your reasoning against the original.',
    };
  if (/[=±÷×→∑√]/.test(first))
    return {
      cue: 'Can you reconstruct the relationship on this slide?',
      prompt:
        'Name each quantity and its units. Substitute a small value, work through the relationship and check your answer in reverse.',
    };
  if (/\b(before|then|step|first|finally|next)\b/i.test(first))
    return {
      cue: 'What happens first, and what follows?',
      prompt:
        'Rebuild the sequence without looking. For each step, say what it needs from the step before it.',
    };
  if (other.length > 1)
    return {
      cue: 'What connects the ideas on this slide?',
      prompt:
        'Find the link between “' +
        cut(key, 42) +
        '” and another detail below. Explain how the two fit together in one sentence.',
    };
  return {
    cue: 'Which detail about “' + cut(key, 42) + '” would you teach a friend?',
    prompt:
      'Explain the main point without looking. Add one example, then compare your wording with the slide.',
  };
}
// Suppress repeated short headers and footers for question generation only.
// They remain visible in the reader, as do pages with no extractable text.
export function makeLessons(pages) {
  const perPage = pages.map((p) => {
    const lines = p.lines.map(clean).filter(Boolean);
    if (lines.slice(0, 2).some((s) => adminPage.test(s))) return [];
    return lines.filter(significant);
  });
  const hist = new Map();
  const skeleton = (s) => norm(s).replace(/\d+$/, '#');
  for (const page of perPage) {
    for (const key of new Set([page[0], page.at(-1)].filter(Boolean).map(skeleton)))
      hist.set(key, (hist.get(key) || 0) + 1);
  }
  const lessons = perPage.map((page, i) => {
    const lines = page.filter(
      (s, j) =>
        !(
          pages.length >= 4 &&
          (j === 0 || j === page.length - 1) &&
          s.length <= 110 &&
          hist.get(skeleton(s)) >= Math.max(3, pages.length * 0.55)
        ),
    );
    const result = guide(lines, i);
    if (!result.answer) {
      result.title = cut(lines[0] || pages[i].lines[0] || 'Slide ' + (i + 1), 85);
      result.prompt = pages[i].lines.length
        ? 'Read the original material. This page is for context and will be skipped in battles.'
        : 'Use the original diagram as a reference. This page has no text to quiz you on.';
      result.cue = '';
      result.focus = [];
    }
    return result;
  });
  const defs = lessons.flatMap((l) => l.defs);
  const formulas = lessons.flatMap((l) => l.formulas);
  const leftCount = new Map(),
    rightCount = new Map();
  for (const f of formulas) {
    leftCount.set(norm(f.left), (leftCount.get(norm(f.left)) || 0) + 1);
    rightCount.set(norm(f.right), (rightCount.get(norm(f.right)) || 0) + 1);
  }
  const pairs = formulas.filter(
    (f) => leftCount.get(norm(f.left)) === 1 && rightCount.get(norm(f.right)) === 1,
  );
  const frequencies = new Map();
  for (const d of defs)
    for (const key of [norm(d.term), norm(d.meaning)]) frequencies.set(key, (frequencies.get(key) || 0) + 1);
  const uniqueDefs = defs.filter(
    (d) => frequencies.get(norm(d.term)) === 1 && frequencies.get(norm(d.meaning)) === 1,
  );
  const grouped = new Set(uniqueDefs);
  const pool = distinct(lessons.flatMap((l) => l.facts.flatMap(terms))).slice(0, 1500);
  for (const [idx, l] of lessons.entries()) {
    const questions = [];
    for (const f of l.formulas) {
      if (!pairs.includes(f) || pairs.length < 2) continue;
      const others = pairs.filter((x) => x !== f).slice(0, 2);
      questions.push({
        q: 'Complete this expression from your notes.',
        clue: f.left + ' = ____',
        choices: [f.right, ...others.map((x) => x.right)],
        why: f.quote,
        mode: 'recall',
        keyConcept: true,
      });
      questions.push({
        q: 'Which quantity does this expression give in your notes?',
        clue: '____ = ' + f.right,
        choices: [f.left, ...others.map((x) => x.left)],
        why: f.quote,
        mode: 'apply',
        keyConcept: true,
      });
    }
    for (const d of l.defs.slice(0, 5)) {
      if (!grouped.has(d) || norm(d.meaning).includes(norm(d.term))) continue;
      const alternatives = [];
      const own = norm(d.term),
        meaning = norm(d.meaning);
      for (let k = 0; k < uniqueDefs.length && alternatives.length < 2; k++) {
        const alternative = uniqueDefs[(idx + k) % uniqueDefs.length],
          t = norm(alternative.term),
          m = norm(alternative.meaning);
        if (t !== own && !meaning.includes(t) && !m.includes(own) && !m.includes(t))
          alternatives.push(alternative);
      }
      if (alternatives.length >= 2) {
        questions.push({
          q: 'Which term matches this description?',
          clue: d.meaning,
          choices: [d.term, ...alternatives.map((x) => x.term)],
          why: d.quote,
          mode: 'recall',
          keyConcept: true,
        });
        questions.push({
          q: 'Which description did the slide give for this term?',
          clue: d.term,
          choices: [d.meaning, ...alternatives.map((x) => x.meaning)],
          why: d.quote,
          mode: 'apply',
          keyConcept: true,
        });
      }
    }
    const gaps = l.facts
      .slice(0, 14)
      .map((fact, i) => gapFor(fact, pool, idx + i, l.title))
      .filter(Boolean);
    l.questions = [...questions, ...gaps].slice(0, 14);
    l.quizText = l.facts.slice(0, 14);
    l.support = distinct([
      ...l.defs.map((d) => d.quote),
      ...l.formulas.map((f) => f.quote),
      ...l.quizText,
    ]).filter((s) => s !== l.answer && !l.body.includes(s) && s !== l.example);
    l.concepts = l.defs.slice(0, 4).map((d) => ({ term: d.term, meaning: d.meaning }));
    l.relations = l.formulas.slice(0, 4).map((f) => ({ left: f.left, right: f.right }));
    delete l.formulas;
    delete l.defs;
    delete l.facts;
  }
  return lessons;
}
function numberedTerm(t) {
  return /^\d+$/.test(t);
}
function priority(t, title) {
  return (
    (norm(title).split(/\s+/).includes(norm(t)) ? 10 : 0) +
    (/^[A-Z]{2,}$/.test(t) ? 5 : 0) +
    Math.min(10, t.length)
  );
}
const quoteRegex = (s) => s.replace(/[.*+?^$()|[\]\\]/g, '\\$&');
export function gapFor(fact, pool, offset = 0, title = '') {
  const candidates = terms(fact).filter(
    (t) =>
      !numberedTerm(t) &&
      t.length <= 20 &&
      !/['’]/.test(t) &&
      !/^(?:gets?|gives?|needs?|runs?|becomes?|remains?|makes?|takes?|seems?|shown|says|left|right|having|being|doing|become|going|found|look|want|coming|amount|following|shown|something|called)$/iu.test(
        t,
      ) &&
      !(/^(?:seconds?|minutes?|hours?|days?)$/i.test(t) && /\d/.test(fact)),
  );
  candidates.sort((a, b) => priority(b, title) - priority(a, title));
  if (!candidates.length || words(fact).length < 3 || fact.length > 350) return null;
  const target = candidates[offset % Math.min(3, candidates.length)];
  const re = new RegExp('(?<![\\p{L}\\p{N}])' + quoteRegex(target) + '(?![\\p{L}\\p{N}])', 'giu');
  const clue = fact.replace(re, '____');
  if (clue === fact || words(clue).length < 2) return null;
  if (!pool.length) return { q: 'Build the missing word.', clue, choices: [target], why: fact, gap: true };
  const context = norm(fact);
  const alt = pool.filter(
    (t) => !context.includes(norm(t)) && !numberedTerm(t) && t.length <= 24 && !/['’]/.test(t),
  );
  const distance = (t) =>
    Math.abs(t.length - target.length) + (/^[A-Z]+$/.test(t) !== /^[A-Z]+$/.test(target) ? 8 : 0);
  alt.sort((a, b) => distance(a) - distance(b));
  return {
    q: 'Which word completes the original text?',
    clue,
    choices: [target, ...alt.slice(0, 2)],
    why: fact,
    gap: true,
  };
}

function canSpell(s) {
  return /^[\p{L}]{3,18}$/u.test(s) && new Set([...norm(s)]).size > 1;
}
function tilesFor(word, rng) {
  const chars = Array.from(word);
  const n = chars.length < 7 ? 1 : chars.length < 12 ? 2 : 3;
  const tiles = [];
  for (let i = 0; i < chars.length; i += n) tiles.push(chars.slice(i, i + n).join(''));
  let out = shuffle(tiles, rng);
  for (let i = 0; i < 6 && norm(out.join('')) === norm(word); i++) out = shuffle(tiles, rng);
  if (norm(out.join('')) === norm(word)) out = [...chars.slice(1), chars[0]];
  return out;
}
// Sequence cards ask for the wording in the slide. Split into short phrases
// and keep punctuation and word boundaries intact, including French accents.
function phraseParts(line) {
  const words = tidy(line).split(' ');
  const step = Math.ceil(words.length / 5),
    chunks = [];
  for (let i = 0; i < words.length; i += step) chunks.push(words.slice(i, i + step).join(' '));
  return chunks;
}
function orderingCard(source, lesson, id, part = 0) {
  const tokens = tidy(source).split(' ');
  if (tokens.length < 4 || source.length > 260) return null;
  const shown = part % 2 === 0 ? tokens.shift() : tokens.pop();
  const answer = tokens.join(' '),
    pieces = phraseParts(answer);
  if (pieces.length < 2 || new Set(pieces.map(norm)).size < 2) return null;
  return {
    kind: 'order',
    q: 'Rebuild the line from your material.',
    clue: part % 2 === 0 ? shown + ' …' : '… ' + shown,
    choices: [answer],
    why: source,
    uid: id,
    lesson,
    pieces,
  };
}
// Every prompt belongs to one encounter. Choosing the next stage with another
// random seed (including after a page refresh) cannot move a prompt between fights.
export const promptKey = (q) =>
  norm(q.clue || q.q)
    .replace(/[“”"«»]/g, '')
    .replace(/[‐–—]/g, '-');
const usableWord = (w) => canSpell(w) && !common.has(norm(w));
function makeWordCard(term, meaning, l) {
  const seen = new RegExp('(?<![\\p{L}\\p{N}])' + quoteRegex(term) + '(?![\\p{L}\\p{N}])', 'iu');
  const example = [...l.steps, l.intro, ...l.body, l.answer]
    .flatMap((s) => s.split(/(?<=[.!?])\s+/))
    .find((s) => seen.test(s) && norm(s) !== norm(meaning) && s.length <= 230);
  return {
    q: 'Build the term that fits the clue.',
    clue: meaning,
    choices: [term],
    why: term + ' — ' + meaning,
    explain: example || meaning,
    glossary: true,
  };
}

// Reserve a different task for each stage of an uploaded deck. Prefer independent
// facts. Only a short deck needs to use the same fact in more than one exercise.
function assignImported(cards) {
  const primary = [[], [], [], []],
    secondary = [];
  const evidence = new Map();
  for (const card of cards) {
    if (Number.isInteger(card.pin)) {
      card.stage = card.pin;
      primary[card.pin].push(card);
      continue;
    }
    const fact = norm(card.why);
    if (!evidence.has(fact)) evidence.set(fact, []);
    evidence.get(fact).push(card);
  }
  const preference = [
    ['recall', 'apply', 'spell'],
    ['spell', 'recall', 'apply'],
    ['apply', 'recall', 'spell'],
    ['apply', 'spell', 'recall'],
  ];
  const groups = [...evidence.values()];
  const pick = (group, stage) => {
    const wanted = preference[stage];
    const score = (q) =>
      (q.keyConcept ? 1 : 0) +
      (q.kind === 'order' ? (stage === 3 ? 11 : 0) : 3 * (3 - wanted.indexOf(q.kind)));
    group.sort((a, b) => score(b) - score(a));
    const q = group.shift();
    q.stage = stage;
    primary[stage].push(q);
  };
  const stagesByNeed = () =>
    [0, 1, 2, 3].sort((a, b) => primary[a].length / stages[a].count - primary[b].length / stages[b].count);
  // Spread pages over encounters, even when the upload contains several
  // definitions together and a long appendix on the last page.
  for (const group of groups) {
    const order = stagesByNeed();
    const best =
      order.find(
        (i) =>
          primary[i].length === primary[order[0]].length && group.some((q) => q.kind === preference[i][0]),
      ) ?? order[0];
    pick(group, best);
  }
  // A short deck can use distinct tasks on a concept. Leave the rest for
  // a correction, instead of filling the boss with reversed copies.
  for (const group of groups) for (const q of group) secondary.push(q);
  const limit = Math.min(cards.length, Math.max(4, Math.min(12, groups.length * 3)));
  const targets = new Set(primary.flat().map((q) => norm(q.choices[0])));
  let chosen = groups.length;
  while (chosen < limit && secondary.length) {
    const i = stagesByNeed()[0],
      pool = primary[i];
    const score = (q) =>
      (pool.some((x) => x.why === q.why) ? 0 : 12) +
      (q.kind === preference[i][0] ? 5 : 0) +
      (q.keyConcept ? 1 : 0) +
      (i === 3 && q.kind === 'order' ? 6 : 0) +
      (targets.has(norm(q.choices[0])) ? 0 : 20);
    let best = 0;
    for (let j = 1; j < secondary.length; j++) if (score(secondary[j]) > score(secondary[best])) best = j;
    if (primary.every((group) => group.length) && targets.has(norm(secondary[best].choices[0]))) break;
    const q = secondary.splice(best, 1)[0];
    targets.add(norm(q.choices[0]));
    q.stage = i;
    pool.push(q);
    chosen++;
  }
  for (const q of secondary) q.stage = 4;
}

// Shuffle after assigning stages. Imported cards cite an exact source line.
// Checked calculation examples may also apply the demonstrated rule to new values.
export function questionBank(lessons) {
  const bank = [],
    known = new Set(),
    wordsUsed = new Set();
  const authored = lessons.some((l) => l.finale);
  const pool = authored
    ? []
    : distinct(lessons.flatMap((l) => terms([l.answer, ...(l.quizText || [])].join(' ')).slice(0, 32)))
        .filter(
          (t) =>
            !/^(?:gets?|turns?|needs?|runs?|left|right|shown|says|made|doing|become|going|found)$/i.test(t),
        )
        .slice(0, 250);
  for (const [i, l] of lessons.entries()) {
    const push = (q, key, kind, stage) => {
      if (!q || !q.choices?.[0]) return;
      const choices = distinct(q.choices),
        keyText = promptKey(q);
      if (!keyText || known.has(keyText)) return;
      if (kind === 'spell' && (!canSpell(choices[0]) || (authored && wordsUsed.has(norm(choices[0])))))
        return;
      if (kind !== 'spell' && choices.length < 2) return;
      known.add(keyText);
      if (kind === 'spell' && stage !== 4) wordsUsed.add(norm(choices[0]));
      bank.push({ ...q, kind, stage, choices, lesson: i, uid: l.id + '-' + key });
    };
    if (authored) {
      l.questions.forEach((q, j) => push(q, 'q' + j, j % 2 ? 'apply' : 'recall', j % 2 ? 2 : 0));
      l.glossary.forEach(({ term, meaning }, j) =>
        push(makeWordCard(term, meaning, l), 'g' + j, 'spell', j % 2 ? 3 : 1),
      );
      push(l.finale, 'final', 'case', 3);
      // Only use these short, already taught sentences for recovery. They
      // cannot leak a future boss scenario or a post-answer explanation.
      const phrases = distinct(
        [l.intro, l.answer, ...l.body, ...l.steps].flatMap((x) => sentences([x])),
      ).filter((s) => words(s).length >= 5 && s.length < 200 && !s.endsWith('?'));
      for (const [k, fact] of phrases.entries()) {
        const g = gapFor(fact, [], k, l.title);
        if (g && usableWord(g.choices[0]))
          push(
            { ...g, q: 'Restore a word from the lesson.', choices: [g.choices[0]] },
            'practice' + k,
            'spell',
            4,
          );
      }
      continue;
    }
    const facts = l.quizText || [];
    const taught = new Set(facts.map(norm));
    const elapsed = new Set();
    for (let j = 1; j < facts.length; j++) {
      const tasks = timePuzzles(facts[j - 1], facts[j]);
      if (!tasks.length) continue;
      elapsed.add(j - 1);
      elapsed.add(j);
      for (const task of tasks)
        push({ ...task, keyConcept: true }, 'example' + j + '-' + task.pin, task.kind, task.pin);
    }
    // Older saved imports can contain questions generated from filtered
    // headers. Ignore any record with no visible source evidence.
    for (const [j, q] of l.questions.entries()) {
      if (!taught.has(norm(q.why)) || q.gap) continue;
      push(q, 'q' + j, q.mode || (j % 2 ? 'apply' : 'recall'));
    }
    for (const [k, fact] of facts.entries()) {
      if (elapsed.has(k)) continue;
      const a = gapFor(fact, pool, 0, l.title),
        b = gapFor(fact, [], 1, l.title);
      const tile = [b, a].find((g) => g && canSpell(g.choices[0]));
      if (tile) push({ ...tile, q: 'Build the missing word.', choices: [tile.choices[0]] }, 's' + k, 'spell');
      if (a) push(a, 'fill' + k, 'recall');
      if (facts.length <= 3 && lessons.length <= 4) {
        const c = gapFor(fact, [], 2, l.title);
        if (c && canSpell(c.choices[0]))
          push({ ...c, q: 'Restore the missing word.', choices: [c.choices[0]] }, 'alt' + k, 'spell');
      }
    }
  }
  if (!authored) {
    // A short upload may have only one or two complete statements. A phrase
    // puzzle can add a genuinely different interaction to a sparse deck.
    if (bank.length < 8 || bank.filter((q) => q.pin == null).length < 2) {
      for (const [i, l] of lessons.entries())
        for (const [k, fact] of (l.quizText || []).entries()) {
          if (bank.some((q) => q.pin != null && q.why === fact)) continue;
          for (let side = 0; side < (bank.length < 4 ? 2 : 1); side++) {
            const order = orderingCard(fact, i, l.id + '-order' + k + '-' + side, side);
            if (order && !known.has(promptKey(order))) {
              known.add(promptKey(order));
              bank.push(order);
            }
          }
          if (bank.length >= 8) break;
        }
    }
    assignImported(bank);
  }
  return bank;
}

// A partial bank must never strand a player in a later encounter.
export const playableBank = (bank) => stages.every((_, i) => bank.some((q) => q.stage === i));
export const joinTiles = (q, indexes) => indexes.map((i) => q.options[i]).join(q.kind === 'order' ? ' ' : '');

function deal(q, rng) {
  const answer = q.choices[0];
  let options = q.kind === 'spell' ? tilesFor(answer, rng) : shuffle(q.pieces || q.choices, rng);
  if (q.kind === 'order' && norm(options.join(' ')) === norm(answer))
    options = [...options.slice(1), options[0]];
  return { ...q, answer, options };
}
export function stageQuestions(bank, index, seed = 1, missed = [], recent = []) {
  if (!bank.length || !stages[index]) return [];
  const rng = random(seed),
    mistakes = new Set(missed),
    history = new Set(recent);
  const weakLessons = new Set(bank.filter((q) => mistakes.has(q.uid)).map((q) => q.lesson));
  const pool = shuffle(
    bank.filter((q) => q.stage === index),
    rng,
  );
  // An uploaded deck can have more pages than boss slots. Use a spare
  // from the same page if the original allocation had no boss question.
  if (index === 3)
    for (const lesson of weakLessons) {
      if (pool.some((q) => q.lesson === lesson && !history.has(q.uid))) continue;
      const extra = bank.find((q) => q.lesson === lesson && q.stage === 4 && !history.has(q.uid));
      if (extra) pool.push(extra);
    }
  function rank(q) {
    return (
      (history.has(q.uid) ? 0 : 40) +
      (index === 3 && weakLessons.has(q.lesson) ? 16 : 0) +
      (q.kind === 'case' ? 4 : q.keyConcept ? 2 : 0)
    );
  }
  pool.sort((a, b) => rank(b) - rank(a));
  const rows = [],
    usedLessons = new Set(),
    usedAnswers = new Set(),
    taken = new Set();
  for (let pass = 0; pass < 3; pass++)
    for (const card of pool) {
      if (rows.length === stages[index].count) break;
      const target = norm(card.choices[0]),
        signature = promptKey(card);
      if (
        taken.has(signature) ||
        (pass === 0 && usedLessons.has(card.lesson)) ||
        (pass < 2 && usedAnswers.has(target))
      )
        continue;
      taken.add(signature);
      usedLessons.add(card.lesson);
      usedAnswers.add(target);
      rows.push(deal(card, rng));
    }
  return rows;
}
// A comparison aid, not a semantic grade. Only surface words present in the reference.
export function recallTerms(lesson, response) {
  const reference = terms(lesson.answer).filter((t) => !numberedTerm(t));
  const tokens = new Set(words(tidy(response)).map(norm));
  const key = reference.sort((a, b) => priority(b, lesson.title) - priority(a, lesson.title)).slice(0, 5);
  return {
    found: key.filter((t) => tokens.has(norm(t))),
    remaining: key.filter((t) => !tokens.has(norm(t))),
  };
}
export function freshProgress() {
  return {
    read: [],
    cursor: 0,
    unlocked: 0,
    best: [],
    missed: [],
    practice: [],
    recent: [],
    corrections: [],
    wins: 0,
    correct: 0,
    total: 0,
    seen: 0,
    attempts: [0, 0, 0, 0],
    last: 0,
  };
}
export function learn(p, index, count) {
  if (!Number.isInteger(index) || index < 0 || index >= count) return;
  if (!p.read.includes(index)) p.read.push(index);
  p.cursor =
    index + 1 < count
      ? index + 1
      : p.read.length === count
        ? index
        : Array.from({ length: count }, (_, i) => i).find((i) => !p.read.includes(i));
}
export function canPlay(p, count, stage) {
  return (
    Number.isInteger(stage) &&
    count > 0 &&
    Array.from({ length: count }, (_, i) => i).every((i) => p.read.includes(i)) &&
    stage >= 0 &&
    stage < 4 &&
    stage <= p.unlocked
  );
}
export function earned(p) {
  return stages.slice(0, p.unlocked).reduce((n, s) => n + s.xp, 0);
}
export function beginFight(bank, p, count, stage, seed) {
  if (!canPlay(p, count, stage)) return null;
  const history = p.recent || [];
  const queue = stageQuestions(
    bank,
    stage,
    seed,
    [...new Set([...p.missed, ...(p.practice || [])])],
    history,
  );
  const reserved = new Set(queue.map((q) => q.uid));
  const known = new Set([...(p.corrections || []), ...history]);
  const spare = shuffle(
    bank.filter((q) => (q.stage === 4 || q.stage === stage) && !reserved.has(q.uid) && !known.has(q.uid)),
    random(seed + 923),
  );
  const lessonsByUid = Object.fromEntries(bank.map((q) => [q.uid, q.lesson]));
  if (!queue.length) return null;
  p.attempts[stage]++;
  return {
    stage,
    queue,
    spare,
    lessonsByUid,
    reservedPrompts: new Set(
      bank.filter((q) => (q.stage !== 4 && q.stage !== stage) || known.has(q.uid)).map(promptKey),
    ),
    total: queue.length,
    lives: 3,
    done: 0,
    correct: 0,
    log: [],
    feedback: null,
    won: false,
    lost: false,
    gained: 0,
    seed,
  };
}
export function answerFight(f, p, guess) {
  if (!f || f.feedback || f.won || f.lost || !f.queue.length) return false;
  const q = f.queue[0];
  const right = norm(q.answer) === norm(guess);
  f.feedback = { right, guess, question: q };
  f.log.push({ uid: q.uid, lesson: q.lesson, right, prompt: promptKey(q) });
  p.recent = [...(p.recent || []).filter((id) => id !== q.uid), q.uid].slice(-100);
  if (q.recovery) p.corrections = [...(p.corrections || []).filter((id) => id !== q.uid), q.uid].slice(-80);
  p.total++;
  if (right) {
    p.correct++;
    f.correct++;
    f.done++;
    p.missed = p.missed.filter((id) => id !== q.uid && id !== q.repairs);
  } else {
    f.lives--;
    const source = q.repairs || q.uid;
    if (!p.missed.includes(source)) p.missed.push(source);
    p.practice ??= [];
    if (!p.practice.includes(source)) p.practice.push(source);
  }
  if (f.done >= f.total) {
    f.won = true;
    const accuracy = Math.round((100 * f.correct) / f.log.length);
    p.best[f.stage] = Math.max(p.best[f.stage] || 0, accuracy);
    if (p.unlocked === f.stage) {
      f.gained = stages[f.stage].xp;
      p.unlocked = f.stage + 1;
    }
    p.missed = p.missed.filter(
      (uid) => !f.log.some((entry) => entry.lesson === f.lessonsByUid[uid] && entry.right),
    );
    if (f.stage === 3) {
      p.wins++;
      p.practice = (p.practice || []).filter(
        (uid) => !f.log.some((entry) => entry.lesson === f.lessonsByUid[uid] && entry.right),
      );
    }
  } else if (f.lives === 0) f.lost = true;
  return right;
}
function followUp(f, current) {
  const rng = random(f.seed + f.log.length);
  const used = new Set([...f.reservedPrompts, ...f.queue.map(promptKey), ...f.log.map((q) => q.prompt)]);
  const available = (q) => !used.has(promptKey(q));
  const idx = f.spare.findIndex((q) => q.lesson === current.lesson && available(q));
  let card = idx >= 0 ? f.spare.splice(idx, 1)[0] : null;
  if (!card) {
    const source = current.why;
    for (let side = 0; side < 2 && !card; side++) {
      const order = orderingCard(source, current.lesson, current.uid + '-order' + side, side);
      if (order && available(order)) card = order;
    }
  }
  if (!card) {
    // Minimal uploads can run out of unrelated evidence after two mistakes.
    // Reconstruct one side of the correction instead of repeating the prompt.
    const source = tidy(current.why),
      tokens = source.split(/\s+/);
    const goal = tokens.filter(canSpell).sort((a, b) => b.length - a.length)[0];
    if (goal) {
      const gap = source.replace(goal, '____');
      const clue = available({ clue: gap }) ? gap : 'Correction ' + (4 - f.lives) + ' · ' + gap;
      card = {
        q: 'Complete the correction.',
        kind: 'spell',
        clue,
        choices: [goal],
        why: source,
        uid: current.uid + '-rebuild',
        lesson: current.lesson,
      };
    } else {
      const words = tokens.length >= 2 ? tokens : Array.from(source);
      card = {
        q: 'Rebuild the correction.',
        kind: 'order',
        clue: 'Recall the expression · ' + (4 - f.lives),
        pieces: words,
        choices: [words.join(' ')],
        why: source,
        uid: current.uid + '-rebuild',
        lesson: current.lesson,
      };
    }
  }
  return { ...deal(card, rng), recovery: true, repairs: current.repairs || current.uid };
}
export function advanceFight(f) {
  if (!f?.feedback) return;
  const current = f.queue.shift();
  if (!f.feedback.right && !f.lost) f.queue.push(followUp(f, current));
  f.feedback = null;
}
export function refText(deck, lesson) {
  const [a, b] = lesson.range;
  const kind =
    deck.format === 'pdf' || deck.format === 'notebook'
      ? 'page'
      : deck.format === 'text'
        ? 'section'
        : 'slide';
  return a === b ? kind + ' ' + a : kind + 's ' + a + '–' + b;
}
