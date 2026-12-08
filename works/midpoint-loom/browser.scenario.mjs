export default async function ({ page, work, assert }) {
  const point = work.locator('[data-vertex="0"]');
  const center = work.locator('[data-center]');
  const first = await center.getAttribute('transform');
  const box = await point.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 26, box.y + box.height / 2 + 18, { steps: 4 });
  await page.mouse.up();
  assert.notEqual(await center.getAttribute('transform'), first);
  await point.press('ArrowUp');
  const edited = await center.getAttribute('transform');
  await work.locator('[name=speed]').selectOption('350');
  await work.locator('[data-play]').click();
  await page.waitForFunction(() => Number(document.querySelector('[data-example]').dataset.result) >= 2);
  await work.locator('[data-play]').click();
  assert.equal(await center.getAttribute('transform'), edited);
  const paused = await work.locator('[data-current]').getAttribute('points');
  await page.waitForTimeout(400);
  assert.equal(await work.locator('[data-current]').getAttribute('points'), paused);
  await work.locator('[data-reset]').click();
  assert.equal(await center.getAttribute('transform'), first);
}
