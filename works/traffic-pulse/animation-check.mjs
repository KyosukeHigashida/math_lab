import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import scenario from './browser.scenario.mjs';
import { checkWorkBackground } from '../../tests/work-background.mjs';

const base = process.env.BASE_URL || 'http://127.0.0.1:3000/';
const url = new URL('works/traffic-pulse/', base).href;
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium' });
try {
  for (const width of [1360, 390]) {
    for (const reducedMotion of ['no-preference', 'reduce']) {
      const page = await browser.newPage({ viewport: { width, height: 1000 }, reducedMotion });
      try {
        const errors = [];
        page.on('pageerror', (error) => errors.push(error.message));
        page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
        await page.goto(url);
        const work = page.locator('[data-example][data-ready=true]');
        await work.waitFor();
        await scenario({ page, work, assert, width, browserName:'chromium', checkBackground:()=>checkWorkBackground(work) });
        await page.emulateMedia({ reducedMotion });
        await work.getByRole('button', { name: '再生', exact:true }).click();
        await page.evaluate(() => {
          Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
          document.dispatchEvent(new Event('visibilitychange'));
          delete document.hidden;
        });
        assert.equal(await work.getAttribute('data-playing'), 'false');
        if (reducedMotion === 'no-preference') {
          await work.locator('[data-speed]').selectOption('820');
          await work.locator('[data-play]').click();
          await page.waitForFunction(() => Number(document.querySelector('[data-example]').dataset.beatProgress) > 0.2);
          await work.locator('[data-play]').click();
          const phase = Number(await work.getAttribute('data-beat-progress'));
          assert(phase > 0);
          await work.locator('[data-speed]').selectOption('225');
          assert(Math.abs(Number(await work.getAttribute('data-beat-progress')) - phase) < 0.001);
        } else {
          assert.equal(await work.getAttribute('data-beat-progress'), '0.000');
        }
        assert.deepEqual(errors, []);
        assert.deepEqual(await page.evaluate(() => SiteMath.errors), []);
        console.log(`PASS traffic-pulse ${width}px, ${reducedMotion}: edit, step, play, pause, hidden tab, reset`);
      } finally {
        await page.close();
      }
    }
  }
} finally {
  await browser.close();
}
