import assert from 'node:assert/strict';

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
  await board.focus();
  await board.press('ArrowDown');
  await board.press('ArrowRight');
  await board.press('Space');
  assert.equal(await root.getAttribute('data-changed'), '8');
  assert.equal(await root.getAttribute('data-error'), '0.00000000');
  await root.locator('[data-mode]').selectOption('mix');
  await root.locator('[data-layer="A2"]').press('Space');
  assert(+(await root.getAttribute('data-error')) > 0);
  await root.locator('[data-layer="source"]').click();
  assert.equal(await root.getAttribute('data-error'), '0.00000000');
  await root.locator('[data-settings]').click();
  await root.locator('[data-rotate]').click();
  await root.locator('[data-mirror]').click();
  assert.equal(await root.getAttribute('data-error'), '0.00000000');
  await root.locator('[data-reset]').click();
  assert.equal(await root.getAttribute('data-layer'), 'source');
  assert.equal(await root.getAttribute('data-mode'), 'paint');
}
