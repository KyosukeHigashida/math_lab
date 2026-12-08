import { check } from "./browser-check.mjs";

export default async function ({ page, work, settle, width, browserName, assert }) {
  await check(page, work);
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
  await settle();
}
