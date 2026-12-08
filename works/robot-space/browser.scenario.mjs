export default async function ({ page, work, assert, browserName, width }) {
  const room=work.locator('[data-room]'), map=work.locator('[data-map]');
  const body=work.locator('[data-body]'), center=work.locator('[data-center]');
  await body.scrollIntoViewIfNeeded();
  const from=await body.boundingBox(), bounds=await room.boundingBox();
  const start={x:from.x+from.width/2,y:from.y+from.height/2};
  const end={x:bounds.x+bounds.width*.45,y:bounds.y+bounds.height*.6};
  if (browserName==='chromium' && width===390) {
    const touch=await page.context().newCDPSession(page);
    try {
      await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[start]});
      assert.equal(await work.getAttribute('data-grab'),'center');
      for(let i=1;i<=8;i++) await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{
        x:start.x+(end.x-start.x)*i/8, y:start.y+(end.y-start.y)*i/8,
      }]});
      await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    } finally {await touch.detach();}
  } else {
    await page.mouse.move(start.x,start.y);
    await page.mouse.down();
    assert.equal(await work.getAttribute('data-grab'),'center');
    await page.mouse.move(end.x,end.y,{steps:8});
    await page.mouse.up();
  }
  assert.equal(await work.getAttribute('data-grab'),null);
  assert.equal(await work.getAttribute('data-allowed'),'false');
  assert.equal(await body.getAttribute('cx'),await center.getAttribute('cx'));
  await work.locator('[data-reset]').click();
  const wall=work.locator('[data-block="1"]');
  const expanded=work.locator('[data-expanded-block="1"]');
  const old=await wall.getAttribute('x');
  const expandedX=await expanded.getAttribute('x');
  await wall.press('ArrowLeft');
  assert.notEqual(await wall.getAttribute('x'),old);
  assert.notEqual(await expanded.getAttribute('x'),expandedX);
  assert.equal(await expanded.getAttribute('data-selected-barrier'),'');
  await expanded.press('ArrowRight');
  assert(Math.abs(Number(await wall.getAttribute('x'))-Number(old))<1e-8);
  await expanded.scrollIntoViewIfNeeded();
  const dragBox=await expanded.boundingBox();
  await page.mouse.move(dragBox.x+dragBox.width/2,dragBox.y+dragBox.height/2);
  await page.mouse.down();
  await page.mouse.move(dragBox.x+dragBox.width/2-12,dragBox.y+dragBox.height/2+9,{steps:4});
  assert.equal(await wall.getAttribute('data-selected-barrier'),'');
  await page.mouse.up();
  assert(Number(await wall.getAttribute('x'))<Number(old));
  assert(Math.abs(Number(await wall.getAttribute('x'))-Number(await expanded.getAttribute('x'))-40)<1e-8);
  await work.locator('[data-reset]').click();
  await map.scrollIntoViewIfNeeded();
  const physical=await room.boundingBox();
  await page.emulateMedia({reducedMotion:'no-preference'});
  await room.click({position:{x:physical.width*5.35/6,y:physical.height*.8}});
  await page.waitForSelector('[data-example][data-route="searching"]');
  await work.locator('[data-pause]').click();
  const pausedWave=await room.locator('[data-wave] circle').count();
  await page.waitForTimeout(120);
  assert.equal(await room.locator('[data-wave] circle').count(),pausedWave);
  await work.locator('[data-pause]').click();
  await page.waitForSelector('[data-example][data-route="found"]');
  await page.getByText('到着。',{exact:false}).waitFor();
  assert.equal(await work.getAttribute('data-allowed'),'true');
  assert.equal(await room.locator('polyline[data-route]').getAttribute('points'),await map.locator('polyline[data-route]').getAttribute('points'));
  await page.emulateMedia({reducedMotion:'reduce'});
  await work.locator('[data-reset]').click();
  const cursor = work.locator('[data-cursor]');
  const oldCursor = await cursor.getAttribute('transform');
  await map.press('Shift+ArrowUp');
  await map.press('ArrowLeft');
  const nextCursor = await cursor.getAttribute('transform');
  assert.notEqual(nextCursor,oldCursor);
  await map.press('Enter');
  await page.waitForSelector('[data-example][data-route="found"]');
  await page.getByText('到着。',{exact:false}).waitFor();
  assert.equal(await work.getAttribute('data-position'),'5.250,1.350');
  await work.locator('[data-reset]').click();
  await work.locator('[name=radius]').fill('0.55');
  await map.press('Enter');
  await page.waitForSelector('[data-example][data-route="not-found"]');
}
