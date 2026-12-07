import assert from "node:assert/strict";
async function loop(page, r) {
  for (let i = 1; i <= 3; i++) {
    await r.locator("[data-step]").click();
    await page.waitForFunction(
      (i) =>
        document.querySelector('[data-example="holonomy-memory"]').dataset
          .step === String(i),
      i,
    );
  }
}
export async function check(page, r) {
  await loop(page, r);
  assert.equal(+(await r.getAttribute("data-angle")), 0);
  await r.locator('button[data-mode="sphere"]').click();
  await loop(page, r);
  assert(Math.abs(+(await r.getAttribute("data-angle")) - Math.PI / 2) < 1e-10);
  await r.locator("[data-measure]").click();
  await r.locator("[data-reverse]").click();
  assert(Math.abs(+(await r.getAttribute("data-angle")) + Math.PI / 2) < 1e-10);
  const old = await r.getAttribute("data-angle");
  await r.locator("[data-view]").click();
  assert.equal(await r.getAttribute("data-angle"), old);
  await r.locator("[data-heading]").press("Enter");
  assert(Math.abs(+(await r.getAttribute("data-angle")) + Math.PI / 2) < 1e-10);
  await r.locator('[data-move="left"]').click();
  assert.notEqual(await r.getAttribute("data-angle"), old);
  await r.locator("[data-reset]").click();
  await r.locator('button[data-mode="sphere"]').click();
}
