export default async function ({ page, work, assert, browserName, width }) {
  const cell = index => work.locator(`[data-cell="${index}"]`);
  const board = work.locator('.dt-board');
  const state = name => work.getAttribute(`data-${name}`);
  const edges = () => work.locator('[data-tiles] [data-pair]').evaluateAll(all => all.map(edge => edge.dataset.pair).sort());
  const point = async index => {
    const box = await cell(index).boundingBox();
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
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
  await work.getByText('敷き詰めと完全マッチング').click();
  assert(await work.locator('mjx-container').first().isVisible());
}
