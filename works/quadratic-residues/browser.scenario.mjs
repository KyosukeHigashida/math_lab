import { checkPlayback, observePlayback } from '../../tests/playback-observation.mjs';
import { exponentTable, makeField, key } from './model.js';
import { point, translate } from './media/plate.js';

export default async function ({ page, work, assert, width, browserName, settle, checkBackground }) {
  const attr = name => work.getAttribute('data-' + name);
  const q = selector => work.locator(selector);
  const ready = () => page.waitForSelector('.qr-studio[data-motion="idle"]');
  const node = (ring, id) => q('[data-ring="' + ring + '"][data-key="' + id + '"]');
  const button = name => q('button[data-' + name + ']');
  const choose = (ring, id) => node(ring, id).press('Enter');
  const coverPlate = q('[data-cover-plate]');
  const svg = q('[data-plate]');
  const play = button('play');
  const top = () => attr('upper-turn').then(Number);
  const near = (a, b, e = .017) => assert(Math.abs(a - b) < e, a + ' ~ ' + b);
  const controls = ['button[data-play]', 'button[data-step]', 'button[data-reset]', '[data-field-select]', '[data-labels]'];
  const layout = ['.qr-head', '.qr-subhead', '[data-plate]', '.qr-legend', '.qr-consider', '.qr-controls'];

  const nine = makeField(9);
  const table = exponentTable(nine);
  const id = i => key(table.at(i));
  assert.equal(await attr('field'), '9');
  assert.equal(await attr('base'), '1,1');
  assert.equal(await attr('scene'), 'cover');
  assert.equal(await attr('mode'), 'finite');
  assert.equal(await coverPlate.locator('[data-key]').count(), 18);
  const coordinates = transform => transform.slice(10, -1).split(',').map(Number);
  assert.equal(coordinates(await node('upper', id(0)).getAttribute('transform'))[0],
    coordinates(await node('lower', id(0)).getAttribute('transform'))[0]);
  assert.equal(await node('upper', id(1)).getAttribute('data-generator'), 'true');
  assert.equal(await node('lower', id(2)).getAttribute('data-square'), 'true');
  await checkBackground();

  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await work.evaluate(root => {
    const samples = [];
    const observer = new MutationObserver(() => {
      const a = root.querySelector('[data-spark="first"]').getAttribute('visibility');
      const b = root.querySelector('[data-spark="second"]').getAttribute('visibility');
      samples.push([a, b]);
    });
    observer.observe(root, { attributes: true, attributeFilter: ['data-phase'] });
    root.takeSquareRouteSamples = () => {
      observer.disconnect();
      return samples;
    };
  });
  await choose('upper', id(2));
  await ready();
  const samples = await work.evaluate(root => root.takeSquareRouteSamples());
  assert(samples.some(([a, b]) => a === 'visible' && b === 'hidden'));
  assert(samples.some(([a, b]) => a === 'hidden' && b === 'visible'));
  assert.equal(await attr('target'), id(4));
  assert.equal(await attr('fiber'), '2');
  assert.equal(await node('upper', id(6)).getAttribute('data-accent'), 'second');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await choose('lower', id(2));
  assert.equal(await attr('fiber'), '2');
  assert.equal(await node('upper', id(1)).getAttribute('data-accent'), 'root');
  assert.equal(await node('upper', id(5)).getAttribute('data-accent'), 'root');
  await choose('lower', id(3));
  assert.equal(await attr('fiber'), '0');
  assert.equal(await q('[data-road][d]').count(), 0);
  await choose('upper', '0,0');
  assert.equal(await attr('fiber'), '1');
  assert.equal(await attr('target'), '0,0');
  await choose('lower', '0,0');
  assert.equal(await attr('fiber'), '1');
  await choose('upper', id(0));
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await work.evaluate(root => {
    const frames = [];
    const observer = new MutationObserver(() => {
      const position = Number(root.dataset.upperTurn);
      if (position <= 0 || position >= .125) return;
      frames.push({
        upper: position,
        lower: Number(root.dataset.lowerTurn),
        sampled: root.querySelectorAll('[data-nodes=lower] [data-visited]').length,
      });
    });
    observer.observe(root, { attributes: true, attributeFilter: ['data-upper-turn'] });
    root.takeDiscreteFrames = () => {
      observer.disconnect();
      return frames;
    };
  });
  await button('step').press('Enter');
  await ready();
  const discreteFrames = await work.evaluate(root => root.takeDiscreteFrames());
  assert(discreteFrames.length > 1);
  assert(discreteFrames.every(frame => frame.sampled === 0 && Math.abs(frame.lower - 2 * frame.upper) < 1e-7));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  near(await top(), 1 / 8);
  assert.equal(await attr('source'), id(1));
  assert.equal(await attr('target'), id(2));
  assert.deepEqual(await q('[data-nodes="lower"] [data-visited]').evaluateAll(e => e.map(n => n.dataset.key)), [id(2)]);
  await button('guides-button').press('Enter');
  assert.equal(await q('[data-guides] path').count(), 8);
  await button('guides-button').press('Enter');
  await button('labels').press('Enter');
  await node('lower', id(3)).locator('[data-number-label="3"] > svg').waitFor();
  assert.equal(await node('lower', id(3)).locator('[data-number-label]').getAttribute('data-number-label'), '3');
  await button('labels').press('Enter');
  await choose('upper', '1,0');
  await button('mode="circle"').press('Enter');
  assert.equal(await attr('target'), '');
  assert.equal(await node('lower', id(3)).getAttribute('tabindex'), '-1');

  const drawTurn = async (ring, turns, touch) => {
    await svg.scrollIntoViewIfNeeded();
    const coords = await svg.evaluate((el, positions) => {
      const matrix = el.getScreenCTM();
      return positions.map(([x, y]) => {
        const p = new DOMPoint(x, y).matrixTransform(matrix);
        return { x: p.x, y: p.y };
      });
    }, Array.from({ length: 17 }, (_, i) => point(ring, turns + i / 16)));
    if (touch) {
      const cdp = await page.context().newCDPSession(page);
      try {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [coords[0]] });
        for (const position of coords.slice(1)) {
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [position] });
        }
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      } finally {
        await cdp.detach();
      }
    } else {
      await page.mouse.move(coords[0].x, coords[0].y);
      await page.mouse.down();
      for (const coord of coords.slice(1)) await page.mouse.move(coord.x, coord.y);
      await page.mouse.up();
    }
  };

  const initialPin = await q('[data-pin=first]').getAttribute('transform');
  const secondPin = await q('[data-pin=second]').getAttribute('transform');
  await drawTurn('lower', 0, width === 390 && browserName === 'chromium');
  near(await top(), .5);
  near(Number(await attr('lower-turn')), 1);
  for (const [pin, expected] of [['first', secondPin], ['second', initialPin]]) {
    const actual = coordinates(await q('[data-pin=' + pin + ']').getAttribute('transform'));
    coordinates(expected).forEach((value, index) => near(actual[index], value, 4));
  }
  await drawTurn('lower', 0, false);
  near(await top(), 1);
  await drawTurn('upper', 0, false);
  near(await top(), 2);
  near(Number(await attr('lower-turn')), 4);
  assert.equal(await attr('target'), '');

  await q('[data-operate=lower]').press('PageUp');
  near(await top(), 2.125);
  await button('reset').press('Enter');
  near(await top(), 0);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await observePlayback(work, controls, layout, ['[data-story]']);
  await play.press('Enter');
  await page.waitForFunction(() => Number(document.querySelector('.qr-studio').dataset.upperTurn) > .17);
  await checkBackground();
  await play.press('Enter');
  const paused = await top();
  assert.equal(await attr('paused'), 'true');
  assert(await play.evaluate(el => el === document.activeElement));
  await page.waitForTimeout(105);
  assert.equal(await top(), paused);
  await play.press('Enter');
  await page.waitForSelector('.qr-studio[data-finished="true"]');
  near(await top(), 1);
  assert.equal(await q('[data-bottom-meter]').textContent(), '2.00');
  assert.equal(await q('[data-nodes="lower"] [data-visited]').count(), 4);
  assert.equal(await attr('target'), '');
  const stable = await checkPlayback(page, assert);
  assert.deepEqual(stable.labels.map(item => item.label), ['一時停止', '再生', '一時停止', '再生']);
  assert(stable.text.length <= 1);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await button('reset').press('Enter');
  assert.equal(await attr('finished'), 'false');
  await play.press('Enter');
  await page.waitForFunction(() => Number(document.querySelector('.qr-studio').dataset.upperTurn) > 0);
  await play.press('Space');
  const staticStep = await top();
  near(staticStep * 8, Math.round(staticStep * 8), .0001);
  await button('mode="finite"').press('Enter');
  await q('[data-field-select]').selectOption('25');
  assert.equal(await coverPlate.locator('[data-key]').count(), 50);
  await choose('upper', '0,1');
  assert.equal(await attr('target'), '3,0');
  await button('scene="orbit"').press('Enter');
  await q('[data-field-select]').selectOption('13');
  const thirteen = makeField(13);
  const powers = exponentTable(thirteen);
  await choose('orbit', key(powers.at(3)));
  assert.equal(await attr('order-of'), '4');
  assert.equal(await node('orbit', key(powers.at(3))).getAttribute('data-generator'), 'false');
  assert.equal(await node('orbit', key(powers.at(3))).getAttribute('data-square'), 'false');
  for (let i = 0; i < 4; i++) await button('step').press('Enter');
  assert.equal(await attr('closed'), 'true');
  assert.equal(await attr('order'), 'listed');
  assert.equal(await q('[data-nodes="orbit"] [data-visited]').count(), 4);
  await button('order="powers"').press('Enter');
  assert.equal(await attr('order'), 'powers');
  await q('[data-field-select]').selectOption('9');
  const original = await node('orbit', id(1)).elementHandle();
  for (let i = 0; i < 8; i++) await button('step').press('Enter');
  await ready();
  assert.equal(await attr('order'), 'powers');
  assert.equal(await attr('closed'), 'true');
  assert(await original.evaluate(n => n.isConnected));
  const alternate = id(3);
  await choose('orbit', alternate);
  const markedNode = node('orbit', alternate);
  const beforeTransform = await markedNode.getAttribute('transform');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await work.evaluate((root, id) => {
    const marker = [...root.querySelectorAll('[data-ring=orbit]')].find(el => el.dataset.key === id);
    const frames = new Set();
    const observer = new MutationObserver(() => {
      if (Number(root.dataset.phase) > 0 && Number(root.dataset.phase) < 1) frames.add(marker.getAttribute('transform'));
    });
    observer.observe(root, { attributes: true, attributeFilter: ['data-phase'] });
    root.takePowerFrames = () => {
      observer.disconnect();
      return [...frames];
    };
  }, alternate);
  await button('generator-use').press('Enter');
  await ready();
  assert.equal(await attr('base'), alternate);
  const endTransform = await markedNode.getAttribute('transform');
  const powerFrames = await work.evaluate(root => root.takePowerFrames());
  assert(powerFrames.some(frame => frame !== beforeTransform && frame !== endTransform));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await button('step').press('Enter');
  assert.equal(await attr('trace'), '1');
  const geometry = await node('orbit', alternate).getAttribute('transform');
  assert.equal(await q('[data-orbit-cursor]').getAttribute('transform'), geometry);
  await node('orbit', alternate).press('ArrowRight');
  assert(await node('orbit', id(6)).evaluate(n => n === document.activeElement));

  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await button('order="listed"').press('Enter');
  await page.waitForSelector('.qr-studio[data-motion="order"]');
  await choose('orbit', id(2));
  assert.equal(await attr('order'), 'listed');
  const lexIndex = nine.nonzero.findIndex(value => key(value) === id(2));
  assert.equal(await node('orbit', id(2)).getAttribute('transform'), translate(point('orbit', lexIndex / 8)));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await button('reset').press('Enter');
  assert.equal(await attr('base'), '1,1');
  await button('scene="cover"').press('Enter');
  await checkBackground();
  await settle();

  const viewport = page.viewportSize();
  await page.setViewportSize({ width: 320, height: viewport.height });
  await q('[data-field-select]').selectOption('31');
  await choose('lower', '0,0');
  assert.equal(await attr('fiber'), '1');
  const bounds = await svg.boundingBox();
  assert(bounds.width >= 280 && bounds.width <= 320);
  assert(await page.evaluate(() => document.documentElement.scrollWidth === innerWidth));
  await button('scene="orbit"').press('Enter');
  assert(await page.evaluate(() => document.documentElement.scrollWidth === innerWidth));
  await page.setViewportSize(viewport);
  await button('scene="cover"').press('Enter');
  await checkBackground();
  await settle();
}
