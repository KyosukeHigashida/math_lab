import { observePlayback, checkPlayback } from "../../tests/playback-observation.mjs";
export default async function ({ page, work, assert, width, browserName, settle }) {
  const get = (name) => work.locator(`[data-${name}]`);
  const card = kind => get(`kind=${kind}`);
  const read = (node,key) => node.getAttribute(`data-${key}`);
  const curve = kind => get(`curve=${kind}`).getAttribute('d');
  const drag = async (part, target, useTouch=false) => {
    await part.scrollIntoViewIfNeeded();
    const svg = part.locator('xpath=ancestor::*[local-name()="svg"]');
    const finish=await svg.evaluate((node,[x,y]) => {
      const p = new DOMPoint(x,y).matrixTransform(node.getScreenCTM());
      return { x:p.x,y:p.y };
    },target);
    const handle = await part.boundingBox();
    const start = { x:handle.x + handle.width/2,y:handle.y+handle.height/2 };
    if (useTouch) {
      const cdp=await page.context().newCDPSession(page);
      try {
        await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[start]});
        for(let i=1;i<=8;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{
          x:start.x+(finish.x-start.x)*i/8,y:start.y+(finish.y-start.y)*i/8,
        }]});
        await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      } finally{await cdp.detach();}
    } else {
      await page.mouse.move(start.x,start.y);
      await page.mouse.down();
      await page.mouse.move(finish.x,finish.y,{steps:8});
      await page.mouse.up();
    }
  };
  assert.equal(await read(work,'stage'),'0');
  const untouched=await curve('pendulum');
  const oldSpring=await curve('spring');
  await drag(card('spring').locator('[data-object]'),[161,65],width===390&&browserName==='chromium');
  assert.notEqual(await curve('spring'),oldSpring);
  assert.equal(await curve('pendulum'),untouched);

  const oldBob=await read(card('pendulum'),'amplitude');
  const bob=card('pendulum').locator('[data-object]');
  await bob.press('ArrowRight');
  assert(Number(await read(card('pendulum'),'amplitude'))>Number(oldBob));
  const phasePin=card('pendulum').locator('[data-phase-pin]');
  const oldPhase=await read(card('pendulum'),'phase');
  await drag(phasePin,[220,26]);
  assert.notEqual(await read(card('pendulum'),'phase'),oldPhase);

  const roll=card('circle').locator('[data-object]');
  const oldCircle=await curve('circle');
  await drag(roll,[142,77]);
  assert.notEqual(await curve('circle'),oldCircle);
  const beforePeriod=await curve('circle');
  await get('period=circle').press('ArrowRight');
  assert.notEqual(await curve('circle'),beforePeriod);
  const beforePlayback=await get('shadow').getAttribute('cx');
  await observePlayback(work, ['[data-play]', '[data-reset]']);
  await get('play').click();
  await page.waitForFunction(()=>Number(document.querySelector('[data-example]').dataset.time)>.2);
  await get('play').click();
  assert.equal(await read(work,'playing'),'false');
  assert.notEqual(await get('shadow').getAttribute('cx'),beforePlayback);
  await get('play').press('Enter');
  await page.waitForTimeout(120);
  await get('reset').press('Enter');
  await checkPlayback(page, assert);

  await get('reset').click();
  const stages=[];
  for (const n of [0,1,2,3,4]) {
    await get(`stage="${n}"`).click();
    assert.equal(await read(work,'level'),n.toFixed(4));
    assert.equal(await read(work,'study-focus'), ['record','centre','amplitude','period','phase'][n]);
    const cards = await work.locator('.osc-cards').boundingBox();
    const chart = await get('record').boundingBox();
    // Scrolling may align the top to a fractional CSS pixel.
    assert(cards.y >= -1 && chart.y + chart.height <= await page.evaluate(() => innerHeight) + 1);
    stages.push(await curve('pendulum'));
  }
  assert.equal(new Set(stages).size,5);
  // The final instant of all three records must remain on the chart after rescaling.
  await get('time').fill('8');
  assert(await get('record').evaluate(svg => [...svg.querySelectorAll('[data-current]')].every(node => {
    const p = node.getBoundingClientRect(), r = svg.getBoundingClientRect();
    return p.left >= r.left && p.right <= r.right;
  })));
  await get('compare').locator('summary').click();
  const difference=Number(await read(work,'residual'));
  await get('period-align').check();
  assert.equal(await read(work,'period-aligned'),'true');
  const aligned=Number(await read(work,'residual'));
  assert(aligned>.045 && aligned<.25);
  assert(difference!==aligned);
  await drag(get('large'),[99,99]);
  assert(Number(await read(work,'residual'))<aligned);

  await get('shared').locator('summary').click();
  const energy=await read(work,'energy');
  await get('shared-pin').press('ArrowRight');
  assert.equal(await read(work,'energy'),energy);
  await get('shared-pin').press('Shift+ArrowRight');
  assert(Number(await read(work,'energy'))>Number(energy));
  await observePlayback(work, ['[data-shared-play]', '[data-reset]']);
  await get('shared-play').click();
  await page.waitForTimeout(220);
  await get('shared-play').click();
  await checkPlayback(page, assert);
  const background = page.locator('.work-background');
  await background.locator('summary').click();
  await settle();
  const formulas = background.locator('.work-formula svg');
  assert.equal(await formulas.count(), 5);
  for (const svg of await formulas.all()) assert(await svg.isVisible());
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  await background.locator('summary').click();

  await page.emulateMedia({reducedMotion:'no-preference'});
  await get('stage="0"').click();
  await get('stage="4"').click();
  await get('stage="1"').click();
  await get('reset').click();
  await page.waitForTimeout(520);
  assert.equal(await read(work,'level'),'0.0000');
  assert.equal(await read(work,'time'),'0.0000');
  assert.equal(await read(work,'energy'),'0.320000');
  await get('stage="2"').click();
  await page.waitForFunction(()=>{
    const level=Number(document.querySelector('[data-example]').dataset.level);
    return level>0 && level<2;
  });
  await page.waitForFunction(()=>document.querySelector('[data-example]').dataset.level==='2.0000');
  await page.emulateMedia({reducedMotion:'reduce'});
}
