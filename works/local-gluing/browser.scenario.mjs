import { check } from './browser-check.mjs';

export default async function ({ page, work, settle, width, browserName, assert }) {
  await check(page, work);
  await work.locator('[data-pair="0,2"]').press('Enter');
  const source = work.locator('[data-end=source][data-color="0"]');
  const target = work.locator('[data-end=target][data-color="2"]');
  await source.scrollIntoViewIfNeeded();
  const a = await source.boundingBox(), b = await target.boundingBox();
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 6 });
  await page.mouse.up();
  assert.equal(await work.getAttribute('data-solutions'), '3');
  await work.locator('[data-preset]').selectOption('triangle');
  await work.locator('svg').first().scrollIntoViewIfNeeded();
  const route = [];
  for (const index of [0, 1, 2, 0]) {
    const box = await work.locator(`[data-node="${index}"] circle`).first().boundingBox();
    route.push({ x: box.x + box.width / 2, y: box.y + box.height / 2 });
  }
  if (browserName === 'chromium' && width === 390) {
    const input = await page.context().newCDPSession(page);
    try {
      await input.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [route[0]] });
      for (const point of route.slice(1)) {
        await input.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [point] });
      }
      await input.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } finally { await input.detach(); }
  } else {
    await page.mouse.move(route[0].x, route[0].y);
    await page.mouse.down();
    for (const point of route.slice(1)) await page.mouse.move(point.x, point.y, { steps: 6 });
    await page.mouse.up();
  }
  await page.waitForFunction(() => document.querySelector('.glue-route').textContent.includes('ずれはありません'));
  assert.equal(await work.getAttribute('data-walk'), '3');
  assert.equal(await work.locator('[data-carried-line]').count(), 1);
  assert.match(await work.locator('.seam-note').innerText(), /→/);
  assert.notEqual(await work.locator('[data-carried-dot]').getAttribute('cx'), null);
  await work.locator('[data-reset]').click();
  await work.locator('[data-pair="0,2"]').press('Enter');
  for (const [order, offset] of [[[0, 1, 2, 0], 2], [[0, 2, 1, 0], 1]]) {
    for (const index of order) await work.locator(`[data-node="${index}"]`).press('Shift+Enter');
    await page.waitForFunction(value => document.querySelector('.glue-route').textContent.includes(`${value} 目盛りのずれ`), offset);
  }
  await settle();
}
