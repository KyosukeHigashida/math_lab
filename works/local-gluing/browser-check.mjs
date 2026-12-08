import assert from 'node:assert/strict';

export async function check(page, root) {
  const node = n => root.locator(`[data-node="${n}"]`);
  await node(1).press('Enter');
  assert.equal(await root.getAttribute('data-defects'), '2');
  for (const index of [2, 2]) await node(index).press('Enter');
  assert.equal(await root.getAttribute('data-defects'), '0');
  await root.locator('[data-pair="0,2"]').press('Enter');
  assert.equal(await root.getAttribute('data-solutions'), '0');
  for (const index of [0, 1, 2, 0]) await node(index).press('Shift+Enter');
  await page.waitForFunction(() => document.querySelector('.glue-route').textContent.includes('2 目盛りのずれ'));
  await root.locator('[data-gauge]').check();
  const before = await root.getAttribute('data-defects');
  await node(0).press('Enter');
  assert.equal(await root.getAttribute('data-defects'), before);
  for (const index of [0, 1, 2, 0]) await node(index).press('Shift+Enter');
  await page.waitForFunction(() => document.querySelector('.glue-route').textContent.includes('2 目盛りのずれ'));
  await root.locator('[data-preset]').selectOption('triangle');
  assert.equal(await root.getAttribute('data-solutions'), '3');
  await root.locator('[data-remove]').check();
  await root.locator('[data-pair="0,2"]').press('Enter');
  assert.equal(await root.locator('[data-pair="0,2"]').getAttribute('data-edge'), 'missing');
  await root.locator('[data-reset]').click();
  await root.locator('[data-prove]').click();
  await page.waitForSelector('[data-proof=matched]');
  assert.equal(await root.getAttribute('data-defects'), '0');
  await root.locator('[data-pair="0,2"]').press('Enter');
  await root.locator('[data-prove]').click();
  await page.waitForSelector('[data-proof=obstructed]');
  assert.equal(await root.getAttribute('data-solutions'), '0');
  assert.match(await root.locator('.glue-route').innerText(), /金色の輪/);
  await root.locator('[data-pair="0,2"]').press('Enter');
  await root.locator('[data-end=source][data-color="0"]').press('Enter');
  await root.locator('[data-end=target][data-color="2"]').press('Enter');
  assert.equal(await root.getAttribute('data-solutions'), '3');
  await root.locator('[data-reset]').click();
}
