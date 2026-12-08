export default async function ({ page, work, assert, browserName, width }) {
  const svg = work.getByRole('grid');
  const cell = index => svg.locator(`[data-cell="${index}"]`);
  const counts = () => work.getAttribute('data-remaining');
  const message = () => work.locator('[data-next]').innerText();
  const point = async index => {
    const rect = await cell(index).boundingBox();
    return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
  };

  assert.equal(await counts(), '30,32');
  await svg.scrollIntoViewIfNeeded();
  const a = await point(9), b = await point(10), c = await point(17);
  if (browserName === 'chromium' && width === 390) {
    const touch = await page.context().newCDPSession(page);
    try {
      await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [a] });
      await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [b] });
      await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } finally { await touch.detach(); }
  } else {
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 4 });
    await page.mouse.up();
  }
  assert.equal(await counts(), '29,31');
  assert.match(await message(), /一マスずつ/);
  assert.equal(await cell(9).getAttribute('data-kind'), 'ドミノの端');
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(c.x, c.y, { steps: 4 });
  await page.mouse.up();
  assert.equal(await counts(), '29,31');
  assert.equal(await cell(10).getAttribute('data-kind'), '空き');
  assert.equal(await cell(17).getAttribute('data-kind'), 'ドミノの端');
  await cell(17).press('Delete');
  assert.equal(await counts(), '30,32');

  await cell(9).press('Enter');
  await cell(9).press('ArrowRight');
  await page.keyboard.press('Enter');
  assert.equal(await counts(), '29,31');

  const cut = work.getByRole('checkbox', { name: 'マスの切り取り' });
  await cut.check();
  await cell(9).press('Enter');
  assert.equal(await counts(), '29,31');
  await cell(0).press('Enter');
  assert.equal(await counts(), '30,31');
  await cell(2).press('Enter');
  assert.equal(await counts(), '29,31');

  await work.locator('[data-example-choice]').selectOption('pocket');
  assert.equal(await counts(), '30,30');
  assert.equal(await work.getAttribute('data-outcome'), 'equal');
  await cell(0).press('Enter');
  assert.equal(await work.locator('.mc-target').count(), 0);
  await work.getByRole('button', { name: 'やり直す' }).click();
  assert.equal(await work.getAttribute('data-cuts'), '4');
  assert.equal(await work.getAttribute('data-pieces'), '0');
  await work.getByText('白黒の差から何が分かる？').click();
  assert(await work.locator('mjx-container').first().isVisible());
}
