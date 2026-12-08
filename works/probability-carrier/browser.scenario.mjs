import { check } from "./browser-check.mjs";

export default async function ({ page, work, settle, width, browserName, assert }) {
  await check(page, work);
  if (browserName === "chromium" && width === 390) {
    const a = work.locator('[data-parcel="1"]'), b = work.locator('[data-station="2"]');
    await b.scrollIntoViewIfNeeded();
    const start = await a.boundingBox(), end = await b.boundingBox();
    const ax = start.x + start.width/2, ay = start.y + start.height/2;
    const bx = end.x + end.width/2, by = end.y + end.height/2;
    const input = await page.context().newCDPSession(page);
    try {
      await input.send("Input.dispatchTouchEvent", {type: "touchStart", touchPoints: [{x:ax,y:ay}]});
      for(let i=1;i<=6;i++) await input.send("Input.dispatchTouchEvent", {type:"touchMove",touchPoints:[{x:ax+(bx-ax)*i/6,y:ay+(by-ay)*i/6}]});
      await input.send("Input.dispatchTouchEvent", {type:"touchEnd",touchPoints:[]});
      assert.equal(await work.getAttribute("data-cost"), "1");
    } finally { await input.detach(); }
    await work.locator("[data-reset]").click();
  }
  if (width === 1360) {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    const parcel = i => work.locator(`[data-parcel="${i}"]`);
    const station = work.locator('[data-station="2"]');
    await parcel(1).press("Enter");
    await station.press("Enter");
    await work.locator('[data-docking]').waitFor({ state: "detached" });
    await parcel(0).scrollIntoViewIfNeeded();
    const box = await parcel(0).boundingBox(), target = await station.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, {steps: 6});
    assert.equal(await work.locator(".pc-landing.full").count(), 1);
    await page.mouse.up();
    await work.locator('[data-docking]').waitFor({ state: "attached" });
    assert.equal(await work.getAttribute("data-cost"), "1");
    await work.locator('[data-reset]').click();
    assert.equal(await work.locator('[data-docking], .pc-moving').count(), 0);
    await page.emulateMedia({ reducedMotion: "reduce" });
  }
  await settle();
}
