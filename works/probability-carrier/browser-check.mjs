import assert from "node:assert/strict";
async function assign(r, t, d) {
  await r.locator("[data-token]").selectOption(String(t));
  await r.locator("[data-destination]").selectOption(String(d));
  await r.locator("[data-assign]").click();
}
export async function check(page, r) {
  await assign(r, 1, 2);
  await assign(r, 0, 3);
  assert.equal(await r.getAttribute("data-cost"), "6");
  await r.locator("[data-save]").click();
  await r.locator('[data-select="0"]').click();
  await r.locator('[data-select="1"]').click();
  await r.locator("[data-swap]").click();
  assert.equal(await r.getAttribute("data-cost"), "4");
  await r.locator("[data-compare]").click();
  await r.locator("[data-dual]").click();
  await r.locator("[data-certificate]").click();
  assert(
    (await r.locator("[data-dual-status]").textContent()).includes(
      "証明できました",
    ),
  );
  await r.locator("[data-restore]").click();
  assert.equal(await r.getAttribute("data-cost"), "6");
  await r.locator('[data-remove="0"]').click();
  assert.equal(await r.getAttribute("data-complete"), "false");
  await r.locator('[data-move="up"]').press("Enter");
  await r.locator("[data-reset]").click();
  const a = await r.locator('[data-point-node="1"]').boundingBox(),
    b = await r.locator('[data-point-node="2"]').boundingBox();
  await page.mouse.move(a.x + a.width / 2, a.y + a.height * 0.75);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height * 0.75, { steps: 5 });
  await page.mouse.up();
  assert.equal(await r.getAttribute("data-cost"), "1");
  await r.locator("[data-reset]").click();
}
