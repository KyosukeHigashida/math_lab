import { observePlayback, checkPlayback } from '../../tests/playback-observation.mjs';
import { legal, specimen, volume } from './model.js';

export default async function ({ page, work, assert, width, browserName, checkBackground }) {
  const stage = work.locator('.pp-stage');
  const pins = stage.locator('[data-pin]:visible');
  const button = name => work.locator(`[data-${name}]`);
  const state = name => work.getAttribute(`data-${name}`);
  const awaitPhase = phase => page.waitForSelector(`.pp-studio[data-phase="${phase}"]`);
  const initialVolume = volume(specimen);
  await stage.waitFor();
  await stage.scrollIntoViewIfNeeded();
  assert.equal(await pins.count(), specimen.filter((_, index) => legal(specimen, index, 1)).length);
  assert.equal(await stage.locator('[data-face]').count(), 75);
  assert.equal(await stage.locator('[data-pin][data-cue]:visible').count(), 1);
  const layout = ['.pp-tools', '.pp-stage', '.pp-reading'];
  const controls = ['[data-mode]', '[data-project]', '[data-undo]', '[data-reset]', '[data-palette]'];
  await checkBackground();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await observePlayback(work, controls, layout);
  if (width === 390 && browserName === 'chromium') {
    const pin = await pins.first().boundingBox();
    const cdp = await page.context().newCDPSession(page);
    try {
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [{ x: pin.x + pin.width / 2, y: pin.y + pin.height / 2 }],
      });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } finally {
      await cdp.detach();
    }
  } else {
    await pins.first().click();
  }
  assert.equal(await state('volume'), String(initialVolume + 1));
  const selected = (await state('selection')).split(' ');
  assert.equal(selected.length, 3);
  const outlines = stage.locator('[data-outline]');
  assert.equal(await outlines.count(), 3);
  const initialPath = await outlines.first().getAttribute('d');
  const firstTile = await stage.locator('[data-face]').first().elementHandle();
  const obliqueSeam = await firstTile.evaluate(node => getComputedStyle(node).stroke);
  await button('project').press('Enter');
  await page.waitForFunction(() => {
    const phase = Number(document.querySelector('.pp-studio').dataset.phase);
    return phase > .15 && phase < .85;
  });
  assert.notEqual(await outlines.first().getAttribute('d'), initialPath);
  assert.equal(await state('selection'), selected.join(' '));
  assert.equal(await state('volume'), String(initialVolume + 1));
  await awaitPhase('1.000');
  assert.deepEqual((await outlines.evaluateAll(nodes => nodes.map(node => node.dataset.outline))).sort(), [...selected].sort());
  assert(await firstTile.evaluate(node => node === document.querySelector('[data-face]')));
  assert.notEqual(await firstTile.evaluate(node => getComputedStyle(node).stroke), obliqueSeam);
  assert(await button('project').evaluate(node => node === document.activeElement));
  const result = await checkPlayback(page, assert);
  assert.deepEqual(result.labels.map(item => item.label), ['立体に戻す']);

  const shape = await stage.locator('[data-face]').first().getAttribute('d');
  for (const palette of ['obsidian', 'botanical', 'mineral']) {
    await button('palette').selectOption(palette);
    assert.equal(await state('selection'), selected.join(' '));
    assert.equal(await state('volume'), String(initialVolume + 1));
    assert.equal(await state('phase'), '1.000');
    assert.equal(await stage.locator('[data-face]').first().getAttribute('d'), shape);
  }
  await observePlayback(work, controls, layout);
  await button('project').press('Space');
  await page.waitForFunction(() => Number(document.querySelector('.pp-studio').dataset.phase) < .8);
  await button('project').press('Space');
  await awaitPhase('1.000');
  const reversed = await checkPlayback(page, assert);
  assert.deepEqual(reversed.labels.map(item => item.label), ['平面に映す', '立体に戻す']);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await button('undo').press('Enter');
  assert.equal(await state('volume'), String(initialVolume));
  await button('mode="-1"').press('Enter');
  await pins.first().press('Space');
  assert.equal(await state('volume'), String(initialVolume - 1));
  assert(await work.evaluate(root => root.contains(document.activeElement)));
  await button('reset').press('Enter');
  assert.equal(await state('volume'), String(initialVolume));
  assert.equal(await state('phase'), '0.000');
  assert.equal(await button('undo').getAttribute('aria-disabled'), 'true');
  await checkBackground();
}
