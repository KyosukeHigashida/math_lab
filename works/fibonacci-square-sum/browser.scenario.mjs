const edges = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'];

async function center(item) {
  const { x, y, width, height } = await item.boundingBox();
  return [x + width / 2, y + height / 2];
}

export default async function ({ page, work, assert }) {
  const slot = work.locator('[data-slot]');
  const dock = work.locator('[data-dock]');
  const area = () => work.getAttribute('data-area');
  const count = () => work.getAttribute('data-count');
  const ready = () => page.waitForSelector('[data-phase=ready]');
  assert.equal(await area(), '1');
  await slot.press('ArrowDown');
  assert.equal(await count(), '1');
  assert.equal(await slot.evaluate(item => item.matches(':focus-visible')), true);
  assert.match(await work.locator('[data-note]').textContent(), /右/);
  await dock.scrollIntoViewIfNeeded();
  const source = await center(dock);
  const destination = await center(slot);
  await page.mouse.move(...source);
  await page.mouse.down();
  await page.mouse.move(source[0], source[1] + 24, { steps: 3 });
  await page.mouse.up();
  assert.equal(await count(), '1');
  assert.match(await work.locator('[data-note]').textContent(), /離れています/);
  await page.mouse.move(...source);
  await page.mouse.down();
  await page.mouse.move(...destination, { steps: 6 });
  await page.mouse.up();
  await ready();
  assert.equal(await count(), '2');
  assert.equal(await area(), '2');
  await slot.click();
  await ready();
  assert.equal(await area(), '6');
  for (const [step, expected] of [[3, '15'], [4, '40'], [5, '104'], [6, '273'], [7, '714']]) {
    await slot.press(edges[(step - 1) % edges.length]);
    await ready();
    assert.equal(await area(), expected);
  }
  assert.equal(await work.locator('[data-tile]').count(), 8);
  assert.equal(await slot.count(), 0);
  assert.deepEqual([await work.getAttribute('data-width'), await work.getAttribute('data-height')].sort(), ['21', '34']);
  await work.locator('[data-back]').click();
  assert.equal(await area(), '273');
  await slot.press('Enter');
  await ready();
  assert.equal(await area(), '714');
  await work.locator('[data-reset]').click();
  assert.equal(await area(), '1');
  const explanation = work.locator('details');
  await explanation.locator('summary').click();
  const formula = explanation.locator('mjx-container svg').first();
  await formula.waitFor({ state: 'visible' });
  assert.equal(await formula.evaluate(svg => getComputedStyle(svg).display), 'inline');
  await explanation.locator('summary').click();
}
