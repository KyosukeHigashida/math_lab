import assert from "node:assert/strict";
export async function check(page, r) {
  assert.equal(await r.getAttribute("data-equal"), "false");
  await r.locator('[data-predict="same"]').click();
  await r.locator('button[data-mode="abelian"]').click();
  assert.equal(await r.getAttribute("data-equal"), "true");
  await r.locator("[data-layout]").click();
  await r.locator('button[data-mode="torus"]').click();
  assert.equal(await r.getAttribute("data-equal"), "true");
  await r.locator("[data-reset]").click();
  await r.locator('button[data-mode="product"]').click();
  await r.locator("[data-layout]").click();
  await r.locator('button[data-mode="s3"]').click();
  assert.equal(await r.getAttribute("data-equal"), "false");
  await r.locator('[data-pin="0"]').click();
  assert(await r.locator('[data-add="0,a"]').isDisabled());
  await r.locator("[data-reset]").click();
  await r.locator('[data-add="0,a"]').press("Enter");
  await r.locator('[data-add="0,A"]').press("Enter");
  assert.equal(await r.getAttribute("data-equal"), "false");
  await r.locator("[data-reset]").click();
}
