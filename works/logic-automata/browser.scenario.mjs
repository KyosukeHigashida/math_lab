export default async function ({ page, work, assert, settle, checkBackground }) {
  const el = id => work.locator('#' + id);
  const carries = n => page.waitForFunction(v => document.querySelector('[data-example]').dataset.carries === v, String(n));
  const sum = numbers => work.locator(`#millCases [data-numbers="${numbers}"]`).click();

  // 15 + 1 passes water through every stage.
  await carries(4);
  assert.equal((await el('answer6').textContent()).trim(), '16');
  assert.match(await el('millHint').textContent(), /桁上がりが4回/);
  assert.equal(await work.locator('#millPanel .lever').count(), 8);
  assert((await el('millPanel').boundingBox()).width >= 240);

  await sum('9,12');
  await carries(1);
  assert.equal((await el('answer6').textContent()).trim(), '21');
  await sum('0,0');
  await carries(0);
  await work.locator('#millPanel .lever').first().press('Enter');
  await page.waitForFunction(() => {
    const answer = document.querySelector('[data-example] > div').shadowRoot.getElementById('answer6').textContent.trim();
    return Number(answer) > 0;
  });
  assert.match(await el('millHint').textContent(), /桁上がりなし/);

  await el('chainTab').click();
  assert(await el('chainView').isVisible());
  assert(await el('millView').isHidden());
  assert.equal(await work.locator('#chainPanel [data-feed]').count(), 3);
  await el('basicTab').click();
  assert(await el('gatePanel').isVisible());
  await el('nandTab').click();
  assert(await el('networkPanel').isVisible());
  await el('targetStrip').getByRole('button', { name: '全加算器' }).click();
  assert((await el('networkFormula').textContent()).includes('2C'));
  assert(await el('networkPanel').isVisible());
  await el('millTab').click();
  await sum('15,1');
  await carries(4);
  await settle();
  await checkBackground();
}
