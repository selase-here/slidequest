import assert from 'node:assert/strict';
import { norm } from '../src/engine.js';
export function gameplay(page, screenshot) {
  const click = (sel) => page.locator(sel).first().click();
  const act = (name) => click('[data-do="' + name + '"]');
  async function submit(bank, wrong = false) {
    const prompt = await page.locator('.challenge h2').innerText();
    const clue = (await page.locator('.clue').count()) ? await page.locator('.clue').innerText() : '';
    const q = bank.find((item) => norm(item.q) === norm(prompt) && norm(item.clue || '') === norm(clue));
    assert.ok(q, 'Missing source question for ' + prompt + ' ' + clue);
    const answer = q.choices[0];
    if (q.kind === 'spell' || q.kind === 'order') {
      assert.equal(wrong, false);
      await act('piece');
      await act('undo');
      let rest = answer;
      while (rest.length) {
        const opts = await page.locator('.tile:enabled').allTextContents();
        const piece = opts.sort((a, b) => b.length - a.length).find((t) => rest.startsWith(t));
        assert.ok(piece, 'Missing letter tile for ' + rest);
        await page.evaluate(
          (t) =>
            Array.from(document.querySelectorAll('.tile:enabled'))
              .find((b) => b.textContent === t)
              .click(),
          piece,
        );
        rest = rest.slice(piece.length).trimStart();
      }
      await act('confirm');
    } else {
      const choices = await page.locator('.option span').allTextContents();
      const idx = choices.indexOf(answer);
      assert.notEqual(idx, -1, answer);
      await page
        .locator('.option')
        .nth(wrong ? (idx + 1) % choices.length : idx)
        .click();
    }
    await page.waitForSelector(wrong ? '.feedback.wrong' : '.feedback.ok');
  }
  async function win(bank, photos = false) {
    for (let i = 0; i < 4; i++) {
      await page.waitForSelector('.challenge');
      if (i === 3 && photos) {
        await page.mouse.move(1, 1);
        await screenshot('boss');
      }
      let turns = 0;
      do {
        assert.ok(++turns < 12);
        await submit(bank);
        await act('advance');
      } while (await page.locator('.challenge').count());
      await page.waitForSelector('.result');
      if (i < 3) await click('.result a.primary');
      else assert.match(await page.locator('.result h1').innerText(), /Boss defeated/);
    }
  }

  return { submit, win, click, act };
}
