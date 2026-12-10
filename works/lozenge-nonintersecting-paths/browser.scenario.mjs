import { observePlayback, checkPlayback } from '../../tests/playback-observation.mjs';
import { box, specimen, edit, canEdit, pathsFromHeights } from './model.js';

export default async function ({ page, work, assert, width, browserName, checkBackground }) {
  const q = selector => work.locator(selector);
  const map = async () => (await work.getAttribute('data-height-map')).split(',').map(Number);
  const phase = value => page.waitForSelector(`.lnp-studio[data-phase="${value}"]`);
  const lineup = ['button[data-view]', 'button[data-edit]', '[data-reset]', '[data-palette]'];
  const stable = ['.lnp-tools', '.lnp-stage', '.lnp-foot', '[data-status]'];
  const tile = q('[data-tile="z-2-1"]');
  const line = q('[data-line="1"]');

  await checkBackground();
  assert.deepEqual(await map(), [...specimen]);
  assert.equal(await q('[data-tile]').count(), 56);
  assert.equal(await q('[data-line]').count(), 4);
  const shape = await tile.getAttribute('d');
  const initialLine = await line.getAttribute('d');

  // The second row is initially active. Choose a different row from the figure.
  const targetIndex = 16;
  const target = q(`[data-target="${targetIndex}"]`);
  await target.scrollIntoViewIfNeeded();
  if (width === 390 && browserName === 'chromium') {
    const bounds = await target.boundingBox();
    const cdp = await page.context().newCDPSession(page);
    try {
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [{ x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 }],
      });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } finally {
      await cdp.detach();
    }
  } else await target.click();
  assert.equal(await work.getAttribute('data-row'), '3');
  assert.equal(await q('[data-band][data-selected]').count(), box.columns + box.ceiling);
  await target.press('ArrowUp');
  const nextIndex = targetIndex - box.columns;
  assert(await q(`[data-target="${nextIndex}"]`).evaluate(node => node === document.activeElement));
  await q(`[data-target="${nextIndex}"]`).press('Space');
  assert.equal(await work.getAttribute('data-row'), '2');

  // Check the initial reveal frame, independent geometry, and a mid-flight reversal.
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await observePlayback(work, lineup, stable, ['[data-status]']);
  await q('button[data-view="2"]').press('Enter');
  await page.waitForFunction(() => {
    const t = Number(document.querySelector('.lnp-studio').dataset.phase);
    return t > .14 && t < .54;
  });
  assert.equal(await tile.getAttribute('d'), shape);
  assert.equal(await line.getAttribute('d'), initialLine);
  assert.notEqual(await q('[data-line="2"]').evaluate(el => el.style.strokeDasharray), '1, 1');
  await q('button[data-view="1"]').click();
  await phase('0.570');
  assert(await q('button[data-view="1"]').evaluate(node => node === document.activeElement));
  await q('button[data-view="2"]').press('Space');
  await phase('1.000');
  const sequence = await checkPlayback(page, assert);
  assert.deepEqual(sequence.labels, []);
  assert.deepEqual(sequence.text, []);
  await checkBackground();

  // Render identical state across palettes; one inverse-bijection edit moves exactly one corner.
  for (const palette of ['obsidian', 'botanical', 'mineral']) {
    await q('[data-palette]').selectOption(palette);
    assert.equal(await work.getAttribute('data-palette'), palette);
    assert.equal(await tile.getAttribute('d'), shape);
    assert.equal(await line.getAttribute('d'), initialLine);
    assert.deepEqual(await map(), [...specimen]);
  }
  const changeIndex = specimen.findIndex((_, index) => canEdit(specimen, index, 1));
  const changedRow = Math.floor(changeIndex / box.columns);
  const changedPath = q(`[data-line="${changedRow}"]`);
  const geometry = await changedPath.getAttribute('d');
  const unchangedPath = q(`[data-line="${(changedRow + 1) % box.rows}"]`);
  const neighbor = await unchangedPath.getAttribute('d');
  await observePlayback(work, lineup, stable, ['[data-status]']);
  await q('button[data-edit="1"]').click();
  const edited = q(`[data-target="${changeIndex}"]`);
  await edited.press('Enter');
  const outcome = edit(specimen, changeIndex, 1);
  assert.deepEqual(await map(), outcome);
  await page.waitForFunction(({ pathRow, before }) => document.querySelector(`[data-line="${pathRow}"]`).getAttribute('d') !== before,
    { pathRow: changedRow, before: geometry });
  assert.equal(await unchangedPath.getAttribute('d'), neighbor);
  const stats = await checkPlayback(page, assert);
  assert.deepEqual(stats.labels, []);
  assert(stats.text.length <= 2);
  assert.equal(pathsFromHeights(outcome).length, box.rows);

  // Operate without motion, keeping focus and the round-trip stable through reset.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await q('button[data-view="0"]').press('Enter');
  await phase('0.000');
  assert.deepEqual(await map(), outcome);
  await q('button[data-edit="-1"]').press('Enter');
  await edited.press('Space');
  assert.deepEqual(await map(), [...specimen]);
  await q('[data-reset]').press('Enter');
  assert.equal(await work.getAttribute('data-mode'), '0');
  assert.equal(await work.getAttribute('data-row'), '1');
  assert.equal(await tile.getAttribute('d'), shape);
  assert.equal(await changedPath.getAttribute('d'), geometry);
  assert.equal(await q('button[data-view="0"]').getAttribute('aria-pressed'), 'true');
  await checkBackground();
}
