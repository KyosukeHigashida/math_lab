import assert from "node:assert/strict";

async function loop(page, root) {
  await root.locator('[data-drag="carry"]').press("Shift+Enter");
  await page.waitForSelector('[data-example="holonomy-memory"][data-step="3"]');
}

export async function check(page, root) {
  await loop(page, root);
  assert.equal(Number(await root.getAttribute("data-angle")), 0);
  await root.locator("[data-mode]").selectOption("sphere");
  await loop(page, root);
  assert(Math.abs(Number(await root.getAttribute("data-angle")) - Math.PI / 2) < 1e-10);
  await root.locator("[data-save]").click();
  assert.equal(await root.getAttribute("data-saved"), "true");
  await root.locator("[data-reverse]").click();
  assert(Math.abs(Number(await root.getAttribute("data-angle")) + Math.PI / 2) < 1e-10);
  const angle = await root.getAttribute("data-angle");
  const box = await root.locator("svg").first().scrollIntoViewIfNeeded().then(() => root.locator("svg").first().boundingBox());
  await page.mouse.move(box.x + 5, box.y + 5);
  await page.mouse.down();
  await page.mouse.move(box.x + 45, box.y + 25, { steps: 5 });
  await page.mouse.up();
  assert.equal(await root.getAttribute("data-angle"), angle);
  await root.locator('[data-drag="1"]').press("ArrowLeft");
  assert.notEqual(await root.getAttribute("data-angle"), angle);
  await root.locator("[data-reset]").click();
  assert.equal(await root.getAttribute("data-saved"), "false");
}
