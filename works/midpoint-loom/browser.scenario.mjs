export default async function ({ page, work, assert, width, browserName }) {
  const point = work.locator('[data-vertex="0"]');
  const center = work.locator('[data-center]');
  const first = await center.getAttribute('transform');
  assert(await work.locator('.loom-spectra').isHidden());
  await work.locator('[data-compare]').press('Enter');
  assert(await work.locator('.loom-spectra').isVisible());
  const slow = work.locator('button[data-mode="1"]').first(), fast = work.locator('button[data-mode="2"]').first();
  await fast.press('Space');
  assert.equal(await work.getAttribute('data-focus-mode'), '2');
  assert.equal(await fast.getAttribute('aria-pressed'), 'true');
  if (width === 390 && browserName === 'chromium') {
    const client = await page.context().newCDPSession(page);
    await point.scrollIntoViewIfNeeded();
    const box = await point.boundingBox();
    const mid = {x:box.x+box.width/2,y:box.y+box.height/2};
    try {
      await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[mid]});
      await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:mid.x+26,y:mid.y+22}]});
      await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      assert.notEqual(await center.getAttribute('transform'),first);
    } finally { await client.detach(); }
  }
  await point.scrollIntoViewIfNeeded();
  const box = await point.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 26, box.y + box.height / 2 + 18, { steps: 4 });
  await page.mouse.up();
  assert.notEqual(await center.getAttribute('transform'), first);
  await point.press('ArrowUp');
  assert.equal(await work.locator('[data-direction]').getAttribute('hidden'), null);
  assert.equal(await point.getAttribute('data-active'), 'true');
  const edited = await center.getAttribute('transform');
  await work.locator('[name=speed]').selectOption('350');
  await work.locator('[data-play]').click();
  await page.waitForFunction(() => Number(document.querySelector('[data-example]').dataset.result) >= 2);
  await work.locator('[data-play]').click();
  assert.equal(await center.getAttribute('transform'), edited);
  const amplitude = async panel => Number((await panel.locator('[data-amplitude]').textContent()).match(/[0-9.]+/)[0]);
  assert(await amplitude(slow) > await amplitude(fast));
  const paused = await work.locator('[data-current]').getAttribute('points');
  await page.waitForTimeout(400);
  assert.equal(await work.locator('[data-current]').getAttribute('points'), paused);
  const time = work.locator('[name=generation]');
  await time.fill('3');
  assert.equal(await work.getAttribute('data-result'), '3');
  const third = await work.locator('[data-current]').getAttribute('points');
  await time.press('Home');
  assert.equal(await work.getAttribute('data-result'), '0');
  assert.notEqual(await work.locator('[data-current]').getAttribute('points'), third);
  await time.fill('3');
  assert.equal(await work.locator('[data-current]').getAttribute('points'), third);
  await work.locator('[data-step]').press('Enter');
  assert.equal(await work.getAttribute('data-result'), '4');
  await work.locator('[data-reset]').click();
  assert.equal(await center.getAttribute('transform'), first);
  assert.equal(await work.getAttribute('data-focus-mode'), '0');
  assert.equal(await amplitude(slow), 100);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await work.locator('[data-play]').click();
  await page.waitForFunction(() => document.querySelector('[data-example]').dataset.playing === 'true');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForFunction(() => document.querySelector('[data-example]').dataset.playing === 'false');
  await work.locator('[data-reset]').click();
}
