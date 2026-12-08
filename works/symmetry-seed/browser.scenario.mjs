export default async function ({ page, work, assert }) {
  const disk = work.getByRole('application');
  const source = work.locator('[data-source]');
  const old = await source.getAttribute('d');
  assert.equal(await work.getAttribute('data-orbit'), '12');
  const box = await disk.boundingBox();
  await page.mouse.move(box.x + .34 * box.width, box.y + .25 * box.height);
  await page.mouse.down();
  await page.mouse.move(box.x + .46 * box.width, box.y + .34 * box.height, { steps: 5 });
  await page.mouse.up();
  assert.notEqual(await source.getAttribute('d'), old);
  assert.equal(await work.locator('[data-clones] path').count(), 11);
  await disk.press('Home');
  assert.equal(await work.getAttribute('data-orbit'), '1');
  assert.equal(await work.locator('[data-clones] path').count(), 11);
  await work.getByRole('slider', { name: '回転の分割数' }).fill('24');
  assert.equal(await work.locator('[data-clones] path').count(), 47);
  await work.getByRole('checkbox', { name: '鏡映も映す' }).uncheck();
  assert.equal(await work.locator('[data-clones] path').count(), 23);
  await disk.press('Space');
  await disk.press('ArrowUp');
  await disk.press('ArrowRight');
  await disk.press('Enter');
  assert.match(await source.getAttribute('d'), /L/);
  await work.getByRole('button', { name: '初期状態へ' }).click();
  assert.equal(await source.getAttribute('d'), old);
}
