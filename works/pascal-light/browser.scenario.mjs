export default async function ({ page, work, assert }) {
  const overview = work.locator('[data-overview]');
  const lens = work.locator('[data-lens]');
  const b = await overview.boundingBox();
  // Select a concrete cell away from the default cursor.
  const row = 196;
  const column = 117;
  await page.mouse.click(b.x + 1 + (b.width - 2) * (340 + 2.52 * (column - row / 2)) / 680,
    b.y + 1 + (b.height - 2) * (14 + 2.52 * row) / 674);
  // At narrow widths adjacent sites approach a single device pixel.
  const chosenRow = Number(await work.getAttribute('data-row'));
  const chosenColumn = Number(await work.getAttribute('data-column'));
  assert(Math.abs(chosenRow - row) <= 1 && Math.abs(chosenColumn - column) <= 1);
  await lens.press('ArrowUp');
  assert.equal(await work.getAttribute('data-row'), String(chosenRow - 1));
  await lens.press('Home');
  assert.equal(await work.getAttribute('data-value'), '1');
  assert.match(await work.locator('[data-selected-coordinate]').textContent(), /左上は0、右上は1/);
  await lens.press('End');
  assert.match(await work.locator('[data-selected-coordinate]').textContent(), /左上は1、右上は0/);
  assert.equal(await work.getAttribute('data-column'), String(chosenRow - 1));
  await work.getByRole('combobox', { name: '割る数' }).selectOption('3');
  assert.match(await work.locator('[data-remainder]').textContent(), /端のマス/);
  await work.getByRole('button', { name: '初めの模様' }).click();
  assert.equal(await work.getAttribute('data-row'), '128');
  assert.equal(await work.getAttribute('data-nonzero'), '2');
  assert.equal(await work.getAttribute('data-trace-depth'), '5');
  assert.match(await work.locator('[data-remainder]').textContent(), /第128段・第64列の余りは0/);
  assert.match(await work.locator('[data-selected-coordinate]').textContent(), /左上は1、右上は1/);
  const gap = work.locator('[data-place="6"]');
  await gap.press('Enter');
  assert.equal(await work.getAttribute('data-digit-weight'), '64');
  assert.equal(await work.getAttribute('data-digit-multiplier'), '0');
  assert.match(await work.locator('[data-digit-remainder]').textContent(), /すべてゼロ/);
  await lens.press('Home');
  assert.equal(await work.getAttribute('data-digit-multiplier'), '1');
  assert.match(await work.locator('[data-digit-remainder]').textContent(), /1 倍/);
  await work.getByRole('combobox', { name: '割る数' }).selectOption('3');
  assert.equal(await work.getAttribute('data-digit-weight'), '81');
  await page.waitForFunction(() => [...document.querySelectorAll('[data-place]:not([hidden]) [data-factor]')].every(
    node => node.dataset.mathState === 'ready' && node.dataset.renderedTex === node.dataset.tex,
  ));
  await work.getByRole('button', { name: '初めの模様' }).click();
  await work.getByRole('button', { name: '拡大' }).click();
  await overview.press('=');
  assert.equal(await work.getAttribute('data-zoom'), '4');
  assert.equal(await work.getAttribute('data-zoom-visible'), '4');
  assert.equal(await work.getAttribute('data-row'), '128');
  assert.equal(await work.getAttribute('data-column'), '64');
  await overview.click();
  assert.equal(await work.getAttribute('data-row'), '128');
  assert.equal(await work.getAttribute('data-column'), '64');
  await overview.press('ArrowRight');
  assert.equal(await work.getAttribute('data-column'), '65');
  await work.locator('[data-place="6"]').click();
  assert.equal(await work.getAttribute('data-column'), '65');
  assert.equal(await work.getAttribute('data-block-shown'), 'true');
  await work.getByRole('button', { name: '縮小' }).click();
  assert.equal(await work.getAttribute('data-zoom'), '2');
  await work.getByRole('button', { name: '初めの模様' }).click();
  assert.equal(await work.getAttribute('data-zoom'), '1');
}
