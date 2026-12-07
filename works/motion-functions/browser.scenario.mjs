export default async function ({ page, work, assert, perform }) {
  await work.getByRole('slider',{name:'時刻'}).press('End')
  await page.waitForSelector('[data-example][data-time="1"]')

}
