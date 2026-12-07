export default async function ({ page, work, assert, perform }) {
  await work.getByRole('button',{name:'円盤3枚'}).press('Enter')
  await work.locator('[data-node="222"]').press('Enter')
  await page.waitForSelector('[data-example][data-state="222"]')

}
