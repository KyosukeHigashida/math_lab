export default async function ({ page, work, assert }) {
  const road = work.locator('[data-road]');
  const bounds = await road.boundingBox();
  const x = (cell) => bounds.x + (cell + 0.5) * bounds.width / 36;
  const y = bounds.y + 40 * bounds.height / 368;
  await page.mouse.move(x(7), y);
  await page.mouse.down();
  await page.mouse.move(x(5), y, { steps: 5 });
  await page.mouse.up();
  assert.equal(await work.getAttribute('data-cars'), '19');
  assert.match(await work.locator('[data-observation]').textContent(), /車の場所を移しました/);
  await page.mouse.click(x(7), y);
  assert.equal(await work.getAttribute('data-cars'), '20');
  await road.press('Enter');
  assert.equal(await work.getAttribute('data-cars'), '19');
  const state = await work.getAttribute('data-jam-tails');
  assert.ok(state.length);
  await road.press('Space');
  assert.equal(await work.getAttribute('data-tick'), '1');
  assert.equal(await work.getAttribute('data-tracked-car'), '21');
  assert.equal(await work.getAttribute('data-track-length'), '2');
  await work.getByRole('combobox', { name: '速さ' }).selectOption('210');
  await work.getByRole('button', { name: '走らせる' }).click();
  await page.waitForFunction(previous => {
    const data = document.querySelector('[data-example]').dataset;
    return Number(data.tick) >= 3 && data.jamTails !== previous;
  }, state);
  await work.getByRole('button', { name: '停止' }).click();
  const stopped = await work.getAttribute('data-tick');
  await page.waitForTimeout(260);
  assert.equal(await work.getAttribute('data-tick'), stopped);
  assert.equal(await work.getAttribute('data-cars'), '19');
  await work.getByRole('button', { name: '初期配置' }).click();
  assert.equal(await work.getAttribute('data-tick'), '0');
  await road.press('KeyT');
  assert.equal(await work.getAttribute('data-tracked-car'), '12');
  assert.equal(await work.getAttribute('data-track-length'), '1');
}
