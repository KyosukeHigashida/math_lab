async function mid(item) {
  const box = await item.boundingBox();
  return {x:box.x+box.width/2,y:box.y+box.height/2};
}

export default async function ({ page, work, assert, width, browserName }) {
  const wait = (n) => page.waitForSelector(`[data-count="${n}"][data-phase=ready]`);
  const candidate = size => work.locator(`[data-candidate="${size}"]`);
  const edge = side => work.locator(`[data-edge="${side}"]`);
  const edgePoint = async side => {
    const line = edge(side).locator('.fib-edge-hit');
    await work.locator('[data-board]').scrollIntoViewIfNeeded();
    return line.evaluate(path => {
      const {x,y} = path.getPointAtLength(path.getTotalLength()/2).matrixTransform(path.getScreenCTM());
      return {x,y};
    });
  };
  const clickEdge = async side => {
    const {x,y}=await edgePoint(side);
    await page.mouse.click(x,y);
  };
  const press = (size, side) => candidate(size).press(side);
  const values = async () => [await work.getAttribute('data-width'),await work.getAttribute('data-height')];
  assert.equal(await work.getAttribute('data-area'),'1');
  assert.equal(await work.locator('.fib-reveal').count(),0);
  await candidate(2).press('Enter');
  await clickEdge('right');
  assert.equal(await work.getAttribute('data-count'),'1');
  assert.equal(await work.getAttribute('data-tried'),'right');
  assert.equal(await work.locator('.fib-length-compare').count(),1);

  await candidate(1).scrollIntoViewIfNeeded();
  const rim=await edgePoint('left');
  const a=await mid(candidate(1).locator('.fib-rack-tile'));
  const board=await work.locator('[data-tile="1"]').boundingBox();
  const b={x:rim.x-board.width/2,y:rim.y};
  if (browserName==='chromium' && width===390) {
    const input=await page.context().newCDPSession(page);
    try {
      await input.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[a]});
      for (let i=1;i<=7;i++) await input.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:a.x+(b.x-a.x)*i/7,y:a.y+(b.y-a.y)*i/7}]});
      await input.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    } finally {await input.detach();}
  } else {
    await page.mouse.move(a.x,a.y);
    await page.mouse.down();
    await page.mouse.move(b.x,b.y,{steps:7});
    assert.equal(await work.getAttribute("data-fit-side"), "left");
    assert.equal(await work.locator(".fib-fit-outline").count(),1);
    await page.mouse.up();
  }
  await wait(2);
  assert.deepEqual(await values(),['2','1']);
  assert.equal(await work.locator('[data-tile="2"]').getAttribute('x'),'-1');

  await candidate(2).press('Enter');
  await press(2,'ArrowUp');
  await wait(3);
  const above=await work.locator('[data-tile="3"]').getAttribute('y');
  await work.locator('[data-peel]').press('Enter');
  await wait(2);
  assert.equal(await work.locator('[data-tile="2"]').getAttribute('x'),'-1');
  await work.locator('[data-hint]').click();
  assert.equal(await work.locator('[data-edge] .fib-reveal').count(),2);
  await work.locator('[data-hint]').click();
  await candidate(2).press('Enter');
  await press(2,'ArrowDown');
  await wait(3);
  assert.notEqual(await work.locator('[data-tile="3"]').getAttribute('y'), above);

  for(const [size,key,n] of [[3,'ArrowLeft',4],[5,'ArrowUp',5],[8,'ArrowRight',6],[13,'ArrowDown',7],[21,'ArrowLeft',8]]) {
    await candidate(size).press('Enter'); await press(size,key); await wait(n);
  }
  assert.equal(await work.getAttribute('data-area'),'714');
  assert.deepEqual((await values()).sort(),['21','34']);
  assert.equal(await work.locator('[data-candidate]').count(),0);
  const details=page.locator('.work-background');
  await details.locator('summary').click();
  const formula=details.locator('mjx-container svg').first();
  await formula.waitFor({state:'visible'});
  assert.equal(await formula.evaluate(svg=>getComputedStyle(svg).display),'inline');
  await details.locator('summary').click();
  await work.locator('[data-reset]').click();

  const motionChange = await page.evaluateHandle(() => {
    const preference = matchMedia('(prefers-reduced-motion: reduce)');
    return { notified: new Promise(resolve => {
      preference.addEventListener('change', () => resolve(preference.matches), {once:true});
    }) };
  });
  await page.emulateMedia({reducedMotion:'no-preference'});
  assert.equal(await motionChange.evaluate(({notified}) => notified), false);
  await motionChange.dispose();
  await candidate(1).press('Enter');
  await press(1,'ArrowRight');
  assert.equal(await work.getAttribute('data-phase'),'move');
  await work.locator('[data-reset]').click();
  await page.waitForTimeout(400);
  assert.equal(await work.getAttribute('data-count'),'1');
  assert.equal(await work.getAttribute('data-phase'),'ready');
  await page.emulateMedia({reducedMotion:'reduce'});
}
