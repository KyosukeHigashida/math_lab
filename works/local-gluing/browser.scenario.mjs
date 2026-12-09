import { observePlayback, checkPlayback } from "../../tests/playback-observation.mjs";
import { check } from './browser-check.mjs';

export default async function ({ page, work, settle, width, browserName, assert }) {
  const dial = work.locator('[data-node="1"] .glue-dial');
  const marks = () => work.locator('[data-pair][data-change]').evaluateAll(edges =>
    edges.map(edge => [edge.dataset.pair, edge.dataset.change]));
  assert(await work.locator('.glue-next').isHidden());
  await dial.click();
  assert.deepEqual(await marks(), [['0,1', 'matched']]);
  assert(await work.locator('.glue-next').isHidden());
  assert.match(await work.locator('.seam-note').innerText(), /今の回転で整合/);
  await dial.click();
  assert.deepEqual(await marks(), [['0,1', 'opened'], ['1,2', 'matched']]);
  const unjoined = work.locator('[data-pair="0,3"][data-candidate] circle');
  await unjoined.waitFor();
  assert.match(await work.locator('.glue-next').innerText(), /輪を閉じても/);
  const marker = await unjoined.boundingBox();
  await page.mouse.click(marker.x + marker.width / 2, marker.y + marker.height / 2);
  assert.deepEqual(await marks(), [['0,3', 'joined']]);
  assert.match(await work.locator('.seam-title').innerText(), /盤 1 → 盤 4/);
  await work.locator('[data-reset]').click();
  assert.deepEqual(await marks(), []);
  await check(page, work);
  const patch = work.locator('[data-patch="0,1"]');
  await patch.scrollIntoViewIfNeeded();
  const box = await patch.boundingBox();
  const start = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const end = await patch.evaluate(element => {
    const point = new DOMPoint(Number(element.dataset.dropX), Number(element.dataset.dropY));
    const projected = point.matrixTransform(element.ownerSVGElement.getScreenCTM());
    return { x: projected.x, y: projected.y };
  });
  if (browserName === 'chromium' && width === 390) {
    const touch = await page.context().newCDPSession(page);
    try {
      await touch.send('Input.dispatchTouchEvent', { type:'touchStart', touchPoints:[start] });
      for (let i = 1; i <= 5; i++)
        await touch.send('Input.dispatchTouchEvent', { type:'touchMove', touchPoints:[{x:start.x+(end.x-start.x)*i/5,y:start.y+(end.y-start.y)*i/5}] });
      await touch.send('Input.dispatchTouchEvent', { type:'touchEnd', touchPoints:[] });
    } finally { await touch.detach(); }
  } else {
    await page.mouse.move(start.x,start.y);
    await page.mouse.down();
    await page.mouse.move(end.x,end.y,{steps:8});
    await page.mouse.up();
  }
  assert.equal(await work.getAttribute('data-defects'), '2');
  assert.match(await work.locator('.glue-route').innerText(), /重なりで合わせた/);
  await work.locator('[data-reset]').click();
  await patch.press('Enter');
  assert.equal(await work.getAttribute('data-defects'), '2');
  await work.locator('[data-reset]').click();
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
  await work.locator('[data-reset]').press('Enter');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const pause = work.locator('[data-pause]'), prove = work.locator('[data-prove]');
  const reset = work.locator('[data-reset]');
  await observePlayback(work, ['[data-pause]', '[data-reset]', '[data-prove]'], ['.glue-controls']);
  await prove.press('Enter');
  await page.waitForSelector('[data-example][data-proof="matched"]');
  assert.equal(await pause.getAttribute('aria-disabled'), 'true');
  await prove.press('Enter');
  await pause.press('Enter');
  assert.equal(await pause.textContent(), '再開');
  await pause.press('Enter');
  await reset.press('Enter');
  assert.equal(await work.getAttribute('data-proof'), '');
  await checkPlayback(page, assert);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await settle();
}
