export default async function ({ page, work, assert }) {
  const start = await work.getAttribute('data-matrix');
  const x = work.getByRole('slider', { name: '横ずれを調整' });
  const bounds = await x.boundingBox();
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  await page.mouse.down();
  await page.mouse.move(bounds.x + bounds.width / 2 - bounds.width * .65, bounds.y + bounds.height / 2, { steps: 5 });
  await page.mouse.up();
  const moved = await work.getAttribute('data-matrix');
  assert.notEqual(moved, start);
  const tile = work.locator('[data-tile="0"]');
  await tile.scrollIntoViewIfNeeded();
  const first = await tile.boundingBox();
  const second = await work.locator('[data-tile="1"]').boundingBox();
  await page.mouse.move(first.x + first.width / 2, first.y + first.height / 2);
  await page.mouse.down();
  await page.mouse.move(second.x + second.width / 2, second.y + second.height / 2, { steps: 4 });
  await page.mouse.up();
  assert.equal(await work.getAttribute('data-order'), 'yx');
  assert.notEqual(await work.getAttribute('data-matrix'), moved);
  await x.press('Home');
  assert.equal(await work.locator('[data-unit]').getAttribute('points'), await work.locator('[data-other]').getAttribute('points'));
  await tile.press('ArrowRight');
  assert.equal(await work.getAttribute('data-order'), 'xy');
  assert.equal(await work.locator('[data-unit]').getAttribute('points'), await work.locator('[data-other]').getAttribute('points'));
  await work.getByRole('button', { name: '初期状態へ' }).click();
  assert.equal(await work.getAttribute('data-matrix'), start);
}
