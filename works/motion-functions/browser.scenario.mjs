import { observePlayback, checkPlayback } from "../../tests/playback-observation.mjs";
export default async function ({ page, work, assert }) {
  const curve = work.locator("[data-position]");
  const before = await curve.getAttribute("d");
  const knot = work.locator("[data-position-index='2']");
  const box = await knot.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + 12, { steps: 6 });
  await page.mouse.up();
  assert.notEqual(await curve.getAttribute("d"), before);

  const bars = work.locator("[data-velocity-index]");
  const later = await bars.nth(3).getAttribute("aria-valuenow");
  const afterKnot = await curve.getAttribute("d");
  await bars.nth(1).press("ArrowDown");
  assert.equal(await bars.nth(3).getAttribute("aria-valuenow"), later);
  assert.notEqual(await curve.getAttribute("d"), afterKnot);
  assert.equal(await work.locator("[data-edit-before]").getAttribute("d"), afterKnot);
  assert.equal(await work.locator("[data-affected-band]").getAttribute("x"), "208");
  assert.match(await work.locator("[data-edit-label]").textContent(), /差 -0\./);
  await work.getByRole("slider", { name: "時刻", exact: true }).press("End");
  assert.equal(await work.getAttribute("data-time"), "1");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await observePlayback(work, ['[data-play]', '[data-reset]'], ['.mf-controls']);
  await work.getByRole("button", { name: "再生", exact: true }).click();
  await page.waitForFunction(() => {
    const t = Number(document.querySelector("[data-example]").dataset.time);
    return t > 0.05 && t < 1;
  });
  await work.getByRole("button", { name: "一時停止" }).click();
  await work.getByRole("button", { name: "初期状態に戻す" }).click();
  assert.equal(await curve.getAttribute("d"), before);
  assert.equal(await work.locator("[data-edit-before]").getAttribute("d"), null);
  assert.equal(await work.getAttribute("data-time"), "0");
  await work.getByRole("slider", { name: "時刻", exact: true }).fill("0.97");
  await work.locator("[data-play]").click();
  await page.waitForSelector('[data-example][data-playing="false"][data-time="1"]');
  await checkPlayback(page, assert);
  await work.locator("[data-reset]").click();
  await page.emulateMedia({ reducedMotion: "reduce" });
}
