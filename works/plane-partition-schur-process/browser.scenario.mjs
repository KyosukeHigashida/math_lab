import { observePlayback, checkPlayback } from '../../tests/playback-observation.mjs';
import { conditional, indexStates, specimen, times } from './model.js';

export default async function ({ page, work, assert, width, browserName, checkBackground }) {
  const q = key => work.locator(`[data-${key}]`);
  const timeline = index => q(`time-button="${index}"`);
  const field = key => work.getAttribute(`data-${key}`);
  const complete = () => page.waitForSelector('.schur-studio[data-phase="1.000"]');
  const footprint = q('solid').locator('.schur-footprint');
  const record = () => observePlayback(work,
    ['[data-draw]', '[data-reset]', '[data-weight]', '[data-palette]'],
    ['[data-stage]', '.schur-timeline', '.schur-probability', '.schur-controls']);
  await q('stage').scrollIntoViewIfNeeded();
  await checkBackground();
  assert.equal(await field('time'), '-1');
  assert.equal(await field('heights'), specimen.join(','));
  const reference = indexStates();
  const initial = reference.find(state => state.heights.join() === specimen.join());
  await page.emulateMedia({ reducedMotion: 'no-preference' });

  const previous = await q('particle="0"').getAttribute('cx');
  const edge = Number(await q('particle="2"').getAttribute('cx'));
  await record();
  await timeline(3).press('Enter');
  await page.waitForFunction(() => {
    const phase = Number(document.querySelector('.schur-studio').dataset.phase);
    return phase > .25 && phase < .85;
  });
  assert.equal(await field('time'), '0');
  assert.equal(await footprint.count(), 3);
  const moved = Number(await q('particle="2"').getAttribute('cx'));
  assert(moved > edge);
  assert(moved < Number(await q('particle="1"').getAttribute('cx')));
  await complete();
  assert.equal(await q('particle="0"').getAttribute('cx'), previous);
  assert.equal(await q('cell="2,0"').count(), 1);
  assert((await checkPlayback(page, assert)).labels.length === 0);

  await record();
  const cell = q('cell="2,0"');
  await cell.press('Space');
  await q('trace').waitFor({ state: 'visible' });
  const points = await q('trace').getAttribute('points');
  await page.waitForFunction(points =>
    document.querySelector('.schur-studio [data-trace]').getAttribute('points') !== points, points);
  assert.equal(await field('selection'), '2,0');
  assert((await q('solid').locator('[data-cube="2,0"][data-picked]').count()) > 0);
  await q('trace').waitFor({ state: 'hidden' });
  assert(await cell.evaluate(node => node === document.activeElement));
  await checkPlayback(page, assert);

  await timeline(3).press('ArrowLeft');
  assert.equal(await field('time'), '-1');
  assert(await timeline(2).evaluate(node => node === document.activeElement));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await complete();
  const sceneGeometry = () => q('stage').locator('polygon:not([data-trace]), [data-particle]').evaluateAll(nodes =>
    nodes.map(node => node.getAttribute('points') ?? node.getAttribute('cx')));
  const beforePalette = await sceneGeometry();
  for (const palette of ['obsidian', 'botanical', 'mineral']) {
    await q('palette').selectOption(palette);
    assert.deepEqual(await sceneGeometry(), beforePalette);
    assert.equal(await field('heights'), specimen.join(','));
    assert.equal(await field('time'), '-1');
  }
  const neutral = await q('chances').getAttribute('aria-label');
  await q('weight').selectOption('.5');
  assert.notEqual(await q('chances').getAttribute('aria-label'), neutral);
  await q('weight').selectOption('2');
  assert.notEqual(await q('chances').getAttribute('aria-label'), neutral);
  assert.equal(await field('heights'), specimen.join(','));
  const exact = conditional(reference, initial.shapes, 2, 2);
  assert.equal(Number(await field('outcomes')), exact.length);

  await q('draw').press('Enter');
  assert.equal(await field('time'), '0');
  assert.equal(await field('draws'), '1');
  const sample = await field('heights');
  const picked = reference.find(state => state.heights.join() === sample);
  assert.deepEqual(picked.shapes.slice(0, 3), initial.shapes.slice(0, 3));
  assert.equal(await field('phase'), '1.000');
  await q('draw').press('Enter');
  assert.equal(await field('draws'), '2');
  const second = await field('heights');
  const continued = reference.find(state => state.heights.join() === second);
  assert.deepEqual(continued.shapes.slice(0, 4), picked.shapes.slice(0, 4));
  await q('reset').press('Enter');
  await q('weight').selectOption('2');
  await q('draw').press('Enter');
  assert.equal(await field('heights'), sample);

  const last = timeline(6);
  await last.scrollIntoViewIfNeeded();
  if (width === 390 && browserName === 'chromium') {
    const rect = await last.boundingBox();
    const cdp = await page.context().newCDPSession(page);
    try {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [
        { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 },
      ] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } finally {
      await cdp.detach();
    }
  } else await last.click();
  assert.equal(await field('time'), String(times[6]));
  assert.equal(await field('shape'), '0,0,0');
  assert.equal(await q('draw').getAttribute('aria-disabled'), 'true');
  await q('draw').press('Enter');
  assert.equal(await field('heights'), sample);
  await q('reset').press('Enter');
  assert.equal(await field('heights'), specimen.join(','));
  assert.equal(await field('time'), '-1');
  assert.equal(await field('draws'), '0');
  await checkBackground();
}
