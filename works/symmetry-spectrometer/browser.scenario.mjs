import { check } from './browser-check.mjs';

export default async function ({ page, work, assert, width, browserName }) {
  if (browserName === 'chromium' && width === 390) {
    const input = await page.context().newCDPSession(page);
    const board = work.locator('[data-board]');
    await board.scrollIntoViewIfNeeded();
    const box = await board.boundingBox();
    const y = box.y + box.height * .39;
    const point = { x: box.x + box.width * .3, y };
    try {
      await input.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
      await input.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: box.x + box.width * .7, y }] });
      await input.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      assert(+(await work.getAttribute('data-strokes')) >= 8);
    } finally { await input.detach(); }
    await work.locator('[data-reset]').click();
  }
  await check(page, work);
}
