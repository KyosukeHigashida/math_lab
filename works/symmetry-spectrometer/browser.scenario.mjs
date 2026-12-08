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
      const tile = work.locator('[data-layer=E]');
      await tile.click();
      await work.locator('[data-toggle]').click();
      assert.equal(await work.getAttribute('data-gain'), '0');
      await tile.scrollIntoViewIfNeeded();
      const drop = work.locator('[data-drop=add]');
      const observation = await drop.boundingBox();
      if (observation.y < 0) await page.evaluate(y => window.scrollBy(0, y - 30), observation.y);
      const a = await tile.boundingBox(), b = await drop.boundingBox();
      const start = { x: a.x + a.width / 2, y: a.y + a.height / 2 };
      const end = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
      await input.send('Input.dispatchTouchEvent', {type:'touchStart',touchPoints:[start]});
      for (let step=1;step<=4;step++) await input.send('Input.dispatchTouchEvent', {type:'touchMove',touchPoints:[{
        x:start.x+(end.x-start.x)*step/4, y:start.y+(end.y-start.y)*step/4,
      }]});
      await input.send('Input.dispatchTouchEvent', {type:'touchEnd',touchPoints:[]});
      assert.equal(await work.getAttribute('data-gain'), '1');
    } finally { await input.detach(); }
    await work.locator('[data-reset]').click();
  }
  await check(page, work);
  await work.locator('[data-layer=A2]').click();
  await page.emulateMedia({reducedMotion:'no-preference'});
  const board = work.locator('[data-board]');
  await board.click({position:{x:31,y:72}});
  assert.equal(await work.getAttribute('data-animating'), 'true');
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.waitForFunction(() => document.querySelector('[data-example]').dataset.animating === 'false');
  await work.locator('[data-toggle]').evaluate(button => { for(let i=0;i<8;i++) button.click(); });
  assert.equal(await work.getAttribute('data-gain'), '1');
  await work.locator('[data-reset]').click();
}
