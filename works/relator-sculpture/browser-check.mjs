import assert from "node:assert/strict";

export async function check(page, root) {
  const graph = root.locator(".rs-stage > svg");
  const relations = root.getByRole("combobox", {name: "関係式を加える"});
  const reset = () => root.locator("[data-reset]").click();
  const waitPhase = phase => page.waitForSelector(`[data-example="relator-sculpture"][data-phase="${phase}"]`);
  const words = () => root.getAttribute("data-words");
  const finish = async () => {
    const edgeStage = root.getByRole("button", {name: "重なる辺を見る"});
    if (await edgeStage.isVisible()) await edgeStage.click();
    await waitPhase("edges");
    const end = root.getByRole("button", {name: "合流結果を見る"});
    if (await end.isVisible()) await end.click();
    await waitPhase("ready");
  };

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
  await finish();
  assert.ok(await root.locator(".former circle").count());
  await relations.selectOption("torus");
  await finish();
  assert.equal(await root.locator(".station").count(), 9);

  await reset();
  await relations.selectOption("product");
  await finish();
  await relations.selectOption("s3");
  await finish();
  assert.equal(await root.locator(".station").count(), 6);
  assert.equal(await root.getAttribute("data-equal"), "false");
  await reset();
  const origin = await root.getAttribute("data-window");
  for (let i = 0; i < 8; i++) await graph.press("a");
  assert.equal(await words(), "ab" + "a".repeat(8) + "|ba");
  assert.notEqual(await root.getAttribute("data-window"), origin);
  assert.equal(await root.locator("[data-walk-index]").count(), 11);
  await root.locator('[data-walk-index="1"]').click();
  assert.equal(await root.locator("[aria-current=step]").getAttribute("data-walk-index"), "1");
  assert.equal(await root.locator(".inspect-arrow").count(), 1);
  assert.equal(await words(), "ab" + "a".repeat(8) + "|ba");
  await graph.press("Escape");
  await graph.press("A");
  assert.equal(await words(), "ab" + "a".repeat(8) + "A|ba");
  await relations.selectOption("abelian");
  const edges = root.getByRole("button", { name: "重なる辺を見る" });
  if(await edges.isVisible()) await edges.click();
  await waitPhase("edges");
  assert(await root.locator(".edge-match.generator-a").count());
  assert(await root.locator(".edge-match.generator-b").count());
  const end = root.getByRole("button", { name: "合流結果を見る" });
  if(await end.isVisible()) await end.click();
  await waitPhase("ready");
  await reset();
}

export async function checkPolish(page, root) {
  const graph = root.locator(".rs-stage > svg");
  const phase = root.locator('[data-fold-stage][aria-current="step"]');
  // Physical arrows, inverse strokes and the letter ribbon share the same direction.
  await graph.press("Backspace");
  assert.equal(await root.locator('[data-step="b"]').getAttribute("data-inverse"), "false");
  assert.equal(await root.locator('[data-step="A"]').getAttribute("data-inverse"), "true");
  await graph.press("A");
  assert.equal(await root.getAttribute("data-words"), "aA|ba");
  await root.locator('[data-walk-index="1"]').click();
  assert.equal(await root.locator(".inspect-arrow.generator-a").count(), 1);
  await root.locator("[data-reset]").click();
  await root.getByRole("combobox", {name:"関係式を加える"}).selectOption("abelian");
  assert.equal(await phase.textContent(), "点の対応");
  await root.getByRole("button", {name:"重なる辺を見る"}).click();
  assert.equal(await phase.textContent(), "辺の対応");
  assert(await root.locator(".match-arrow.generator-a").count());
  await root.getByRole("button", {name:"合流結果を見る"}).click();
  assert(await phase.count() === 0);
  await root.locator("[data-reset]").click();
}
