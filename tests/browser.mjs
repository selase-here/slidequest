// Exercise the actual file:// build in an offline Chromium context.
import { gameplay } from './play.mjs';
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';
import { zipSync, strToU8 } from 'fflate';
import { makeLessons, questionBank, textPages } from '../src/engine.js';

const launchOptions = process.env.CHROME_PATH
  ? { executablePath: process.env.CHROME_PATH }
  : { channel: 'chrome' };
const browser = await chromium.launch(launchOptions);
const page = await browser.newPage({
  viewport: { width: 1280, height: 900 },
  offline: true,
  reducedMotion: 'reduce',
});
const problems = [];
page.on('pageerror', (err) => problems.push(err.message.slice(0, 220)));
page.on('request', (r) => {
  if (/^https?:/.test(r.url())) problems.push(r.url().slice(0, 120));
});
const url = pathToFileURL(resolve('index.html')).href;
page.setDefaultTimeout(16000);
const click = (sel) => page.locator(sel).first().click();
const act = (name) => click('[data-do="' + name + '"]');
const go = async (route) => {
  await page.evaluate((hash) => {
    location.hash = hash;
  }, route);
  await page.waitForURL('**#' + route);
};
const screenshot = async (name) => {
  if (process.env.SLIDEQUEST_SCREENSHOTS) {
    await page.screenshot({
      path: resolve(process.env.SLIDEQUEST_SCREENSHOTS, name + '.png'),
      fullPage: true,
    });
  }
};
async function fits(label) {
  const overflow = await page.evaluate(() => {
    const root = document.documentElement,
      dialog = document.querySelector('dialog[open]');
    return Math.max(
      root.scrollWidth - root.clientWidth,
      dialog ? dialog.scrollWidth - dialog.clientWidth : 0,
    );
  });
  assert.ok(overflow <= 1, label + ' overflows by ' + overflow + 'px');
}
async function readAll(n) {
  for (let i = 0; i < n; i++) {
    await page.waitForSelector('.sheet');
    await act('read');
    await page.waitForURL(i === n - 1 ? '**#map/*' : '**#study/*/' + (i + 1));
  }
  await page.waitForSelector('.gate.next');
  assert.equal(await page.locator('.gate.locked').count(), 3);
}
const { submit, win } = gameplay(page, screenshot);
// A synthetic PPTX with slide 2 before slide 1 and a repeated ID in the sections list.
function fixture() {
  const slide = (t) => strToU8(`<s xmlns:a="urn:t"><a:p><a:r><a:t>${t}</a:t></a:r></a:p></s>`);
  return Buffer.from(
    zipSync({
      'ppt/presentation.xml': strToU8(
        '<p:presentation xmlns:p="urn:p" xmlns:r="urn:r"><p:sldIdLst><p:sldId id="2" r:id="r2"/><p:sldId id="1" r:id="r1"/></p:sldIdLst><p:section><p:sldId id="1"/></p:section></p:presentation>',
      ),
      'ppt/_rels/presentation.xml.rels': strToU8(
        '<Relationships><Relationship Id="r1" Target="slides/slide1.xml"/><Relationship Id="r2" Target="slides/slide2.xml"/></Relationships>',
      ),
      'ppt/slides/slide1.xml': slide('Sound is a vibration that travels through a medium.'),
      'ppt/slides/slide2.xml': slide('Light is a form of electromagnetic radiation.'),
    }),
  );
}
try {
  await page.goto(url);
  await page.evaluate(() => document.fonts.ready);
  assert.equal(await page.locator('.course-card').count(), 8);
  assert.equal(await page.locator('[data-lecture]').count(), 0);
  await screenshot('library');
  for (const width of [320, 360, 390, 570, 768, 980, 1024, 1366]) {
    await page.setViewportSize({ width, height: 860 });
    await fits('Library ' + width);
    if (width === 390) await screenshot('mobile');
  }
  await page.setViewportSize({ width: 1280, height: 900 });
  await click('[href="#study/cs-47"]');
  await page.waitForSelector('.sheet');
  await screenshot('lesson');
  await act('recall');
  await page.fill('#draft', 'a running process with memory');
  await click('#compare');
  assert.match(await page.locator('#comparison').textContent(), /Words you used/);
  await act('close');
  await click('.toc a.btn');
  await page.waitForSelector('.gate');
  assert.equal(await page.locator('.gate.locked').count(), 4);
  await click('.gate.next');
  await readAll(4);
  await screenshot('map');
  const lesson = JSON.parse(readFileSync('content/cs.json', 'utf8')).decks.find((d) => d.id === 'cs-47');
  const courseBank = questionBank(lesson.lessons);
  await click('.gate.next');
  await page.waitForSelector('.challenge');
  for (let i = 0; i < 3; i++) {
    await submit(courseBank, true);
    assert.equal(await page.locator('.hearts .filled').count(), 2 - i);
    if (i === 0) {
      await act('reference');
      await page.waitForSelector('dialog[open] .tiny');
      await act('close');
    }
    await act('advance');
  }
  await page.waitForSelector('.result');
  assert.match(await page.locator('.result h1').innerText(), /rematch/);
  await act('retry');
  await win(courseBank, true);
  assert.equal((await page.locator('.xp').innerText()).trim(), '200 XP');
  assert.equal(await page.locator('.level-up').count(), 1);
  console.log('Study gate, recall, defeat, references, retry, three levels and boss passed.');
  await click('.result a.primary');
  await page.waitForSelector('.banner');
  await act('upload');
  await page
    .locator('#file')
    .setInputFiles({ name: 'Light.pptx', mimeType: 'application/octet-stream', buffer: fixture() });
  await page.waitForSelector('#page-chooser');
  assert.equal(await page.locator('#page-chooser option').count(), 2);
  assert.match(await page.inputValue('#edit-text'), /^Light/);
  await page.selectOption('#page-chooser', '1');
  assert.match(await page.inputValue('#edit-text'), /^Sound/);
  await act('create');
  await page.waitForSelector('#original');
  assert.match(await page.locator('#original').innerText(), /Light is/);
  await page.reload();
  await page.waitForSelector('#original');
  await act('remove');
  await act('confirm-remove');
  await page.waitForSelector('.banner');
  assert.equal(await page.locator('.deckrow').count(), 0);
  // Run the actual bundled OCR worker under the production content security policy.
  await act('upload');
  const picture = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 820;
    canvas.height = 215;
    const g = canvas.getContext('2d');
    g.fillStyle = 'white';
    g.fillRect(0, 0, 820, 215);
    g.fillStyle = 'black';
    g.font = 'bold 35px Arial';
    g.fillText('A graph has vertices and edges.', 30, 90);
    g.fillText('A tree is a connected acyclic graph.', 30, 150);
    return canvas.toDataURL('image/png').split(',')[1];
  });
  await page
    .locator('#file')
    .setInputFiles({ name: 'Graph.png', mimeType: 'image/png', buffer: Buffer.from(picture, 'base64') });
  await page.waitForSelector('#edit-text', { timeout: 45000 });
  assert.match(await page.inputValue('#edit-text'), /vertices and edges/i);
  await act('close');
  console.log('Offline image reader passed.');
  await page.setViewportSize({ width: 360, height: 800 });
  await act('theme');
  await act('upload');
  await fits('Upload');
  await act('paste');
  const notes =
    'The solar system\nMercury is the smallest planet in the solar system.\n---\nSaturn is the planet with prominent rings made of ice and rock.\n---\nMars is the planet often called the red planet.';
  await page.fill('#note-text', notes);
  await page.fill('#paste-title', '<i>Planets</i>');
  await act('parse');
  await fits('Review');
  await act('create');
  await page.waitForSelector('.sheet');
  await fits('Study');
  assert.equal(await page.locator('.toc h2').textContent(), '<i>Planets</i>');
  await readAll(3);
  await fits('Map');
  await click('.gate.next');
  await page.waitForSelector('.challenge');
  await fits('Battle');
  await screenshot('mobile-battle');
  await win(questionBank(makeLessons(textPages(notes))));
  await fits('Results');
  await click('.result .primary');
  await page.reload();
  await page.waitForSelector('.banner');
  assert.match(await page.locator('.xp').innerText(), /400 XP/);
  assert.equal(await page.locator('.deckrow').count(), 1);
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
  await go('progress');
  await page.waitForSelector('.stats');
  await fits('Progress');
  assert.equal(await page.locator('.stats strong').nth(1).innerText(), '2');
  await go('labs/bits');
  await page.waitForSelector('[data-bit]');
  await fits('Bit Lab');
  await click('[data-bit="1"]');
  assert.match(await page.locator('#lab').innerText(), /71/);
  await go('labs/queue');
  await page.waitForSelector('[data-process]');
  await fits('QueueLab');
  for (const k of [1, 2, 0]) {
    await click('[data-process="' + k + '"]');
    assert.match(await page.locator('#why').innerText(), /Correct/);
    await click('#another');
  }
  assert.deepEqual(problems, []);
  console.log('PPTX, deletion, custom deck, dark mode, mobile gameplay, saved XP and labs passed offline.');
} finally {
  await browser.close();
}
