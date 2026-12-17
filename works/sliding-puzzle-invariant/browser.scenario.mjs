import { stateId, standardGoal } from './model.js';
import { localGraph } from './media/explore.js';

export default async function ({ page, work, assert, width, browserName }) {
  const left = work.locator('[data-panel="0"]');
  const right = work.locator('[data-panel="1"]');
  const state = panel => panel.getAttribute('data-state');
  const tile = (panel, value) => panel.locator(`[data-tile="${value}"]`);
  const node = (panel, id) => panel.locator(`[data-node="${id}"]`);
  const size = work.locator('[data-width]');
  const reset = work.locator('[data-reset]');
  const goal = n => stateId(standardGoal(n));
  const waitIdle = panel => panel.locator('[data-start]:enabled').waitFor();
  const initial = await state(left), separate = await state(right);
  assert.equal(await size.inputValue(), '2');
  assert.equal(await work.locator('[data-node]').count(), 24);
  assert.equal(await work.locator('[data-edges] [data-edge]').count(), 24);
  const expected = await work.locator('[data-node]').evaluateAll(nodes => nodes.map(node =>
    [node.dataset.node, [...node.querySelectorAll('.sw-mini-cell,.sw-mini-empty')].map(rect =>
      rect.classList.contains('sw-mini-empty') ? '0' : node.querySelector(`text[x="${Number(rect.getAttribute('x')) + 10}"][y="${Number(rect.getAttribute('y')) + 10}"]`).textContent).join('.')]));
  assert(expected.every(([key, board]) => key === board));
  assert.equal(new Set(expected.map(([id]) => id)).size, 24);
  const activeTile = left.locator('[data-tile][data-legal=true]').first();
  if (browserName === 'chromium' && width === 390) {
    const client = await page.context().newCDPSession(page);
    try {
      await activeTile.scrollIntoViewIfNeeded();
      const {x, y, width, height} = await activeTile.boundingBox();
      await client.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: [{x: x + width/2, y: y + height/2}]});
      await client.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []});
    } finally { await client.detach(); }
  } else await activeTile.click();
  assert.notEqual(await state(left), initial);
  assert.equal(await state(right), separate);
  await node(left, initial).press('Enter');
  assert.equal(await state(left), initial);
  const fixed = await node(left, goal(2)).evaluate(node => node.style.transform);
  await left.locator('[data-swap]').click();
  await tile(left, 2).click();
  await tile(left, 3).click();
  assert.equal(await left.getAttribute('data-world'), 'B');
  assert.equal(await work.locator('[data-node]').count(), 24);
  assert.equal(await node(left, goal(2)).evaluate(node => node.style.transform), fixed);
  await left.locator('[data-action]').selectOption('solve');
  await left.locator('[data-start]').click();
  assert.match(await left.locator('[data-message]').textContent(), /合法経路はありません/);
  await left.locator('[data-swap]').click();
  await tile(left, 2).click();
  await tile(left, 3).click();
  await left.locator('[data-start]').click();
  await waitIdle(left);
  assert.equal(await state(left), goal(2));
  await reset.click();

  await work.locator('.sw-options summary').click();
  await work.locator('[data-speed]').selectOption('2');
  await left.locator('[data-action]').selectOption('tour');
  await left.locator('[data-start]').click();
  await left.locator('[data-pause]').click();
  const paused = await state(left);
  await page.waitForTimeout(210);
  assert.equal(await state(left), paused);
  await left.locator('[data-pause]').click();
  await waitIdle(left);
  assert.equal(await state(left), initial);
  assert.equal(await left.locator('[data-traveled="true"]').count(), 12);
  await work.locator('[data-new]').click();
  const generated = await state(left);
  await left.locator('[data-board]').press('ArrowRight');
  await reset.click();
  assert.equal(await state(left), generated);
  await work.locator('.sw-options summary').click();

  await size.selectOption('3');
  assert.equal(await state(left), '1.2.3.4.0.6.7.5.8');
  assert.equal(await state(right), '1.2.3.4.0.6.8.5.7');
  const previous = await state(left);
  const shared = node(left, previous);
  await shared.evaluate(element => element.dataset.retained = 'true');
  await tile(left, 5).press('Enter');
  assert.equal(await state(left), '1.2.3.4.5.6.7.0.8');
  assert.equal(await shared.getAttribute('data-retained'), 'true');
  await work.locator('.sw-observation summary').click();
  const reading = work.locator('[data-reading]');
  const nextRead = work.locator('[data-read-next]');
  for (let i = 0; i < 3; i++) await nextRead.click();
  assert.match(await work.locator('[data-read-stage]').textContent(), /仮の列/);
  assert.equal(await reading.locator('.sw-remove').getAttribute('data-pair'), '7.5');
  await nextRead.click();
  assert.equal(await reading.locator('.sw-remove').getAttribute('data-pair'), '6.5');
  await reading.locator('[data-read-tile="5"]').press('Enter');
  assert.match(await work.locator('[data-read-pairs]').textContent(), /番号 5/);
  await work.locator('.sw-observation summary').click();
  await left.locator('[data-action]').selectOption('solve');
  await left.locator('[data-start]').click();
  await waitIdle(left);
  assert.equal(await state(left), goal(3));

  for (let n = 4; n <= 6; n++) {
    await size.selectOption(String(n));
    const board = (await state(left)).split('.').map(Number);
    const graph = localGraph(board);
    assert.deepEqual(await left.locator('[data-node]').evaluateAll(nodes => nodes.map(node => node.dataset.node).sort()), [...graph.nodes.keys()].sort());
    assert.equal(await left.locator('[data-edge]').count(), graph.edges.size);
    if (n >= 5) {
      const remote = [...graph.nodes.values()].find(item => item.distance === 2);
      await node(left, remote.id).press('Enter');
      assert.equal(await left.locator('[data-peek-plate]').getAttribute('data-peek-state'), remote.id);
    }
  }

  await left.locator('[data-action]').selectOption('walk');
  await left.locator('[data-start]').click();
  const walk = await state(left);
  await page.waitForFunction(old => document.querySelector('[data-panel="0"]').dataset.state !== old, walk);
  await left.locator('[data-stop]').click();
  assert.equal(await left.getAttribute('data-playing'), 'idle');

  await size.selectOption('4');
  await left.locator('[data-board]').scrollIntoViewIfNeeded();
  await page.emulateMedia({reducedMotion: 'no-preference'});
  const completed = await left.evaluate(async panel => {
    await document.fonts.ready;
    const root = panel.closest('[data-example]');
    const observed = [root, panel.querySelector('[data-board]'), panel.querySelector('[data-map]'),
      panel.querySelector('.sw-operate'), root.querySelector('[data-panel="1"] [data-board]'),
      document.querySelector('.work-interpretation')];
    const measure = () => observed.flatMap(element => {
      const {x,y,width,height} = element.getBoundingClientRect();
      return [x,y,width,height,scrollY];
    });
    const baseline = measure();
    const phases = new Set();
    let maximum = 0, updates = 0;
    const live = new MutationObserver(records => { updates += records.length; });
    live.observe(panel.querySelector('[data-live]'), {childList: true});
    const first = panel.querySelector('[data-legal=true][data-tile]');
    first.click(); first.click();
    const deadline = performance.now() + 3000;
    do {
      await new Promise(requestAnimationFrame);
      phases.add(panel.dataset.phase);
      maximum = Math.max(maximum, ...measure().map((value, i) => Math.abs(value - baseline[i])));
    } while (panel.dataset.phase !== 'rest' && performance.now() < deadline);
    live.disconnect();
    return { maximum, phases: [...phases], updates };
  });
  assert(completed.maximum <= 1, JSON.stringify(completed));
  assert.equal(completed.updates, 1);
  for (const phase of ['slide', 'travel', 'recenter']) assert(completed.phases.includes(phase), JSON.stringify(completed));
  await page.emulateMedia({reducedMotion: 'reduce'});
  await size.selectOption('6');
  await left.locator('[data-action]').selectOption('solve');
  await left.locator('[data-start]').click();
  await waitIdle(left);
  assert.equal(await state(left), goal(6));

  await left.locator('[data-action]').selectOption('walk');
  await left.locator('[data-start]').click();
  // After the first random move, tile 35 may no longer border the blank.
  await left.locator('[data-solved]').waitFor({ state: 'hidden' });
  await activeTile.press('Enter');
  assert.equal(await left.getAttribute('data-playing'), 'idle');
  await right.locator('[data-action]').selectOption('walk');
  await right.locator('[data-start]').click();
  await size.selectOption('2');
  assert.equal(await right.getAttribute('data-playing'), 'idle');
  assert.equal(await state(left), initial);
}
