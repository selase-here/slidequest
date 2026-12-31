import { ic, bar } from './ui.js';
import { state } from './store.js';

// The original 1122 × 1402 atlas is hand laid out. Use each pose's actual
// bounds so the wing tips, wand and casting hand stay in frame.
const frames = [
  [
    [23, 56, 244, 220],
    [300, 18, 231, 258],
    [556, 27, 289, 249],
    [849, 22, 246, 254],
  ],
  [
    [40, 392, 210, 154],
    [315, 300, 190, 246],
    [539, 350, 259, 196],
    [866, 340, 205, 206],
  ],
  [
    [31, 575, 233, 225],
    [284, 550, 243, 250],
    [527, 577, 303, 223],
    [841, 577, 261, 223],
  ],
  [
    [22, 844, 246, 215],
    [288, 807, 241, 252],
    [529, 827, 309, 232],
    [855, 817, 242, 242],
  ],
  [
    [10, 1134, 264, 209],
    [274, 1087, 253, 256],
    [527, 1103, 305, 240],
    [833, 1078, 284, 265],
  ],
];
const attacks = ['Star bolt', 'Seed shot', 'Wand flare', 'Crystal rush', 'Dragon fire'];

export function actor(row) {
  return `<span class="actor actor-${row}" aria-hidden="true">${frames[row]
    .map(([x, y, w, h], i) => {
      const crop = `width:${w / 2.8}%;aspect-ratio:${w}/${h};background-size:${112200 / w}% ${140200 / h}%;background-position:${(100 * x) / (1122 - w)}% ${(100 * y) / (1402 - h)}%`;
      return `<span class="pose pose-${i}" style="${crop}"></span>`;
    })
    .join('')}</span>`;
}
const systemQuiet = matchMedia('(prefers-reduced-motion: reduce)');
export const motion = () => state.motion ?? !systemQuiet.matches;
export function motionButton() {
  const on = motion();
  return `<button data-do="motion" class="motion-button" aria-pressed="${on}" aria-label="Battle motion" title="${on ? 'Turn off battle motion' : 'Turn on battle motion'}">${ic(on ? 'Pause' : 'Play', 14)} Motion ${on ? 'on' : 'off'}</button>`;
}
export function field(f, s) {
  const attack = f.feedback ? (f.feedback.right ? 0 : s.sprite) : null;
  const who = f.feedback ? (f.feedback.right ? 'hit' : 'hurt') : '';
  return `<section class="field encounter-${s.sprite} ${f.stage === 3 ? 'boss' : ''} ${who} ${motion() ? 'animated' : 'still'}" data-attack="${attacks[attack] || ''}">
    <div class="fighter hero"><div class="hud"><b>You</b><div class="hearts" aria-label="${f.lives} hearts remaining">${[0, 1, 2].map((n) => `<span class="${n < f.lives ? 'filled' : ''}">${ic('Heart', 19)}</span>`).join('')}</div></div>${actor(0)}</div>
    <div class="versus">${attack === null ? 'VS' : `<span class="move-name">${attacks[attack]}</span>`}</div>
    <div class="fighter enemy"><div class="hud"><b>${s.foe}</b> ${f.total - f.done}/${f.total} HP ${bar(f.total - f.done, f.total)}</div>${actor(s.sprite)}</div>
    ${attack === null ? '' : `<div class="flight magic-${attack}" aria-hidden="true"><i class="orb"></i><i class="trail-a"></i><i class="trail-b"></i><i class="burst"></i><i class="damage">−1</i></div>`}
    </section>`;
}
