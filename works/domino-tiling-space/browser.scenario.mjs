import { observePlayback, checkPlayback } from "../../tests/playback-observation.mjs";

export default async function ({ page, work, assert, browserName, width }) {
  const cell = index => work.locator(`[data-cell="${index}"]`);
  const board = work.locator('.dt-board');
  const state = name => work.getAttribute(`data-${name}`);
  const edges = () => work.locator('[data-tiles] [data-pair]').evaluateAll(all => all.map(edge => edge.dataset.pair).sort());
  const point = async index => {
    const box = await cell(index).boundingBox();
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  const map = work.locator('.dt-space');
  const vertex = id => map.locator(`[data-vertex="${id}"]`);
  const current = () => map.getAttribute('data-current');
  assert.equal(await state('tiles'), '4');
  assert.equal(await current(), '0');
  assert.equal(await map.locator('[data-edge]').count(), 5);
  assert.equal(await vertex(2).getAttribute('data-neighbor'), 'true');
  await board.locator('[data-flip="1"]').press('Enter');
  assert.equal(await current(), '2');
  assert.equal(await vertex(4).getAttribute('data-neighbor'), 'false');
  await vertex(4).press('Enter');
  assert.equal(await current(), '2');
  assert.equal(await map.getAttribute('data-goal'), '4');
  assert.match(await map.locator('[data-route]').innerText(), /最短 3 手/);
  assert.equal(await map.locator('[data-planned="true"]').count(), 3);
  await map.getByRole('button', { name:'最短で進む' }).click();
  assert.equal(await current(), '0');
  await page.waitForSelector('.dt-space[data-current="4"][data-playing="false"]');
  assert.match(await map.locator('[data-route]').innerText(), /到着/);
  assert.equal(await map.locator('[data-walked="true"]').count(), 3);
  assert.deepEqual(await edges(), ['0-1','2-3','4-5','6-7']);

  await vertex(1).scrollIntoViewIfNeeded();
  if (browserName === 'chromium' && width === 390) {
    const box = await vertex(1).boundingBox();
    const touch = await page.context().newCDPSession(page);
    try {
      await touch.send('Input.dispatchTouchEvent', { type:'touchStart', touchPoints:[{x:box.x + box.width / 2, y:box.y + box.height / 2}] });
      await touch.send('Input.dispatchTouchEvent', { type:'touchEnd', touchPoints:[] });
    } finally { await touch.detach(); }
  } else await vertex(1).click();
  assert.equal(await current(), '1');
  assert.deepEqual(await edges(), ['0-4','1-5','2-3','6-7']);
  await board.locator('[data-flip="2"]').press('Enter');
  assert.equal(await current(), '0');
  await work.getByRole('combobox', { name:'盤の大きさ' }).selectOption('1');
  assert(await map.isHidden());
  assert.equal(await state('tiles'), '6');
  assert.equal(await state('complete'), 'true');
  const initial = await edges();
  await board.scrollIntoViewIfNeeded();
  const oldIndex = await state('index');
  const firstFlip = work.getByRole('button', { name: '1 行 1 列からの二枚を組み替える' });
  if (browserName === 'chromium' && width === 390) {
    const [a, d] = await Promise.all([point(0), point(5)]);
    const touch = await page.context().newCDPSession(page);
    try {
      await touch.send('Input.dispatchTouchEvent', { type:'touchStart', touchPoints:[{ x:(a.x + d.x)/2, y:(a.y + d.y)/2 }] });
      await touch.send('Input.dispatchTouchEvent', { type:'touchEnd', touchPoints:[] });
    } finally { await touch.detach(); }
  } else {
    await firstFlip.press('Enter');
  }
  assert.notEqual(await state('index'), oldIndex);
  assert.equal(await state('tiles'), '6');
  assert.deepEqual((await edges()).filter(edge => !initial.includes(edge)), ['0-1','4-5']);
  await work.getByRole('button', { name:'隣接辺を見る' }).click();
  assert.equal(await board.getAttribute('data-matching'), 'true');
  assert.equal(await board.locator('[data-recent]').count(),2);
  await firstFlip.press('Enter');
  assert.deepEqual(await edges(), initial);
  assert.equal(await board.getAttribute('data-matching'), 'true');

  await work.getByRole('button', { name:'空の盤にする' }).click();
  assert.equal(await state('tiles'), '0');
  await board.scrollIntoViewIfNeeded();
  const a = await point(0), b = await point(1);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x,b.y,{ steps: 4 });
  await page.mouse.up();
  assert.deepEqual(await edges(), ['0-1']);
  await cell(1).press('Delete');
  assert.equal(await state('tiles'), '0');
  await cell(4).press('Enter');
  await cell(4).press('ArrowRight');
  await page.keyboard.press('Enter');
  assert.deepEqual(await edges(), ['4-5']);
  await cell(6).press('Enter');
  await cell(11).press('Enter');
  assert.equal(await state('tiles'), '1');

  await work.getByText('全 11 通りの敷き詰めを見る').click();
  await work.getByRole('button', { name:'10 番の敷き詰め' }).click();
  assert.equal(await state('index'), '10');
  await work.getByRole('combobox', { name:'盤の大きさ' }).selectOption('2');
  assert.equal(await work.locator('[data-sample]').count(), 36);
  assert.equal(await state('tiles'), '8');
  await work.getByRole('combobox', { name:'盤の大きさ' }).selectOption('0');
  assert.equal(await work.locator('[data-sample]').count(), 5);
  assert.equal(await state('tiles'), '4');
  await work.getByRole('button', { name:'初期配置に戻す' }).click();
  assert.equal(await state('index'), '1');
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const follow = map.locator('[data-follow]');
  const reset = work.locator('[data-reset]');
  await observePlayback(work, ['[data-follow]', '[data-reset]'], ['.dt-space', '.dt-board']);
  assert.equal(await follow.getAttribute('aria-disabled'), 'true');
  for (const interrupt of [false, true]) {
    await vertex(4).press('Enter');
    await follow.press('Enter');
    await page.waitForSelector('.dt-space[data-playing="true"]');
    if (interrupt) {
      await follow.press('Enter');
      assert.equal(await follow.textContent(), '再開');
      await follow.press('Enter');
      await reset.press('Enter');
      assert.equal(await current(), '0');
    } else {
      await page.waitForSelector('.dt-space[data-current="4"][data-playing="false"]');
      assert(await follow.evaluate(button => document.activeElement === button));
      await reset.press('Enter');
    }
    assert.equal(await follow.getAttribute('aria-disabled'), 'true');
  }
  await checkPlayback(page, assert);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const background = page.locator('.work-background');
  await background.locator('summary').click();
  await background.locator('mjx-container').first().waitFor();
  await background.locator('summary').click();
}
