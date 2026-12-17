export default async function ({ work, assert, perform }) {
  const world = id => work.locator('[data-world="' + id + '"]');
  const stage = work.locator('.tw-stage');
  const documentBox = () => stage.evaluate(element => {
    const { x, y, width, height } = element.getBoundingClientRect();
    return { x: x + scrollX, y: y + scrollY, width, height };
  });
  const size = await documentBox();
  assert.deepEqual(await world(2).locator('[data-bit]').evaluateAll(nodes => nodes.map(node => node.dataset.bit)), ['1', '0']);
  assert.equal(await work.locator('.tw-key [data-variable]').count(), 2);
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
  await perform(() => work.locator('select').selectOption('3'));
  await perform(() => work.locator('[data-view=venn]').click());
  assert.equal(await work.locator('[data-world]').count(), 8);
  const boxes = await work.locator('[data-world]').evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect()));
  for (const a of boxes) for (const b of boxes) {
    if (a !== b) assert.ok(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top);
  }
  await work.locator('summary').click();
  for (const assumption of ['P', '¬P']) {
    await work.getByRole('textbox', { name: '仮定' }).fill(assumption);
    await perform(() => work.getByRole('button', { name: '追加' }).click());
  }
  assert.equal(await work.locator('[data-excluded=true]').count(), 8);
  assert.equal(await work.locator('[data-counter=true]').count(), 0);
  await work.locator('summary').click();
  await perform(() => work.locator('[data-reset]').click());
  const resetSize = await documentBox();
  assert.deepEqual(resetSize, size);
  assert.equal(await world(2).getAttribute('data-counter'), 'true');
}
