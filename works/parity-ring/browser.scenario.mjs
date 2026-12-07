export default async function ({ page, work, assert, perform }) {
  await work.locator('[data-action=propagate]').click()
  await page.waitForSelector('[data-example][data-defects="1"]')
  await work.locator('[data-edge="2"]').click()
  await page.waitForSelector('[data-example][data-parity="0"]')
  await work.locator('[data-action=propagate]').click()
  await page.waitForSelector('[data-example][data-defects="0"]')
  await work.locator('[data-action=reset]').click()
  await page.waitForSelector('[data-example][data-parity="1"]')

}
