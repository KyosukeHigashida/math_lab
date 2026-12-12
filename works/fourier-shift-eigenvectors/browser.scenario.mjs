import { checkPlayback, observePlayback } from '../../tests/playback-observation.mjs';
import { place, tip, valueScale } from './media/plate.js';

export default async function ({ page, work, width, browserName, checkBackground, assert, settle }) {
  const q = selector => work.locator(selector);
  const attr = name => work.getAttribute('data-' + name);
  const plate = q('.fs-plate'), plane = q('.fs-plane');
  const values = () => attr('values').then(JSON.parse);
  const close = (a, b, e = .025) => assert(Math.abs(a-b)<e, a + ' vs ' + b);
  const until = (attribute, value) => page.waitForSelector('.fs-studio[data-' + attribute + '="' + value + '"]');
  const button = label => q('button[data-' + label + ']');
  async function drag(svg, coordinates, touch = false) {
    await svg.scrollIntoViewIfNeeded();
    const screen = await svg.evaluate((element, points) => points.map(([x,y]) => {
      const p = new DOMPoint(x,y).matrixTransform(element.getScreenCTM());
      return { x: p.x, y: p.y };
    }), coordinates);
    if (touch) {
      const view = page.viewportSize();
      const cdp = await page.context().newCDPSession(page);
      try {
        await cdp.send('Emulation.setDeviceMetricsOverride', {width:view.width,height:view.height,deviceScaleFactor:1,mobile:true});
        await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
        await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[screen[0]]});
        for (const pointer of screen.slice(1)) await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[pointer]});
        await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      } finally {
        await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:false});
        await cdp.send('Emulation.clearDeviceMetricsOverride');
        await cdp.detach();
      }
    } else {
      await page.mouse.move(screen[0].x,screen[0].y);
      await page.mouse.down();
      for (const p of screen.slice(1)) await page.mouse.move(p.x,p.y,{steps: 3});
      await page.mouse.up();
    }
  }
  const size = () => plate.evaluate(e => e.viewBox.baseVal.width);
  const initial = await attr('order');
  const originalValues = await values();
  assert.equal(await attr('n'), '6');
  const domain = await plate.locator('[data-place]').evaluateAll(items => items.map(e => [e.getAttribute('cx'),e.getAttribute('cy')]));
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await work.evaluate(root => {
    root.shiftSamples = [];
    const capture = new MutationObserver(() => {
      if (root.dataset.action !== 'shift' || +root.dataset.progress < .05 || +root.dataset.progress > .94) return;
      const vector = root.querySelector('.fs-tracked');
      if (vector) {
        const line = vector.querySelector('line');
        root.shiftSamples.push([line.getAttribute('x1'), line.getAttribute('y1'), line.getAttribute('x2'), line.getAttribute('y2')].map(Number));
      }
    });
    capture.observe(root, { attributes:true, attributeFilter:['data-progress'] });
    root.finishShiftCapture = () => { capture.disconnect(); return root.shiftSamples; };
  });
  for (let k=0;k<3;k++) await plate.press('ArrowRight');
  await until('count', '3');
  const order = initial.split(',');
  assert.equal(await attr('order'), [...order.slice(-3),...order.slice(0,-3)].join(','));
  assert.deepEqual(await values(), [...originalValues.slice(-3),...originalValues.slice(0,-3)]);
  assert.deepEqual(await plate.locator('[data-place]').evaluateAll(items => items.map(e => [e.getAttribute('cx'),e.getAttribute('cy')])), domain);
  const samples = await work.evaluate(root => root.finishShiftCapture());
  assert(samples.length > 4);
  const sampleScale = valueScale(await size());
  for (const [x,y,a,b] of samples) {
    close(a-x, -originalValues[0][1]*sampleScale,.005);
    close(b-y, -originalValues[0][0]*sampleScale,.005);
  }
  await plate.press('ArrowLeft');
  await until('count', '2');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const beforeCycle = await attr('order');
  for (let k=0;k<6;k++) await plate.press('ArrowRight');
  assert.equal(await attr('order'), beforeCycle);

  const w = await size(), s = valueScale(w);
  const current = await values();
  const delta = [12,-23];
  const at = tip(place(w,1,6),current[1],s);
  await drag(plate, [at, [at[0]+delta[0], at[1]+delta[1]]], width === 390 && browserName === 'chromium');
  const edited = await values();
  close(edited[1][0], current[1][0]+23/s);
  close(edited[1][1], current[1][1]-12/s);
  assert.equal(await attr('preset'), 'free');
  const resized = await values();
  await q('[data-n]').fill('12');
  assert.deepEqual((await values())[2], resized[1]);
  await q('[data-n]').fill('6');
  assert.deepEqual(await values(), resized);
  await drag(plate, [place(w,0.27,6),place(w,.65,6),place(w,1.02,6)]);
  assert.deepEqual((await values())[2],edited[1]);
  await q('[data-preset]').selectOption('-1');
  for (const n of [3,8,16,6]) {
    await q('[data-n]').fill(String(n));
    assert.equal(await attr('n'),String(n));
    close((await values())[1][0], Math.cos(-2*Math.PI/n));
    close((await values())[1][1], Math.sin(-2*Math.PI/n));
  }
  await q('[data-n]').fill('16');
  await q('[data-preset]').selectOption('-7');
  await q('[data-n]').fill('3');
  await q('[data-n]').fill('16');
  assert.equal(await attr('preset'), '-7');
  await button('reset').click();
  const beforeScale = await values();
  const anchors = await plate.locator('[data-place]').evaluateAll(items=>items.map(e=>e.getAttribute('cx')));
  await plane.scrollIntoViewIfNeeded();
  const pts = await plane.evaluate(e => [[84,41],[64,47],[42,66],[37,81]].map(([x,y]) => {
    const p=new DOMPoint(x,y).matrixTransform(e.getScreenCTM());
    return [p.x,p.y];
  }));
  await page.mouse.move(...pts[0]); await page.mouse.down();
  await page.mouse.move(...pts[1]);
  assert(await plate.locator('.fs-sector').count() > 0);
  const phase = Number(await attr('angle'));
  assert(phase > .4 && phase < .65);
  await page.mouse.move(...pts[3],{steps:4});
  assert.equal(await plate.locator('.fs-sector').count(),6);
  assert.deepEqual(await values(),beforeScale);
  assert.deepEqual(await plate.locator('[data-place]').evaluateAll(items=>items.map(e=>e.getAttribute('cx'))),anchors);
  await page.mouse.up();
  const factor = (await values())[0];
  close(factor[0], -beforeScale[0][1]*47/40);
  close(factor[1], 0);
  await page.mouse.move(...pts[0]); await page.mouse.down();
  await page.mouse.move(...pts[1]); await page.mouse.up();
  const second = (await values())[0];
  const [x,y] = factor;
  close(second[0], x*.85-y*.5);
  close(second[1], x*.5+y*.85);
  const screenAngles = await plane.evaluate(element => [0, .6, 1.6, 2.7, 3.05, 3.22].map(angle => {
    const p = new DOMPoint(84-31*Math.sin(angle),81-31*Math.cos(angle)).matrixTransform(element.getScreenCTM());
    return [p.x,p.y];
  }));
  await page.mouse.move(...screenAngles[0]); await page.mouse.down();
  for (const point of screenAngles.slice(1,-1)) await page.mouse.move(...point);
  const beforeCut = Number(await attr('angle'));
  await page.mouse.move(...screenAngles.at(-1));
  const pastCut = Number(await attr('angle'));
  assert(beforeCut < Math.PI && pastCut > Math.PI && pastCut - beforeCut < .26);
  assert.equal(await plate.locator('.fs-sector').count(),6);
  await page.mouse.up();
  await plane.press('0');
  assert((await values()).every(z=>Math.hypot(...z)<1e-8));
  assert.equal(await plate.locator('.fs-zero').count(),6);
  await button('reset').click();

  if (width === 1360) {
    await q('.fs-settings summary').click();
    let expected = beforeScale[0];
    for (const [real, imag] of [[1,0],[0,1],[-1,0],[2,0],[.4,-.2]]) {
      await q('[data-real]').fill(String(real));
      await q('[data-imag]').fill(String(imag));
      await button('apply').click();
      const [a,b] = expected;
      expected = [real*a-imag*b, imag*a+real*b];
      const received = (await values())[0];
      close(received[0],expected[0],1e-7);
      close(received[1],expected[1],1e-7);
    }
    await q('.fs-settings summary').click();
    await button('reset').click();
  }

  await button('next-scene').click();
  assert.equal(await attr('scene'),'compare');
  assert(await button('base-view').evaluate(el=>{
    const rect=el.getBoundingClientRect();
    return rect.left>=0 && rect.right<=innerWidth;
  }), 'comparison actions fit the viewport');
  await button('fit').click();
  assert.equal(await attr('match'),'false');
  assert(await plate.locator('.fs-residual').count() > 0);
  await q('[data-preset]').selectOption('2');
  await button('fit').click();
  assert.equal(await attr('match'),'true');
  assert.equal(await plate.locator('.fs-residual').count(),0);
  await button('base-view').click();
  await plate.press('v'); await plate.press('ArrowUp');
  await button('base-view').click();
  assert.equal(await attr('match'),'false');
  await q('[data-preset]').selectOption('2');
  assert.equal(await attr('match'),'true');
  await button('next-scene').click();
  assert.equal(await attr('scene'),'glue');
  await button('bend').click();
  assert.equal(await attr('closed'),'true');
  assert.equal(await attr('match'),'false');
  await plane.locator('[data-exact-root="1"]').click({position:{x:4,y:4}});
  assert.equal(await attr('match'),'true');
  await button('bend').click();
  assert.equal(await attr('closed'),'false');
  assert.equal(await plate.locator('[data-glue-place]').count(),7);
  await button('back').click();
  assert.deepEqual(await values(), originalValues);
  await checkBackground();

  await page.emulateMedia({reducedMotion:'no-preference'});
  const controls=['[data-play]','[data-next-scene]','[data-reset]','[data-n]','[data-preset]'];
  await observePlayback(work,controls,['.fs-plate','.fs-rail','.fs-foot','.fs-settings']);
  const play = button('play');
  await play.press('Enter');
  await until('count','2');
  await play.press('Enter');
  assert.equal(await attr('paused'),'true');
  const frozen = await attr('progress');
  await page.waitForTimeout(80);
  assert.equal(await attr('progress'),frozen);
  await play.press('Enter');
  await until('count','3');
  await play.press('Enter');
  assert(await play.evaluate(el=>el===document.activeElement));
  await work.evaluate(root => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await play.press('Enter');
  const hiddenProgress = await attr('progress');
  await page.waitForTimeout(120);
  assert.equal(await attr('progress'),hiddenProgress);
  await work.evaluate(() => {
    delete document.hidden;
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await until('count','4');
  await play.press('Enter');
  const observed = await checkPlayback(page,assert);
  assert(observed.labels.every(event=>[0,1].includes(event.i)), 'only scene and play labels change');
  assert(observed.labels.length <= 8, 'labels change only on discrete control transitions');
  await plane.press('Home');
  assert.equal(await attr('running'),'false');
  await button('reset').click();
  await q('[data-n]').fill('3');
  await observePlayback(work,controls,['.fs-plate','.fs-rail','.fs-foot','.fs-settings']);
  await work.evaluate(root => {
    root.factorFrames = [];
    const observer = new MutationObserver(() => {
      if (root.dataset.scene !== 'play' || !['rotate','stretch'].includes(root.dataset.action)) return;
      const [a,b] = root.dataset.lambda.split(',').map(Number);
      root.factorFrames.push([root.dataset.action,Math.hypot(a,b),Number(root.dataset.angle)]);
    });
    observer.observe(root,{attributes:true,attributeFilter:['data-lambda']});
    root.factorCapture = () => { observer.disconnect(); return root.factorFrames; };
  });
  await play.click();
  await until('scene','compare');
  const phases = await work.evaluate(root => root.factorCapture());
  const rotation = phases.filter(([action]) => action === 'rotate');
  const dilation = phases.filter(([action]) => action === 'stretch');
  assert(rotation.some(([, ,angle]) => angle > .2 && angle < .8));
  assert(rotation.every(([, radius]) => Math.abs(radius - 1) < .000001));
  assert(dilation.some(([, radius]) => radius > 1.04 && radius < 1.12));
  assert(dilation.every(([, ,angle]) => Math.abs(angle-Math.PI/3) < .000001));
  await page.waitForTimeout(200);
  await play.click();
  await checkPlayback(page,assert);
  await button('reset').click();
  await button('back').click();
  await page.emulateMedia({reducedMotion:'reduce'});
  await play.click();
  assert.equal(await attr('count'),'1');
  assert.equal(await attr('running'),'false');
  await settle();
}
