export default async function ({ page, work, assert, settle, width, browserName }) {
  const rod = i => work.locator(`[data-rod="${i}"]`);
  const root = '[data-example="multi-euclidean-algorithm"]';
  const waitLengths = lengths => page.waitForFunction(([selector, expected]) =>
    document.querySelector(selector).dataset.lengths === expected, [root, lengths]);
  const tapKey = async (source, target) => {
    await rod(source).press('Enter');
    assert.equal(await rod(source).getAttribute('aria-pressed'), 'true');
    await rod(target).press('Space');
  };
  assert.equal(await work.getAttribute('data-lengths'), '42,30,18');
  assert.equal(await work.locator('.eu-lattice').count(), 0);

  await rod(0).scrollIntoViewIfNeeded();
  await rod(1).scrollIntoViewIfNeeded();
  const from = await rod(1).boundingBox();
  const to = await rod(0).boundingBox();
  const start = { x: from.x + from.width / 2, y: from.y + from.height / 2 };
  const end = { x: start.x, y: to.y + to.height / 2 };
  if (browserName === 'chromium' && width === 390) {
    const cdp = await page.context().newCDPSession(page);
    try {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [end] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } finally { await cdp.detach(); }
  } else {
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(end.x, end.y, { steps: 4 });
    await page.mouse.up();
  }
  await waitLengths('12,30,18');
  assert.equal(await work.locator('[data-remainder-guide] text').textContent(), '12');
  assert.equal(await work.locator('[data-row="0"][data-cut-remainder]').count(), 1);

  await tapKey(2, 1);
  await waitLengths('12,12,18');
  assert.equal(await work.locator('[data-row="1"][data-cut-remainder]').count(), 1);
  await tapKey(0, 2);
  await waitLengths('12,12,6');
  await tapKey(2, 0);
  await waitLengths('6,12,6');
  await tapKey(2, 1);
  await waitLengths('6,6,6');
  assert.equal(await work.getAttribute('data-unit'), '6');
  assert(await work.locator('[data-witness]').isVisible());
  assert((await work.locator('.eu-lattice').count()) > 10);
  assert.equal(await work.locator('.eu-visited').count(), 1);

  await work.getByRole('button', { name: '右へ 42' }).click();
  await work.getByRole('button', { name: '左へ 30' }).press('Enter');
  assert.equal(await work.getAttribute('data-position'), '12');
  assert.equal(await work.getAttribute('data-visited'), '3');
  assert.equal(await work.locator('.eu-jump').count(), 1);
  await work.getByRole('button', { name: '右へ 42' }).click();
  await work.getByRole('button', { name: '右へ 42' }).click();
  assert.equal(await work.getAttribute('data-position'), '96');
  assert.equal(await work.locator('.eu-jump').count(), 1);

  await tapKey(2, 1);
  await waitLengths('6,0,6');
  assert(await rod(1).isDisabled());
  assert.equal(await work.getAttribute('data-unit'), '6');
  await work.locator('[data-example-set]').selectOption('3');
  await waitLengths('36,28,12,20');
  assert.equal(await work.getAttribute('data-position'), '0');
  assert.equal(await work.getAttribute('data-visited'), '1');
  assert.equal(await work.locator('.eu-lattice').count(), 0);

  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await tapKey(2, 0);
  await page.waitForFunction(selector => document.querySelector(selector).dataset.cutting === 'true', root);
  assert(await work.locator('.eu-overlay').count());
  await work.locator('[data-reset]').click();
  await page.waitForTimeout(680);
  assert.equal(await work.getAttribute('data-lengths'), '36,28,12,20');
  assert.equal(await work.getAttribute('data-cutting'), 'false');
  assert.equal(await work.locator('.eu-overlay').count(), 0);
  await tapKey(2, 0);
  await work.locator('.eu-overlay[data-kind="tail"]').waitFor();
  await waitLengths('24,28,12,20');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await settle();
}
