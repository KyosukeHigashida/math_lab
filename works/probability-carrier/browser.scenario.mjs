import { observePlayback, checkPlayback } from "../../tests/playback-observation.mjs";
import { check } from "./browser-check.mjs";

export default async function ({ page, work, settle, width, browserName, assert, checkBackground }) {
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
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const parcel = i => work.locator(`[data-parcel="${i}"]`);
  const station = work.locator('[data-station="2"]');
  const play = work.locator('[data-play]'), reset = work.locator('[data-reset]');
  const observe = () => observePlayback(work, ['[data-play]', '[data-reset]'], ['.pc-stage', '.pc-legend', '.pc-lab'], ['.pc-legend', '.pc-feedback']);
  await observe();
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
  const docking = await checkPlayback(page, assert);
  assert.deepEqual(docking.labels, [], "a docking response is not transport playback");
  await work.locator('[data-docking]').waitFor({ state: "detached" });
  await parcel(0).press("Enter");
  await work.locator('[data-station="3"]').press("Enter");
  await work.locator('[data-docking]').waitFor({ state: "detached" });
  await work.locator('[data-compare]').check();
  await observe();
  await play.press("Enter");
  await work.locator('.pc-distributions').waitFor();
  await checkBackground();
  await page.waitForFunction(() => {
    const phase = Number(document.querySelector('[data-example]').dataset.transportTime);
    return phase > 0.05 && phase < 0.9;
  });
  await play.press("Enter");
  assert.equal(await play.textContent(), "再開");
  await play.press("Enter");
  await page.waitForFunction(() => document.querySelector('[data-play]').textContent === "最初から再生");
  assert.equal(await play.textContent(), "最初から再生");
  assert(await play.evaluate(button => document.activeElement === button));
  await play.press("Enter");
  await page.waitForTimeout(140);
  await reset.press("Enter");
  assert.equal(await work.locator('[data-docking], .pc-moving').count(), 0);
  await page.waitForTimeout(90);
  const transport = await checkPlayback(page, assert);
  assert(transport.text.some(message => message.includes('一粒の質量')), "observed the transport legend changing");
  assert(transport.text.every((message, index, updates) => index === 0 || message !== updates[index - 1]),
    "legend and status avoid consecutive identical rewrites");
  assert.deepEqual(transport.labels.map(change => change.label), ['一時停止','再開','一時停止','最初から再生','一時停止','輸送を再生']);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await settle();
}
