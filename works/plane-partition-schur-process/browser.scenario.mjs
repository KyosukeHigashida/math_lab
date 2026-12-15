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
  await page.evaluate(() => new Promise(resolve =>
    requestAnimationFrame(() => requestAnimationFrame(resolve))));

  const previous = await q('particle="0"').getAttribute('cx');
  const edge = Number(await q('particle="2"').getAttribute('cx'));
  await record();
  await work.evaluate(root => {
    const samples = [];
    const observer = new MutationObserver(() => {
      const phase = Number(root.dataset.phase);
      if (phase <= 0 || phase >= 1) return;
      samples.push({
        time: root.dataset.time,
        footprint: root.querySelectorAll('[data-solid] .schur-footprint').length,
        moved: Number(root.querySelector('[data-particle="2"]').getAttribute('cx')),
        neighbor: Number(root.querySelector('[data-particle="1"]').getAttribute('cx')),
      });
    });
    observer.observe(root, { attributes: true, attributeFilter: ['data-phase'] });
    root.takeSchurFrames = () => {
      observer.disconnect();
      delete root.takeSchurFrames;
      return samples;
    };
  });
  await timeline(3).press('Enter');
  await complete();
  assert.equal(await field('time'), '0');
  assert.equal(await footprint.count(), 3);
  const middle = await work.evaluate(root => root.takeSchurFrames());
  assert(middle.some(frame => frame.time === '0' && frame.footprint === 3
    && frame.moved > edge && frame.moved < frame.neighbor), 'capture a moving particle between its neighbors');
  assert.equal(await q('particle="0"').getAttribute('cx'), previous);
  assert.equal(await q('cell="2,0"').count(), 1);
  assert((await checkPlayback(page, assert)).labels.length === 0);

  await record();
  const cell = q('cell="2,0"');
  await q('trace').evaluate(trace => {
    const points = new Set();
    const observer = new MutationObserver(() => {
      if (!trace.hasAttribute('hidden')) points.add(trace.getAttribute('points'));
    });
    observer.observe(trace, { attributes: true, attributeFilter: ['hidden', 'points'] });
    trace.takePoints = () => {
      observer.disconnect();
      delete trace.takePoints;
      return points.size;
    };
  });
  await cell.press('Space');
  assert.equal(await field('selection'), '2,0');
  assert((await q('solid').locator('[data-cube="2,0"][data-picked]').count()) > 0);
  await page.waitForFunction(() => document.querySelector('.schur-studio [data-trace]').hasAttribute('points'));
  await q('trace').waitFor({ state: 'hidden' });
  assert(await q('trace').evaluate(trace => trace.takePoints()) >= 2, 'capture moving correspondence before hiding');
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
  const inspect = q('choice="1"');
  if (width === 390 && browserName === 'chromium') {
    await inspect.scrollIntoViewIfNeeded();
    const box = await inspect.boundingBox();
    const cdp = await page.context().newCDPSession(page);
    try {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [
        { x: box.x + box.width / 2, y: box.y + box.height / 2 },
      ] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } finally {
      await cdp.detach();
    }
  } else await inspect.press('Enter');
  assert.equal(await inspect.getAttribute('aria-pressed'), 'true');
  assert.equal(await q('segment="1"').getAttribute('data-highlight'), '');
  assert.match(await q('inspection').textContent(), /10\.0%/);
  await inspect.press('ArrowRight');
  assert.equal(await q('choice="2"').getAttribute('aria-pressed'), 'true');
  assert.match(await q('inspection').textContent(), /25\.0%/);
  await q('segment="3"').click();
  assert.equal(await q('choice="3"').getAttribute('aria-pressed'), 'true');
  assert.equal(await field('draws'), '0');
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
  const group = exact.find(entry => entry.shape.join() === picked.shapes[3].join());
  const percent = (100 * group.mass / exact.reduce((n, g) => n + g.mass, 0)).toFixed(1);
  assert.equal(await q('result').getAttribute('aria-label'), `引いた形 (${group.shape.join(', ')}) ${percent}%`);
  await q('choice="0"').click();
  assert((await q('result').textContent()).includes(percent + '%'));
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
  assert.equal(await q('choice').count(), 0);
  assert.equal(await q('result').textContent(), '');
  assert.equal(await q('inspection').textContent(), '最後の断面です');
  assert.equal(await q('draw').getAttribute('aria-disabled'), 'true');
  await q('draw').press('Enter');
  assert.equal(await field('heights'), sample);
  await q('reset').press('Enter');
  assert.equal(await field('heights'), specimen.join(','));
  assert.equal(await field('time'), '-1');
  assert.equal(await field('draws'), '0');
  await checkBackground();
}
