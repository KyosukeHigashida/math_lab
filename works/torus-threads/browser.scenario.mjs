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
  const flat=work.locator('[data-flat]');
  await flat.press('Enter');
  const first=Number(await work.getAttribute('data-inspection'));
  assert(Math.abs(first-1/3)<1e-6);
  assert.equal(await work.getAttribute('data-seam'),'上下');
  await flat.press('ArrowLeft');
  assert.equal(await work.getAttribute('data-seam'),'');
  await flat.press('Enter');
  await work.locator('[data-next-seam]').click();
  assert.equal(await work.getAttribute('data-inspection'),'0.500000');
  assert.equal(await work.getAttribute('data-seam'),'左右');
  const box=await flat.boundingBox();
  await flat.scrollIntoViewIfNeeded();
  await flat.click({position:{x:box.width*(18+.4*124)/160,y:box.height*(142-.6*124)/160}});
  assert(Math.abs(Number(await work.getAttribute('data-inspection'))-.2)<.02);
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
