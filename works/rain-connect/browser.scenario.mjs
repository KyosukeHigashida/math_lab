export default async function ({ page, work, assert, perform }) {
  await perform(()=>work.locator('[name=p]').fill('0'))
  assert.equal(await work.getAttribute('data-result'),'false')
  await perform(()=>work.locator('[data-act=edge]').click())
  assert.equal(await work.getAttribute('data-result'),'false')
  await perform(()=>work.locator('[name=p]').press('ArrowRight'))
  assert.equal(await work.getAttribute('data-result'),'true')
  await perform(()=>work.locator('[data-act=reset]').click())

}
