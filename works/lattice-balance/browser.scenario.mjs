import { checkPlayback, observePlayback } from "../../tests/playback-observation.mjs";
import { checkWorkBackground } from "../../tests/work-background.mjs";

export default async function ({ page, work, assert }) {
  const stage = work.locator(".lb-stage");
  const handle = work.getByRole("button", { name: "三角形の頂点" });
  const reset = work.getByRole("button", { name: "はじめに戻す" });
  const read = async () => (await work.locator("[data-reading]").allTextContents()).map(Number);

  assert.deepEqual(await read(), [7, 12, 12]);
  await handle.press("ArrowRight");
  assert.deepEqual(await read(), [9, 8, 12]);
  await handle.press("ArrowUp");
  assert.equal((await read())[2], 15);
  await handle.press("ArrowUp");
  assert.equal(await stage.getAttribute("data-y"), "5");
  await reset.click();
  assert.deepEqual(await read(), [7, 12, 12]);

  await page.emulateMedia({ reducedMotion: "no-preference" });
  await observePlayback(work, [".lb-reset"], [".lb-stage", ".lb-measures", ".lb-ruler"], [".lb-live"]);
  await handle.scrollIntoViewIfNeeded();
  const grip = await handle.boundingBox();
  const board = await stage.boundingBox();
  const x = grip.x + grip.width / 2;
  const y = grip.y + grip.height / 2;
  const unit = board.width * 44 / 536;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + unit / 4, y, { steps: 2 });
  assert.deepEqual(await read(), [7, 12, 12]);
  await page.mouse.move(x + unit, y, { steps: 4 });
  assert.equal(await stage.getAttribute("data-dragging"), "true");
  assert.deepEqual(await read(), [9, 8, 12]);
  await checkWorkBackground(work);
  await page.mouse.up();
  assert.equal(await stage.getAttribute("data-dragging"), "false");
  await work.locator(".lb-fill-interior").evaluate(async segment => {
    await new Promise(resolve => requestAnimationFrame(resolve));
    await Promise.all(segment.getAnimations().map(animation => animation.finished));
  });
  const sampled = await checkPlayback(page, assert);
  assert.deepEqual(sampled.text, ["内側 9、境界 8、面積 12"]);
  await reset.click();
  assert.deepEqual(await read(), [7, 12, 12]);
}
