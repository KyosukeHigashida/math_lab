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
  const measured = ['.sw-stage', '.sw-notebook', '.sw-feedback', '.work-interpretation'];
  const layout = () => Promise.all(measured.map(box));
  const tolerance = 0.5;
  const assertBox = (actual, expected, selector) => {
    for (const [index, dimension] of ['x', 'y', 'width', 'height'].entries()) {
      assert.ok(Math.abs(actual[index] - expected[index]) <= tolerance,
        `${selector} ${dimension}: expected ${expected[index]}, got ${actual[index]}`);
    }
  };
  const assertLayout = async baseline => {
    const actual = await layout();
    measured.forEach((selector, index) => assertBox(actual[index], baseline[index], selector));
  };
  const center = rect => ({ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 });

  assert.equal(await level.locator('option').count(), 25);
  assert.equal(await find('notation').inputValue(), 'words');
  if (width === 320) assert.ok(await condition(0, '.sw-verdict').evaluate(node => node.getBoundingClientRect().bottom <= innerHeight));
  const initialLayout = await layout();
  for (const cell of [0, 0, 4, 4]) await work.locator(`[data-cell="${cell}"]`).press('Enter');
  assert.equal(await solved(), 'true');
  await assertLayout(initialLayout);
  await find('notation').selectOption('both');
  assertBox(await box('.sw-stage'), initialLayout[0], '.sw-stage');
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
  assert.match(await find('binding-head').textContent(), /一つの y/);
  assert.equal(await work.locator('[data-branch="1"]').getAttribute('data-pass'), 'false');
  for (const id of [2,3]) await work.locator(`[data-cell="${id}"]`).press('Enter');
  assert.match(await find('binding-range').textContent(), /赤い x：なし/);
  assert.equal(await work.locator('[data-branch="1"]').getAttribute('data-pass'), 'true');
  await find('reset').click();
  assert.equal(await find('part-result').textContent(), '');

  await selectLevel(17);
  await settle();
  const bindingLayout = await layout();
  await condition(0, '.sw-verdict').press('Enter');
  assert.equal(await condition(0, '.sw-verdict').getAttribute('data-value'), 'true');
  const branch = id => work.locator(`[data-branch="${id}"]`);
  assert.equal(await branch(0).textContent(), 'a → d');
  assert.equal(await branch(5).textContent(), 'f → c');
  await branch(0).press('Enter');
  assert.equal(await work.locator('.sw-binding-trace line').count(), 1);
  assert.equal(await work.locator('[data-cell="3"]').getAttribute('data-evidence'), 'for');
  assert.equal(await work.locator('[data-cell="5"]').getAttribute('data-evidence'), '');
  await work.locator('[data-cell="3"]').press('Enter');
  assert.equal(await condition(0, '.sw-verdict').getAttribute('data-value'), 'false');
  assert.equal(await branch(0).textContent(), 'a → ∅');
  assert.equal(await branch(0).getAttribute('data-pass'), 'false');
  assert.equal(await work.locator('.sw-binding-trace line').count(), 0);
  for (const id of [0,3,5]) await work.locator(`[data-cell="${id}"]`).press('Enter');
  assert.match(await find('binding-range').textContent(), /青い x：なし/);
  assert.equal(await condition(0, '.sw-verdict').getAttribute('data-value'), 'true');
  assert.equal(await work.locator('[data-branch]:not([hidden])').count(), 0);
  await assertLayout(bindingLayout);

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
  assert.equal(await find('sample-readable').textContent(), '円 赤・赤・赤　四角 赤・赤・赤');
  await work.locator('[data-world="3"]').click();
  assert.equal(await find('sample-readable').textContent(), '円 赤・青・赤　四角 赤・赤・赤');
  const sample = await state();
  await find('atlas').press('ArrowRight');
  assert.notEqual(await state(), sample);
  await assertLayout(atlasLayout);

  await selectLevel(20);
  const redundancyLayout = await layout();
  await toggle(1);
  assert.equal(await find('remaining').textContent(), '513');
  await find('judge').press('Enter');
  assert.equal(await find('remaining').textContent(), '729');
  assert.match(await find('target').textContent(), /513 → 729/);
  assert.equal(await solved(), 'false');
  await assertLayout(redundancyLayout);
  await toggle(0);
  const blueSquares = await activeIds();
  await toggle(1);
  await find('judge').press('Enter');
  assert.match(await find('target').textContent(), /27 → 27 通り（同じ配色）/);
  assert.deepEqual(await activeIds(), blueSquares);
  await toggle(2);
  const subset = await activeIds();
  await toggle(1);
  assert.deepEqual(await activeIds(), subset);
  await find('judge').press('Enter');
  assert.equal(await solved(), 'true');
  assert.match(await find('target').textContent(), /19 → 19 通り（同じ配色）/);
  assert.deepEqual(await activeIds(), subset);
  assert.equal(await work.locator('[data-apply="1"]').getAttribute('aria-pressed'), 'false');
  assert.equal(await find('judge').evaluate(node => node === document.activeElement), true);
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
  await page.evaluate(({ selectors, tolerance }) => {
    const watched = selectors.map(selector => document.querySelector(selector));
    const snapshot = node => {
      const { x, y, width, height } = node.getBoundingClientRect();
      const { visibility, opacity } = getComputedStyle(node);
      return { x, y: y + scrollY, width, height, visibility, opacity, connected: node.isConnected };
    };
    const initial = watched.map(snapshot);
    const frames = { count: 0, firstMismatch: null, running: true };
    window.swTestFrames = frames;
    function sample() {
      if (!frames.running) return;
      frames.count++;
      for (const [i, node] of watched.entries()) {
        const current = snapshot(node);
        const field = Object.keys(current).find(key => typeof current[key] === 'number'
          ? Math.abs(current[key] - initial[i][key]) > tolerance : current[key] !== initial[i][key]);
        if (field && !frames.firstMismatch) {
          frames.firstMismatch = { frame: frames.count, selector: selectors[i], field, initial: initial[i][field], current: current[field] };
        }
      }
      requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
  }, { selectors: [...measured, '.sw-toolbar [data-reset]'], tolerance });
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
  assert.equal(frames.firstMismatch, null, JSON.stringify(frames.firstMismatch));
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
  assert.deepEqual(await work.locator('[data-world="3"] .sw-world-colors [data-pigment]').evaluateAll(nodes =>
    nodes.map(node => node.dataset.pigment)), ['0','1','0']);
  for (const [id, middle] of [[0,'赤'], [3,'青'], [6,'黄色']]) {
    await work.locator(`[data-world="${id}"]`).click();
    assert.equal(await find('sample-readable').textContent(), `赤・${middle}・赤`);
  }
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
