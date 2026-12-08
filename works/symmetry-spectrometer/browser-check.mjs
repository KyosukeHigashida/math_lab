import assert from 'node:assert/strict';

export async function dragComponent(page, root, type, target) {
  const tile = root.locator(`[data-layer="${type}"]`);
  const drop = root.locator(`[data-drop="${target}"]`);
  await drop.scrollIntoViewIfNeeded();
  await tile.scrollIntoViewIfNeeded();
  const to = await drop.boundingBox();
  if (to.y < 0) await page.evaluate(y => window.scrollBy(0, y - 50), to.y);
  const a = await tile.boundingBox(), b = await drop.boundingBox();
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 7 });
  await page.mouse.up();
  assert.equal(await root.getAttribute('data-dragging'), null);
}

export async function check(page, root) {
  const board = root.locator('[data-board]');
  await board.scrollIntoViewIfNeeded();
  assert.equal(await root.getAttribute('data-samples'), '65');
  const canvasPixels = () => board.evaluate(c => c.toDataURL());
  const original = await canvasPixels();
  const box = await board.boundingBox();
  const point = (x, y) => ({ x: box.x + (x + .5) * box.width / 65, y: box.y + (y + .5) * box.height / 65 });
  const first = point(10, 21), second = point(32, 21);
  await page.mouse.move(first.x, first.y);
  await page.mouse.down();
  await page.mouse.move(second.x, second.y, { steps: 4 });
  await page.mouse.up();
  assert(+(await root.getAttribute('data-strokes')) > 50);
  assert.notEqual(await canvasPixels(), original);
  await root.locator('[data-brush]').selectOption('0');
  await root.locator('[data-width]').selectOption('8');
  const sampled = () => board.evaluate(c => Array.from(c.getContext('2d').getImageData(c.width*.34,c.height*.33,1,1).data));
  const painted = await sampled();
  await board.click({position:{x:box.width * .33,y:box.height * .33}});
  assert.notDeepEqual(await sampled(), painted);
  await root.locator('[data-undo]').click();
  assert.deepEqual(await sampled(), painted);
  await board.press('Control+z');
  // A moving selection frame is an overlay independent of the exact reverted pigment.
  assert.equal(await root.getAttribute('data-error'), '0.00000000');
  assert(await root.locator('[data-undo]').isDisabled());
  await root.locator('[data-brush]').selectOption('1');
  await root.locator('[data-width]').selectOption('1');

  await root.locator('[data-layer="A2"]').click();
  await board.press('ArrowDown');
  await board.press('ArrowRight');
  await board.press('ArrowRight');
  await board.press('Space');
  assert.equal(await root.getAttribute('data-changed'), '8');
  assert.equal(await root.getAttribute('data-error'), '0.00000000');
  assert.equal(await root.locator('[data-reference-title]').textContent(), '原画');

  await root.locator('[data-mix-view]').click();
  await root.locator('[data-toggle]').press('Space');
  assert(+(await root.getAttribute('data-error')) > 0);
  assert.equal(await root.getAttribute('data-gain'), '0');
  await dragComponent(page, root, 'A2', 'add');
  assert.equal(await root.getAttribute('data-gain'), '1');
  assert.equal(await root.getAttribute('data-error'), '0.00000000');
  await dragComponent(page, root, 'A2', 'remove');
  assert.equal(await root.getAttribute('data-gain'), '0');
  await root.locator('[data-gain]').press('End');
  assert.equal(await root.getAttribute('data-gain'), '2');
  assert(+(await root.getAttribute('data-error')) > 0);
  await root.locator('[data-layer="source"]').click();
  assert.equal(await root.getAttribute('data-mode'), 'paint');
  await root.locator('[data-settings]').click();
  await root.locator('[data-rotate]').click();
  await root.locator('[data-mirror]').click();
  await root.locator('[data-reset]').click();
  assert.equal(await root.getAttribute('data-layer'), 'source');
  assert.equal(await root.getAttribute('data-gain'), '1');
  assert.equal(await root.getAttribute('data-error'), '0.00000000');
}
