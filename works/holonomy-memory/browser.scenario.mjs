import { observePlayback, checkPlayback } from "../../tests/playback-observation.mjs";
import { check } from "./browser-check.mjs";

export default async function ({ page, work, settle, width, browserName, assert }) {
  await check(page, work);
  await work.locator("svg").first().scrollIntoViewIfNeeded();
  async function point(name) {
    const box = await work.locator(`[data-drag="${name}"]`).boundingBox();
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  }
  const start = await point("carry");
  const end = await point(1);
  if (browserName === "chromium" && width === 390) {
    const input = await page.context().newCDPSession(page);
    try {
      await input.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [start] });
      for (let i = 1; i <= 10; i++) {
        await input.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [
          { x: start.x + (end.x - start.x) * i / 10, y: start.y + (end.y - start.y) * i / 10 },
        ] });
      }
      await input.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    } finally { await input.detach(); }
  } else {
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(end.x, end.y, { steps: 10 });
    await page.mouse.up();
  }
  assert.equal(await work.getAttribute("data-step"), "1");
  await settle();
  await work.locator('[data-drag="carry"]').press('Shift+Enter');
  await page.waitForSelector('[data-example][data-step="3"]');
  await work.locator('[data-mode]').selectOption('sphere');
  await work.locator('.holo-stage svg').scrollIntoViewIfNeeded();
  const grid = work.locator('.holo-stage svg > path').first();
  const perspective = await grid.getAttribute('d');
  const grip = await point('carry'), destination = await point(1);
  await page.mouse.move(grip.x, grip.y);
  await page.mouse.down();
  await page.mouse.move(destination.x, destination.y, { steps: 12 });
  await page.mouse.up();
  assert.equal(await work.getAttribute('data-step'), '1');
  assert.equal(await grid.getAttribute('d'), perspective);
  assert.equal(await work.locator('.holo-carrying').count(), 0);
  if (browserName === 'chromium' && width === 390) {
    const input = await page.context().newCDPSession(page);
    try {
      await input.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [await point('carry')] });
      assert.equal(await work.locator('.holo-carrying').count(), 1);
      await input.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
      await work.locator('.holo-carrying').waitFor({state: 'detached'});
      assert.equal(await grid.getAttribute('d'), perspective);
    } finally { await input.detach(); }
  }
  await work.locator('[data-drag="carry"]').press('Shift+Enter');
  await page.waitForSelector('[data-example][data-step="3"]');
  await work.locator('.holo-results summary').click();
  assert(await work.locator('.holo-return').isVisible());
  assert.equal(Number(await work.locator('[data-return="plane"]').getAttribute('data-angle')), 0);
  assert(Math.abs(Number(await work.locator('[data-return="sphere"]').getAttribute('data-angle'))-Math.PI/2)<1e-9);
  await settle();
  assert.match(await work.locator('[data-result]').getAttribute('data-tex'),/1.571.*90.00/);
  assert.equal(await work.locator('[data-tangent]').getAttribute('data-arc'),'return');
  assert(await work.locator('[data-area-guide]').isVisible());
  assert(Math.abs(Number(await work.getAttribute('data-area-difference')))<1e-9);
  const originalAngle=await work.getAttribute('data-angle');
  await work.locator('.holo-stage svg').press('ArrowRight');
  assert.equal(await work.getAttribute('data-angle'),originalAngle);
  assert(Math.abs(Number(await work.locator('[data-tangent]').getAttribute('data-difference'))-Math.PI/2)<1e-5);
  const results = work.locator('.holo-results');
  const displayedHeight = (await results.boundingBox()).height;
  await work.locator('[data-save]').click();
  await work.locator('[data-reverse]').click();
  await settle();
  assert(Math.abs((await results.boundingBox()).height - displayedHeight) <= 1);
  await work.locator('[data-drag="carry"]').press('Shift+Enter');
  await page.waitForSelector('[data-example][data-step="3"]');
  await settle();
  assert.match(await work.locator('[data-result]').getAttribute('data-tex'),/-1.571.*-90.00.*1.571.*90.00/);
  assert(Math.abs(Number(await work.locator('[data-return="sphere"]').getAttribute('data-angle'))+Math.PI/2)<1e-9);
  assert(Math.abs(Number(await work.locator('[data-tangent]').getAttribute('data-difference'))+Math.PI/2)<1e-5);
  assert.match(await work.locator('[data-result-key]').textContent(),/下：保存した紫/);
  await work.locator('[data-mode]').selectOption('plane');
  assert.equal(await work.getAttribute('data-saved'),'false');
  assert(await work.locator('[data-area-guide]').isHidden());
  await work.locator('[data-mode]').selectOption('sphere');
  assert.equal(await work.getAttribute('data-saved'),'true');
  await settle();
  await work.locator('[data-reset]').click();
  assert.equal(await work.locator('[data-return]').count(), 0);
  await page.emulateMedia({reducedMotion:'no-preference'});
  await observePlayback(work, ['[data-pause]', '[data-reset]']);
  await work.locator('[data-drag="carry"]').press('Enter');
  await page.waitForFunction(() => Number(document.querySelector('[data-example]').dataset.fraction)>.05);
  await work.locator('[data-pause]').click();
  const stopped=await work.getAttribute('data-fraction');
  await page.waitForTimeout(130);
  assert.equal(await work.getAttribute('data-fraction'),stopped);
  await work.locator('[data-pause]').click();
  await page.waitForSelector('[data-example][data-step="1"]');
  assert(await work.locator('[data-pause]').evaluate(button => document.activeElement === button));
  await work.locator('[data-drag="carry"]').press('Enter');
  await page.waitForFunction(() => Number(document.querySelector('[data-example]').dataset.fraction)>.05);
  await work.locator('[data-reset]').press('Enter');
  await checkPlayback(page, assert);
  await page.emulateMedia({reducedMotion:'reduce'});
}
