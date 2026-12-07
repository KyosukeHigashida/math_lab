export default async function ({ page, work, assert, perform }) {
  await work.locator('[data-cell="4"]').press('Enter')
  await work.locator('[data-action=finish]').click()
  await page.waitForSelector('[data-example][data-stable="true"]')
  assert(await page.evaluate(()=>Array.from({length:9},(_,i)=>document.querySelector(`[data-value="${i}"]`).dataset.tex===document.querySelector(`[data-ref="${i}"]`).dataset.tex&&document.querySelector(`[data-count="${i}"]`).dataset.tex===document.querySelector(`[data-ref-count="${i}"]`).dataset.tex).every(Boolean)))
  await work.locator('[data-action=reset]').click()
  await page.waitForSelector('[data-example][data-stable="false"]')

}
