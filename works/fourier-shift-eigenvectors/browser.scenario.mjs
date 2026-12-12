import { checkPlayback, observePlayback } from '../../tests/playback-observation.mjs';
import { place, tip, valueScale } from './media/plate.js';
import { fit, polar, toOffset, unit } from './model.js';

export default async function ({ page, work, width, browserName, checkBackground, assert, settle }) {
  const q = selector => work.locator(selector);
  const attr = name => work.getAttribute('data-' + name);
  const plate = q('.fs-plate'), plane = q('.fs-plane');
  const values = () => attr('values').then(JSON.parse);
  const multiplier = () => attr('lambda').then(text => text.split(',').map(Number));
  const point = (z, center = 108) => toOffset(z, 34).map(x => x + center);
  const screen = (locator, points) => locator.evaluate((element, coordinates) => coordinates.map(([x,y]) => {
    const p = new DOMPoint(x,y).matrixTransform(element.getScreenCTM());
    return [p.x, p.y];
  }), points);
  const axis = (locator, key) => locator.locator('.fs-axis-text').filter({ hasText: key });
  const close = (a, b, e = .025) => assert(Math.abs(a-b)<e, a + ' vs ' + b);
  const until = (attribute, value) => page.waitForFunction(([name, expected]) =>
    document.querySelector('.fs-studio').getAttribute('data-' + name) === expected, [attribute, value]);
  const button = label => q('button[data-' + label + ']');
  async function drag(svg, coordinates, touch = false) {
    const screenPoints = async () => {
      await svg.scrollIntoViewIfNeeded();
      return (await screen(svg, coordinates)).map(([x, y]) => ({ x, y, id: 1 }));
    };
    if (touch) {
      const view = page.viewportSize();
      const cdp = await page.context().newCDPSession(page);
      try {
        await cdp.send('Emulation.setDeviceMetricsOverride', {width:view.width,height:view.height,deviceScaleFactor:1,mobile:true});
        await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
        const points = await screenPoints();
        await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[points[0]]});
        for (const pointer of points.slice(1)) await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[pointer]});
        await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      } finally {
        await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:false});
        await cdp.send('Emulation.clearDeviceMetricsOverride');
        await cdp.detach();
      }
    } else {
      const points = await screenPoints();
      await page.mouse.move(points[0].x,points[0].y);
      await page.mouse.down();
      for (const p of points.slice(1)) await page.mouse.move(p.x,p.y);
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
    close(a-x, originalValues[0][0]*sampleScale,.005);
    close(b-y, -originalValues[0][1]*sampleScale,.005);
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
  close(edited[1][0], current[1][0]+12/s);
  close(edited[1][1], current[1][1]+23/s);
  assert.equal(await attr('preset'), 'free');
  const resized = await values();
  await q('[data-n]').fill('12');
  assert.deepEqual((await values())[2], resized[1]);
  await q('[data-n]').fill('6');
  assert.deepEqual(await values(), resized);
  await drag(plate, [place(w,.5,6),place(w,.9,6),place(w,1.55,6)]);
  assert.deepEqual((await values())[2],edited[1]);
  await q('[data-preset]').selectOption('-1');
  for (const n of [3,8,16,32,64,6]) {
    await q('[data-n]').fill(String(n));
    assert.equal(await attr('n'),String(n));
    assert.equal(await plate.locator('[data-place]').count(), n);
    assert.equal(await plate.locator('.fs-vector').count(), n);
    assert.equal(await q('[data-preset] option').count(), n + 2);
    close((await values())[1][0], Math.cos(-2*Math.PI/n));
    close((await values())[1][1], Math.sin(-2*Math.PI/n));
  }
  await q('[data-n]').fill('64');
  await q('[data-preset]').selectOption('-31');
  await q('[data-n]').fill('3');
  await q('[data-n]').fill('64');
  assert.equal(await attr('preset'), '-31');
  await plate.press('Shift+ArrowRight');
  await plate.press('v');
  const high = await values();
  await plate.press('ArrowUp');
  close((await values())[1][1], high[1][1] + .07, 1e-7);
  assert.deepEqual((await values())[0], high[0]);
  await button('reset').click();
  const beforeScale = await values();
  const anchors = await plate.locator('[data-place]').evaluateAll(items=>items.map(e=>e.getAttribute('cx')));
  await plane.scrollIntoViewIfNeeded();
  const pts = await screen(plane, [[1,0],[.85,.5],[.37,1.05],[0,1.17]].map(z => point(z, 84)));
  const marks = await Promise.all([axis(plane,'実').boundingBox(), axis(plane,'虚').boundingBox()]);
  assert(marks[0].x > marks[1].x && marks[1].y < marks[0].y);
  await page.mouse.move(...pts[0]); await page.mouse.down();
  await page.mouse.move(...pts[1]);
  assert(await plate.locator('.fs-sector').count() > 0);
  const phase = Number(await attr('angle'));
  assert(phase > .4 && phase < .65);
  assert.match(await plane.locator('.fs-sector').getAttribute('d'), / 0 0 0 /);
  await page.mouse.move(...pts[3],{steps:4});
  assert.equal(await plate.locator('.fs-sector').count(),6);
  assert.deepEqual(await values(),beforeScale);
  assert.deepEqual(await plate.locator('[data-place]').evaluateAll(items=>items.map(e=>e.getAttribute('cx'))),anchors);
  await page.mouse.up();
  const factor = (await values())[0];
  close(factor[0], -beforeScale[0][1]*1.17);
  close(factor[1], 0);
  await page.mouse.move(...pts[0]); await page.mouse.down();
  await page.mouse.move(...pts[1]);
  const [real, imag] = await multiplier();
  // Firefox exposes integer mouse coordinates on some platforms. The
  // narrow plane has ~23 CSS px per unit, so allow one input pixel here.
  const inputPixel = 1 / (34 * await plane.evaluate(e => Math.abs(e.getScreenCTM().a)));
  close(real, .85, inputPixel);
  close(imag, .5, inputPixel);
  await page.mouse.up();
  const second = (await values())[0];
  const [x,y] = factor;
  close(second[0], x*real-y*imag, 1e-7);
  close(second[1], x*imag+y*real, 1e-7);
  const screenAngles = await screen(plane, [0,.6,1.6,2.7,3.05,3.22,4.6,5.9,6.5].map(angle => point(polar(angle,.9),84)));
  await page.mouse.move(...screenAngles[0]); await page.mouse.down();
  for (const p of screenAngles.slice(1,5)) await page.mouse.move(...p);
  const beforeCut = Number(await attr('angle'));
  await page.mouse.move(...screenAngles[5]);
  const pastCut = Number(await attr('angle'));
  assert(beforeCut < Math.PI && pastCut > Math.PI && pastCut - beforeCut < .26);
  for (const p of screenAngles.slice(6)) await page.mouse.move(...p);
  assert(Number(await attr('angle')) > 2 * Math.PI);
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
  assert.equal(await button('fit').count(), 0);
  assert.equal(await attr('match'),'false');
  assert(await plate.locator('.fs-residual').count() > 0);
  const single = fit(originalValues, 1);
  await q('.fs-settings summary').click();
  await q('[data-real]').fill(String(single[0]));
  await q('[data-imag]').fill(String(single[1]));
  await button('apply').click();
  assert.equal(await attr('match'), 'false');
  assert.equal(await plate.locator('.fs-residual').count(), 5);
  await q('.fs-settings summary').click();
  await plane.scrollIntoViewIfNeeded();
  for (const angle of [.42, 2.12, 3.83, 5.44]) {
    const end = polar(angle, 2.92);
    await drag(plane, [point([0,0]), point(end)]);
    const [re, im] = await multiplier();
    close(Math.hypot(re, im), 2.65, .008);
    close(re, 2.65 * Math.cos(angle), .045);
    close(im, 2.65 * Math.sin(angle), .045);
  }
  // A press on a root still captures a drag through and outside the canvas.
  await drag(plane, [point([1,0]), point([3.5,0])]);
  close((await multiplier())[0], 2.65, .008);
  await plane.press('0');
  assert.deepEqual(await multiplier(), [0,0]);
  assert.equal(await attr('angle'), '');
  assert.equal(await plane.locator('.fs-sector').count(), 0);

  const sample = [polar(.6),polar(Math.PI/3 + .025, 1.03),polar(Math.PI/3 + .105, 1.11),polar(Math.PI/3 + .25, 1.22)];
  const snapPoints = await screen(plane, sample.map(z => point(z)));
  await page.mouse.move(...snapPoints[0]); await page.mouse.down();
  await page.mouse.move(...snapPoints[1]);
  close((await multiplier())[0], .5, 1e-7);
  assert.equal(await plane.locator('.fs-snap').count(),1);
  await page.mouse.move(...snapPoints[2]);
  close((await multiplier())[0], .5, 1e-7);
  await page.keyboard.down('Shift');
  await page.mouse.move(snapPoints[1][0] + .3, snapPoints[1][1]);
  assert.equal(await plane.locator('.fs-snap').count(),0);
  await page.keyboard.up('Shift');
  await page.mouse.move(...snapPoints[3]); await page.mouse.up();
  close((await multiplier())[0], sample[3][0], .08);
  if (width === 390 && browserName === 'chromium') {
    await drag(plane, sample.map(z => point(z)), true);
    close((await multiplier())[0], sample[3][0], .08);
  }

  await q('[data-preset]').selectOption('2');
  await drag(plane, [point(polar(-2.4, .8)), point(polar(-2 * Math.PI / 3 + .025, 1.03))]);
  assert.equal(await attr('match'),'true');
  assert.equal(await plate.locator('.fs-residual').count(),0);
  assert.match(await plane.locator('.fs-sector').getAttribute('d'), / 0 0 1 /);
  await button('base-view').click();
  await plate.press('v'); await plate.press('ArrowUp');
  await button('base-view').click();
  assert.equal(await attr('match'),'false');
  await q('[data-preset]').selectOption('2');
  assert.equal(await attr('match'),'true');
  await q('[data-n]').fill('64');
  await drag(plane, [point([.5,.2]), point(polar(.043, 1.05))]);
  close(Math.hypot(...await multiplier()), 1.05, .04);
  assert.equal(await plane.locator('.fs-snap').count(), 0);
  await q('[data-n]').fill('6');

  await button('next-scene').click();
  assert.equal(await attr('scene'),'glue');
  const savedOrbit = await values();
  await page.emulateMedia({reducedMotion:'no-preference'});
  const ids = () => plate.locator('[data-glue-place]').evaluateAll(els => els.map(el => el.dataset.gluePlace));
  const originalIds = await ids();
  const originalSeam = await attr('seam');
  const branchY = () => q('.fs-branch').evaluate(el => el.getBoundingClientRect().y + scrollY);
  const initialBranchY = await branchY();
  await button('bend').click();
  await page.waitForFunction(() => +document.querySelector('.fs-studio').dataset.bend > .38);
  const middle = Number(await attr('bend'));
  assert(middle < 1);
  assert.equal(await attr('seam'),originalSeam);
  assert.deepEqual(await ids(),originalIds);
  await plate.press('Enter');
  assert(Number(await attr('bend')) > .2, 'reversal starts at the visible curvature');
  await until('bend','0.0000000');
  const wGlue = await size();
  const seamY = wGlue * .59;
  await drag(plate, [[wGlue * .92,seamY],[wGlue * .77,seamY]], width === 390 && browserName === 'chromium');
  const draggedBend = Number(await attr('bend'));
  assert(draggedBend > .3 && draggedBend < .85, 'partial endpoint drag: ' + draggedBend);
  const endpointX = Number(await plate.locator('[data-glue-place="6"]').getAttribute('cx'));
  const isTouch = width === 390 && browserName === 'chromium';
  await drag(plate, [[endpointX,seamY],[wGlue * .5,seamY]], isTouch);
  assert.equal(await attr('closed'),'true', 'dragging the ends together closes the seam');
  assert.equal(await attr('match'),'false');
  assert.equal(await plate.locator('.fs-residual').count(),1);
  assert.deepEqual(await ids(),originalIds);
  const endState = await attr('seam');
  await button('next-scene').click();
  await button('next-scene').click();
  assert.equal(await attr('closed'),'true');
  assert.equal(await attr('seam'),endState);
  await plane.scrollIntoViewIfNeeded();
  const exact = (await screen(plane, [point(unit(1,6),84)]))[0];
  await page.mouse.click(...exact);
  assert.equal(await attr('match'),'true');
  await drag(plate, [[wGlue * .5,seamY],[wGlue * .63,seamY]], isTouch);
  assert.equal(await attr('closed'),'false', 'pulling either end away reopens the same arc');
  assert.deepEqual(await ids(),originalIds);
  close(initialBranchY, await branchY(), 1);
  await button('back').click();
  assert.deepEqual(await values(), savedOrbit);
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
  await page.emulateMedia({reducedMotion:'reduce'});
  await q('[data-preset]').selectOption('-1');
  await plane.press('ArrowUp');
  await page.emulateMedia({reducedMotion:'no-preference'});
  await observePlayback(work,controls,['.fs-plate','.fs-rail','.fs-foot','.fs-settings']);
  const originalOrder = await attr('order'), beforePlayback = await values();
  const readout = await q('[data-plane-readout]').textContent();
  await play.click();
  await until('count','6');
  await play.press('Enter');
  assert.equal(await attr('scene'),'play');
  assert.equal(await attr('preset'),'-1');
  assert.equal(await attr('order'),originalOrder);
  assert.deepEqual(await values(),beforePlayback);
  assert.equal(await q('[data-plane-readout]').textContent(),readout);
  await checkPlayback(page,assert);
  await button('reset').click();
  await q('[data-n]').fill('64');
  await play.click();
  await page.waitForFunction(() => Number(document.querySelector('.fs-studio').dataset.count) >= 4);
  assert.equal(await plate.locator('.fs-vector:not(.fs-ghost)').count(),64);
  await play.press('Enter');
  await button('reset').click();
  await page.emulateMedia({reducedMotion:'reduce'});
  await play.click();
  assert.equal(await attr('count'),'1');
  assert.equal(await attr('running'),'false');
  await settle();
}
