export default async function ({ page, work, assert, width, browserName }) {
  const knob = work.locator('[data-handle="4"]');
  const source = work.locator('[data-source]');
  const original = await source.getAttribute('d');
  const box = await knob.boundingBox();
  const x=box.x+box.width/2, y=box.y+box.height/2;
  await page.mouse.move(x,y);
  await page.mouse.down();
  await page.mouse.move(x,y-34,{steps:6});
  await page.mouse.up();
  assert.notEqual(await source.getAttribute('d'),original);
  const old = Number(await knob.getAttribute('aria-valuenow'));
  await knob.press('ArrowDown');
  assert(Number(await knob.getAttribute('aria-valuenow')) < old);
  if (width===390 && browserName==='chromium') {
    const input=await page.context().newCDPSession(page);
    await knob.scrollIntoViewIfNeeded();
    const box=await knob.boundingBox();
    const touch={x:box.x+box.width/2,y:box.y+box.height/2};
    const prior=await knob.getAttribute('aria-valuenow');
    try {
      await input.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[touch]});
      await input.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:touch.x,y:touch.y+36}]});
      await input.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      assert.notEqual(await knob.getAttribute('aria-valuenow'),prior);
    } finally { await input.detach(); }
  }
  await page.emulateMedia({reducedMotion:'no-preference'});
  await work.locator('[data-next]').click();
  assert.equal(await work.getAttribute('data-stage'),'1');
  assert.equal(await work.getAttribute('data-animating'),'true');
  // Change a handle while the conjugate is still moving, then advance quickly.
  await knob.press('ArrowUp');
  await work.locator('[data-next]').click();
  assert.equal(await work.getAttribute('data-stage'),'2');
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.waitForFunction(()=>document.querySelector('[data-example="even-odd-decomposition"]').dataset.animating==='false');
  assert(await work.locator('[data-trace-even]').isVisible());
  const before = await work.locator('[data-trace-even]').getAttribute('d');
  await knob.press('ArrowUp');
  assert.notEqual(await work.locator('[data-trace-even]').getAttribute('d'),before);
  await work.locator('[data-next]').press('Enter');
  assert.equal(await work.getAttribute('data-stage'),'3');
  await work.locator('[data-next]').press('Enter');
  assert(await work.locator('[data-trace-odd]').isVisible());
  await work.locator('[data-next]').press('Enter');
  assert.equal(await work.getAttribute('data-stage'),'5');
  assert.equal(await work.locator('[data-moving]').getAttribute('d'),await source.getAttribute('d'));
  await work.locator('[data-reset]').click();
  assert.equal(await work.getAttribute('data-stage'),'0');
  assert.equal(await source.getAttribute('d'), original);
  const background = page.locator('.work-background');
  await background.locator('summary').click();
  const mathSvg = background.locator('[data-tex] svg');
  await mathSvg.first().waitFor();
  assert.equal(await mathSvg.count(), 2);
  for (const aspectRatio of await mathSvg.evaluateAll(svg => svg.map(node => getComputedStyle(node).aspectRatio))) {
    assert.equal(aspectRatio, 'auto');
  }
  for (const span of await background.locator('[data-display]').evaluateAll(elements => elements.map(node => node.scrollWidth - node.clientWidth))) {
    assert(span <= 1, 'The expanded formula should fit without internal horizontal scrolling');
  }
  await background.locator('summary').click();
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
}
