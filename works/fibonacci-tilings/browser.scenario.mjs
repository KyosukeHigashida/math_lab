import { observePlayback, checkPlayback } from "../../tests/playback-observation.mjs";
export default async function ({ page, work, width, browserName, assert, checkBackground }) {
  const cell = index => work.locator(`[data-cell="${index}"]`);
  const pick = size => work.locator(`[data-pick="${size}"]`);
  const boardTiles = work.locator('.ft-board-tiles .ft-piece');
  const remaining = () => work.getAttribute('data-remaining');
  const larger = work.getByRole('button', { name: '盤を一マス長くする' });
  const smaller = work.getByRole('button', { name: '盤を一マス短くする' });
  assert.equal(await remaining(), '5');

  await pick(2).scrollIntoViewIfNeeded();
  const from = await pick(2).boundingBox(), to = await cell(0).boundingBox();
  const x = from.x + from.width / 2, y = from.y + from.height / 2;
  const tx = to.x + to.width / 2, ty = to.y + to.height / 2;
  if (width === 390 && browserName === 'chromium') {
    const cdp = await page.context().newCDPSession(page);
    try {
      await cdp.send('Input.dispatchTouchEvent', { touchPoints: [{ x, y }], type: 'touchStart' });
      await cdp.send('Input.dispatchTouchEvent', { touchPoints: [{ x: tx, y: ty }], type: 'touchMove' });
      await cdp.send('Input.dispatchTouchEvent', { touchPoints: [], type: 'touchEnd' });
    } finally { await cdp.detach(); }
  } else {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(tx, ty, { steps: 8 });
    await page.mouse.up();
  }
  assert.equal(await boardTiles.count(), 1);
  assert.equal(await remaining(), '3');
  await cell(4).click();
  assert.equal(await remaining(), '3');

  await cell(1).focus();
  await page.keyboard.press('Enter');
  assert.equal(await remaining(), '5');
  await page.keyboard.press('ArrowRight');
  assert.equal(await page.evaluate(() => document.activeElement.dataset.cell), '2');
  await page.keyboard.press('Space');
  assert.equal(await remaining(), '3');
  await work.getByRole('button', { name: '空に戻す' }).click();
  assert.equal(await remaining(), '5');

  const atlas = work.locator('.ft-atlas');
  await atlas.locator(':scope > summary').click();
  assert.equal(await atlas.locator('[data-tiling]').count(), 8);
  assert.equal(await atlas.locator('[data-group]').count(), 1);
  assert.equal(await atlas.locator('[data-equivalence]').isHidden(), true);
  await atlas.locator('[data-tiling="221"]').click();
  assert(await atlas.locator('[data-head]').isVisible());
  const proof = atlas.locator('[data-proof]');
  assert.equal(await atlas.locator('[data-tiling="221"]').getAttribute('aria-pressed'), 'true');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await observePlayback(work, ['[data-restore]']);
  await proof.locator('[data-head]').press('Enter');
  assert.equal(await proof.getAttribute('data-phase'), 'removed');
  await proof.locator('[data-tail]').first().waitFor();
  await checkBackground();
  const original = await proof.locator('[data-tail]').first().boundingBox();
  await proof.locator('xpath=.').and(work.locator('[data-phase="aligned"]')).waitFor();
  await page.waitForFunction(() => document.querySelector('[data-tail-group]').getAnimations().every(animation => animation.playState === 'finished'));
  const moved = await proof.locator('[data-tail]').first().boundingBox();
  assert(moved.x < original.x && moved.y > original.y);
  const target = await proof.locator('.ft-short-lane i').first().boundingBox();
  assert(Math.abs(target.x - moved.x) < 1 && Math.abs(target.y - moved.y) < 1);
  assert.match(await atlas.locator('[data-proof-note]').textContent(), /3 マス/u);

  await atlas.locator('[data-restore]').click();
  await checkPlayback(page, assert);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await proof.locator('[data-head]').press('Enter');
  assert.equal(await proof.getAttribute('data-phase'), 'aligned');
  assert(await atlas.locator('[data-restore]').isVisible());
  await atlas.locator('[data-tiling="122"]').press('Enter');
  assert(await proof.locator('[data-head]').evaluate(node => node === document.activeElement));
  await page.keyboard.press('Space');
  assert.equal(await proof.locator('.ft-short-lane i').count(), 4);
  assert.match(await atlas.locator('[data-proof-note]').textContent(), /4 マス/u);
  assert.equal(await remaining(), '5');
  await smaller.click();
  const experiment = atlas.locator('[data-experiment]');
  const next = experiment.locator('[data-step="1"]'), back = experiment.locator('[data-step="-1"]');
  const ids = () => experiment.locator('[data-tiling]').evaluateAll(nodes => nodes.map(node => node.dataset.tiling));
  const originalIds = await ids();
  assert.deepEqual(originalIds, ['1111','211','121','112','22']);
  const tracked = experiment.locator('[data-tiling="211"]');
  await tracked.press('Enter');
  const handle = await tracked.elementHandle();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await next.press('Enter');
  assert.equal(await experiment.getAttribute('data-stage'), '1');
  assert.deepEqual(await experiment.locator('[data-group="1"] [data-tiling]').count(), 3);
  assert.deepEqual(await experiment.locator('[data-group="2"] [data-tiling]').count(), 2);
  await back.press('Enter');
  assert.deepEqual(await ids(), originalIds);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (let stage = 1; stage <= 5; stage++) {
    await next.press('Enter');
    assert.equal(await experiment.getAttribute('data-stage'), String(stage));
    assert.equal(await tracked.evaluate((node, previous) => node === previous, handle), true);
    assert.equal(await tracked.getAttribute('aria-pressed'), 'true');
    if (stage < 5) assert(await experiment.locator('[data-equivalence]').isHidden());
  }
  const pairs = await experiment.locator('[data-tiling]').evaluateAll(nodes => nodes.map(node => [node.dataset.tiling.slice(1), node.querySelector('[data-target]').dataset.target]));
  assert(pairs.every(([source, short]) => source === short));
  assert.equal(await experiment.locator('[data-counts]').textContent(), '全 5 通り ＝ 3 通り ＋ 2 通り');
  for (let stage = 4; stage >= 0; stage--) await back.press('Enter');
  assert.deepEqual(await ids(), originalIds);
  assert.equal(await tracked.evaluate((node, previous) => node === previous, handle), true);
  await handle.dispose();

  for (let i = 0; i < 3; i++) await larger.click();
  assert(await larger.isDisabled());
  for (let i = 0; i < 5; i++) await next.press('Enter');
  assert.equal(await experiment.locator('[data-tiling]').count(), 21);
  assert.equal(await experiment.locator('[data-counts]').textContent(), '全 21 通り ＝ 13 通り ＋ 8 通り');
  const rects = await experiment.locator('[data-tiling]').evaluateAll(rows => rows.map(row => row.getBoundingClientRect().toJSON()));
  assert(rects.every(rect => rect.width >= 44 && rect.height >= 44));
  await work.getByRole('button', { name: '空に戻す' }).click();
  assert.equal(await experiment.getAttribute('data-stage'), '0');
  assert.equal(await proof.getAttribute('data-phase'), 'ready');
  for (let i = 0; i < 6; i++) await smaller.click();
  assert(await next.isHidden());
  assert.equal(await experiment.locator('[data-tiling]').count(), 1);
  await smaller.click();
  assert(await smaller.isDisabled());
  assert(await next.isHidden());
  assert.equal(await experiment.locator('[data-tiling]').count(), 1);
  assert.equal(await proof.locator('[data-head]').count(), 0);
  assert.match(await experiment.locator('[data-atlas-note]').textContent(), /一通り/u);
  assert.equal(await remaining(), '0');
  const summary = page.locator('.work-background summary');
  await summary.click();
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await summary.click();
}
