// Recognise only explicit, internally consistent examples in a known unit.
// No arbitrary expression parsing. Conflicting or incomplete lines remain
// visible in the reader without producing an inferred calculation question.
export function elapsedExample(previous, line) {
  const start = previous?.match(
    /\b(?:needs?|requires?|has|takes?)\s+(\d{1,6})\s+(seconds?|minutes?|hours?|days?)\b/i,
  );
  const end = line.match(
    /\bafter\s+(\d{1,6})\s+(seconds?|minutes?|hours?|days?)\s*,?\s*(?:(?:it|the (?:job|task|process))\s+has\s+)?(\d{1,6})\s+(?:(seconds?|minutes?|hours?|days?)\s+)?(?:left|remaining)\b/i,
  );
  if (!start || !end) return null;
  const unit = (s) => s.toLowerCase().replace(/s$/, '');
  const total = Number(start[1]),
    used = Number(end[1]),
    left = Number(end[3]);
  if (
    total - used !== left ||
    !used ||
    unit(start[2]) !== unit(end[2]) ||
    (end[4] && unit(end[4]) !== unit(start[2]))
  )
    return null;
  const duration = (n) => n + ' ' + unit(start[2]) + (n === 1 ? '' : 's');
  return { total, used, left, duration, calculation: `${total} − ${used} = ${duration(left)}` };
}

export function timePuzzles(previous, line) {
  const x = elapsedExample(previous, line);
  if (!x) return [];
  const { total, used, left, duration, calculation } = x;
  const newTotal = total + Math.max(2, Math.ceil(total / 3));
  const options = (n) => [n - used, n, n + used].map(duration);
  return [
    {
      pin: 2,
      kind: 'apply',
      q: `A task needs ${duration(total)} in total. It has run for ${duration(used)}. How much work remains?`,
      choices: options(total),
      why: line,
      explain: `${calculation}. Subtract the time already used.`,
    },
    {
      pin: 3,
      kind: 'case',
      q: `Use the same method for a new task. It needs ${duration(newTotal)} and runs for ${duration(used)}. How much time does it still need?`,
      choices: options(newTotal),
      why: line,
      explain: `${newTotal} − ${used} = ${duration(newTotal - used)}. Your notes use the same rule with ${calculation}.`,
    },
  ];
}
