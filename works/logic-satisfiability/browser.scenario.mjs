import { candidateIds } from './model.js';

export default async function ({ page, work, width, browserName, assert, settle, checkBackground }) {
  const find = name => work.locator(`[data-${name}]`);
  const level = work.locator('select[data-level]');
  const selectLevel = index => level.selectOption(String(index));
  const condition = (index, selector) => work.locator(`[data-line="${index}"] ${selector}`);
  const state = () => work.getAttribute('data-state');
  const solved = () => work.getAttribute('data-solved');
  const activeIds = () => work.locator('[data-world][data-active="true"]').evaluateAll(nodes => nodes.map(node => Number(node.dataset.world)));
  const box = selector => page.locator(selector).evaluate(node => {
    const { x, y, width, height } = node.getBoundingClientRect();
    return [x, y + scrollY, width, height];
  });
  const stageBox = () => box('.sw-stage');
  const layout = () => Promise.all(['.sw-stage', '.sw-notebook', '.sw-feedback', '.work-interpretation'].map(box));
  const assertLayout = async baseline => assert.deepEqual(await layout(), baseline);
  const center = rect => ({ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 });

  assert.equal(await level.locator('option').count(), 25);
  assert.equal(await find('notation').inputValue(), 'words');
  const initialLayout = await layout();
  for (const cell of [0, 0, 4, 4]) await work.locator(`[data-cell="${cell}"]`).press('Enter');
  assert.equal(await solved(), 'true');
  await assertLayout(initialLayout);
  await find('notation').selectOption('both');
  assert.deepEqual(await stageBox(), initialLayout[0]);
  assert.equal(await state(), '0,2,0,0,1,1');
  assert.equal(await condition(0, '.sw-expression [data-tex]').count(), 1);
  assert.equal(await condition(0, '.sw-verdict').getAttribute('data-value'), 'true');
  await find('notation').selectOption('math');
  assert.equal(await solved(), 'true');

  await selectLevel(4);
  await find('notation').selectOption('both');
  await settle();
  const contrastBoxes = await condition(0, '.sw-reading').evaluate(node => {
    const midpoint = element => (element.getBoundingClientRect().left + element.getBoundingClientRect().right) / 2;
    return ['.sw-words', '.sw-math', '.sw-reading'].map(selector => midpoint(selector === '.sw-reading' ? node : node.querySelector(selector)));
  });
  assert.ok(contrastBoxes.every(value => Math.abs(value - contrastBoxes[0]) <= 1), 'center the full sentence and formula');
  const contrastLayout = await layout();
  await condition(0, '.sw-term[data-part="0"]').click();
  assert.equal(await condition(0, '.sw-verdict').getAttribute('data-value'), 'true');
  assert.match(await find('part-result').textContent(), /左の文では偽/);
  assert.equal(await work.locator('[data-cell="1"]').getAttribute('data-evidence'), 'against');
  await condition(0, '.sw-math-part[data-part="1"]').click();
  assert.equal(await condition(0, '.sw-term[data-part="1"]').getAttribute('aria-pressed'), 'true');
  assert.match(await find('part-result').textContent(), /右の文では偽/);
  await assertLayout(contrastLayout);
  await find('notation').selectOption('math');
  assert.equal(await find('part-result').textContent(), '');
  assert.equal(await condition(0, '.sw-verdict').getAttribute('data-value'), 'true');

  await selectLevel(16);
  await settle();
  assert.equal(await work.locator('.sw-expression').evaluateAll(nodes => nodes.every(node => {
    const svg = node.querySelector('svg');
    return !svg || svg.getBoundingClientRect().width <= node.getBoundingClientRect().width + 1;
  })), true, 'long math must stay inside its reading column');
  await condition(0, '.sw-math-part').click();
  assert.match(await find('part-result').textContent(), /組中/);
  await find('reset').click();
  assert.equal(await find('part-result').textContent(), '');

  const toggle = index => work.locator(`[data-apply="${index}"]`).click();
  await selectLevel(18);
  await checkBackground();
  const atlasLayout = await layout();
  assert.deepEqual(await activeIds(), candidateIds(18, []));
  await toggle(0);
  assert.deepEqual(await activeIds(), candidateIds(18, [0]));
  assert.equal(await find('remaining').textContent(), '27');
  await toggle(1);
  assert.deepEqual(await activeIds(), []);
  await find('judge').press('Enter');
  assert.equal(await solved(), 'true');
  await toggle(1);
  assert.deepEqual(await activeIds(), candidateIds(18, [0]));
  await toggle(0);
  assert.deepEqual(await activeIds(), candidateIds(18, []));
  assert.equal(await find('judge').isVisible(), true);
  assert.equal(await find('judge').isDisabled(), true);
  await work.locator('[data-world="0"]').click();
  const sample = await state();
  await find('atlas').press('ArrowRight');
  assert.notEqual(await state(), sample);
  await assertLayout(atlasLayout);

  await selectLevel(20);
  await toggle(0);
  await toggle(2);
  const subset = await activeIds();
  await toggle(1);
  assert.deepEqual(await activeIds(), subset);
  await find('judge').press('Enter');
  assert.equal(await solved(), 'true');
  await toggle(0);
  assert.notDeepEqual(await activeIds(), subset);

  await selectLevel(21);
  assert.equal(await work.getAttribute('data-scene'), 'color');
  await selectLevel(22);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const firstToken = work.locator('[data-token="1"]');
  await firstToken.scrollIntoViewIfNeeded();
  const origin = center(await firstToken.boundingBox());
  const destination = center(await work.locator('[data-slot="1"]').boundingBox());
  const boardLayout = await layout();
  await page.evaluate(() => {
    const watched = [...document.querySelectorAll('.sw-stage, .sw-notebook, .sw-feedback, .sw-toolbar [data-reset], .work-interpretation')];
    const rect = node => {
      const { x, y, width, height } = node.getBoundingClientRect();
      return [x, y + scrollY, width, height, getComputedStyle(node).visibility, getComputedStyle(node).opacity].join('|');
    };
    const initial = watched.map(rect);
    const frames = { count: 0, mismatches: 0, running: true };
    window.swTestFrames = frames;
    function sample() {
      if (!frames.running) return;
      frames.count++;
      if (watched.some((node, i) => !node.isConnected || rect(node) !== initial[i])) frames.mismatches++;
      requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
  });
  await page.mouse.move(origin.x, origin.y);
  await page.mouse.down();
  await page.mouse.move(destination.x, destination.y, { steps: 4 });
  assert.equal(await firstToken.getAttribute('data-dragging'), 'true');
  assert.equal(await work.locator('[data-slot="1"]').getAttribute('data-drop'), 'true');
  const following = center(await firstToken.boundingBox());
  assert.ok(Math.hypot(following.x - destination.x, following.y - destination.y) <= 2);
  assert.equal(await state(), '1,0,2,3');
  await page.mouse.up();
  assert.equal(await state(), '0,1,2,3');
  assert.equal(await solved(), 'false');
  assert.equal(await work.locator('[data-token="0"]').evaluate(node => node.getAnimations().length), 1);
  await page.waitForFunction(() => !document.querySelector('[data-token="0"]').getAnimations().length);
  const frames = await page.evaluate(() => {
    const result = window.swTestFrames;
    result.running = false;
    delete window.swTestFrames;
    return result;
  });
  assert.ok(frames.count >= 3, 'watch rendered frames during the real drag and landing');
  assert.equal(frames.mismatches, 0);
  await assertLayout(boardLayout);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await find('reset').click();
  await firstToken.press('ArrowRight');
  assert.equal(await state(), '0,1,2,3');
  assert.equal(await firstToken.evaluate(node => node.getAnimations().length), 0);
  await find('reset').click();
  if (width <= 390 && browserName === 'chromium') {
    const touch = await page.context().newCDPSession(page);
    await firstToken.scrollIntoViewIfNeeded();
    const from = center(await firstToken.boundingBox()), to = center(await work.locator('[data-slot="1"]').boundingBox());
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] });
    await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [to] });
    assert.equal(await firstToken.getAttribute('data-dragging'), 'true');
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    assert.equal(await state(), '0,1,2,3');
    await touch.detach();
  }
  await find('reset').click();
  await firstToken.click();
  await work.locator('[data-token="0"]').click();
  await work.locator('[data-token="1"]').press('ArrowDown');
  await work.locator('[data-token="2"]').press('ArrowUp');
  await work.locator('[data-token="2"]').press('ArrowRight');
  assert.equal(await solved(), 'true');
  await assertLayout(boardLayout);
  await checkBackground();

  await selectLevel(23);
  const networkLayout = await layout();
  for (const i of [0, 1, 2]) {
    await work.locator(`[data-source="${i}"]`).press('Enter');
    await work.locator(`[data-destination="${i}"]`).press('Enter');
  }
  assert.equal(await solved(), 'true');
  assert.equal(await work.locator('[data-edge][data-connected="true"]').count(), 3);
  await work.locator('[data-destination="2"]').press('Enter');
  assert.equal(await solved(), 'false');
  await work.locator('[data-destination="2"]').press('Enter');
  assert.equal(await solved(), 'true');
  await assertLayout(networkLayout);

  await selectLevel(24);
  await toggle(0);
  await toggle(1);
  await toggle(2);
  assert.deepEqual(await activeIds(), [12]);
  assert.equal(await solved(), 'true');
  await toggle(2);
  await toggle(3);
  assert.deepEqual(await activeIds(), [12]);
  assert.equal(await solved(), 'true');
  await checkBackground();
}
