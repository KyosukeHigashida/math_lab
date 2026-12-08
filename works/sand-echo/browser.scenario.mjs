export default async function ({ page, work, assert }) {
  const field = work.locator('[data-field]');
  const bounds = await field.boundingBox();
  await page.mouse.click(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  assert.equal(await work.getAttribute('data-drops'), '1');
  assert.equal(await work.getAttribute('data-stable'), 'false');
  assert.equal(await work.getAttribute('data-wave'), '0');
  await field.press('Space');
  assert.equal(await work.getAttribute('data-wave'), '1');
  await field.press('Space');
  assert.equal(await work.getAttribute('data-wave'), '2');
  await work.getByRole('combobox', { name: '色', exact: true }).selectOption('trace');
  await work.getByRole('combobox', { name: '刻み' }).selectOption('24');
  await work.getByRole('button', { name: '波を進める' }).click();
  await page.waitForSelector('[data-stable=true]');
  assert.equal(await work.getAttribute('data-wave'), '41');
  assert.equal(await work.getAttribute('data-escaped'), '164');
  await work.getByRole('button', { name: '地面を戻す' }).click();
  assert.equal(await work.getAttribute('data-drops'), '0');
  await field.press('ArrowRight');
  await field.press('Enter');
  assert.equal(await work.getAttribute('data-drops'), '1');
  assert.equal(await work.getAttribute('data-paused'), 'true');
}
