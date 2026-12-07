import { check } from "./browser-check.mjs";

export default async function ({
  page,
  work,
  settle,
  width,
  browserName,
  assert,
}) {
  // Chromium's touch input exercises actual pointer capture, not synthetic DOM events.
  if (browserName === "chromium" && width === 390) {
    const input = await page.context().newCDPSession(page);
    async function touch(from, to = null, offset = null) {
      await from.scrollIntoViewIfNeeded();
      const a = await from.boundingBox(),
        b = to ? await to.boundingBox() : a;
      const start = { x: a.x + a.width / 2, y: a.y + a.height / 2 };
      const end = offset
        ? { x: start.x + offset.x, y: start.y + offset.y }
        : { x: b.x + b.width / 2, y: b.y + b.height / 2 };
      await input.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [start],
      });
      if (to || offset)
        for (let i = 1; i <= 5; i++)
          await input.send("Input.dispatchTouchEvent", {
            type: "touchMove",
            touchPoints: [
              {
                x: start.x + ((end.x - start.x) * i) / 5,
                y: start.y + ((end.y - start.y) * i) / 5,
              },
            ],
          });
      await input.send("Input.dispatchTouchEvent", {
        type: "touchEnd",
        touchPoints: [],
      });
      await settle();
    }
    try {
      const vertex = work.locator('[data-drag="1"]');
      const before = await vertex.getAttribute("cx");
      await touch(vertex, null, { x: -12, y: 8 });
      assert.notEqual(
        await work.locator('[data-drag="1"]').getAttribute("cx"),
        before,
      );
    } finally {
      await input.detach();
    }
    await work.locator("[data-reset]").click();
    await settle();
  }
  await check(page, work);
  await settle();
}
