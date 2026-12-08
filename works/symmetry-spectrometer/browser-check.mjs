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
  const box = await board.boundingBox();
  const point = (x, y) => ({ x: box.x + (x + .5) * box.width / 25, y: box.y + (y + .5) * box.height / 25 });
  const first = point(4, 7), second = point(12, 7);
  await page.mouse.move(first.x, first.y);
  await page.mouse.down();
  await page.mouse.move(second.x, second.y, { steps: 4 });
  await page.mouse.up();
  assert(+(await root.getAttribute('data-strokes')) >= 8);

  await root.locator('[data-layer="A2"]').click();
  await board.press('ArrowDown');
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
