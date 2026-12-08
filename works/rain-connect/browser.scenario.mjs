export default async function ({ page, work, assert, browserName, width }) {
  const map = work.locator('[data-map]');
  const water = work.locator('[name=level]');
  const observed = () => work.getAttribute('data-selection');
  const level = () => work.getAttribute('data-level');
  const setLevel = async value => {
    await water.fill(value);
    await page.waitForSelector('[data-example=rain-connect][data-phase=settled]');
  };
  assert.equal(await level(), '0.54');
  assert.equal(await work.getAttribute('data-result'), 'false');
  assert.equal(await work.locator('.rain-hints').getAttribute('open'), null);
  assert(await work.locator('[data-hint]').isHidden());
  assert.equal(await work.getAttribute('data-component-selected'), 'false');
  await map.press('Enter');
  assert.equal(await work.getAttribute('data-component-selected'), 'true');
  assert(Number(await work.getAttribute('data-component-size')) > 1);
  assert.match(await work.locator('.rain-inspect').innerText(), /成分 .+ マス/);

  const before = await observed();
  await map.press('ArrowRight');
  assert.notEqual(await observed(), before);
  assert.equal(await level(), '0.54');
  await map.scrollIntoViewIfNeeded();
  const box = await map.boundingBox();
  if (browserName === 'chromium' && width === 390) {
    const input = await page.context().newCDPSession(page);
    try {
      const center = { x: box.x + box.width * .28, y: box.y + box.height * .35 };
      await input.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [center] });
      await input.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } finally { await input.detach(); }
  } else {
    await page.mouse.click(box.x + box.width * .28, box.y + box.height * .35);
  }
  assert.notEqual(await observed(), before);
  assert.equal(await level(), '0.54');

  await setLevel('0.62');
  assert.equal(await work.getAttribute('data-result'), 'true');
  const firstPath = await work.getAttribute('data-first-path');
  assert(Number(firstPath) > 1);
  assert.equal(await work.getAttribute('data-path-breaks'), '0');
  assert(Number(await work.getAttribute('data-merge')) > 1);
  assert(Number(await work.getAttribute('data-witness')) > 0);
  await setLevel('0.54');
  assert.equal(await work.getAttribute('data-result'), 'false');
  assert(Number(await work.getAttribute('data-split')) > 1);
  assert.equal(await work.getAttribute('data-first-path'), firstPath);
  assert(Number(await work.getAttribute('data-path-breaks')) > 0);
  assert(Number(await work.getAttribute('data-witness')) > 0);
  assert.match(await work.locator('.rain-status').innerText(), /成分に分裂/);
  await work.locator('[name=edit]').check();
  await work.locator('[data-detail]').click();
  assert.equal(await work.getAttribute('data-edits'), '1');
  await setLevel('0.53');
  assert.equal(await work.getAttribute('data-edits'), '1');
  await work.locator('[data-act=clear]').click();
  assert.equal(await work.getAttribute('data-edits'), '0');

  await work.locator('.rain-hints summary').click();
  await work.locator('[data-act=hint]').click();
  assert.match(await work.locator('[data-hint]').innerText(), /金の印/);
  assert.equal(await level(), '0.53');
  await work.locator('[data-act=next]').click();
  assert.equal(await work.getAttribute('data-seed'), '72');
  await work.locator('[data-act=reset]').click();
  assert.equal(await work.getAttribute('data-seed'), '71');
  assert.equal(await work.getAttribute('data-first-path'), '0');
  assert.equal(await level(), '0.54');
  assert.equal(await work.getAttribute('data-result'), 'false');
}
