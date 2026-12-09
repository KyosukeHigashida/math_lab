export default async function ({page,work,assert,settle,checkBackground}) {
  const target=work.locator('[data-object="2"]');
  const blue=work.locator('[data-object="1"]');
  const selected=work.locator('output');
  assert.equal(await work.locator('[data-script="math"]').first().isVisible(),false);
  await work.locator('[data-operator]').selectOption('implies');
  await target.click();
  assert.equal(await selected.textContent(),'偽');
  await blue.press('Enter');
  assert.equal(await selected.textContent(),'真');
  const top=await page.locator('.work-interpretation').evaluate(node=>node.offsetTop);
  await work.locator('[data-part=left][data-language=words]').click();
  assert.equal(await selected.textContent(),'偽');
  assert.equal(await page.locator('.work-interpretation').evaluate(node=>node.offsetTop),top);
  await work.locator('[data-notation]').selectOption('both');
  await work.locator('[data-part=left][data-language=math]').click();
  assert.equal(await work.locator('[data-part=left][data-language=words]').getAttribute('aria-pressed'),'true');
  await work.locator('[data-flip]').click();
  await settle();
  assert.equal(await selected.textContent(),'真');
  await work.locator('summary').click();
  await work.locator('[data-morgan]').click();
  assert.equal(await work.locator('[data-object][data-compare=true]').count(),9);
  await work.locator('[data-notation]').selectOption('math');
  assert.equal(await work.locator('[data-object][data-compare=true]').count(),9);
  await work.locator('[data-reset]').press('Enter');
  assert.equal(await work.locator('[data-object][data-match=true]').count(),3);
  await checkBackground();
}
