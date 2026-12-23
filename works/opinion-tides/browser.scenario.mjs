export default async function ({ page, work, assert, settle, checkBackground }) {
  const el = id => work.locator('#' + id);
  const leader = value => page.waitForFunction(v => document.querySelector('[data-example]').dataset.leader === v, value);
  const example = name => work.getByRole('button', { name, exact: true }).click();

  await leader('A');
  assert.match(await el('goal').textContent(), /12%で一番少なかったA派が首位/);
  const map = el('map'), box = await map.boundingBox();
  assert(box.width >= 240 && box.height >= 180);
  assert((await el('plot').boundingBox()).height >= 160);

  // Balancers alone turn the result over, with the keyboard and with the pointer.
  await map.focus();
  for (let i = 0; i < 14; i++) await map.press('ArrowUp');
  assert.equal(await el('bval').textContent(), '30%');
  await leader('B');
  await example('三派の逆転');
  await leader('A');
  await map.scrollIntoViewIfNeeded();
  const ring = await el('marker').boundingBox();
  await page.mouse.move(ring.x + ring.width / 2, ring.y + ring.height / 2);
  await page.mouse.down();
  await page.mouse.move(ring.x + ring.width / 2, ring.y + ring.height / 2 - box.height * .2, { steps: 4 });
  await page.mouse.up();
  await leader('B');

  await example('天邪鬼の振動');
  assert.notEqual(await el('winner').textContent(), '');
  await example('BとCが同率');
  await leader('A');
  await example('Bへ0.1ポイント');
  await leader('B');
  for (const name of ['推移', '三角図', '潮流']) await work.getByRole('button', { name, exact: true }).click();
  await el('time').fill('10');
  await page.waitForFunction(() => document.querySelector('[data-example] > div').shadowRoot
    .getElementById('tick').textContent.startsWith('10 '));

  await el('read').click();
  assert(await el('guide').isVisible());
  await el('guide').getByRole('button', { name: '閉じる' }).click();
  assert(await el('guide').isHidden());
  for (const name of ['人の割合', '初期支持率', '相図']) await work.getByRole('button', { name, exact: true }).click();
  await el('reset').click();
  await leader('A');
  await settle();
  await checkBackground();
}
