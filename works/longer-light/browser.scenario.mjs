export default async function ({ page, work, assert, settle, checkBackground }) {
  const el = id => work.locator('#' + id);
  const read = text => page.waitForFunction(t => document.querySelector('[data-example] > div').shadowRoot
    .getElementById('read').textContent.includes(t), text);
  const press = name => work.getByRole('button', { name, exact: true }).click();
  const finish = () => el('tune').fill('1000');

  // Nobody runs until a light is chosen.
  assert.match(await el('hint').textContent(), /先に着くと思うほう/);
  await press('青が先');
  await finish();
  await read('白が先着');
  assert.equal(await work.getAttribute('data-prediction'), 'surprised');
  assert.match(await el('hint').textContent(), /先に着いたのは、遠回りした白/);
  await el('reset').click();
  assert.equal(await work.getAttribute('data-prediction'), null);
  await press('白が先');
  await finish();
  await read('白が先着');
  assert.equal(await work.getAttribute('data-prediction'), 'right');

  // Moving the goal changes both paths.
  await el('art').scrollIntoViewIfNeeded();
  const art = await el('art').boundingBox();
  assert(art.width >= 240 && art.height >= 180);
  const before = await el('read').textContent();
  await page.mouse.click(art.x + art.width * .3, art.y + art.height * .85);
  await finish();
  await page.waitForFunction(t => document.querySelector('[data-example] > div').shadowRoot
    .getElementById('read').textContent !== t, before);

  await work.locator('#chapters button').nth(1).click();
  await press('同着');
  await read('同着');
  await work.locator('#chapters button').nth(2).click();
  await read('長い波');
  await el('tune').fill('1000');
  await read('短い波');
  await press('全経路');
  await read('全経路');
  await press('干渉');
  await work.locator('#chapters button').first().click();
  assert.match(await el('hint').textContent(), /先に着くと思うほう/);
  await settle();
  await checkBackground();
}
