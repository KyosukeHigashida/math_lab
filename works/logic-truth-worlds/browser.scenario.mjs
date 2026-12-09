export default async function ({ work, assert, perform }) {
  const world = id => work.locator('[data-world="' + id + '"]');
  const stage = work.locator('.tw-stage');
  const size = await stage.boundingBox();
  assert.equal(await world(2).getAttribute('data-counter'), 'true');
  assert.equal(await work.locator('[data-counter=true]').count(), 1);
  await perform(() => work.locator('[data-view=venn]').click());
  assert.equal(await world(2).getAttribute('data-counter'), 'true');
  await perform(() => world(1).press('Enter'));
  await perform(() => world(2).click());
  await perform(() => work.locator('[data-view=tiles]').click());
  assert.equal(await world(1).getAttribute('aria-pressed'), 'true');
  assert.equal(await world(2).getAttribute('aria-pressed'), 'true');
  await perform(() => work.locator('[data-paint]').click());
  assert.equal(await world(0).getAttribute('data-truth'), 'false');
  assert.equal(await world(1).getAttribute('data-truth'), 'true');
  assert.equal(await world(2).getAttribute('data-truth'), 'true');
  assert.equal(await world(3).getAttribute('data-truth'), 'false');
  await perform(() => work.locator('[data-view=tree]').click());
  await perform(() => work.locator('[data-part="0"]').click());
  assert.equal(await work.locator('[data-part="0"]').getAttribute('aria-pressed'), 'true');
  await perform(() => work.locator('[data-reset]').click());
  const resetSize = await stage.boundingBox();
  assert.deepEqual(resetSize, size);
  assert.equal(await world(2).getAttribute('data-counter'), 'true');
}
