import { observePlayback, checkPlayback } from '../../tests/playback-observation.mjs';
import { initialState } from './model.js';

export default async function ({ page, work, workURL, assert, width, browserName, checkBackground }) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const q = name => work.locator(`[data-${name}]`);
  const plate = q('plate');
  const read = name => work.getAttribute(`data-${name}`);
  const paths = () => plate.locator('.cr-arc').evaluateAll(nodes => nodes.map(node => node.getAttribute('d')));
  const first = await paths();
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
  await checkBackground();

  await q('step').evaluate(button => {
    for (let i = 0; i < 45; i += 1) button.click();
  });
  assert(Number(await read('order')) > 0.97, 'high coupling produces a coherent rotating group');
  const coherent = await paths();
  await q('step').click();
  assert.notEqual((await paths()).at(-1), coherent.at(-1), 'a coherent group continues to rotate');
  assert(Number(await read('order')) > 0.97);
  await q('reset').click();
  assert.deepEqual(await paths(), first);
  assert.equal(await read('ticks'), '0');
  assert.equal(await q('spread-value').textContent(), '0.25');

  await page.goto(new URL('compare/', workURL).href);
  await work.locator('[data-step]').waitFor();
  await q('step').click();
  const atFixedTime = await paths();
  const orderAtFixedTime = await read('order');
  const oldInk = await plate.evaluate(svg => getComputedStyle(svg.querySelector('.cr-arc')).stroke);
  await page.locator('[data-art-comparison] select').selectOption('soft-silver');
  assert.equal(await read('ticks'), '12');
  assert.notDeepEqual(await paths(), atFixedTime);
  assert.equal(await read('order'), orderAtFixedTime);
  assert.equal(await plate.locator('.cr-ticks path').count(), 144);
  assert.notEqual(await plate.evaluate(svg => getComputedStyle(svg.querySelector('.cr-arc')).stroke), oldInk);
  await page.locator('[data-art-comparison] select').selectOption('wide-exposure');
  assert.notDeepEqual(await paths(), atFixedTime);
  await page.getByRole('button', { name: '公開版に戻す' }).click();
  assert.deepEqual(await paths(), atFixedTime);
  assert.equal(await read('order'), orderAtFixedTime);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(workURL);
  await page.locator('[data-example="collective-rhythm"][data-ready="true"]').waitFor();
}
