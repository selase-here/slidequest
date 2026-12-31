// Offline tests for the shipped HTML. Responses and cache keys in the last
// section are test doubles, never a substitute for checking actual model quality.
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { files, bucket, wasmUrl } from '../src/tutor-files.js';
import { partSize } from '../src/tutor-storage.js';

const browser = await chromium.launch(
  process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' },
);
const page = await browser.newPage({ offline: true, viewport: { width: 1280, height: 860 } });
page.setDefaultTimeout(25000);
const file = pathToFileURL(resolve(process.argv[2] || 'index.html')).href;
const errors = [],
  external = [];
page.on('pageerror', (e) => errors.push(e.message.slice(0, 150)));
page.on('request', (r) => {
  if (/^https?:/.test(r.url())) external.push(r.url().split('?')[0]);
});
const click = (selector) => page.locator(selector).first().click();
const see = (selector) => page.waitForSelector(selector);
const text = (selector) => page.locator(selector).first().innerText();
const hidden = (selector) => page.waitForSelector(selector, { state: 'hidden' });
const close = async () => {
  await page.keyboard.press('Escape');
  await hidden('#modal[open]');
};
const launch = async () => {
  await click('.tutor-launch');
  await see('.tutor-settings');
};
const goto = async (hash) => {
  await page.evaluate((h) => (location.hash = h), hash);
  await page.waitForURL('**#' + hash);
};
const pref = async () => await page.evaluate(() => localStorage.getItem('slidequest:tutor:v1'));
const snap = async (name) => {
  if (process.env.SLIDEQUEST_SCREENSHOTS)
    await page.screenshot({ path: resolve(process.env.SLIDEQUEST_SCREENSHOTS, name + '.png') });
};
const resize = async (width) => {
  await page.setViewportSize({ width, height: width > 600 ? 860 : 738 });
  const widths = await page.evaluate(() =>
    [
      document.documentElement,
      ...document.querySelectorAll('nav,dialog[open],.tutor-thread,.tutor-settings,.tutor-chat'),
    ].map((el) => el.scrollWidth - el.clientWidth),
  );
  assert.ok(
    widths.every((n) => n < 2),
    width + 'px overflow ' + widths,
  );
};
try {
  await page.addInitScript(() => {
    window.testGpu = false;
    Object.defineProperty(navigator, 'gpu', {
      configurable: true,
      get() {
        if (!window.testGpu) return undefined;
        return {
          requestAdapter: async () => ({
            features: new Set(['shader-f16']),
            limits: {
              maxBufferSize: 2 ** 30,
              maxStorageBufferBindingSize: 2 ** 30,
              maxComputeWorkgroupStorageSize: 32768,
              maxStorageBuffersPerShaderStage: 10,
            },
          }),
        };
      },
    });
  });
  await page.goto(file);
  await see('.banner');
  for (const size of [320, 360, 390, 480, 481, 570, 820, 821, 918, 921, 1081, 1280]) await resize(size);
  assert.equal(await pref(), null);
  assert.equal(await page.evaluate((k) => caches.has(k), bucket), false);
  await launch();
  assert.match(await text('.tutor-warning'), /WebGPU/);
  assert.equal(await page.locator('#tutor-install').count(), 0);
  await close();
  await click('[href="#study/cs-47"]');
  await see('.sheet');
  await click('.tutor-lesson');
  await see('.tutor-warning');
  await page.evaluate(() => {
    window.testGpu = true;
  });
  await click('#tutor-recheck');
  await see('#tutor-install');
  assert.match(await text('#tutor-install'), /986 MB/);
  assert.equal(await pref(), null);
  assert.equal(await page.evaluate((k) => caches.has(k), bucket), false);
  for (const size of [320, 390, 768, 1280]) await resize(size);
  assert.deepEqual(external, []);
  // Deliberately supply one incomplete file entirely in memory.
  await page.evaluate((chunk) => {
    window.calls = [];
    window.fetch = async (url, opts) => {
      window.calls.push([url, opts.headers.Range || '', opts.credentials, opts.referrerPolicy]);
      if (window.calls.length > 1) throw Error('interrupted');
      const stream = new ReadableStream({
        start(c) {
          c.enqueue(new Uint8Array(chunk));
          opts.signal.addEventListener('abort', () => c.error(new DOMException('Paused', 'AbortError')), {
            once: true,
          });
        },
      });
      return new Response(stream);
    };
  }, partSize);
  await click('#tutor-install');
  await page.waitForFunction(() => document.querySelector('#tutor-progress')?.value > 0);
  await click('#tutor-pause');
  await see('.tutor-saved');
  assert.match(await text('.tutor-saved'), /^4 MB/);
  assert.equal(await pref(), null);
  await close();
  await launch();
  assert.match(await text('#tutor-install'), /Resume/);
  await click('#tutor-install');
  await see('.tutor-notice');
  assert.match(await text('.tutor-notice'), /interrupted/);
  assert.deepEqual(await page.evaluate(() => window.calls), [
    [wasmUrl, '', 'omit', 'no-referrer'],
    [wasmUrl, 'bytes=' + partSize + '-', 'omit', 'no-referrer'],
  ]);
  await click('#tutor-remove');
  await click('#tutor-keep');
  await see('.tutor-saved');
  await click('#tutor-remove');
  await click('#tutor-delete');
  await see('.tutor-notice');
  assert.equal(await page.evaluate((k) => caches.has(k), bucket), false);
  await close();
  console.log('Off by default, unsupported GPU, pause/resume, offline interruption and removal passed.');

  // Exercise the real bundled worker. No cache and no network means it must
  // report a missing file rather than implicitly installing the model.
  const failure = await page.evaluate(async () => {
    const data = Uint8Array.from(atob(assets.tutorWorker), (c) => c.charCodeAt(0));
    const body = await new Response(
      new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip')),
    ).text();
    const url = URL.createObjectURL(new Blob([body], { type: 'text/javascript' }));
    const worker = new Worker(url);
    return new Promise((done, reject) => {
      worker.onerror = (e) => reject(Error(e.message));
      worker.onmessage = (e) => {
        if (e.data.type === 'error') {
          worker.terminate();
          URL.revokeObjectURL(url);
          done(e.data.value);
        }
      };
      worker.postMessage({ type: 'ask', messages: [{ role: 'user', content: 'Local cache test.' }] });
      setTimeout(() => reject(Error('Worker timeout')), 30000);
    });
  });
  assert.equal(failure, 'missing');
  assert.deepEqual(external, []);
  console.log('Bundled WebLLM failed closed without weights. No network access.');

  // Simulate a populated cache and deterministic worker replies, so the UI
  // can be exercised on offline machines without a GPU or a large download.
  await page.addInitScript(
    ({ bucket, files, partSize }) => {
      window.testGpu = true;
      const keys = [];
      for (const f of files) {
        keys.push({ url: f.url });
        for (let offset = 0; offset < f.size; offset += partSize)
          keys.push({ url: f.url + '?slidequest-part=' + offset });
      }
      const store = window.caches,
        open = store.open.bind(store),
        has = store.has.bind(store);
      Object.defineProperty(window, 'caches', {
        value: {
          has: async (key) => key === bucket || has(key),
          open: async (key) => (key === bucket ? { keys: async () => keys } : open(key)),
        },
      });
      window.questions = [];
      window.killed = 0;
      window.Worker = class {
        postMessage({ messages }) {
          const prompt = messages.at(-1).content;
          window.questions.push(prompt);
          const post = (type, value) => this.onmessage({ data: { type, value } });
          post('loading', 10);
          if (prompt.includes('Wait for stop')) return;
          post('ready');
          post('token', '<think>not shown</think>');
          post(
            'token',
            prompt.includes('Q:')
              ? 'Q: What is the time limit on a turn?\nA: A quantum.'
              : '<b>Example reply</b> for the UI test.',
          );
          post('done', 'stop');
        }
        terminate() {
          window.killed++;
        }
      };
    },
    { bucket, files, partSize },
  );
  await page.reload();
  await page.evaluate(() => {
    window.testGpu = true;
  });
  await goto('study/cs-47/1');
  await see('.tutor-lesson');
  await click('.tutor-lesson');
  await see('#tutor-install');
  assert.equal(await text('#tutor-install'), 'Turn on AI Tutor');
  await click('#tutor-install');
  await see('.tutor-chat');
  assert.equal(await pref(), 'on');
  assert.match(await text('.tutor-context'), /CPU/);
  await page.mouse.move(1, 1);
  await snap('tutor-chat');
  await resize(360);
  await snap('tutor-chat-phone');
  await click('[data-prompt=explain]');
  await see('.tutor-output');
  assert.equal(await text('.tutor-output'), '<b>Example reply</b> for the UI test.');
  assert.equal(await page.locator('.tutor-output b').count(), 0);
  await click('.tutor-evidence summary');
  assert.match(await text('.tutor-evidence'), /quantum/);
  await page.fill('#tutor-question', 'Which job runs next? <img src=x>');
  await page.press('#tutor-question', 'Enter');
  await see('.tutor-turn:nth-child(2)');
  assert.equal(await page.locator('.tutor-user img').count(), 0);
  assert.match(await page.evaluate(() => window.questions.at(-1)), /Prior response/);
  await click('[data-prompt=quiz]');
  await see('.tutor-card');
  assert.equal(await page.locator('.tutor-card p').isVisible(), false);
  await click('.tutor-card summary');
  assert.match(await text('.tutor-card p'), /quantum/);
  await click('[data-prompt=card]');
  await see('.tutor-turn:nth-child(4) .tutor-card');
  await click('[data-prompt=revise]');
  assert.match(await page.evaluate(() => window.questions.at(-1)), /revision plan/);
  await resize(320);
  await page.fill('#tutor-question', 'Wait for stop');
  await click('#tutor-send');
  await see('#tutor-stop');
  await click('#tutor-stop');
  await see('.tutor-notice');
  assert.ok(await page.evaluate(() => window.killed > 0));
  await click('#tutor-clear');
  await see('.tutor-welcome');
  await close();
  await resize(1280);
  await click('[data-do=theme]');
  await click('.tutor-lesson');
  await see('.tutor-chat');
  await click('#tutor-manage');
  await click('#tutor-off');
  assert.equal(await pref(), null);
  assert.match(await text('.tutor-notice'), /off/);
  await click('#tutor-install');
  await see('.tutor-chat');
  await close();
  await page.reload();
  await page.evaluate(() => {
    window.testGpu = true;
  });
  await click('.tutor-lesson');
  await see('.tutor-welcome');
  assert.equal(await page.locator('.tutor-turn').count(), 0);
  assert.equal(await page.evaluate(() => window.questions.length), 0);
  await close();
  console.log(
    'Simulated answers passed text escaping, context, flashcards, follow-up, stop, clearing and opt-out.',
  );

  await click('[data-do=my-way]');
  await see('#transcript');
  await page.fill('#note-title', 'Lecture notebook');
  await page.fill('#transcript', 'A quantum is also called a time slice in these handwritten notes.');
  await click('#save-note');
  await see('.my-guide');
  await click('.tutor-lesson');
  await see('.tutor-chat');
  await click('[data-prompt=explain]');
  assert.match(await page.evaluate(() => window.questions.at(-1)), /handwritten notes/);
  await close();
  await page.waitForFunction(() => !document.querySelector('.tutor-turn'));
  await click('[data-do=standard]');
  await click('.tutor-lesson');
  await see('.tutor-chat');
  await click('[data-prompt=explain]');
  assert.doesNotMatch(await page.evaluate(() => window.questions.at(-1)), /handwritten notes/);
  await close();
  await page.evaluate(() => {
    const k = 'slidequest:v1',
      s = JSON.parse(localStorage.getItem(k));
    s.progress['cs-47'].read = [0, 1, 2, 3];
    localStorage.setItem(k, JSON.stringify(s));
  });
  await page.reload();
  await goto('battle/cs-47/0');
  await see('.challenge');
  await launch();
  assert.match(await text('.tutor-notice'), /Answer the current challenge/);
  await close();
  await click('.option');
  await see('.feedback');
  const before = await page.evaluate(() => localStorage.getItem('slidequest:v1'));
  await click('.tutor-review [data-do=tutor]');
  await see('[data-prompt=answer]');
  await click('[data-prompt=answer]');
  assert.match(await page.evaluate(() => window.questions.at(-1)), /Expected answer/);
  await close();
  await see('#continue');
  assert.equal(before, await page.evaluate(() => localStorage.getItem('slidequest:v1')));
  assert.deepEqual(errors, []);
  assert.deepEqual(external, []);
  console.log(
    'Linked page selection, post-answer access and untouched game progress passed. No external requests.',
  );
} finally {
  await browser.close();
}
