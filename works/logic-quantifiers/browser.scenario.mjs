export default async function ({page,work,assert,settle,checkBackground}) {
  const cell=work.locator('[data-cell="14"]');
  const output=work.locator('[data-line] output');
  const top=await page.locator('.work-interpretation').evaluate(node=>node.offsetTop);
  assert.equal(await cell.getAttribute('data-mark'),'counter');
  await cell.click();
  assert.deepEqual(await output.allTextContents(),['真','真','偽','偽']);
  assert.equal(await page.locator('.work-interpretation').evaluate(node=>node.offsetTop),top);
  await cell.press('Enter');
  assert.deepEqual(await output.allTextContents(),['偽','真','真','真']);
  await work.locator('[data-notation]').selectOption('both');
  await work.locator('[data-select="2"][data-part=property][data-script=math]').click();
  await settle();
  assert.equal(await work.locator('[data-select="2"][data-part=property][data-script=words]').getAttribute('aria-pressed'),'true');
  assert.equal(await cell.getAttribute('data-mark'),'match');
  await work.locator('[data-limit]').selectOption('subset');
  await work.locator('[data-empty]').click();
  await settle();
  assert.deepEqual(await output.allTextContents(),['真','偽','偽','偽']);
  assert.equal(await work.locator('[data-mark=outside]').count(),24);
  await work.locator('[data-notation]').selectOption('math');
  assert.equal(await work.locator('[data-mark=outside]').count(),24);
  await cell.press('Enter');
  assert.deepEqual(await output.allTextContents(),['偽','偽','真','真']);
  await work.locator('[data-reset]').press('Enter');
  assert.equal(await work.locator('[data-mark=outside]').count(),0);
  await checkBackground();
}
