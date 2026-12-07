export default async function ({ page, work, assert, perform }) {
  await perform(()=>work.locator('[name=mod]').selectOption('3'))
  await perform(()=>work.locator('[name=row]').fill('27'))
  assert((await work.locator('.ph-status').textContent()).includes('マス 2 / 28'))
  await perform(()=>work.locator('[data-act=next]').press('Enter'))
  assert.equal(await work.getAttribute('data-result'),'28')
  await perform(()=>work.locator('[data-act=reset]').click())

}
