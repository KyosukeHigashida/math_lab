export default async function ({ page, work, assert, perform }) {
  await perform(()=>work.locator('[data-act=batch]').click())
  assert.equal(await work.getAttribute('data-result'),'60')
  await perform(()=>work.locator('[name=count]').fill('60'))
  await perform(()=>work.locator('[data-act=step]').click())
  assert((await work.locator('.ph-status').textContent()).includes('動いた車 0'))
  await perform(()=>work.locator('[data-act=reset]').click())


  // Runner uses reduced motion, so explicit playback must still work.
  assert.equal(await work.getAttribute('data-playing'), 'false');
  await work.locator('[data-act=play]').press('Enter');
  await page.waitForFunction(() => Number(document.querySelector('[data-example]').dataset.result) >= 2);
  await work.locator('[data-act=play]').click();
  const paused = await work.getAttribute('data-result');
  await page.waitForTimeout(600);
  assert.equal(await work.getAttribute('data-result'), paused);
  assert.equal(await work.getAttribute('data-playing'), 'false');
  await perform(() => work.locator('[data-act=reset]').click());
}
