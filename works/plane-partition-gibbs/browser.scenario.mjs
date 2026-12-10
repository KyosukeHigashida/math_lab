export default async function ({ page, work, assert, width, browserName, checkBackground }) {
  const part = key => work.locator(`[data-${key}]`);
  const state = key => work.getAttribute(`data-${key}`);
  const stage = work.locator('.cg-stage');
  const geometry = () => work.locator('.cg-stage, .cg-controls button, .cg-weight, .cg-settings').evaluateAll(
    nodes => nodes.map(node => {
      const { width, height, x, y } = node.getBoundingClientRect();
      return [width, height, x, y + window.scrollY];
    }),
  );
  const settled = () => work.locator('.cg-work').evaluate(node =>
    new Promise(resolve => {
      const check = () => node.parentElement.dataset.phase === 'settled' ? resolve() : requestAnimationFrame(check);
      check();
    }),
  );

  await page.emulateMedia({ reducedMotion: 'no-preference' });
  assert.equal(await part('face').count(), 147);
  assert.equal(await part('histogram').locator('rect[width="30"]').count(), 1);
  const initialVolume = await state('volume');
  const initialTiles = await part('face').evaluateAll(nodes => nodes.map(node => node.getAttribute('points')));
  await part('propose').click();
  assert.equal(await state('phase'), 'proposal');
  assert.equal(await state('volume'), initialVolume);
  assert.deepEqual(await part('face').evaluateAll(nodes => nodes.map(node => node.getAttribute('points'))), initialTiles);
  assert.equal(await part('spot').getAttribute('data-mood'), 'asking');
  await checkBackground();
  await settled();
  assert.equal(await state('last-accepted'), 'true');
  assert.equal(Number(await state('volume')), Number(initialVolume) - 1);
  assert.equal(await part('fade').locator('polygon').count(), 3);
  assert.equal(await part('spot').getAttribute('data-mood'), 'accepted');
  assert.equal(await part('face').evaluateAll((nodes, before) =>
    nodes.filter((node, i) => node.getAttribute('points') !== before[i]).length, initialTiles), 3);

  const tile = part('face').nth(8);
  await tile.scrollIntoViewIfNeeded();
  if (width === 390 && browserName === 'chromium') {
    const bounds = await tile.boundingBox();
    const touch = await page.context().newCDPSession(page);
    try {
      await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [
        { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 },
      ] });
      await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } finally {
      await touch.detach();
    }
  } else {
    await tile.click();
  }
  assert.equal(await state('inspected-face'), await tile.getAttribute('data-face'));
  assert.equal(await state('trials'), '1');
  await stage.press('ArrowRight');
  await stage.press('Enter');
  assert.notEqual(await state('inspected-face'), await tile.getAttribute('data-face'));

  const coordinates = await part('face').evaluateAll(nodes => nodes.map(node => node.getAttribute('points')));
  const firstColor = await tile.evaluate(node => getComputedStyle(node).fill);
  const currentVolume = await state('volume');
  await work.locator('summary').click();
  await part('palette-select').selectOption('obsidian');
  assert.deepEqual(await part('face').evaluateAll(nodes => nodes.map(node => node.getAttribute('points'))), coordinates);
  assert.notEqual(await tile.evaluate(node => getComputedStyle(node).fill), firstColor);
  assert.equal(await state('volume'), currentVolume);
  assert.equal(await state('trials'), '1');
  assert.equal(await part('seed').inputValue(), '12');
  await part('palette-select').selectOption('mineral');
  await work.locator('summary').click();
  const previousAverage = Number(await part('average').textContent());
  await part('weight').fill('127');
  assert.equal(await state('weight'), '1.27');
  assert.equal(await state('volume'), currentVolume);
  assert(Number(await part('average').textContent()) > previousAverage);
  await part('weight').fill('100');
  await part('reset').click();

  // Record each frame of normal-speed playback as position and presence are independent.
  const stableGeometry = await geometry();
  await work.evaluate(root => {
    const play = root.querySelector('[data-play]');
    const events = root.querySelector('[data-event]');
    root.dataset.sampleFrames = 'true';
    root.playbackFrames = [];
    const check = time => {
      if (root.dataset.sampleFrames !== 'true') return;
      const box = play.getBoundingClientRect();
      const style = getComputedStyle(play);
      root.playbackFrames.push({
        stable: root.querySelector('[data-play]') === play,
        visible: style.visibility === 'visible' && style.opacity === '1',
        w: box.width,
        h: box.height,
        phase: root.dataset.phase,
        running: root.dataset.running,
        text: events.textContent,
        time,
      });
      requestAnimationFrame(check);
    };
    requestAnimationFrame(check);
  });
  await part('play').press('Enter');
  await page.waitForFunction(() => Number(document.querySelector('[data-example="plane-partition-gibbs"]').dataset.trials) >= 3);
  await checkBackground();
  assert.deepEqual(await geometry(), stableGeometry);
  assert(await part('play').evaluate(node => document.activeElement === node));
  await part('play').press('Enter');
  const frames = await work.evaluate(root => {
    delete root.dataset.sampleFrames;
    const result = root.playbackFrames;
    delete root.playbackFrames;
    return result;
  });
  assert(frames.length > 12);
  assert(frames.every(frame => frame.stable && frame.visible && frame.w === frames[0].w && frame.h === frames[0].h));
  assert(frames.some(frame => frame.phase === 'proposal'));
  assert(frames.some(frame => frame.phase === 'settled'));
  assert.equal(new Set(frames.filter(frame => frame.running === 'true').map(frame => frame.text)).size, 1);
  assert.equal(await state('running'), 'false');
  assert.deepEqual(await geometry(), stableGeometry);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await part('reset').press('Enter');
  assert.equal(await state('volume'), initialVolume);
  assert.equal(await state('trials'), '0');
  await part('propose').press('Enter');
  assert.equal(await state('phase'), 'settled');
  assert.equal(await part('fade').locator('polygon').count(), 0);
  assert.equal(Number(await state('volume')), Number(initialVolume) - 1);
  await part('speed').selectOption('fast');
  await part('play').press('Enter');
  await page.waitForFunction(() => Number(document.querySelector('[data-example="plane-partition-gibbs"]').dataset.trials) >= 90);
  await part('reset').click();
  assert.equal(await state('running'), 'false');
  assert.equal(await state('trials'), '0');
  assert.deepEqual(await geometry(), stableGeometry);
}
