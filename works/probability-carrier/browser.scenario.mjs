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
  await settle();
}
