export default async function ({ work, page, assert, checkBackground, width, browserName }) {
  const q = (sel) => work.locator(sel),
    click = (sel) => q(sel).click();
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
  await page.waitForFunction(() => document.querySelector("#openness").value === "200");
  await click("#nextPair");
  await page.waitForFunction(() => document.querySelector("#openness").value === "400");
  const { delta, frames, changes } = await work.evaluate((el) => el.finishMonitor());
  assert(delta <= 1 && frames > 1 && changes <= 5, JSON.stringify({ delta, frames, changes }));
  await click('[data-art="1"]');
  assert.equal(await q("#openness").inputValue(), "400");
  assert.match(await q("#pairAction").textContent(), /穴/);
  await click("#backPair");
  await page.waitForFunction(() => document.querySelector("#openness").value === "200");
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
    assert.equal(await q("#cur").textContent(), "曲面");
    await q("#openness").press("ArrowLeft");
    assert.equal(await q("#cur").textContent(), "変形中");
    await click("#allMode");
    await q("#openness").press("ArrowRight");
    assert.equal(await q("#openness").inputValue(), "1");
    await q("#openness").press("Home");
    await checkBackground();
  }
  await click("#reset");
  await checkBackground();
}
