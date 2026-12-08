export default async function ({page,work,assert,browserName,width,settle}) {
  const rods = work.locator('[data-rod]');
  const tray = work.locator('.fr-tray');
  const phase = () => work.getAttribute('data-phase');
  async function center(locator) {
    const box = await locator.boundingBox();
    return {x:box.x+box.width/2,y:box.y+box.height/2};
  }
  await rods.first().scrollIntoViewIfNeeded();
  const start = await center(rods.first()), end = await center(tray);
  if (browserName === 'chromium' && width === 390) {
    const input = await page.context().newCDPSession(page);
    try {
      await input.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[start]});
      await input.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[end]});
      await input.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    } finally {await input.detach();}
  } else {
    await page.mouse.move(start.x,start.y);
    await page.mouse.down();
    await page.mouse.move(end.x,end.y,{steps:7});
    await page.mouse.up();
  }
  assert.equal(await phase(),'sum');
  assert.equal(await work.getAttribute('data-pair'),'1,1');
  await work.locator('[data-next]').press('Enter');
  assert.equal(await work.getAttribute('data-pair'),'1,2');
  for(let generation=0;generation<5;generation++){
    await rods.last().press('Enter');
    await work.locator('[data-next]').press('Enter');
  }
  assert.equal(await phase(),'limit');
  assert.equal(await work.getAttribute('data-terms'),'1,1,2,3,5,8,13,21');
  await work.locator('[data-reset]').click();
  await page.emulateMedia({reducedMotion:'no-preference'});
  await rods.first().press('Enter');
  await rods.first().press('Enter');
  assert.equal(await phase(),'joining');
  await work.locator('[data-pause]').click();
  const held = await work.locator('[data-artwork]').innerHTML();
  await page.waitForTimeout(160);
  assert.equal(await work.locator('[data-artwork]').innerHTML(),held);
  await work.locator('[data-pause]').click();
  await page.waitForSelector('[data-phase=ready][data-pair="1,2"]');
  await rods.last().press('Enter');
  await work.locator('[data-reset]').click();
  assert.equal(await phase(),'ready');
  assert.equal(await work.getAttribute('data-pair'),'1,1');
  await page.emulateMedia({reducedMotion:'reduce'});
  await settle();
}
