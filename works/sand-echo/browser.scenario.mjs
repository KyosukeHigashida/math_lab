export default async function ({ page, work, assert }) {
  const field = work.locator('[data-field]');
  assert.equal(await work.getAttribute('data-side'), '257');
  assert.match(await work.locator('[data-focus-info]').textContent(), /0粒/);
  await work.getByRole('combobox', { name: '投下量' }).selectOption('1024');
  await field.press('Enter');
  assert.equal(await work.getAttribute('data-drops'), '1024');
  const started = Date.now();
  await work.getByRole('button', { name: '一気に安定' }).click();
  await page.waitForSelector('[data-stable=true][data-fast=idle]');
  assert(Date.now() - started < 5000, 'centre burst should settle in the worker without a long wait');
  await work.getByRole('combobox', { name: '地面', exact: true }).selectOption('level');
  await work.getByRole('combobox', { name: '投下量' }).selectOption('1');
  assert.equal(await work.getAttribute('data-side'), '65');
  await field.scrollIntoViewIfNeeded();
  const bounds = await field.boundingBox();
  await page.mouse.click(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  assert.equal(await work.getAttribute('data-drops'), '1');
  assert.equal(await work.getAttribute('data-stable'), 'false');
  assert.match(await work.locator('[data-focus-info]').textContent(), /4粒/);
  await field.press('Space');
  assert.equal(await work.getAttribute('data-wave'), '1');
  await field.press('Space');
  assert.equal(await work.getAttribute('data-wave'), '2');
  await work.getByRole('combobox', { name: '色', exact: true }).selectOption('trace');
  await work.getByRole('combobox', { name: '刻み' }).selectOption('24');
  await work.getByRole('button', { name: '波を進める' }).click();
  await page.waitForSelector('[data-stable=true]');
  assert.equal(await work.getAttribute('data-wave'), '65');
  assert.equal(await work.getAttribute('data-escaped'), '260');
  await work.getByRole('button', { name: '地面を戻す' }).click();
  await field.press('ArrowRight');
  await field.press('Enter');
  assert.equal(await work.getAttribute('data-drops'), '1');
  assert.equal(await work.getAttribute('data-paused'), 'true');

  const lens = work.locator('[data-lens]');
  await lens.click({ position: { x: 8, y: 8 } });
  assert.equal(await work.getAttribute('data-drops'), '2');

  await work.locator('[data-order-input]').press('Enter');
  await work.getByRole('button', { name: '一手ずつ' }).click();
  await work.getByRole('button', { name: '一手ずつ' }).click();
  assert.equal(await work.getAttribute('data-order-diverged'), 'true');
  await work.getByRole('button', { name: '二つの順で崩す' }).click();
  assert.equal(await work.getAttribute('data-order-state'), 'finished');
  assert.equal(await work.getAttribute('data-order-same'), 'true');

  await work.getByRole('combobox', { name: '判定する地面' }).selectOption('empty');
  await work.getByRole('button', { name: '境界から判定' }).click();
  assert.equal(await work.getAttribute('data-burning'), 'transient');
  await work.getByRole('combobox', { name: '判定する地面' }).selectOption('identity');
  await work.getByRole('button', { name: '境界から判定' }).click();
  assert.equal(await work.getAttribute('data-burning'), 'recurrent');

  await work.locator('[data-group-a]').press('Enter');
  await work.getByRole('button', { name: '重ねて安定化' }).click();
  assert.equal(await work.getAttribute('data-group-result'), 'recurrent');
  assert.equal(await work.getAttribute('data-group-identity'), 'true');
  await work.locator('[data-group-b]').press('Enter');
  await work.getByRole('button', { name: '重ねて安定化' }).click();
  assert.equal(await work.getAttribute('data-group-result'), 'recurrent');
  assert.equal(await work.getAttribute('data-group-identity'), 'false');
}
