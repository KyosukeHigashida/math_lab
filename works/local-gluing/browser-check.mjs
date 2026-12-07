import assert from "node:assert/strict";
export async function check(page, r) {
  await r.locator('[data-node="1"]').press("Enter");
  assert.equal(await r.getAttribute("data-defects"), "2");
  await r.locator('[data-node="2"]').click();
  await r.locator('[data-node="2"]').click();
  await r.locator('[data-node="3"]').click();
  await r.locator('[data-node="3"]').click();
  await r.locator('[data-node="3"]').click();
  assert.equal(await r.getAttribute("data-defects"), "0");
  await r.locator("[data-close]").click();
  assert.equal(await r.getAttribute("data-solutions"), "0");
  await r.locator('[data-predict="0"]').click();
  for (let i = 0; i < 3; i++) await r.locator("[data-measure]").click();
  assert.match(await r.locator("[data-walk]").innerText(), /予想/);
  const cycleSum = await r
    .locator("[data-walk] [data-tex]")
    .getAttribute("data-tex");
  const before = await r.getAttribute("data-defects");
  await r.locator("[data-gauge]").click();
  await r.locator('[data-node="0"]').press("Enter");
  assert.equal(await r.getAttribute("data-defects"), before);
  assert.equal(
    (await r.locator("[data-walk] [data-tex]").getAttribute("data-tex")).split(
      "\\equiv",
    )[1],
    cycleSum.split("\\equiv")[1],
  );
  assert.equal(await r.getAttribute("data-solutions"), "0");
  await r.locator('[data-preset="triangle"]').click();
  assert.equal(await r.getAttribute("data-solutions"), "3");
  await r.locator('[data-edge="2"]').click();
  await r.locator('[data-edge="2"]').click();
  assert.equal(await r.getAttribute("data-solutions"), "0");
  await r.locator('[data-preset="disconnected"]').click();
  assert.equal(await r.getAttribute("data-solutions"), "9");
  await r.locator('[data-preset="double"]').click();
  assert.equal(await r.locator("[data-cycle] option").count(), 2);
  await r.locator("[data-reset]").click();
}
