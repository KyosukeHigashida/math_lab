import { observePlayback, checkPlayback } from '../../tests/playback-observation.mjs';
import { initialState } from './model.js';

export default async function ({ page, work, workURL, assert, width, browserName, checkBackground }) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await work.waitFor();
  const q = name => work.locator(`[data-${name}]`);
  const plate = q('plate');
  const read = name => work.getAttribute(`data-${name}`);
  const paths = () => plate.locator('.cr-arc').evaluateAll(nodes => nodes.map(node => node.getAttribute('d')));
  const optics = () => plate.locator('.cr-arc').evaluateAll(nodes => nodes.map(node => {
    const radius = Number(node.getAttribute('d').match(/A([\d.]+)/)[1]);
    const length = node.getTotalLength();
    const center = node.getPointAtLength(length / 2);
    return {
      radius,
      phase: Math.atan2(300 - center.y, center.x - 300),
      aperture: length / radius,
      stroke: Number.parseFloat(getComputedStyle(node).strokeWidth),
    };
  }));
  function sameDirections(variant, reference) {
    assert.equal(variant.length, 48);
    variant.forEach(({ phase, aperture, radius }, index) => {
      assert(Math.abs(aperture - Math.PI * 24 / 180) < .003, 'the angular width is fixed at 24°');
      const difference = phase - reference[index].phase;
      assert(Math.abs(Math.atan2(Math.sin(difference), Math.cos(difference))) < .002,
        'artwork changes preserve the phase of each oscillator');
      if (index > 0) assert(radius > variant[index - 1].radius, 'radial slots keep their order');
    });
  }
  const first = await paths();
  const initialOptics = await optics();
  assert.equal(first.length, 48);
  assert.equal(await plate.locator('.cr-ticks path,.cr-tracks circle').count(), 0);
  assert(await q('selection-orbit').isHidden());
  assert.equal(await read('ticks'), '0');
  assert.equal(await read('playing'), 'false');
  assert.equal(await q('speed-spread').textContent(), '0.25');
  assert(Number(await read('order')) < 0.35);
  await checkBackground();

  await plate.scrollIntoViewIfNeeded();
  const phase = initialState().phases[47];
  async function screenPoint(angle) {
    return plate.evaluate((svg, theta) => {
      const point = new DOMPoint(300 + 244 * Math.cos(theta), 300 - 244 * Math.sin(theta));
      const { x, y } = point.matrixTransform(svg.getScreenCTM());
      return { x, y };
    }, angle);
  }
  const start = await screenPoint(phase);
  const end = await screenPoint(phase + Math.PI / 6);
  if (browserName === 'chromium' && width === 390) {
    const cdp = await page.context().newCDPSession(page);
    try {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [end] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } finally {
      await cdp.detach();
    }
  } else {
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(end.x, end.y, { steps: 5 });
    await page.mouse.up();
  }
  assert.equal(await read('selected'), '47');
  assert(await q('selection-orbit').isVisible());
  const dragged = await paths();
  assert.deepEqual(dragged.slice(0, -1), first.slice(0, -1));
  assert.notEqual(dragged.at(-1), first.at(-1));
  assert.equal(await read('ticks'), '0');
  await plate.press('ArrowDown');
  assert.equal(await read('selected'), '46');
  const beforeKey = await read('phase');
  await plate.press('ArrowLeft');
  assert.notEqual(await read('phase'), beforeKey);

  await q('step').press('Enter');
  assert.equal(await read('ticks'), '12');
  assert.notEqual(await read('phase'), beforeKey);
  const beforeParameter = await paths();
  await q('coupling').press('End');
  await q('spread').press('Home');
  assert.equal(await q('coupling-value').textContent(), '3.00');
  assert.equal(await q('spread-value').textContent(), '0.00');
  assert.equal(await read('ticks'), '12');
  assert.deepEqual(await paths(), beforeParameter, 'changing parameters preserves the current phases');

  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await observePlayback(work, ['[data-play]', '[data-step]', '[data-reset]', '[data-coupling]', '[data-spread]'],
    ['.cr-disc', '.cr-console', '.cr-readings', '[data-history]'], ['[data-announcement]']);
  await q('play').click();
  await page.waitForFunction(() => Number(document.querySelector('.cr').dataset.ticks) > 37);
  await q('play').click();
  const playback = await checkPlayback(page, assert);
  assert.deepEqual(playback.text, [], 'playback does not repeatedly announce numeric readings');
  assert.equal(await read('playing'), 'false');
  assert.notEqual(await q('record-path').getAttribute('d'), '');
  assert.deepEqual((await optics()).map(({ radius, stroke }) => [radius, stroke]),
    initialOptics.map(({ radius, stroke }) => [radius, stroke]),
    'playback only changes angles and leaves the engraved slots and stroke widths fixed');
  await checkBackground();

  await q('step').evaluate(button => {
    for (let i = 0; i < 45; i += 1) button.click();
  });
  assert(Number(await read('order')) > 0.97, 'high coupling produces a coherent rotating group');
  const coherent = await paths();
  await q('step').click();
  assert.notEqual((await paths()).at(-1), coherent.at(-1), 'a coherent group continues to rotate');
  assert(Number(await read('order')) > 0.97);
  await q('spread').fill("0.25");
  const beforeRelease = await paths();
  await q('coupling').press('Home');
  assert.equal(await q('speed-spread').textContent(), '0.25');
  assert.deepEqual(await paths(), beforeRelease, 'releasing coupling changes speed before angles');
  await q('reset').click();
  assert.deepEqual(await paths(), first);
  assert.equal(await read('ticks'), '0');
  assert.equal(await q('spread-value').textContent(), '0.25');

  await page.goto(new URL('compare/', workURL).href);
  await work.locator('[data-step]').waitFor();
  await q('step').click();
  const atFixedTime = await paths();
  const adoptedOptics = await optics();
  sameDirections(adoptedOptics, adoptedOptics);
  const orderAtFixedTime = await read('order');
  const oldInk = await plate.evaluate(svg => getComputedStyle(svg.querySelector('.cr-arc')).stroke);
  const selectArtwork = id => page.locator('[data-art-comparison] select').selectOption(id);
  for (const id of ['rotating-exposure', 'open-engraving', 'dense-engraving']) {
    await selectArtwork(id);
    const variant = await optics();
    sameDirections(variant, adoptedOptics);
    assert.equal(variant[0].radius, adoptedOptics[0].radius);
    assert.equal(variant.at(-1).radius, adoptedOptics.at(-1).radius);
    assert.notEqual(variant[0].stroke, adoptedOptics[0].stroke);
    assert.equal(await plate.locator('.cr-ticks path,.cr-tracks circle').count(), 0);
    assert.equal(await read('ticks'), '12');
    assert.equal(await read('order'), orderAtFixedTime);
  }
  await selectArtwork('soft-silver');
  assert.equal(await read('ticks'), '12');
  assert.notDeepEqual(await paths(), atFixedTime);
  assert.equal(await read('order'), orderAtFixedTime);
  assert.equal(await plate.locator('.cr-ticks path').count(), 144);
  assert.notEqual(await plate.evaluate(svg => getComputedStyle(svg.querySelector('.cr-arc')).stroke), oldInk);
  await selectArtwork('wide-exposure');
  assert.notDeepEqual(await paths(), atFixedTime);
  await page.getByRole('button', { name: '公開版に戻す' }).click();
  assert.deepEqual(await paths(), atFixedTime);
  assert.equal(await read('order'), orderAtFixedTime);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(workURL);
  await page.locator('[data-example="collective-rhythm"][data-ready="true"]').waitFor();
  if (width === 390) {
    const viewport = page.viewportSize();
    await page.setViewportSize({ ...viewport, width: 561 });
    const buttonsFit = await work.locator('.cr-transport button').evaluateAll(buttons =>
      buttons.every(button => button.scrollWidth <= button.clientWidth));
    assert(buttonsFit, 'playback controls retain their labels at intermediate widths');
    await page.setViewportSize(viewport);
  }
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(workURL);
  await plate.scrollIntoViewIfNeeded();
  await page.waitForFunction(() => document.querySelector('.cr').dataset.coupling === '0.7');
  assert.equal(await q('coupling').inputValue(), '0.7');
  assert.equal(await read('intro'), 'true');
  const layout = await work.locator(".cr-display").evaluate(display => {
    const rect = selector => {
      const { top, right, bottom, left } = display.querySelector(selector).getBoundingClientRect();
      return { top, right, bottom, left };
    };
    return { disk: rect("[data-plate]"), coupling: rect("input[data-coupling]"), play: rect("[data-play]") };
  });
  if (width <= 720) {
    assert(layout.play.bottom <= layout.disk.top && layout.coupling.bottom <= layout.disk.top);
    assert(layout.disk.top - layout.coupling.bottom < 36, "coupling sits directly above the mobile disk");
  } else {
    assert(layout.coupling.left >= layout.disk.right && layout.play.left >= layout.disk.right);
    assert(layout.coupling.top < layout.disk.bottom && layout.play.top < layout.disk.bottom);
  }
  await plate.press('ArrowUp');
  assert.equal(await read('intro'), 'false');
  assert.equal(await read('playing'), 'true');
  await q('coupling').press('End');
  await plate.press('ArrowLeft');
  const intervention = Number(await read('ticks'));
  await page.waitForFunction(t => Number(document.querySelector('.cr').dataset.ticks) > t + 24, intervention);
  assert.equal(await read('coupling'), '3');
  await q('play').click();
  assert.equal(await read('playing'), 'false');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await q('reset').click();
}
