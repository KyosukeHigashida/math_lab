export default async function ({ work, assert, perform }) {
  const action = locator => perform(() => work.locator(locator).click());
  const stage = work.locator('.ps-stage');
  const size = await stage.boundingBox();
  await action('[data-rule=arrowI]');
  await action('[data-source="0"]');
  assert.equal(await stage.getAttribute('data-solved'), 'true');
  await action('[data-undo]');
  assert.equal(await stage.getAttribute('data-solved'), 'false');
  await action('[data-redo]');
  assert.equal(await stage.getAttribute('data-solved'), 'true');
  await perform(() => work.locator('select').selectOption('2'));
  await action('[data-rule=arrowI]');
  await action('[data-direction]');
  await action('[data-source="0"]');
  await action('[data-rule=andR]');
  await action('[data-source="0"]');
  await action('[data-rule=andL]');
  await action('[data-direction]');
  await action('[data-rule=andI]');
  await action('[data-source="1"]');
  await action('[data-source="2"]');
  assert.equal(await stage.getAttribute('data-solved'), 'true');
  await action('[data-reset]');
  const reset = await stage.boundingBox();
  assert.equal(reset.width, size.width);
  assert.equal(reset.height, size.height);
}
