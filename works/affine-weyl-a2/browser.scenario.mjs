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
  await page.emulateMedia({reducedMotion:'no-preference'});
  await edge(2).click();
  await page.waitForFunction(()=>document.querySelector('[data-example]').dataset.moving==='true');
  await edge(2).evaluate(e=>e.dispatchEvent(new MouseEvent('click',{bubbles:true})));
  await work.locator('[data-pause]').click();
  const fold=await work.locator('[data-fold]').innerHTML();
  await page.waitForTimeout(140);
  assert.equal(await work.locator('[data-fold]').innerHTML(),fold);
  await work.locator('[data-pause]').click();
  await page.waitForFunction(()=>document.querySelector('[data-example]').dataset.steps==='1');
  await edge(0).click();
  await work.locator('[data-reset]').click();
  await page.waitForTimeout(600);
  assert.equal(await work.getAttribute('data-steps'),'0');
  assert.equal(await work.getAttribute('data-visited'),'1');
  assert.equal(await work.getAttribute('data-tile'),initial);
  await page.emulateMedia({reducedMotion:'reduce'});
  await settle();
}
