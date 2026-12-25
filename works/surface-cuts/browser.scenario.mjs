export default async function ({ work, page, assert, checkBackground, width, browserName }) {
  const q = (sel) => work.locator(sel),
    click = (sel) => q(sel).click();
  const openness = () => q("#openness").inputValue().then(Number);
  const until = (value) =>
    page.waitForFunction((v) => document.querySelector("#openness").value === v, String(value), {
      timeout: 20000,
    });
  const shape = (name) =>
    page.waitForFunction((text) => document.querySelector("#cur").textContent === text, name, {
      timeout: 20000,
    });
  const step = (text) =>
    page.waitForFunction((t) => document.querySelector("#pairAction").textContent === t, text, {
      timeout: 20000,
    });
  const reloadWith = async (reducedMotion) => {
    await page.emulateMedia({ reducedMotion });
    await page.reload();
    await work.and(page.locator('[data-ready="true"]')).waitFor();
  };
  // The closed torus opens by itself, once, and the net folds back on request.
  // Real frames start each animation. The clock then skips to its end.
  await page.clock.install();
  await reloadWith("no-preference");
  await q("#solid").scrollIntoViewIfNeeded();
  assert.equal(await openness(), 0);
  await shape("展開中");
  await page.clock.fastForward(6000);
  await shape("展開図");
  assert.equal(await openness(), 1000);
  await click("#fold");
  await page.clock.fastForward(4000);
  await shape("トーラス");
  assert.equal(await openness(), 0);
  // Touching the work first cancels the automatic opening.
  await click("#reset");
  await q("#map").press("Enter");
  await page.waitForTimeout(2100);
  assert.equal(await openness(), 0);
  // Pair by pair, the surface also starts closed and opens by itself.
  await click("#pairMode");
  assert.equal(await openness(), 0);
  await page.waitForFunction(() => +document.querySelector("#openness").value > 0);
  // Ring, tube, square, and back.
  await reloadWith("reduce");
  await click("#pairMode");
  assert.equal(await openness(), 0);
  await click("#nextPair");
  await step("筒になった");
  assert.equal(await openness(), 200);
  await click("#nextPair");
  await step("一枚の正方形になった");
  assert.equal(await openness(), 400);
  await click("#backPair");
  await step("筒ができた");
  assert.equal(await openness(), 200);
  await click("#allMode");
  await click(".nums button:nth-child(3)");
  await q("#map").press("Enter");
  // Dragging across the labels leaves no highlight, while the prose stays copyable.
  const selection = (selector) =>
    page.evaluate((sel) => {
      // Firefox reports "auto" on descendants, so read the nearest explicit value.
      for (let el = document.querySelector(sel); el; el = el.parentElement) {
        const value = getComputedStyle(el).userSelect;
        if (value !== "auto") return value;
      }
      return "auto";
    }, selector);
  for (const target of [".note", ".caption", "#fold", "#openness", "#pairRow", "#solid", ".cuts"])
    assert.equal(await selection('[data-example="surface-cuts"] ' + target), "none", target);
  for (const target of ["#read article p", ".work-interpretation p"])
    assert.notEqual(await selection(target), "none", target);
  const label = await q(".caption").first().boundingBox();
  await page.mouse.move(label.x + 4, label.y + 8);
  await page.mouse.down();
  await page.mouse.move(label.x + label.width - 60, label.y + label.height - 8, { steps: 5 });
  await page.mouse.up();
  assert.equal(await page.evaluate(() => String(getSelection())), "");
  const theme = () => work.getAttribute("data-artwork");
  assert(["porcelain", "ink", "division"].includes(await theme()));
  await click('[data-art="4"]');
  assert.equal(await theme(), "division");
  if (process.env.SCREENSHOTS && width === 1360 && browserName === "chromium") {
    await q(".figure")
      .first()
      .locator("#solid")
      .screenshot({ path: process.env.SCREENSHOTS + "/surface.png" });
  }
  await q("#map").press("Enter");
  assert.equal(await work.getAttribute("data-copies"), "2");
  await click('[data-art="9"]');
  assert.equal(await theme(), "ink");
  assert.equal(await work.getAttribute("data-copies"), "2");
  await click("#pairMode");
  await q("#openness").focus();
  await q("#openness").press("Home");
  await q("#openness").press("ArrowRight");
  assert.equal(await q("#openness").inputValue(), "1");
  await checkBackground();
  await work.evaluate((el) => {
    const anchor = el.getBoundingClientRect(),
      scroll = scrollY;
    let delta = 0,
      changes = 0,
      frames = 0,
      raf;
    const obs = new MutationObserver(() => changes++);
    obs.observe(el.querySelector("#pairAction"), { childList: true });
    const probe = () => {
      frames++;
      const r = el.getBoundingClientRect();
      delta = Math.max(
        delta,
        Math.abs(r.top + scrollY - anchor.top - scroll),
        Math.abs(r.height - anchor.height),
        Math.abs(r.width - anchor.width),
      );
      raf = requestAnimationFrame(probe);
    };
    probe();
    el.finishMonitor = () => {
      cancelAnimationFrame(raf);
      obs.disconnect();
      return { delta, frames, changes };
    };
  });
  await click("#nextPair");
  await until(200);
  await click("#nextPair");
  await until(400);
  const { delta, frames, changes } = await work.evaluate((el) => el.finishMonitor());
  assert(delta <= 1 && frames > 1 && changes <= 5, JSON.stringify({ delta, frames, changes }));
  await click('[data-art="1"]');
  assert.equal(await q("#openness").inputValue(), "400");
  assert.match(await q("#pairAction").textContent(), /穴/);
  await click("#backPair");
  await until(200);
  await click("#allMode");
  await q("#cutMenu").click();
  await click('[data-cut="study"]');
  await click(".nums button:last-child");
  assert.equal(await q("#poly").textContent(), "十六角形");
  // Check both handle counts on either side of the final weld.
  for (const g of [4, 3]) {
    await click(".nums button:nth-child(" + (g + 1) + ")");
    await click("#pairMode");
    await q("#openness").press("End");
    assert.equal(await q("#openness").inputValue(), String(400 * g));
    assert.equal(await q("#cur").textContent(), "展開図");
    await q("#openness").press("Home");
    assert.equal(await q("#cur").textContent(), "曲面");
    await q("#openness").press("ArrowRight");
    assert.equal(await q("#cur").textContent(), "変形中");
    await click("#allMode");
    await q("#openness").press("ArrowRight");
    assert.equal(await q("#openness").inputValue(), "1");
    await q("#openness").press("Home");
    await checkBackground();
  }
  await click("#reset");
  // Start near the lower edge, then leave the canvas before releasing.
  const solid = q("#solid");
  await solid.evaluate((el) => el.scrollIntoView({ block: "center" }));
  const { x, y, width: w, height: h } = await solid.boundingBox();
  const startX = x + w / 2,
    startY = y + h - 20;
  const top = await page.evaluate(() => scrollY);
  assert.equal(await solid.evaluate((el) => getComputedStyle(el).touchAction), "none");
  assert.equal(await q("#behind").count(), 0);
  assert(
    await q(".figure").evaluateAll((figures) =>
      figures.every((figure) => {
        const top = figure.querySelector(".caption").getBoundingClientRect().top;
        return [...figure.querySelectorAll("canvas")].every(
          (el) => el.getBoundingClientRect().bottom <= top + 1,
        );
      }),
    ),
    "the drawing surface must leave the caption and zoom control accessible",
  );
  await solid.evaluate((el) => {
    el.beforeDrag = el.toDataURL();
    el.addEventListener("pointerup", () => (el.released = true), { once: true });
  });
  if (width === 390 && browserName === "chromium") {
    const session = await page.context().newCDPSession(page);
    try {
      await session.send("Emulation.setTouchEmulationEnabled", { enabled: true });
      const touch = (type, dy) =>
        session.send("Input.dispatchTouchEvent", {
          type,
          touchPoints: type === "touchEnd" ? [] : [{ x: startX, y: startY + dy }],
        });
      await touch("touchStart", 0);
      for (let i = 1; i <= 6; i++) await touch("touchMove", i * 14);
      await touch("touchEnd");
    } finally {
      await session.send("Emulation.setTouchEmulationEnabled", { enabled: false });
      await session.detach();
    }
  } else {
    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.mouse.move(startX, startY + 84, { steps: 6 });
    await page.mouse.up();
  }
  await page.waitForFunction(() => document.querySelector("#solid").released);
  assert.equal(await page.evaluate(() => scrollY), top);
  assert(
    await solid.evaluate((el) => {
      const changed = el.beforeDrag !== el.toDataURL();
      delete el.beforeDrag;
      delete el.released;
      return changed;
    }),
    "drag rotates the surface",
  );

  // The same pose must project to the same image after a round trip.
  // Wait for the full-resolution redraw after pointer release and scrubbing.
  const frame = () =>
    solid.evaluate(async (el) => {
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      return el.toDataURL();
    });
  const rotated = await frame();
  await click("#fold");
  await page.waitForFunction(() => document.querySelector("#cur").textContent === "展開図");
  const net = await frame();
  assert(net !== rotated, "the surface still unfolds while the view is fixed");
  await click("#fold");
  await page.waitForFunction(() => document.querySelector("#cur").textContent === "曲面");
  assert((await frame()) === rotated, "folding preserves the dragged view");
  await q("#openness").press("End");
  assert((await frame()) === net, "scrubbing and playback use the same view");
  await solid.press("Enter");
  assert((await frame()) !== net, "Enter restores the front view of the net");
  assert.equal(await q("#openness").inputValue(), "1000");
  await checkBackground();
}
