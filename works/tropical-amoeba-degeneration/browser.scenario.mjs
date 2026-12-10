import { checkPlayback, observePlayback } from '../../tests/playback-observation.mjs';
import { evaluate, extent, k, temperature } from './model.js';

export default async function ({ page, work, assert, width, browserName, checkBackground }) {
  const q = selector => work.locator(selector);
  const band = q('[data-amoeba]');
  const limit = q('[data-limit]');
  const probe = q('[data-probe]');
  const screen = q('[data-x]');
  const dial = q('[data-angle]');
  const controls = ['[data-cool]', '[data-compare]', '[data-reset]', '[data-temperature]', '[data-palette]'];
  const layout = ['.tad-stage', '.tad-chart', '.tad-phase', '.tad-tools'];
  const temp = async () => Number(await work.getAttribute('data-temp'));
  const x = async () => Number(await work.getAttribute('data-x-value'));
  const phase = async () => Number(await work.getAttribute('data-angle-value'));
  const y = async () => Number(await work.getAttribute('data-y-value'));
  const cooling = value => page.waitForSelector(`.tad-studio[data-cooling="${value}"]`);

  await checkBackground();
  const initial = await band.getAttribute('d');
  const limitShape = await limit.getAttribute('d');
  assert.equal(await temp(), temperature.initial);
  assert.equal(await limit.getAttribute('data-shown'), null);
  await q('[data-compare]').press('Enter');
  assert.equal(await q('[data-compare]').getAttribute('aria-pressed'), 'true');
  assert.equal(await limit.getAttribute('data-shown'), '');

  // The selected section follows a direct pointer on the same coordinate plane.
  const at = (left, length, value) => left + length * (value - extent.xMin) / (extent.xMax - extent.xMin);
  await screen.scrollIntoViewIfNeeded();
  let bounds = await screen.boundingBox();
  const pointerY = bounds.y + bounds.height / 2;
  if (width === 390 && browserName === 'chromium') {
    const cdp = await page.context().newCDPSession(page);
    try {
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchStart', touchPoints: [{ x: at(bounds.x, bounds.width, -1.8), y: pointerY }],
      });
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchMove', touchPoints: [{ x: at(bounds.x, bounds.width, -k), y: pointerY }],
      });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } finally {
      await cdp.detach();
    }
  } else {
    await page.mouse.move(at(bounds.x, bounds.width, -1.8), pointerY);
    await page.mouse.down();
    await page.mouse.move(at(bounds.x, bounds.width, -k), pointerY, { steps: 5 });
    await page.mouse.up();
  }
  assert.equal(await x(), -k);
  assert(await screen.evaluate(node => node === document.activeElement));
  await dial.press('End');
  assert.equal(await y(), Infinity);
  assert.notEqual(await q('[data-offscreen]').getAttribute('d'), '');
  assert.equal(await probe.getAttribute('data-hidden'), '');
  await dial.press('Home');
  assert.equal(await probe.getAttribute('data-hidden'), null);
  await screen.press('ArrowLeft');
  assert.equal(await x(), -k - .06);
  await dial.press('ArrowRight');
  assert(Math.abs(await y() - evaluate(await x(), Math.cos(await phase()), await temp())) < 1e-5);
  assert.equal(await band.getAttribute('d'), initial);

  // The stationary graph and dial stay in place during natural cooling.
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await observePlayback(work, controls, layout);
  const fixedX = await x(), fixedPhase = await phase();
  await q('[data-cool]').press('Enter');
  await cooling('true');
  await page.waitForFunction(() => {
    const T = Number(document.querySelector('.tad-studio').dataset.temp);
    return T > .11 && T < .6;
  });
  assert.notEqual(await band.getAttribute('d'), initial);
  assert.equal(await limit.getAttribute('d'), limitShape);
  assert.equal(await x(), fixedX);
  assert.equal(await phase(), fixedPhase);
  await cooling('false');
  assert(await q('[data-cool]').evaluate(node => node === document.activeElement));
  assert.equal(await temp(), temperature.min);
  const sequence = await checkPlayback(page, assert);
  assert.deepEqual(sequence.labels.map(item => item.label), ['止める', '冷やす']);

  // Preserve model state and temperature as palette changes, then stop a restarted cooling sequence.
  const cold = await band.getAttribute('d');
  for (const palette of ['obsidian', 'botanical', 'mineral']) {
    await q('[data-palette]').selectOption(palette);
    assert.equal(await work.getAttribute('data-palette'), palette);
    assert.equal(await band.getAttribute('d'), cold);
    assert.equal(await limit.getAttribute('d'), limitShape);
    assert.equal(await x(), fixedX);
    assert.equal(await phase(), fixedPhase);
    assert.equal(await temp(), temperature.min);
  }
  await observePlayback(work, controls, layout);
  await q('[data-cool]').press('Space');
  await cooling('true');
  await page.waitForFunction(() => Number(document.querySelector('.tad-studio').dataset.temp) < .76);
  await q('[data-cool]').press('Space');
  await cooling('false');
  const stopped = await temp();
  assert(stopped > temperature.min);
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  assert.equal(await temp(), stopped);
  const pause = await checkPlayback(page, assert);
  assert.deepEqual(pause.labels.map(item => item.label), ['止める', '冷やす']);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await q('[data-cool]').press('Enter');
  assert.equal(await temp(), temperature.min);
  await q('[data-temperature]').press('ArrowRight');
  assert.equal(await temp(), temperature.min + .01);
  await q('[data-reset]').press('Space');
  assert.equal(await temp(), temperature.initial);
  assert.equal(await limit.getAttribute('data-shown'), null);
  assert.equal(await band.getAttribute('d'), initial);
  await checkBackground();
}
