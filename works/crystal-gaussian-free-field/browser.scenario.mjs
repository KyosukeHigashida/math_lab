export default async function ({ page, work, assert, width, browserName, checkBackground }) {
  const part = key => work.locator(`[data-${key}]`);
  const state = key => work.getAttribute(`data-${key}`);
  const basin = part('basin');
  const profile = () => part('section').getAttribute('d');
  const drawing = () => basin.evaluate(canvas => {
    const rgba = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
    let check = 2166136261;
    for (let i = 0; i < rgba.length; i += 71) check = Math.imul(check ^ rgba[i], 16777619);
    return check;
  });
  const geometry = () => work.locator('.cf-frame, .cf-observe, .cf-tools').evaluateAll(nodes =>
    nodes.map(node => {
      const { width, height, x, y } = node.getBoundingClientRect();
      return [width, height, x, y + window.scrollY];
    }),
  );
  const waitPhase = phase => page.waitForFunction(target =>
    document.querySelector('[data-example="crystal-gaussian-free-field"]').dataset.phase === target, phase);

  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await basin.scrollIntoViewIfNeeded();
  await page.waitForFunction(() => document.querySelector('[data-basin]').width > 300);
  assert(await basin.evaluate(canvas => {
    const context = canvas.getContext('2d');
    return [[0, 0], [0, canvas.height - 1], [canvas.width - 1, 0], [canvas.width - 1, canvas.height - 1]]
      .every(([x, y]) => context.getImageData(x, y, 1, 1).data[3] === 0);
  }));
  const initial = await drawing();
  const layout = await geometry();
  const assertStableGeometry = async () => {
    const current = await geometry();
    assert.equal(current.length, layout.length);
    current.forEach((values, index) => values.forEach((value, dimension) => {
      assert(Math.abs(value - layout[index][dimension]) < 0.25,
        `Layout changed for element ${index}, dimension ${dimension}`);
    }));
  };
  const initialProfile = await profile();
  assert.equal(await state('probe-index'), '144');
  assert.equal(await state('height'), await state('base-height'));
  const base = Number(await state('base-height'));
  const pin = await part('probe').boundingBox();
  await page.mouse.move(pin.x + pin.width / 2, pin.y + pin.height / 2);
  await page.mouse.down();
  await page.mouse.move(pin.x + pin.width / 2, pin.y + pin.height / 2 - 80, { steps: 8 });
  await page.mouse.up();
  assert(Number(await state('height')) > base + 1);
  assert.notEqual(await drawing(), initial);
  assert.equal(await profile(), initialProfile);
  await assertStableGeometry();

  const edited = await drawing();
  await part('view').filter({ hasText: '伝わり方' }).click();
  assert.equal(await state('mode'), 'response');
  const response = await drawing();
  assert.notEqual(response, edited);
  await part('height').fill('-1.5');
  assert.equal(await drawing(), response);
  assert.equal(await state('height'), '-1.500000');
  await part('new').click();
  assert.equal(await drawing(), response);
  assert.equal(await profile(), initialProfile);
  assert.equal(await state('seed-value'), '8014');

  await basin.scrollIntoViewIfNeeded();
  const bounds = await basin.boundingBox();
  const x = bounds.x + bounds.width * 0.21;
  const y = bounds.y + bounds.height * 0.29;
  if (width === 390 && browserName === 'chromium') {
    const touch = await page.context().newCDPSession(page);
    try {
      await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
      await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } finally {
      await touch.detach();
    }
  } else {
    await page.mouse.click(x, y);
  }
  await page.waitForFunction(() =>
    document.querySelector('[data-example="crystal-gaussian-free-field"]').dataset.probeIndex !== '144');
  assert.notEqual(await profile(), initialProfile);
  assert.notEqual(await drawing(), response);
  assert.equal(await state('height'), await state('base-height'));

  if (width === 390 && browserName === 'chromium') {
    const start = Number(await state('height'));
    const marker = await part('probe').boundingBox();
    const touch = await page.context().newCDPSession(page);
    try {
      const x = marker.x + marker.width / 2;
      const y = marker.y + marker.height / 2;
      await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
      await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - 50 }] });
      await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } finally {
      await touch.detach();
    }
    assert(Number(await state('height')) > start + 0.5);
  }
  const position = Number(await state('probe-index'));
  await basin.press('ArrowRight');
  assert.equal(Number(await state('probe-index')), position + 1);
  await part('view').filter({ hasText: '高さの模様' }).click();
  await basin.press('=');
  await waitPhase('moving');
  await checkBackground();
  await waitPhase('settled');
  assert(await basin.evaluate(node => document.activeElement === node));
  await assertStableGeometry();

  const atSeed = await state('seed-value');
  const pinned = await state('height');
  const drawn = await drawing();
  await work.locator('summary').click();
  await part('palette-choice').selectOption('obsidian');
  assert.notEqual(await drawing(), drawn);
  assert.equal(await state('seed-value'), atSeed);
  assert.equal(await state('height'), pinned);
  await work.locator('summary').click();

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await part('reset').press('Enter');
  assert.equal(await state('seed-value'), '8013');
  assert.equal(await state('probe-index'), '144');
  assert.equal(await drawing(), initial);
  await part('new').press('Enter');
  assert.equal(await state('phase'), 'settled');
  assert.notEqual(await drawing(), initial);
  await part('reset').click();
  await assertStableGeometry();
  await checkBackground();
}
