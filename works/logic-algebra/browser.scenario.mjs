export default async function ({ work, assert, perform }) {
  const action = locator => perform(() => work.locator(locator).click());
  const stage = work.locator('.la-stage');
  const documentBox = () => stage.evaluate(element => {
    const { x, y, width, height } = element.getBoundingClientRect();
    return { x: x + scrollX, y: y + scrollY, width, height };
  });
  const size = await documentBox();
  assert.equal(await stage.locator('[data-vertex]').count(), 16);
  assert.equal(await stage.locator('[data-vertex="3"] [data-on=true]').count(), 2);
  assert.ok(await stage.evaluate(node => node.scrollWidth <= node.clientWidth + 1));
  await action('[data-target=a]');
  await action('[data-vertex="5"]');
  assert.equal(await stage.locator('[data-selected="両方"]').count(), 1);
  await action('[data-vertex="3"]');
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
  await perform(() => work.locator('select').selectOption('b3'));
  assert.equal(await stage.locator('[data-vertex]').count(), 256);
  await action('[data-zoom]');
  await action('[data-local]');
  assert((await stage.locator('[data-vertex]').count()) < 256);
  await perform(() => work.locator('select').selectOption('b4'));
  await work.getByRole('spinbutton').fill('41325');
  await perform(() => work.getByRole('button', { name: '図から探す' }).click());
  assert.equal(await stage.locator('[data-vertex="41325"]').getAttribute('data-selected'), '右');
  await action('[data-reset]');
  assert.deepEqual(await documentBox(), size);
}
