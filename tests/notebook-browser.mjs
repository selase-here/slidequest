import { chromium } from 'playwright-core';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { gameplay } from './play.mjs';
import { notebookDeck } from '../src/teaching.js';
import { questionBank } from '../src/engine.js';

const launch = process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' };
const browser = await chromium.launch(launch);
const page = await browser.newPage({
  viewport: { width: 1280, height: 900 },
  offline: true,
  reducedMotion: 'no-preference',
});
const file = pathToFileURL(resolve('index.html')).href,
  errors = [];
page.setDefaultTimeout(21000);
page.on('pageerror', (err) => errors.push(err.message.slice(0, 300)));
page.on('request', (r) => {
  if (r.url().startsWith('http')) errors.push('Unexpected outside request');
});
const shot = async (name) => {
  if (name === 'class-guide')
    await page.evaluate(() =>
      Promise.all(
        document
          .getAnimations()
          .filter((a) => a.effect?.getTiming().iterations === 1)
          .map((a) => a.finished.catch(() => {})),
      ),
    );
  if (process.env.SLIDEQUEST_SCREENSHOTS)
    await page.screenshot({
      path: resolve(process.env.SLIDEQUEST_SCREENSHOTS, name + '.png'),
      fullPage: true,
    });
};
const { win, click, act, submit } = gameplay(page, shot);
const see = (s, timeout = 21000) => page.waitForSelector(s, { timeout });
const resize = async (width) => {
  await page.setViewportSize({ width, height: width > 600 ? 900 : 790 });
  const overflow = await page.evaluate(() =>
    [
      document.documentElement,
      document.querySelector('dialog[open]'),
      document.querySelector('.note-columns'),
    ]
      .filter(Boolean)
      .map((e) => e.scrollWidth - e.clientWidth),
  );
  assert.ok(
    overflow.every((x) => x <= 1),
    width + 'px overflow ' + overflow,
  );
};
const route = async (hash) => {
  await page.evaluate((target) => {
    location.hash = target;
  }, hash);
  await page.waitForURL('**#' + hash);
};
const text = (s) => page.locator(s).innerText();
const waitForInk = async () => {
  await page.waitForFunction(
    () =>
      !document.querySelector('#transcript')?.disabled &&
      document.querySelector('#note-status')?.textContent.length > 0,
    null,
    { timeout: 120000 },
  );
  const status = await text('#note-status');
  assert.match(status, /lines? found/, status);
  return status;
};
const verifyAttack = async (name, correct) => {
  const scene = await page.evaluate(
    ({ correct }) => {
      const field = document.querySelector('.field');
      const animations = field.getAnimations({ subtree: true });
      const caster = field.querySelector(correct ? '.hero' : '.enemy'),
        defender = field.querySelector(correct ? '.enemy' : '.hero');
      const alpha = (el, part) => Number(getComputedStyle(el.querySelector(part)).opacity);
      const set = (ms) => {
        for (const a of animations) {
          a.pause();
          a.currentTime = ms;
        }
      };
      set(120);
      const windup = alpha(caster, '.pose-1');
      set(460);
      const cast = alpha(caster, '.pose-2'),
        projectile = alpha(field, '.orb');
      set(704);
      const hurt = alpha(defender, '.pose-3'),
        impact = alpha(field, '.burst');
      set(460);
      return { name: field.dataset.attack, windup, cast, projectile, hurt, impact };
    },
    { correct },
  );
  assert.equal(scene.name, name);
  for (const [k, v] of Object.entries(scene))
    if (k !== 'name') assert.ok(v > 0, k + ' ' + JSON.stringify(scene));
};
try {
  await page.goto(file + '#notebook');
  await see('.notebook-home');
  for (const width of [320, 360, 430, 570, 760, 820, 821, 860, 876, 940, 1010, 1250]) await resize(width);
  await shot('notebook');
  await act('sample-note');
  await see('#page-photo');
  const status = await waitForInk();
  const raw = await page.inputValue('#transcript');
  console.log('Offline sample', status, raw.replaceAll('\n', ' / '));
  assert.match(raw, /Round Robin/i);
  assert.match(raw, /quantum/i);
  assert.match(raw, /7 seconds/i);
  assert.match(raw, /4 left/i);
  assert.ok(raw.split('\n').length >= 6);
  await shot('handwriting');
  await click('#save-note');
  assert.match(await text('#note-status'), /tick the checkbox/);
  await click('#zoom-note');
  await click('#zoom-note');
  for (const width of [320, 360, 390, 560, 810, 835, 975, 1260]) {
    await resize(width);
    if (width === 360) await shot('mobile-notes');
  }
  const corrected = [
    'Round Robin',
    'One task runs at a time.',
    'Each turn is called a quantum.',
    'Example: a job needs 9 seconds.',
    'After 3 seconds it has 6 left.',
    'Now the next job gets a turn.',
  ];
  await page.fill('#transcript', corrected.join('\n'));
  await page.check('#ink-checked');
  await click('#save-note');
  await see('.my-guide');
  assert.match(await text('.my-guide'), /9 − 3 = 6 seconds/);
  assert.doesNotMatch(await text('.my-guide'), /7 seconds/);
  const noteURL = page.url();
  await page.reload();
  await see('.my-guide');
  assert.match(await text('.my-guide'), /9 − 3 = 6 seconds/);
  await shot('class-guide');
  await act('standard');
  await see('#standard-panel');
  await click('.source summary');
  await see('#original img');
  assert.match(await text('#original'), /9 seconds/);
  const saving = page.waitForEvent('download');
  await act('download-notes');
  const download = await saving;
  assert.equal(download.suggestedFilename(), 'Round Robin.txt');
  assert.equal(readFileSync(await download.path(), 'utf8'), corrected.join('\n') + '\n');
  await act('my-way');
  await act('read');
  await see('.gate.next');
  await click('.gate.next');
  const book = notebookDeck({ id: 'n-example', title: 'Round Robin', pages: [{ lines: corrected }] });
  const bank = questionBank(book.lessons);
  await win(bank);
  assert.match(await text('.xp'), /200 XP/);
  console.log('Photo review, correction, explanation, persistence, playable quest and 200 XP passed.');
  await page.goto(noteURL);
  await see('.my-guide');
  await act('edit-note');
  await click('#add-page');
  await page.fill(
    '#transcript',
    'Latency is the time before a response.\nThroughput is the number of jobs completed per second.',
  );
  await click('#save-note');
  await see('.my-guide');
  await see('.toc-list a:nth-child(2)');
  assert.match(await text('.toc'), /1 \/ 2/);
  assert.match(await text('.xp'), /200 XP/);
  await act('read');
  await see('.gate.next, .gate.won');
  await route('study/cs-47/1');
  await see('.intro');
  await act('my-way');
  await act('attach-existing');
  await see('.my-guide');
  assert.match(await text('.my-guide'), /9 − 3 = 6/);
  assert.match(await text('.connections'), /maximum CPU time/);
  assert.match(await text('.connections'), /Round Robin/);
  assert.equal(await page.locator('[data-do=my-way]').getAttribute('aria-pressed'), 'true');
  await shot('linked-notes');
  await page.selectOption('#class-page', '1');
  await see('.my-guide');
  assert.match(await text('.my-guide'), /Throughput/);
  await act('standard');
  await see('#standard-panel');
  await act('my-way');
  await see('.my-guide');
  await page.reload();
  await see('.intro');
  await act('my-way');
  await see('.my-guide');
  await act('edit-linked');
  await see('#transcript');
  await page.fill('#note-title', '<b>My class</b>');
  await click('#save-note');
  await page.waitForSelector('dialog[open]', { state: 'hidden' });
  await see('.my-guide');
  assert.equal(await text('.class-tools strong'), '<b>My class</b>');
  await click('.class-tools a');
  await see('.original-link');
  await act('remove');
  await act('confirm-remove');
  await see('.notebook-home');
  await page.reload();
  await see('.note-empty');
  assert.match(await text('.xp'), /0 XP/);
  console.log('Multi-page editing, lesson linking, switching modes, deletion and saved XP passed.');
  await resize(360);
  await act('new-note');
  await click('#draw-note');
  const r = await page.locator('#ink-pad').boundingBox();
  await page.mouse.move(r.x + 12, r.y + 15);
  await page.mouse.down();
  await page.mouse.move(r.x + 85, r.y + 44, { steps: 12 });
  await page.mouse.up();
  assert.ok(await page.isEnabled('#read-ink'));
  await click('#ink-undo');
  assert.ok(await page.isDisabled('#read-ink'));
  await click('#ink-back');
  await page.fill('#transcript', 'One small reminder');
  await click('#save-note');
  await see('.my-guide');
  await see('.hint');
  assert.equal(await page.locator('.toc a[href^="#map"]').count(), 0);
  await act('edit-note');
  await click('#add-page');
  await page.locator('#pick-photo').setInputFiles(resolve('art/handwriting.webp'));
  await see('#page-photo');
  await waitForInk();
  await page.fill('#transcript', 'Two different facts.\nA byte is a group of eight bits.');
  await page.check('#ink-checked');
  await click('#repeat-scan');
  await waitForInk();
  await see('#keep-words');
  await click('#keep-words');
  assert.match(await page.inputValue('#transcript'), /eight bits/);
  await click('#repeat-scan');
  await click('#stop-ink');
  await see('#transcript:enabled');
  assert.match(await text('#note-status'), /stopped/);
  await page.keyboard.press('Escape');
  await click('#keep-note');
  await page.keyboard.press('Escape');
  await click('#leave-note');
  await see('.my-guide');
  console.log('Mobile pen input, manual note, real file input, scan cancellation and discard guard passed.');
  await resize(1280);
  const course = JSON.parse(readFileSync('content/cs.json', 'utf8')).decks.find((d) => d.id === 'cs-47');
  const prepared = questionBank(course.lessons);
  // Seed completed levels in this temporary, offline context to inspect all five attacks.
  await page.evaluate(() => {
    const key = 'slidequest:v1',
      s = JSON.parse(localStorage.getItem(key));
    Object.assign(s.progress['cs-47'], { read: [0, 1, 2, 3], unlocked: 4, best: [100, 100, 100, 100] });
    localStorage.setItem(key, JSON.stringify(s));
  });
  await page.reload();
  for (const [i, name] of ['Seed shot', 'Wand flare', 'Crystal rush', 'Dragon fire'].entries()) {
    await route('battle/cs-47/' + i);
    await see('.challenge');
    if (await page.locator('.spell').count()) {
      await page.evaluate(() => document.querySelectorAll('.spell .tile').forEach((el) => el.click()));
      await click('.spell .btn.primary');
      await see('.feedback.wrong');
    } else await submit(prepared, true);
    await verifyAttack(name, false);
    await shot('attack-' + i);
    await act('advance');
    await see('.challenge');
    await submit(prepared);
    await verifyAttack('Star bolt', true);
    if (i === 3) await shot('star-bolt');
  }
  await act('motion');
  await see('.field.still');
  await page.reload();
  await see('.field.still');
  await submit(prepared);
  assert.equal(await page.locator('.field').evaluate((el) => el.getAnimations({ subtree: true }).length), 0);
  assert.deepEqual(errors, []);
  console.log(
    'Windup, cast, projectile, hit and motion preference passed for all five actors. No outside requests.',
  );
} catch (error) {
  await shot('notebook-error').catch(() => {});
  console.error('Page errors', errors, 'location', page.url().split('#')[1]);
  throw error;
} finally {
  await browser.close();
}
