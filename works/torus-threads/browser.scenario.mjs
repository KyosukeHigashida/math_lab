import { check } from './browser-check.mjs';

export default async function ({ page, work, width, browserName, assert }) {
  await check(page);
  if (browserName === 'chromium' && width === 390) {
    const client = await page.context().newCDPSession(page), cover = work.locator('[data-cover]');
    await cover.scrollIntoViewIfNeeded();
    const box = await cover.boundingBox();
    const at = q => ({x:box.x + (17+31)*box.width/160, y:box.y + (143-q*15.5)*box.height/160});
    try {
      await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[at(3)]});
      await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[at(4)]});
      await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      assert.equal(await work.getAttribute('data-components'), '2');
    } finally { await client.detach(); }
    await work.locator('[data-reset]').click();
  }
  await page.emulateMedia({ reducedMotion:'no-preference' });
  await work.locator('[data-play]').click();
  await page.waitForFunction(() => {
    const {phase,playing} = document.querySelector('[data-example]').dataset;
    return playing==='true' && Number(phase)>0 && Number(phase)<1;
  });
  await work.locator('[data-play]').click();
  assert.equal(await work.getAttribute('data-playing'),'false');
  await page.emulateMedia({ reducedMotion:'reduce' });
  await work.locator('[data-reset]').click();
  assert.equal(await work.getAttribute('data-phase'),'1.0000');
}
