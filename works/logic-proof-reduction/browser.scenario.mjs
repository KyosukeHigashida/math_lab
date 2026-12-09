export default async function ({ work, assert, perform }) {
  const action = locator => perform(() => work.locator(locator).click());
  const stage = work.locator('.pr-stage');
  const size = await stage.boundingBox();
  await action('[data-path=""]');
  assert.equal(await stage.getAttribute('data-phase'), '0');
  await action('[data-step="1"]');
  await action('[data-step="-1"]');
  assert.equal(await stage.getAttribute('data-phase'), '0');
  for (let i = 0; i < 3; i++) await action('[data-step="1"]');
  assert.match(await work.locator('[role=status]').textContent(), /正規形/);
  assert.equal(await stage.locator('[data-node]').count(), 1);
  await perform(() => work.locator('select').selectOption('2'));
  await action('[data-path=""]');
  await action('[data-step="1"]');
  assert.equal(await stage.locator('[data-mark=true]').count(), 4);
  await action('[data-step="1"]');
  await action('[data-step="1"]');
  assert.equal(await stage.locator('[data-origin="5"]').count(), 2);
  await action('[data-reset]');
  assert.deepEqual(await stage.boundingBox(), size);
}
