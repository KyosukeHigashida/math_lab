import { observePlayback, checkPlayback } from "../../tests/playback-observation.mjs";

export default async function ({ page, work, assert, settle, width, browserName }) {
  const initial = await work.getAttribute('data-tile');
  const edge = i=>work.locator(`[data-mirror="${i}"]`);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  if (browserName==='chromium'&&width===390) {
    const cdp=await page.context().newCDPSession(page);
    await edge(0).scrollIntoViewIfNeeded();
    const box=await edge(0).boundingBox();
    const point={x:box.x+box.width/2,y:box.y+box.height/2};
    try {
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    } finally { await cdp.detach(); }
  } else await edge(0).click();
  await page.waitForFunction(()=>document.querySelector('[data-example]').dataset.steps==='1');
  assert.equal(await work.getAttribute('data-orientation'),'-1');
  assert.equal(await work.getAttribute('data-length'),'1');
  await edge(0).press('Enter');
  await page.waitForFunction(()=>document.querySelector('[data-example]').dataset.steps==='2');
  assert.equal(await work.getAttribute('data-tile'),initial);
  assert.equal(await work.getAttribute('data-visited'),'2');
  assert.equal(await work.getAttribute('data-revisit'),'true');
  assert.equal(await work.getAttribute('data-length'),'0');
  assert(await work.locator('[data-comparison]').isVisible());
  await work.locator('[data-reset]').click();
  for(const i of [0,1,0]) await edge(i).press('Enter');
  const target=await work.getAttribute('data-tile');
  assert.equal(await work.getAttribute('data-length'),'3');
  for(const i of [0,1,0,1,0,1]) await edge(i).press('Enter');
  assert.equal(await work.getAttribute('data-tile'),target);
  assert.equal(await work.getAttribute('data-steps'),'9');
  assert.equal(await work.getAttribute('data-length'),'3');
  assert.equal(await work.getAttribute('data-revisit'),'true');


  await work.locator('[data-reset]').click();
  for(const i of [0,1,0]) await edge(i).press('Enter');
  const wordA=await work.locator('[data-word]').getAttribute('data-tex');
  await work.locator('[data-save]').click();
  assert.equal(await work.getAttribute('data-tile'),initial);
  assert.equal(await work.getAttribute('data-saved'),'true');
  assert.equal(await work.getAttribute('data-steps'),'0');
  for(const i of [1,0,1]) await edge(i).press('Enter');
  assert.equal(await work.getAttribute('data-tile'),target);
  assert.equal(await work.getAttribute('data-match'),'true');
  assert.equal(await work.locator('[data-first-word]').getAttribute('data-tex'),wordA);
  assert.notEqual(await work.locator('[data-word]').getAttribute('data-tex'),wordA);
  for(const i of [2,2]) await edge(i).press('Enter');
  assert.equal(await work.getAttribute('data-match'),'true');
  assert.equal(await work.getAttribute('data-steps'),'5');
  assert.equal(await work.getAttribute('data-length'),'3');
  await work.locator('.weyl-hints summary').click();
  await work.locator('[data-hint-next]').click();
  assert.match(await work.locator('[data-hint]').textContent(),/交互に三手/);
  await work.locator('[data-witness]').click();
  assert(await work.locator('[data-shortest]').isVisible());
  assert.equal(await work.locator('[data-paths] .weyl-witness').count(),1);
  assert.equal(await work.locator('[data-shortest-word]').getAttribute('data-tex'),wordA);
  await work.locator('[data-undo]').click();
  assert.equal(await work.getAttribute('data-match'),'false');
  assert.equal(await work.getAttribute('data-steps'),'4');
  assert(await work.locator('[data-shortest]').isHidden());
  await edge(1).press('Enter');
  assert.equal(await work.getAttribute('data-match'),'false');
  assert.equal(await work.getAttribute('data-steps'),'5');
  assert.equal(await work.locator('[data-first-word]').getAttribute('data-tex'),wordA);
  await work.locator('[data-restart]').click();
  assert.equal(await work.getAttribute('data-tile'),initial);
  assert.equal(await work.getAttribute('data-saved'),'true');

  await work.locator('[data-reset]').click();
  await page.emulateMedia({reducedMotion:'no-preference'});
  const pause = work.locator('[data-pause]');
  await observePlayback(work, ['[data-pause]', '[data-reset]'], ['.weyl-toolbar']);
  assert.equal(await pause.getAttribute('aria-disabled'), 'true');
  await edge(2).click();
  await page.waitForFunction(()=>document.querySelector('[data-example]').dataset.moving==='true');
  await edge(2).evaluate(e=>e.dispatchEvent(new MouseEvent('click',{bubbles:true})));
  await work.locator('[data-pause]').click();
  const fold=await work.locator('[data-fold]').innerHTML();
  await page.waitForTimeout(140);
  assert.equal(await work.locator('[data-fold]').innerHTML(),fold);
  await work.locator('[data-pause]').click();
  await page.waitForFunction(()=>document.querySelector('[data-example]').dataset.steps==='1');
  assert.equal(await pause.getAttribute('aria-disabled'), 'true');
  assert(await pause.evaluate(button => document.activeElement === button));
  await edge(0).click();
  await work.locator('[data-reset]').click();
  await page.waitForTimeout(600);
  assert.equal(await work.getAttribute('data-steps'),'0');
  assert.equal(await work.getAttribute('data-visited'),'1');
  assert.equal(await work.getAttribute('data-tile'),initial);
  await checkPlayback(page, assert);
  await page.emulateMedia({reducedMotion:'reduce'});
  await settle();
}
