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
  await work.locator('[data-mode]').selectOption('sphere');
  await work.locator('[data-drag="carry"]').press('Shift+Enter');
  await page.waitForSelector('[data-example][data-step="3"]');
  await settle();
  assert.match(await work.locator('[data-result]').getAttribute('data-tex'),/1.571.*90.00/);
  await work.locator('[data-save]').click();
  await work.locator('[data-reverse]').click();
  await work.locator('[data-drag="carry"]').press('Shift+Enter');
  await page.waitForSelector('[data-example][data-step="3"]');
  await settle();
  assert.match(await work.locator('[data-result]').getAttribute('data-tex'),/-1.571.*-90.00.*1.571.*90.00/);
  await work.locator('[data-mode]').selectOption('plane');
  assert.equal(await work.getAttribute('data-saved'),'false');
  await work.locator('[data-mode]').selectOption('sphere');
  assert.equal(await work.getAttribute('data-saved'),'true');
  await settle();
}
