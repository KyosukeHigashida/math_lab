export default async function ({page,work,assert,width,browserName,settle}) {
  const point = (role,n) => work.locator(`[data-role="${role}"][data-value="${n}"]`);
  const choose = (role,n) => point(role,n).locator('.qr-node').click();
  await choose('source',2);
  assert.equal(await work.getAttribute('data-target'),'4');
  assert.equal(await work.getAttribute('data-fiber'),'2');
  assert.equal(await point('source',5).getAttribute('aria-pressed'),'true');
  assert.equal(await work.locator('[data-route-layer] path').count(),2);
  assert.equal(await point('target',4).locator('.qr-result-mark circle').count(),2);
  await point('source',0).press('Enter');
  assert.equal(await work.getAttribute('data-fiber'),'1');
  await point('target',3).press('Enter');
  assert.equal(await work.getAttribute('data-fiber'),'0');
  assert.equal(await point('target',3).locator('.qr-result-mark path').count(),1);
  await work.locator('[data-prime]').selectOption('13');
  assert.equal(await work.getAttribute('data-phase'),'idle');
  assert.equal(await work.locator('[data-role=source]').count(),13);
  if (browserName === 'chromium' && width === 390) {
    const node = point('source',12).locator('.qr-node');
    await node.scrollIntoViewIfNeeded();
    const box = await node.boundingBox();
    const touch = await page.context().newCDPSession(page);
    try {
      await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:box.x+box.width/2,y:box.y+box.height/2}]});
      await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    } finally {await touch.detach();}
    assert.equal(await work.getAttribute('data-target'),'1');
  }
  await page.emulateMedia({reducedMotion:'no-preference'});
  await choose('source',2);
  assert.equal(await work.getAttribute('data-phase'),'moving');
  await choose('source',3);
  assert.equal(await work.getAttribute('data-target'),'9');
  await page.waitForSelector('[data-example][data-phase=done]');
  assert.equal(await work.getAttribute('data-fiber'),'2');
  assert.equal(await point('target',4).locator('.qr-result-mark circle').count(),0);
  await choose('source',5);
  await work.locator('[data-reset]').click();
  assert.equal(await work.getAttribute('data-prime'),'7');
  assert.equal(await work.getAttribute('data-phase'),'idle');
  await page.emulateMedia({reducedMotion:'reduce'});
  await settle();
}
