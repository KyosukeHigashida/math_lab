import { observePlayback, checkPlayback } from "../../tests/playback-observation.mjs";
export default async function ({ page, work, assert, settle }) {
  const left = work.locator('[data-panel="0"]');
  const right = work.locator('[data-panel="1"]');
  const board = panel => panel.locator('[data-board]');
  const tile = (panel, number) => panel.locator(`[data-tile="${number}"]`);
  const state = panel => panel.getAttribute('data-state');
  const stage = panel => panel.getAttribute('data-reading-phase');
  const order = panel => panel.getAttribute('data-reading-order');
  const parity = panel => panel.locator('[data-parity]');
  const advance = panel => panel.locator('[data-next]').click();
  const inspect = (panel, number) => panel.locator(`[data-value="${number}"]`);
  const arcs = (panel, kind) => panel.locator(`[data-kind="${kind}"]`);
  const pairs = locator => locator.evaluateAll(elements => elements.map(element => Number(element.dataset.arc)).sort());
  const reset = work.locator('[data-reset]');

  async function finish(panel) {
    for (let step = 0; step < 5 && await stage(panel) !== 'ready'; step++) await advance(panel);
    assert.equal(await stage(panel), 'ready');
  }

  await observePlayback(work, ['[data-next]', '[data-unfold]', '[data-reset]'], ['[data-board]', '.slide-graph']);
  assert.equal(await state(left), '123406758');
  assert.equal(await state(right), '123406857');
  assert(await parity(left).isHidden());
  assert(await parity(right).isHidden());
  const distant = await tile(left, 1).boundingBox();
  await page.mouse.click(distant.x + distant.width / 2, distant.y + distant.height / 2);
  assert.equal(await state(left), '123406758');

  await tile(left, 5).click();
  assert.equal(await state(left), '123456708');
  assert.equal(await order(left), '123406758');
  assert.equal(await stage(left), 'grid');
  await advance(left);
  assert.equal(await stage(left), 'line');
  assert.equal(await order(left), '123406758');
  await advance(left);
  assert.equal(await order(left), '12346758');
  assert.equal(await left.locator('[data-token="0"]').getAttribute('data-gone'), 'true');
  assert.equal(await parity(left).textContent(), '反転 2 組 · 偶数');
  await advance(left);
  assert.equal(await order(left), '12346578');
  assert.deepEqual(await pairs(arcs(left, 'removed')), [75]);
  assert.equal(await state(left), '123456708');
  assert.equal(await parity(left).textContent(), '反転 1 組 · 奇数');
  await advance(left);
  assert.equal(await order(left), '12345678');
  assert.deepEqual(await pairs(arcs(left, 'removed')), [65]);
  await finish(left);
  assert.deepEqual(await pairs(arcs(left, 'removed')), [65, 75]);
  assert.equal(await parity(left).textContent(), '反転 0 組 · 偶数');

  await tile(right, 5).press('Enter');
  await finish(right);
  assert.equal(await state(right), '123456807');
  assert.deepEqual(await pairs(arcs(right, 'removed')), [65, 85]);
  await inspect(right, 8).press('Enter');
  assert.equal(await right.locator('[data-inspection]').textContent(), '8 の反転　8–7');
  await inspect(right, 8).press('Enter');
  assert(await right.locator('[data-inspection]').isHidden());
  await tile(left, 5).press('ArrowUp');
  await finish(left);
  assert.equal(await state(left), '123406758');
  assert.deepEqual(await pairs(arcs(left, 'added')), [65, 75]);
  await tile(left, 5).press('ArrowDown');
  await finish(left);
  await tile(left, 8).press('Enter');
  assert.equal(await state(left), '123456780');
  assert(await left.locator('[data-solved]').isVisible());
  await tile(left, 8).press('ArrowRight');
  assert.equal(await state(left), '123456780');
  await tile(right, 7).click();
  assert.equal(await state(right), '123456870');
  assert(await right.locator('[data-solved]').isHidden());
  assert.match(await right.locator('[data-change]').textContent(), /読み順は変わらず/);

  await reset.click();
  await left.locator('[data-unfold]').press('Enter');
  assert.equal(await stage(left), 'line');
  await finish(left);
  for (const number of [2, 3, 6, 2]) {
    await tile(left, number).press('Enter');
    await finish(left);
  }
  assert.equal(await state(left), '136402758');
  await tile(left, 5).click();
  assert.equal(await parity(left).textContent(), '反転 6 組 · 偶数');
  await advance(left);
  assert.deepEqual(await pairs(arcs(left, 'removed')), [75]);
  assert.equal(await parity(left).textContent(), '反転 5 組 · 奇数');
  await advance(left);
  assert.deepEqual(await pairs(arcs(left, 'added')), [52]);
  assert.equal(await parity(left).textContent(), '反転 6 組 · 偶数');
  await finish(left);

  await reset.click();
  await checkPlayback(page, assert);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.evaluate(async () => {
    await document.fonts.ready;
    const selectors = ['.work-introduction', '.slide-lab', '.slide-foot', '.work-interpretation',
      ...[0, 1].flatMap(side => ['[data-board]', '.slide-graph', '[data-unfold]']
        .map(selector => `[data-panel="${side}"] ${selector}`))];
    const nodes = selectors.map(selector => document.querySelector(selector));
    const read = () => [...nodes.flatMap(node => {
      const rect = node.getBoundingClientRect();
      return [rect.x, rect.y, rect.width, rect.height];
    }), window.scrollY, document.scrollingElement.scrollHeight];
    const baseline = read();
    const shifts = [];
    const updates = [];
    const phases = new Set();
    const panel = document.querySelector('[data-panel="0"]');
    const message = panel.querySelector('[data-change]');
    const observer = new MutationObserver(() => updates.push(message.textContent));
    observer.observe(message, { childList: true, characterData: true, subtree: true });
    let frame;
    const sample = () => {
      const phase = panel.dataset.readingPhase;
      phases.add(phase);
      const values = read();
      values.forEach((value, index) => {
        const delta = Math.abs(value - baseline[index]);
        if (delta > 1 && shifts.length < 12) shifts.push({ phase, index, delta });
      });
      frame = requestAnimationFrame(sample);
    };
    sample();
    window.finishPuzzleObservation = () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      return { shifts, updates, phases: [...phases] };
    };
  });
  const pending = await left.evaluate(panel => {
    panel.querySelector('[data-tile="5"]').click();
    panel.querySelector('[data-tile="6"]').click();
    return [panel.querySelector('[data-board]').getAttribute('aria-busy'), panel.dataset.state];
  });
  assert.deepEqual(pending, ['true', '123406758']);
  await page.waitForSelector('[data-panel="0"][data-reading-phase="line"]');
  assert.equal(await state(left), '123456708');
  await left.evaluate(panel => {
    panel.querySelector('[data-tile="5"]').click();
    panel.querySelector('[data-tile="8"]').click();
  });
  await page.waitForSelector('[data-panel="0"][data-reading-phase="ready"]', { timeout: 9000 });
  assert.equal(await state(left), '123406758');
  await page.evaluate(() => new Promise(requestAnimationFrame));
  const observation = await page.evaluate(() => window.finishPuzzleObservation());
  assert.deepEqual(observation.shifts, [], 'boards, controls and reading text stay in place each frame');
  assert.equal(observation.updates.length, 1, 'only the last completed reading is announced');
  assert.match(observation.updates[0], /反転 0 から 2 組/);
  assert(observation.phases.includes('exchange'));
  assert(observation.phases.includes('observed'));

  await left.evaluate(panel => panel.querySelector('[data-tile="5"]').click());
  await page.waitForSelector('[data-panel="0"] [data-board][aria-busy="true"]');
  await reset.click();
  await page.waitForTimeout(760);
  assert.equal(await state(left), '123406758');
  assert.equal(await stage(left), 'grid');
  assert(await parity(left).isHidden());
  assert.equal(await board(right).getAttribute('aria-busy'), 'false');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const background = page.locator('.work-background');
  await background.locator('summary').click();
  await settle();
  assert(await background.locator('[data-tex][data-math-state="ready"]').isVisible());
  await background.locator('summary').click();
}
