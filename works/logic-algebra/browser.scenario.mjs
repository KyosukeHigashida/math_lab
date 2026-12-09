export default async function ({ work, assert, perform }) {
  const action = locator => perform(() => work.locator(locator).click());
  const stage = work.locator('.la-stage');
  const size = await stage.boundingBox();
  assert.equal(await stage.locator('[data-vertex]').count(), 16);
  await action('[data-operation=join]');
  assert.equal(await stage.locator('[data-candidate=true]').count(), 2);
  await action('[data-reveal]');
  assert.equal(await stage.locator('[data-result=true]').getAttribute('data-vertex'), '7');
  await perform(() => work.locator('select').selectOption('chain'));
  assert.equal(await stage.locator('[data-vertex]').count(), 3);
  await action('[data-operation=not]');
  await action('[data-reveal]');
  assert.equal(await stage.locator('[data-result=true]').getAttribute('data-vertex'), '0');
  await action('[data-operation=laws]');
  await action('[data-reset]');
  assert.deepEqual(await stage.boundingBox(), size);
}
