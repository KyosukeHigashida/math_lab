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
  // Near: straight wins. Far: the detour wins. Between them, a tie.
  for (const [name, result, reason] of [
    ['近く', 'まっすぐが先着', /手間を取り返せません/],
    ['同着', '同時に到着', /分かれ目/],
    ['遠く', '寄り道が先着', /長く走れます/],
  ]) {
    await press(name);
    await read(result);
    await page.waitForFunction(source => new RegExp(source).test(document.querySelector('[data-example] > div')
      .shadowRoot.getElementById('hint').textContent), reason.source);
  }
  // Why it comes back: the seam sheds light everywhere, and one ray meets the goal.
  await press('なぜ戻る？');
  assert.match(await el('hint').textContent(), /絶えず下へこぼれます/);
  await read('一本がゴールに到着');
  assert.match(await el('hint').textContent(), /絶えず下へこぼれます/);
  await el('tune').fill('0');
  assert.doesNotMatch(await el('hint').textContent(), /こぼれます/);
  await read('まっすぐが先着');
  await work.locator('#chapters button').nth(2).click();
  await read('長い波');
  await el('tune').fill('1000');
  await read('短い波');
  await press('全経路');
  await read('全経路');
  await press('干渉');
  await work.locator('#chapters button').first().click();
  assert.match(await el('hint').textContent(), /先に着くと思うほう/);
  // Double-clicking and dragging over labels selects nothing; the page's prose stays selectable.
  for (const id of ['hint', 'read', 'from']) await el(id).dblclick();
  const label = await el('hint').boundingBox();
  await page.mouse.move(label.x + 5, label.y + 5);
  await page.mouse.down();
  await page.mouse.move(label.x + label.width - 5, label.y + label.height - 5, { steps: 5 });
  await page.mouse.up();
  assert.equal(await page.evaluate(() => getSelection().toString()), '');
  assert.notEqual(await page.evaluate(() => {
    const prose = [...document.querySelectorAll('p')].find(p => p.textContent.includes('先に着くのは'));
    return getComputedStyle(prose).userSelect;
  }), 'none');
  await settle();
  await checkBackground();
}
