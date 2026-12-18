import { observePlayback, checkPlayback } from '../../tests/playback-observation.mjs';

export default async function ({ page, work, assert, width, browserName, checkBackground }) {
  const local = key => work.locator(`[data-${key}]`);
  const state = key => work.getAttribute(`data-${key}`);
  const plays = () => work.getAttribute('data-running');
  const svg = local('plane');
  const play = local('play');
  const cursor = local('cursor');
  const path = () => local('line').first().getAttribute('d');
  await svg.scrollIntoViewIfNeeded();
  await checkBackground();
  const start = Number(await state('step'));
  const shape = await path();
  assert.equal(start, 44);
  assert.equal(await local('line').count(), 12);
  assert.match(await local('theory').getAttribute('d'), /^M/);
  const layout = ['.dyson-tools', '[data-plane]', '.dyson-reading', '.dyson-key'];
  const controls = ['[data-play]', '[data-step]', '[data-reset]', '[data-size]', '[data-cursor]'];
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await observePlayback(work, controls, layout);
  await play.press('Space');
  await page.waitForFunction(initial => Number(document.querySelector('.dyson').dataset.step) >= initial + 4, start);
  assert.equal(await plays(), 'true');
  assert.notEqual(await path(), shape);
  await play.press('Enter');
  assert.equal(await plays(), 'false');
  assert(await play.evaluate(node => document.activeElement === node));
  const observation = await checkPlayback(page, assert);
  assert.deepEqual(observation.labels.map(change => change.label), ['一時停止', '再生']);

  await svg.scrollIntoViewIfNeeded();
  const box = await svg.boundingBox();
  const point = { x: box.width * .24, y: box.height / 2 };
  if (width === 390 && browserName === 'chromium') {
    const cdp = await page.context().newCDPSession(page);
    try {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x + point.x, y: box.y + point.y }] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } finally {
      await cdp.detach();
    }
  } else {
    await svg.click({ position: point });
  }
  assert.notEqual(await state('track'), '');
  assert(Number(await state('selected')) < Number(await state('step')));
  const tracked = await state('track');
  const rangeEnd = Number(await cursor.getAttribute('max'));
  assert.equal(rangeEnd, Number(await state('step')));
  await cursor.fill(String(Math.round(rangeEnd * .6)));
  assert.equal(Number(await state('selected')), Math.round(rangeEnd * .6));
  await cursor.press('ArrowRight');
  assert.equal(await state('track'), tracked);
  await cursor.press('ArrowUp');
  assert.notEqual(await state('track'), tracked);
  assert.equal(await work.locator('[data-line][data-high="true"]').count(), 1);

  await work.getByText('標本と配色').click();
  const beforePalette = await path();
  const beforeSelected = await state('selected');
  await local('palette').selectOption('botanical');
  assert.equal(await path(), beforePalette);
  assert.equal(await state('selected'), beforeSelected);
  await local('seed').fill('25');
  await local('seed-use').press('Enter');
  assert.notEqual(await path(), shape);
  await local('seed').fill('24');
  await local('seed-use').press('Enter');
  assert.equal(await path(), shape);
  await work.getByText('標本と配色').click();

  await local('size').selectOption('24');
  assert.equal(await local('line').count(), 24);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await play.press('Enter');
  await page.waitForFunction(initial => Number(document.querySelector('.dyson').dataset.step) >= initial + 1, start);
  await local('reset').press('Enter');
  assert.equal(await state('step'), String(start));
  assert.equal(await plays(), 'false');
  await local('step').press('Enter');
  assert.equal(await state('step'), String(start + 1));
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await observePlayback(work, controls, layout);
  await play.press('Enter');
  await page.waitForFunction(() => document.querySelector('.dyson').dataset.step === '128', { timeout: 12000 });
  assert.equal(await plays(), 'false');
  assert.equal(await local('step').getAttribute('aria-disabled'), 'true');
  await checkPlayback(page, assert);
  await checkBackground();

  // A stale disposer must not empty a newer mount on the same host.
  assert(await page.evaluate(async () => {
    const { mount } = await import('./view.js');
    const host = document.createElement('div');
    const first = await mount(host);
    host.querySelector('[data-play]').click();
    first.destroy();
    if (host.childElementCount || host.dataset.ready) return false;
    const next = await mount(host);
    first();
    const intact = host.dataset.ready === 'true' && host.childElementCount > 0;
    next();
    return intact && !host.childElementCount && !host.dataset.ready;
  }));
}
