import { check } from './browser-check.mjs';

export default async function ({ page, work, settle, width, browserName, assert }) {
  await check(page, work);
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
  await settle();
}
