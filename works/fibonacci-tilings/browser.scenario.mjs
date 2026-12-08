export default async function ({ page, work, width, browserName, assert }) {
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
  await atlas.locator('summary').click();
  assert.equal(await atlas.locator('[data-tiling]').count(), 8);
  assert.deepEqual(await atlas.locator('.ft-group h3 span').allTextContents(), ['5 通り', '3 通り']);
  await atlas.locator('[data-tiling="221"]').click();
  const proof = atlas.locator('[data-proof]');
  assert.equal(await atlas.locator('[data-tiling="221"]').getAttribute('aria-pressed'), 'true');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await proof.locator('[data-head]').press('Enter');
  assert.equal(await proof.getAttribute('data-phase'), 'removed');
  await proof.locator('[data-tail]').first().waitFor();
  const original = await proof.locator('[data-tail]').first().boundingBox();
  await proof.locator('xpath=.').and(work.locator('[data-phase="aligned"]')).waitFor();
  await page.waitForFunction(() => document.querySelector('[data-tail-group]').getAnimations().every(animation => animation.playState === 'finished'));
  const moved = await proof.locator('[data-tail]').first().boundingBox();
  assert(moved.x < original.x && moved.y > original.y);
  const target = await proof.locator('.ft-short-lane i').first().boundingBox();
  assert(Math.abs(target.x - moved.x) < 1 && Math.abs(target.y - moved.y) < 1);
  assert.match(await atlas.locator('[data-proof-note]').textContent(), /3 マス/u);

  await atlas.locator('[data-restore]').click();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await proof.locator('[data-head]').press('Enter');
  assert.equal(await proof.getAttribute('data-phase'), 'aligned');
  await atlas.locator('[data-restore]').click();
  await atlas.locator('[data-tiling="11111"]').click();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await proof.locator('[data-head]').press('Enter');
  assert.equal(await proof.getAttribute('data-phase'), 'removed');
  await larger.click();
  await larger.click();
  assert.equal(await proof.getAttribute('data-phase'), 'ready');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  assert.equal(await atlas.locator('[data-tiling]').count(), 21);
  assert(await larger.isDisabled());
  for (let i = 0; i < 7; i++) await smaller.click();
  assert(await smaller.isDisabled());
  assert.equal(await atlas.locator('[data-tiling]').count(), 1);
  assert.equal(await proof.locator('[data-head]').count(), 0);
  assert.match(await atlas.locator('[data-proof-caption]').textContent(), /一通り/u);
  assert.equal(await remaining(), '0');
  await work.locator('.ft-explanation summary').click();
}
