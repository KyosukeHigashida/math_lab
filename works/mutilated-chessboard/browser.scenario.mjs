export default async function ({ page, work, assert, browserName, width }) {
  const svg = work.getByRole('grid');
  const cell = index => svg.locator(`[data-cell="${index}"]`);
  const counts = () => work.getAttribute('data-remaining');
  const message = () => work.locator('[data-next]').innerText();
  const stage = name => work.locator(`[data-example-choice="${name}"]`);
  const record = work.locator('[data-record]');
  const colour = work.locator('[data-colour]');
  const compare = work.locator('[data-compare]');
  const balance = work.locator('[data-balance]');
  const reset = work.locator('[data-reset]');
  const cut = work.getByRole('checkbox', { name: 'マスの切り取り' });
  const point = async index => {
    const rect = await cell(index).boundingBox();
    return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
  };
  const tapPair = async (first, last) => {
    await cell(first).press('Enter');
    await cell(last).press('Enter');
  };
  const drag = async (a, b) => {
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 4 });
    await page.mouse.up();
  };

  assert.equal(await counts(), '6,6');
  assert(await record.isHidden());
  assert(await balance.isHidden());
  await svg.scrollIntoViewIfNeeded();
  const a = await point(5), b = await point(6), c = await point(9);
  if (browserName === 'chromium' && width === 390) {
    const touch = await page.context().newCDPSession(page);
    try {
      await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [a] });
      await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [b] });
      await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } finally { await touch.detach(); }
  } else await drag(a, b);
  assert.equal(await counts(), '5,5');
  assert.equal(await cell(5).getAttribute('data-kind'), 'ドミノの端');
  assert.doesNotMatch(await message(), /白|黒|同数/);
  await drag(a, c);
  assert.equal(await counts(), '5,5');
  assert.equal(await cell(6).getAttribute('data-kind'), '空き');
  assert.equal(await cell(9).getAttribute('data-kind'), 'ドミノの端');
  await cell(9).press('Delete');
  assert.equal(await counts(), '6,6');
  await cell(5).press('Enter');
  await cell(5).press('ArrowRight');
  await page.keyboard.press('Enter');
  assert.equal(await counts(), '5,5');

  await stage('corners').click();
  assert.equal(await counts(), '4,6');
  assert(await record.isHidden());
  await colour.click();
  assert(await record.isVisible());
  assert(await balance.isHidden());
  assert.equal(await work.locator('[data-count="0"]').innerText(), '4');
  await tapPair(5, 6);
  assert.equal(await counts(), '3,5');
  assert.equal(await svg.locator('[data-counted]').count(),8);
  assert.deepEqual(await svg.locator('[data-consumed]').evaluateAll(nodes => nodes.map(node => node.dataset.consumed)), ['5','6']);
  assert.match(await message(), /一マスずつ/);
  await compare.click();
  assert.match(await balance.innerText(), /黒が 2 マス多い/);
  const unmatched = record.locator('[data-beads="1"] i[data-unpaired="true"]');
  assert.equal(await unmatched.count(), 2);
  const rightEnd = await unmatched.last().boundingBox();
  await tapPair(9, 10);
  assert.equal(await counts(), '2,4');
  assert.deepEqual(await unmatched.last().boundingBox(), rightEnd);
  await cell(9).press('Delete');

  await cut.check();
  await cell(5).press('Enter');
  assert.equal(await counts(), '3,5');
  await cell(0).press('Enter');
  assert.equal(await counts(), '4,5');
  assert.match(await balance.innerText(), /黒が 1 マス多い/);
  await cell(7).press('Enter');
  assert.equal(await counts(), '3,5');
  assert.match(await balance.innerText(), /盤の形を変えると差も変わる/);

  await stage('pocket').click();
  assert.equal(await counts(), '6,6');
  assert.equal(await work.getAttribute('data-outcome'), 'equal');
  await cell(0).press('Enter');
  assert.equal(await work.locator('.mc-target').count(), 0);
  assert(await work.locator('.mc-isolated').isVisible());
  assert.match(await message(), /もう片端を置けません/);
  assert.match(await balance.innerText(), /差は 0/);
  await cut.check();
  await cell(1).press('Enter');
  assert.equal(await counts(), '6,7');
  await cut.uncheck();
  await cell(0).press('Enter');
  assert.equal(await work.locator('.mc-target').count(), 1);
  assert.equal(await work.locator('.mc-isolated').count(), 0);

  // Reaching a dead end opens the tally and names what is left.
  await stage('corners').click();
  await reset.click();
  await colour.click();
  assert(await record.isHidden());
  await tapPair(5, 6);
  await tapPair(9, 13);
  await tapPair(10, 14);
  assert(await record.isHidden());
  await tapPair(7, 11);
  assert.equal(await counts(), '0,2');
  assert(await record.isVisible());
  assert.match(await message(), /もう置けない。残ったのは黒 2 マス/);
  assert.equal(await unmatched.count(), 2);

  await stage('whole').click();
  assert.equal(await counts(), '5,5');
  await work.locator('[data-size]').selectOption('8');
  assert.equal(await svg.getAttribute('aria-label'), '8 行 8 列のチェス盤');
  assert.equal(await counts(), '32,32');
  await stage('corners').click();
  assert.equal(await counts(), '30,32');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await tapPair(9, 10);
  assert.equal(await work.locator('.mc-flying').count(), 2);
  await tapPair(17, 18);
  assert.equal(await work.locator('.mc-flying').count(), 2);
  assert.equal(await counts(), '28,30');
  await reset.click();
  assert.equal(await counts(), '30,32');
  assert.equal(await work.locator('.mc-flying').count(), 0);
  assert.equal(await work.getAttribute('data-pieces'), '0');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const background = page.locator('.work-background');
  await background.locator('summary').click();
  await background.locator('mjx-container').first().waitFor();
  await background.locator('summary').click();
}
