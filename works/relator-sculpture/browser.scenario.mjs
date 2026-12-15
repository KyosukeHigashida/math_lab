import { observePlayback, checkPlayback } from "../../tests/playback-observation.mjs";
import { check, checkPolish } from "./browser-check.mjs";

export default async function ({ page, work, settle, width, browserName, assert, checkBackground }) {
  await work.locator("#reset").click();
  await work.locator("#tools button").first().click();
  assert.equal(await work.getAttribute("data-words"), "aba|ba");
  await work.locator("#reset").click();
  await work.locator("#track button").nth(1).click();
  await work.locator("#count").filter({hasText:"61 点"}).waitFor();
  assert.equal(await work.locator("#op").textContent(), "=");
  await work.locator("#track button").last().click();
  await work.locator("#count").filter({hasText:"9 点"}).waitFor();
  await page.locator(".rs-switch").click();
  await work.locator(".rs-stage").waitFor();
  await check(page, work);
  await checkPolish(page, work);
  const camera = work.locator(".rs-stage > svg");
  const readBox = () => camera.getAttribute("viewBox");
  await work.locator('[data-camera="local"]').click();
  assert.equal(await work.getAttribute("data-camera"),"local");
  const first = await readBox();
  await camera.press("Shift+ArrowLeft");
  assert.notEqual(await readBox(), first);
  await camera.press("a");
  assert.equal(await work.getAttribute("data-words"), "aba|ba");
  const relations = work.getByRole("combobox", {name:"関係式を加える"});
  await relations.selectOption("abelian");
  assert.equal(await work.getAttribute("data-camera"),"overview");
  await work.getByRole("button", {name:"重なる辺を見る"}).click();
  await work.getByRole("button", {name:"合流結果を見る"}).click();
  assert.equal(await work.getAttribute("data-camera"),"local");
  await relations.selectOption("torus");
  await work.getByRole("button", {name:"重なる辺を見る"}).click();
  await work.getByRole("button", {name:"合流結果を見る"}).click();
  assert.equal(await work.getAttribute("data-camera"),"overview");
  assert.match(await work.locator("[data-window-caption]").textContent(), /全 9 点/);
  assert.equal(await work.getAttribute("data-words"), "aba|ba");
  await work.locator("[data-reset]").click();
  if (browserName === "chromium" && width === 390) {
    const endpoint = work.locator('[data-endpoint="0"]');
    const to = await work.locator('[data-step="B"]').getAttribute("data-next");
    const station = work.locator(`[data-station="${to}"]`);
    await station.scrollIntoViewIfNeeded();
    const a = await endpoint.boundingBox(), b = await station.boundingBox();
    const start = { x: a.x + a.width / 2, y: a.y + a.height / 2 };
    const end = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
    const input = await page.context().newCDPSession(page);
    try {
      await input.send("Input.dispatchTouchEvent", {type: "touchStart", touchPoints: [start]});
      for (let i = 1; i <= 6; i++) {
        await input.send("Input.dispatchTouchEvent", {type: "touchMove", touchPoints: [{
          x: start.x + (end.x - start.x) * i / 6,
          y: start.y + (end.y - start.y) * i / 6,
        }]});
      }
      await input.send("Input.dispatchTouchEvent", {type: "touchEnd", touchPoints: []});
      assert.equal(await work.getAttribute("data-words"), "abB|ba");
    } finally {
      await input.detach();
    }
    await work.locator("[data-reset]").click();
  }
  {
    // The drawn world must still quotient after a subsequent inverse step
    // mutates the user's word but leaves the camera anchor where it was.
    await page.emulateMedia({reducedMotion:"no-preference"});
    const graph = work.locator(".rs-stage > svg");
    await graph.press("a");
    const anchor = await work.getAttribute("data-window");
    await graph.press("A");
    assert.equal(await work.getAttribute("data-window"), anchor);
    const pause = work.locator("[data-pause]");
    await observePlayback(work, ['[data-pause]', '[data-reset]', '[data-speed]'], ['.rs-stage', '.rs-settings'], ['.rs-feedback']);
    await work.getByRole("combobox", {name:"関係式を加える"}).selectOption("abelian");
    const origin = work.locator('[data-station="0"]');
    const initial = await origin.getAttribute("cx");
    await work.locator('[data-fold-stage="merge"][aria-current="step"]').waitFor();
    await checkBackground();
    assert.equal(await graph.getAttribute("viewBox"), "0 0 492 492");
    assert(Math.abs(Number(await origin.getAttribute("cx")) - Number(initial)) < 1e-8);

    await page.waitForSelector('[data-example="relator-sculpture"][data-phase="ready"]');
    assert.equal(await pause.getAttribute("aria-disabled"), "true");
    await work.getByRole("combobox", {name:"関係式を加える"}).selectOption("torus");
    await pause.press("Enter");
    assert.equal(await pause.textContent(), "再開");
    await pause.press("Enter");
    assert.equal(await pause.textContent(), "一時停止");
    await work.locator("[data-reset]").press("Enter");
    assert.equal(await pause.getAttribute("aria-disabled"), "true");
    await checkPlayback(page, assert);
    await page.emulateMedia({reducedMotion:"reduce"});
  }
  await page.locator(".rs-switch").click();
  await work.locator("#scene canvas").waitFor();
  await settle();
}
