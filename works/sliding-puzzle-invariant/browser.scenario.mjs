export default async function ({ page, work, assert, settle }) {
  const left = work.locator('[data-panel="0"]');
  const right = work.locator('[data-panel="1"]');
  const board = panel => panel.locator('[data-board]');
  const tile = (panel, number) => panel.locator(`[data-tile="${number}"]`);
  const state = panel => panel.getAttribute('data-state');
  const inspect = (panel, number) => panel.locator(`[data-value="${number}"]`);
  const arcs = (panel, kind) => panel.locator(`[data-kind="${kind}"]`);
  const pairs = locator => locator.evaluateAll(elements => elements.map(element => Number(element.dataset.arc)).sort());
  const reset = work.locator('[data-reset]');

  assert.equal(await state(left), '123406758');
  assert.equal(await state(right), '123406857');
  assert.equal(await left.locator('[data-parity]').textContent(), '反転 2 組 · 偶数');
  assert.equal(await right.locator('[data-parity]').textContent(), '反転 3 組 · 奇数');
  assert.equal(await left.locator('[data-chip]').count(), 8);
  const distant = await tile(left, 1).boundingBox();
  await page.mouse.click(distant.x + distant.width / 2, distant.y + distant.height / 2);
  assert.equal(await state(left), '123406758');
  await tile(left, 5).click();
  assert.equal(await state(left), '123456708');
  assert.deepEqual(await pairs(arcs(left, 'removed')), [65, 75]);
  assert.equal(await left.locator('[data-parity]').textContent(), '反転 0 組 · 偶数');
  await tile(right, 5).press('Enter');
  assert.equal(await state(right), '123456807');
  assert.deepEqual(await pairs(arcs(right, 'removed')), [65, 85]);
  assert.deepEqual(await pairs(arcs(right, 'kept')), [87]);
  await inspect(right, 8).press('Enter');
  assert.equal(await right.locator('[data-inspection]').textContent(), '8 の反転　8–7');
  assert.equal(await tile(right, 8).getAttribute('data-linked'), 'true');
  await inspect(right, 8).press('Enter');
  assert(await right.locator('[data-inspection]').isHidden());
  await tile(left, 5).press('ArrowUp');
  assert.equal(await state(left), '123406758');
  assert.deepEqual(await pairs(arcs(left, 'added')), [65, 75]);
  await tile(left, 5).press('ArrowDown');
  await tile(left, 8).press('Enter');
  assert.equal(await state(left), '123456780');
  assert(await left.locator('[data-solved]').isVisible());
  await tile(left, 8).press('ArrowRight');
  assert.equal(await state(left), '123456780');
  await tile(right, 7).click();
  assert.equal(await state(right), '123456870');
  assert(await right.locator('[data-solved]').isHidden());
  assert.match(await right.getByRole('status').textContent(), /偶数の目標には届きません/);
  await tile(right, 7).click();
  assert.match(await right.getByRole('status').textContent(), /読み順は同じ/);

  await reset.click();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const pending = await left.evaluate(panel => {
    panel.querySelector('[data-tile="5"]').click();
    panel.querySelector('[data-tile="6"]').click();
    return [
      panel.querySelector('[data-board]').getAttribute('aria-busy'),
      panel.dataset.state,
      panel.querySelectorAll('[data-kind="removed"]').length,
    ];
  });
  assert.deepEqual(pending, ['true', '123406758', 0]);
  await page.waitForSelector('[data-panel="0"][data-state="123456708"]');
  assert.deepEqual(await pairs(arcs(left, 'removed')), [65, 75]);
  await work.evaluate(root => {
    root.querySelector('[data-panel="1"] [data-tile="5"]').click();
    root.querySelector('[data-reset]').click();
  });
  await page.waitForTimeout(360);
  assert.equal(await state(left), '123406758');
  assert.equal(await state(right), '123406857');
  assert.equal(await board(right).getAttribute('aria-busy'), 'false');
  assert.deepEqual(await pairs(arcs(left, 'removed')), []);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await work.locator('details summary').click();
  await settle();
  assert(await work.locator('[data-display][data-math-state="ready"]').isVisible());
}
