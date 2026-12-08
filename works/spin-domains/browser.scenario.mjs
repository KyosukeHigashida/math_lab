export default async function ({ page, work, assert }) {
  const left = work.getByRole('application', { name: '左のスピン格子' });
  const right = work.getByRole('application', { name: '右のスピン格子' });
  const pixels = canvas => canvas.evaluate(node => node.toDataURL());
  const initial = await pixels(left);
  assert.equal(await left.getAttribute('width'), '112');
  assert.equal(await pixels(right), initial);
  const bounds = await left.boundingBox();
  await page.mouse.move(bounds.x + .25 * bounds.width, bounds.y + .36 * bounds.height);
  await page.mouse.down();
  await page.mouse.move(bounds.x + .71 * bounds.width, bounds.y + .56 * bounds.height, { steps: 4 });
  await page.mouse.up();
  const edited = await pixels(left);
  assert.notEqual(edited, initial);
  assert.equal(await pixels(right), edited);
  assert.equal(await work.getAttribute('data-result'), '0');

  await right.press('ArrowUp');
  await right.press('Space');
  assert.notEqual(await pixels(right), edited);
  assert.equal(await pixels(left), await pixels(right));

  await work.getByRole('slider', { name: '左の温度' }).fill('3.8');
  await left.press('.');
  assert.equal(await work.getAttribute('data-result'), String(112 ** 2));
  assert.equal(await pixels(left), await pixels(right));
  await work.getByRole('slider', { name: '左の温度' }).fill('0');
  await left.press('.');
  assert.notEqual(await pixels(left), await pixels(right));

  await work.getByRole('button', { name: '再生' }).click();
  await page.waitForFunction(() => Number(document.querySelector('[data-example]').dataset.result) > 2 * 112 ** 2);
  await work.getByRole('button', { name: '一時停止' }).click();
  const paused = await work.getAttribute('data-result');
  await page.waitForTimeout(160);
  assert.equal(await work.getAttribute('data-result'), paused);
  await work.getByRole('button', { name: '初期状態へ' }).click();
  assert.equal(await work.getAttribute('data-result'), '0');
  assert.equal(await pixels(left), initial);
  assert.equal(await pixels(right), initial);
}
