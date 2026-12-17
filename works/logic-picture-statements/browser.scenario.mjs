export default async function ({ page, work, assert, width, browserName, settle, checkBackground }) {
  await page.emulateMedia({ reducedMotion:'reduce' });
  const a = work.locator('[data-object=a]');
  const b = work.locator('[data-object=b]');
  const c = work.locator('[data-object=c]');
  const stage = work.locator('.pw-stage');
  const mode = work.locator('[data-mode]');
  const display = work.locator('[data-notation]');
  const line = index => work.locator(`[data-line="${index}"]`);
  const results = () => work.locator('[data-line]:visible output').allTextContents();
  const position = object => object.evaluate(el=>[Number(el.style.getPropertyValue('--cell-x')), Number(el.style.getPropertyValue('--cell-y'))]);
  const mark = id => work.locator(`[data-object="${id}"]`).getAttribute('data-mark');
  const stageRect = () => stage.evaluate(el=>el.getBoundingClientRect().toJSON());
  const surroundings = () => page.evaluate(() => [
    '.pw-stage','.pw-tools','.pw-typeset','[data-line="0"] [data-whole]','.work-interpretation',
  ].map(selector => {
    const { left,top,width,height } = document.querySelector(selector).getBoundingClientRect();
    return [left,top,width,height];
  }).concat(window.scrollX,window.scrollY));

  assert.equal(await display.inputValue(),'words');
  assert.deepEqual(await results(),['合う','合う','合う','違う','違う']);
  assert.equal(await stage.locator('[data-object]:visible').count(),6);
  assert.equal(await a.getAttribute('data-reference'),'solid');
  assert.equal(await b.getAttribute('data-reference'),'');
  assert.equal(await stage.locator('[data-tex]').count(),0);
  const beforeColor = await surroundings();
  await a.click();
  assert.deepEqual(await results(),['違う','合う','違う','違う','違う']);
  assert.equal(await a.getAttribute('data-color'),'1');
  assert.equal(await line(0).locator('[data-inline=a]').getAttribute('data-color'),'1');
  assert.equal(await line(1).locator('[data-inline=a]').getAttribute('data-reference'),'solid');
  assert.deepEqual(await surroundings(),beforeColor);
  await c.press('Enter');
  assert.equal((await results())[4],'合う');

  const beforeDisplay = await stageRect();
  await display.selectOption('both');
  await settle();
  assert.equal(await work.locator('[data-line]:visible [data-lang=math]:visible mjx-container').count(),5);
  assert.deepEqual(await stageRect(),beforeDisplay);
  const redPart = line(3).locator('.pw-words [data-fragment=red]');
  await redPart.scrollIntoViewIfNeeded();
  const stable = await surroundings();
  await redPart.click();
  assert.equal(await line(3).locator('output').textContent(),'違う');
  assert.equal(await line(3).locator('g[data-fragment=red]').getAttribute('aria-pressed'),'true');
  assert.match(await work.locator('[data-inspection]').textContent(),/赤い」に合わない/);
  assert.deepEqual(await surroundings(),stable);
  await line(3).getByRole('button',{name:'円である',exact:true}).press('Enter');
  assert.equal(await line(3).locator('.pw-words [data-fragment=circle]').getAttribute('aria-pressed'),'true');
  assert.equal(await mark('b'),'against');
  assert.equal(await display.locator('option').count(),2);
  assert.equal(await line(3).locator('g[data-fragment=circle] rect').count(),1);
  assert.equal(await line(3).locator('g[data-fragment=circle]').getAttribute('data-pair'),'blue');
  await display.selectOption('words');
  assert.equal(await a.getAttribute('data-color'),'1');
  assert.equal(await work.locator('[data-inspection]').isVisible(),false);
  assert.equal(await mark('b'),'against');
  await display.selectOption('both');
  assert.equal(await redPart.getAttribute('aria-pressed'),'false');

  await mode.selectOption('shape');
  const outline = await a.locator('.pw-reference').getAttribute('d');
  await a.press('Enter');
  assert.notEqual(await a.locator('.pw-reference').getAttribute('d'),outline);
  assert.equal(await a.locator('.pw-reference').getAttribute('d'),await line(1).locator('[data-inline=a] .pw-reference').getAttribute('d'));
  assert.equal(await a.getAttribute('data-reference'),'solid');

  await mode.selectOption('position');
  await work.locator('[data-reset]').click();
  assert.equal(await b.getAttribute('data-reference'),'dash');
  assert.equal(await line(6).locator('[data-inline=b]').getAttribute('data-reference'),'dash');
  assert.equal(await line(6).locator('output').textContent(),'違う');
  assert.equal(await stage.getByText('左半分').isVisible(),true);
  await a.press('ArrowRight');
  assert.deepEqual(await position(a),[1,0]);
  await a.press('ArrowLeft');
  assert.deepEqual(await position(a),[0,0]);

  await page.emulateMedia({ reducedMotion:'no-preference' });
  await stage.scrollIntoViewIfNeeded();
  const board = await stage.boundingBox();
  const cell = (x,y) => [board.x+board.width*(x+.5)/4,board.y+board.height*(y+.5)/3];
  const begin = cell(0,0), destination = cell(2,0);
  await page.mouse.move(...begin);
  await page.mouse.down();
  await page.mouse.move(...destination,{steps:5});
  const moved = await a.boundingBox();
  assert(Math.abs(moved.x+moved.width/2-destination[0])<2);
  assert.equal(await work.getAttribute('data-phase'),'dragging');
  assert.equal(await stage.locator('.pw-cell').isVisible(),true);
  assert.deepEqual(await position(a),[0,0]);
  assert.deepEqual(await position(b),[2,0]);
  assert.equal(await line(6).locator('output').textContent(),'違う');
  const beforeRelease = await surroundings();
  await page.mouse.up();
  await page.waitForFunction(()=>document.querySelector('[data-example]').dataset.phase==='exchange');
  assert.deepEqual(await position(a),[2,0]);
  assert.deepEqual(await position(b),[0,0]);
  assert.equal(await line(6).locator('output').textContent(),'合う');
  assert.deepEqual(await surroundings(),beforeRelease);
  await page.waitForFunction(()=>!document.querySelector('[data-example]').dataset.phase);

  await page.mouse.move(...destination);
  await page.mouse.down();
  await page.mouse.move(board.x+board.width+10,destination[1],{steps:5});
  assert.equal(await stage.locator('.pw-cell').isVisible(),false);
  await page.mouse.up();
  assert.deepEqual(await position(a),[2,0]);
  await stage.evaluate(el=>el.addEventListener('pointerdown',event=>{el.dataset.testPointer=event.pointerId;},{once:true}));
  await page.mouse.move(...destination);
  await page.mouse.down();
  await page.mouse.move(...cell(1,1),{steps:5});
  await stage.evaluate(el=>el.dispatchEvent(new PointerEvent('pointercancel',{pointerId:Number(el.dataset.testPointer)})));
  await page.mouse.up();
  assert.deepEqual(await position(a),[2,0]);
  assert.equal(await stage.locator('.pw-cell').isVisible(),false);

  if (width===390 && browserName==='chromium') {
    const touch = await page.context().newCDPSession(page);
    await page.emulateMedia({ reducedMotion:'reduce' });
    await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:destination[0],y:destination[1]}]});
    const target = cell(3,0);
    await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:target[0],y:target[1]}]});
    assert.equal(await work.getAttribute('data-phase'),'dragging');
    await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    assert.deepEqual(await position(a),[3,0]);
    await touch.detach();
  }

  await mode.selectOption('free');
  assert.equal(await stage.locator('[data-object=a]').isVisible(),false);
  const elements = stage.locator('[data-object]:visible');
  while (await elements.count()) await elements.first().click();
  assert.deepEqual(await results(),['合う','違う']);
  await work.getByRole('button',{name:'赤い円を追加'}).press('Enter');
  assert.deepEqual(await results(),['合う','合う']);
  await work.getByRole('button',{name:'青い四角を追加'}).press('Enter');
  assert.deepEqual(await results(),['違う','合う']);
  await mode.selectOption('position');
  assert.deepEqual(await position(b),[0,0]);
  await checkBackground();

  if (width===390) {
    const viewport = page.viewportSize();
    await page.setViewportSize({width:320,height:viewport.height});
    await display.selectOption('both');
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert(await work.locator('[data-line]:visible .pw-formula svg').evaluateAll(nodes=>nodes.every(node=>{
      const math = node.getBoundingClientRect();
      const row = node.closest('.pw-typeset').getBoundingClientRect();
      return math.left>=row.left-1 && math.right<=row.right+1;
    })));
    await page.setViewportSize(viewport);
  }
  await page.emulateMedia({ reducedMotion:'reduce' });
}
