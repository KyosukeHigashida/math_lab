import { checkPlayback, observePlayback } from "../../tests/playback-observation.mjs";
import { checkWorkBackground } from "../../tests/work-background.mjs";

export default async function ({ page, work, assert, width, browserName }) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await work.waitFor();
  const plate = work.locator(".oc-plate");
  const play = work.getByRole("button", { name: "再生／停止" });
  const advance = work.getByRole("button", { name: "一手" });
  const reset = work.getByRole("button", { name: "リセット" });
  const slider = work.getByRole("slider", { name: "許容幅" });
  const preset = work.getByRole("combobox", { name: "初期配置" });
  const compare = work.getByRole("checkbox", { name: /幅 0.15/ });
  const stepIs = (number) => page.waitForFunction(t =>
    document.querySelector('[data-example="opinion-constellations"]').dataset.step === String(t), number);
  const stable = () => page.waitForFunction(() =>
    document.querySelector('[data-example="opinion-constellations"]').dataset.state === "近似停止");
  const attr = key => work.getAttribute(`data-${key}`);
  const initial = await attr("initial-opinion");
  assert.equal(await attr("step"), "0");
  assert.equal(await attr("epsilon"), "0.3");
  assert.equal(await slider.inputValue(), "0.3");
  assert.equal(await attr("intro"), "false");
  assert.equal(await work.locator(".oc-grid,.oc-selected-keyline").count(), 0);
  assert.match(await work.locator(".oc-future").first().getAttribute("d"), /C/);
  assert.match(await work.locator("[data-oc-groups]").textContent(), /60群/);
  assert.equal(await work.locator(".oc-end").count(), 0);
  assert.equal(await work.locator(".oc-seed").count(), 60);
  assert.equal(await work.locator(".oc-trace").count(), 60);
  assert.equal(await play.getAttribute("aria-pressed"), "false");
  await checkWorkBackground(work);

  await plate.press("ArrowUp");
  assert(Math.abs(Number(await attr("initial-opinion")) - Number(initial) - .01) < 1e-8);
  await plate.press("ArrowRight");
  assert.equal(await attr("selected"), "20");

  const point = work.locator(".oc-seed-selected");
  await point.scrollIntoViewIfNeeded();
  const old = Number(await attr("initial-opinion"));
  async function selectedPoint() {
    await point.scrollIntoViewIfNeeded();
    const box = await point.boundingBox();
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  }
  if (width === 390 && browserName === "chromium") {
    const mobile = await page.context().newCDPSession(page);
    try {
      const { width, height } = page.viewportSize();
      await mobile.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: true });
      await mobile.send("Emulation.setTouchEmulationEnabled", { enabled: true });
      const { x, y } = await selectedPoint();
      const touch = (type, yy) => mobile.send("Input.dispatchTouchEvent", {
        type, touchPoints: yy === undefined ? [] : [{ x, y: yy, id: 1 }],
      });
      await touch("touchStart", y);
      for (const shift of [9, 18, 27, 36]) await touch("touchMove", y - shift);
      await touch("touchEnd");
    } finally {
      await mobile.send("Emulation.setTouchEmulationEnabled", { enabled: false });
      await mobile.send("Emulation.clearDeviceMetricsOverride");
      await mobile.detach();
    }
    assert(Number(await attr("initial-opinion")) > old + .08, "the full vertical touch gesture reaches the seed");
  } else {
    const { x, y } = await selectedPoint();
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x, y - 22, { steps: 4 });
    await page.mouse.up();
    assert(Number(await attr("initial-opinion")) > old + .03);
  }
  assert.equal(await attr("step"), "0");
  const adjusted = await attr("initial-opinion");
  await slider.fill("0.15");
  assert.equal(await attr("initial-opinion"), adjusted, "a width change preserves the edited seed");
  await reset.click();
  assert.equal(await attr("initial-opinion"), initial);
  const widthPaths = async () => {
    const paths = await work.locator(".oc-trajectory-layer .oc-trace:not(.oc-tail)").evaluateAll(nodes => nodes.map(x => x.getAttribute("d")));
    return paths;
  };
  await slider.fill("0.15");
  await stepIs(11);
  assert.deepEqual((await work.locator(".oc-cluster").allTextContents()).sort(), ["24人","36人"]);
  await slider.fill("0.3");
  await stepIs(5);
  const consensus = await widthPaths();
  assert.deepEqual(await work.locator(".oc-cluster").allTextContents(), ["60人"]);
  await slider.fill("0.15");
  await slider.fill("0.3");
  assert.deepEqual(await widthPaths(), consensus);
  await reset.click();
  await preset.selectOption("polar");
  assert.notEqual(await attr("initial-opinion"), initial);
  await preset.selectOption("uniform");
  assert.equal(await attr("initial-opinion"), initial);

  await advance.click();
  await stepIs(1);
  assert.equal(await attr("phase"), "still", "reduced motion commits without animation");
  assert((await work.locator(".oc-trace").first().getAttribute("d")).includes("C"));

  await compare.check();
  await slider.press("End");
  assert.equal(await attr("step"), "3");
  assert.equal(await work.locator(".oc-other").count(), 61);
  await advance.click();
  await stepIs(1);
  assert.equal(await attr("baseline-step"), "1");
  assert.notEqual(
    await work.locator(".oc-trace").first().getAttribute("d"),
    await work.locator(".oc-compare-layer .oc-other").first().getAttribute("d"),
    "alternate widths use the same seed but can diverge",
  );
  for (let turn = 0; turn < 2; turn++) await advance.click();
  await stable();
  assert.match(await work.locator("[data-oc-groups]").textContent(), /集積 1群　最大 60人/);
  assert.match(await work.locator(".oc-cluster").first().textContent(), /60人/);

  await compare.uncheck();
  await slider.press("Home");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await observePlayback(work, [".oc-transport button", ".oc-epsilon input"], [".oc-plate", ".oc-meter", ".oc-foot"], ["[data-oc-status]"]);
  await play.click();
  await page.waitForFunction(() => document.querySelector("[data-oc-play]").closest("[data-example]").dataset.phase === "reference");
  await page.waitForFunction(() => document.querySelector("[data-oc-play]").closest("[data-example]").dataset.phase === "movement");
  assert.equal(await attr("step"), "0", "drawn interpolation does not mutate the synchronized model");
  assert.equal(await work.locator(".oc-average").count(), 1);
  const endpointError = await plate.evaluate(svg => {
    const path = svg.querySelector(".oc-selected-path");
    const marker = svg.querySelector("circle.oc-selected-end");
    const end = path.getAttribute("d").match(/([\d.]+),([\d.]+)$/).slice(1).map(Number);
    return Math.hypot(end[0] - marker.cx.baseVal.value, end[1] - marker.cy.baseVal.value);
  });
  assert(endpointError < .003, "the moving marker and Bézier endpoint share the same SVG coordinate");
  await stepIs(1);
  await play.click();
  assert.equal(await play.getAttribute("aria-pressed"), "false");
  await checkWorkBackground(work);
  const observation = await checkPlayback(page, assert);
  assert(observation.text.length <= 2);

  const originalURL = page.url();
  const url = new URL("./compare/", originalURL);
  await page.goto(url.href);
  const comparison = page.locator("[data-art-comparison] select");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await slider.press("End");
  await advance.click();
  await stepIs(1);
  const trace = await work.locator(".oc-selected-path").getAttribute("d");
  const initialValue = await attr("initial-opinion");
  const cluster = await work.locator("[data-oc-groups]").textContent();
  await comparison.selectOption("monochrome-study");
  assert.equal(await work.getAttribute("data-artwork"), "monochrome-study");
  assert(await work.locator(".oc-grid").count() > 0);
  assert.equal(await attr("initial-opinion"), initialValue);
  assert.equal(await work.locator("[data-oc-groups]").textContent(), cluster);
  assert.equal(await attr("step"), "1");
  await page.getByRole("button", { name: "公開版に戻す" }).click();
  assert.equal(await work.getAttribute("data-artwork"), "optical-fibers");
  await plate.scrollIntoViewIfNeeded();
  assert.equal(await work.locator(".oc-selected-path").getAttribute("d"), trace);
  await reset.click();
  await slider.evaluate(input => { input.value = ".21"; input.dispatchEvent(new Event("input")); });
  await advance.evaluate(button => { for (let i = 0; i < 16; i++) button.click(); });
  await stepIs(16);
  assert.equal(await work.locator(".oc-axis").first().textContent(), "時刻（手）");
  const windowTrace = await work.locator(".oc-trace").first().getAttribute("d");
  assert.equal(windowTrace.match(/C/g).length, 16);
  await comparison.selectOption("common-ease");
  assert.equal(await attr("step"), "16");
  assert.notEqual(await work.locator(".oc-trace").first().getAttribute("d"), windowTrace);
  await comparison.selectOption("gathering-traces");
  assert.equal((await work.locator(".oc-trace").first().getAttribute("d")).match(/L/g).length, 12);
  await work.getByRole("checkbox", { name: "全履歴" }).check();
  assert.equal(await attr("step"), "16");
  assert.equal((await work.locator(".oc-trace").first().getAttribute("d")).match(/L/g).length, 16);
  await checkWorkBackground(work);
  await page.goto(originalURL);
  await work.locator(".oc-plate").waitFor();
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(originalURL);
  await plate.scrollIntoViewIfNeeded();
  await page.waitForFunction(() => document.querySelector("[data-oc-play]").getAttribute("aria-pressed") === "true");
  assert.equal(await attr("epsilon"), "0.3");
  await stepIs(5);
  assert.equal(await attr("state"), "近似停止");
  assert.deepEqual(await work.locator(".oc-cluster").allTextContents(), ["60人"]);
  await advance.click();
  assert(await work.locator(".oc-future").count() > 0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await reset.click();
}
