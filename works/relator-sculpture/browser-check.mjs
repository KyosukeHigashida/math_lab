import assert from "node:assert/strict";

export async function check(page, root) {
  const graph = root.locator("svg").first();
  const relations = root.getByRole("combobox", {name: "関係式を加える"});
  const reset = () => root.locator("[data-reset]").click();
  const waitPhase = phase => page.waitForSelector(`[data-example="relator-sculpture"][data-phase="${phase}"]`);
  const words = () => root.getAttribute("data-words");

  assert.equal(await words(), "ab|ba");
  assert.equal(await root.getAttribute("data-equal"), "false");
  await graph.press("Backspace");
  assert.equal(await words(), "a|ba");
  await root.locator('[data-step="b"] .edge-hit-label').click();
  assert.equal(await words(), "ab|ba");
  await graph.press("2");
  assert.equal(await root.getAttribute("data-active-route"), "1");
  const edge = root.locator('[data-step="A"]');
  const endpoint = await root.locator('[data-endpoint="1"]').boundingBox();
  const to = await edge.getAttribute("data-next");
  const target = await root.locator(`[data-station="${to}"]`).boundingBox();
  await root.locator('[data-endpoint="1"]').scrollIntoViewIfNeeded();
  // Read view-relative coordinates again after scrolling.
  const from = await root.locator('[data-endpoint="1"]').boundingBox();
  const dest = await root.locator(`[data-station="${to}"]`).boundingBox();
  assert(endpoint && target && from && dest);
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(dest.x + dest.width / 2, dest.y + dest.height / 2, {steps: 7});
  await page.mouse.up();
  assert.equal(await words(), "ab|baA");

  await reset();
  await relations.selectOption("abelian");
  await waitPhase("group");
  assert.equal(await words(), "ab|ba");
  assert.equal(await root.getAttribute("data-equal"), "true");
  assert.ok(await root.locator(".seam").count());
  const finish = root.getByRole("button", {name: "合流結果を見る"});
  if (await finish.isVisible()) await finish.click();
  await waitPhase("ready");
  assert.ok(await root.locator(".former circle").count());
  await relations.selectOption("torus");
  if (await finish.isVisible()) await finish.click();
  await waitPhase("ready");
  assert.equal(await root.locator(".station").count(), 9);

  await reset();
  await relations.selectOption("product");
  if (await finish.isVisible()) await finish.click();
  await waitPhase("ready");
  await relations.selectOption("s3");
  if (await finish.isVisible()) await finish.click();
  await waitPhase("ready");
  assert.equal(await root.locator(".station").count(), 6);
  assert.equal(await root.getAttribute("data-equal"), "false");
  await reset();
}
