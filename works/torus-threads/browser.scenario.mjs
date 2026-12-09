import { observePlayback, checkPlayback } from "../../tests/playback-observation.mjs";
import { check } from './browser-check.mjs';
import { segments, torusSurface, visibleOnTorus } from './model.js';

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
  const count=Number(await work.getAttribute('data-visible-segments'));
  const total=Number(await work.getAttribute('data-total-segments'));
  assert(count>0 && count<total);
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
  const seamSide=await work.getAttribute('data-seam-side');
  assert(['front','back'].includes(seamSide));
  const shape=work.locator('[data-torus]');
  for(let turn=0;turn<30 && await work.getAttribute('data-seam-side')===seamSide;turn++) {
    await shape.press('ArrowRight');
  }
  assert.notEqual(await work.getAttribute('data-seam-side'),seamSide);
  assert.equal(await work.getAttribute('data-inspection'),'0.500000');
  const box=await flat.boundingBox();
  await flat.scrollIntoViewIfNeeded();
  await flat.click({position:{x:box.width*(18+.4*124)/160,y:box.height*(142-.6*124)/160}});
  assert(Math.abs(Number(await work.getAttribute('data-inspection'))-.2)<.02);
  await page.emulateMedia({ reducedMotion:'no-preference' });
  await observePlayback(work, ['[data-play]', '[data-reset]']);
  await work.locator('[data-play]').click();
  await page.waitForFunction(() => {
    const {phase,playing} = document.querySelector('[data-example]').dataset;
    return playing==='true' && Number(phase)>0 && Number(phase)<1;
  });
  await work.locator('[data-play]').click();
  assert.equal(await work.getAttribute('data-playing'),'false');
  await work.locator('[data-play]').press('Enter');
  await page.waitForFunction(()=>document.querySelector('[data-example]').dataset.playing==='false');
  await work.locator('[data-reset]').press('Enter');
  await checkPlayback(page, assert);
  await page.emulateMedia({ reducedMotion:'reduce' });
  await work.locator('[data-reset]').click();
  assert.equal(await work.getAttribute('data-phase'),'1.0000');
  const surface=torusSurface(.62,0);
  const onThread=segments(2,3,.62,-1,.35).find(({a,b,depth})=>
    visibleOnTorus(surface,{x:(a.x+b.x)/2,y:(a.y+b.y)/2,depth}));
  const canvas=work.locator('[data-torus]');
  await canvas.scrollIntoViewIfNeeded();
  const dimensions=await canvas.boundingBox();
  await canvas.click({position:{
    x:dimensions.width*(300+(onThread.a.x-300)*.82)/600,
    y:dimensions.height*(220+(onThread.a.y-250)*.82)/440,
  }});
  assert.equal(await work.getAttribute('data-selected'),'0');
  assert.notEqual(await work.getAttribute('data-inspection'),'');
}
