import assert from "node:assert/strict";
export async function check(page, r) {
  await r.locator("[data-clear]").click();
  await r.locator('[data-cell="source,0"]').click();
  await r.locator('[data-brush="-1"]').click();
  await r.locator('[data-cell="source,1"]').press("Enter");
  await r.locator("[data-next]").click();
  await r.locator("[data-next]").click();
  assert.equal(await r.getAttribute("data-error"), "0.00000000");
  await r.locator('[data-toggle="E"]').click();
  assert(+(await r.getAttribute("data-error")) > 0);
  await r.locator('[data-toggle="E"]').click();
  await r.locator('[data-cell="E,0"]').click();
  assert.equal(await r.getAttribute("data-error"), "0.00000000");
  await r.locator("[data-rotate]").click();
  await r.locator("[data-reflect]").click();
  assert.equal(await r.getAttribute("data-error"), "0.00000000");
  assert(await r.locator('[data-cell="A2,0"]').isDisabled());
  await r.locator("[data-reset]").click();
}
