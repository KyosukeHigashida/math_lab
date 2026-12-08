export default async function ({page,work,assert,browserName,width,settle}) {
  const rods = work.locator('[data-rod]');
  const tray = work.locator('.fr-tray');
  const phase = () => work.getAttribute('data-phase');
  const grips = work.locator('[data-seed]');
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
  assert.equal(await work.getAttribute('data-pair'),'1,1');
  await grips.first().press('ArrowRight');
  assert.equal(await work.getAttribute('data-pair'),'2,1');
  await grips.last().scrollIntoViewIfNeeded();
  const handle = await center(grips.last().locator('.fr-grip'));
  const distance = await work.locator('.fr-stage').evaluate(svg=>64*svg.getScreenCTM().a);
  if (browserName === 'chromium' && width === 390) {
    const input=await page.context().newCDPSession(page);
    try {
      await input.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[handle]});
      for(let i=1;i<=6;i++)await input.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:handle.x+distance*i/6,y:handle.y}]});
      await input.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    } finally {await input.detach();}
  } else {
    await page.mouse.move(handle.x,handle.y);
    await page.mouse.down();
    await page.mouse.move(handle.x+distance,handle.y,{steps:6});
    await page.mouse.up();
  }
  assert.equal(await work.getAttribute('data-pair'),'2,3');
  for(let step=0;step<2;step++){
    await rods.first().press('Enter');
    assert.equal(await phase(),'sum');
    await work.locator('[data-next]').press('Enter');
  }
  assert.equal(await work.getAttribute('data-terms'),'2,3,5,8');
  assert(await work.locator('[data-related]').isVisible());
  await work.locator('[data-pin]').click();
  await work.locator('[data-reset]').click();
  assert.equal(await work.getAttribute('data-terms'),'1,1');
  assert.match(await work.locator('[data-pinned]').textContent(),/2.+3.+5.+8/);
  assert(await work.locator('[data-reference]').isVisible());
  await work.locator('[data-unpin]').click();
  assert.equal(await work.locator('[data-pinned]').textContent(), '—');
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
