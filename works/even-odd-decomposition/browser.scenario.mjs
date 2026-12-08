export default async function ({ page, work, assert, width, browserName, workURL }) {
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

  await page.goto(workURL + 'compare/');
  const stage = page.locator('[data-example][data-ready=true]');
  await stage.waitFor();
  const target = stage.locator('[data-handle="4"]');
  const control = target.locator('.eo-knob');
  const selection = page.getByRole('combobox', { name: '表現', exact: true });
  const radius = () => control.evaluate(node => getComputedStyle(node).r);
  const hit = () => stage.evaluate(node => getComputedStyle(node).getPropertyValue('--art-handle-hit-radius').trim());
  const originalRadius = await radius();
  const originalHit = await hit();
  await target.press('ArrowUp');
  await stage.locator('[data-next]').click();
  const changed = await stage.locator('[data-source]').getAttribute('d');
  const animatedStep = await stage.getAttribute('data-stage');
  await selection.selectOption('blueprint');
  assert.notEqual(await radius(), originalRadius);
  assert.equal(await hit(), originalHit);
  assert.equal(await stage.getAttribute('data-stage'), animatedStep);
  assert.equal(await stage.locator('[data-source]').getAttribute('d'), changed);

  await control.scrollIntoViewIfNeeded();
  const point = await control.boundingBox();
  const centerX = point.x + point.width / 2, centerY = point.y + point.height / 2;
  const beforeDrag = await target.getAttribute('aria-valuenow');
  if (browserName === 'chromium' && width === 390) {
    const input = await page.context().newCDPSession(page);
    try {
      await input.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{x: centerX, y: centerY + 14}] });
      await input.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{x: centerX, y: centerY - 14}] });
      await input.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } finally { await input.detach(); }
  } else {
    await page.mouse.move(centerX, centerY + 14);
    await page.mouse.down();
    await page.mouse.move(centerX, centerY - 14, {steps: 4});
    await page.mouse.up();
  }
  assert.notEqual(await target.getAttribute('aria-valuenow'), beforeDrag, 'the larger hit target catches a drag outside the visible ring');
  assert.equal(await target.getAttribute('data-grabbed'), null);
  const dragged = await stage.locator('[data-source]').getAttribute('d');
  await selection.selectOption('original');
  assert.equal(await stage.locator('[data-source]').getAttribute('d'), dragged);
  await page.getByRole('button', { name: '公開版に戻す' }).click();
  assert.equal(await selection.inputValue(), 'field-notes');
  assert.equal(await radius(), originalRadius);
  assert.equal(await stage.locator('[data-source]').getAttribute('d'), dragged);
  await page.goto(workURL);
  await work.waitFor();
}
