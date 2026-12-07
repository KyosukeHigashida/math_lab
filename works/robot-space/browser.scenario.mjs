export default async function ({ page, work, assert, perform }) {
  await work.getByRole('slider',{name:'中心の横位置'}).fill('2')
  await work.locator('input[data-coordinate=y]').fill('2')
  await page.waitForSelector('[data-example][data-allowed="false"]')

}
