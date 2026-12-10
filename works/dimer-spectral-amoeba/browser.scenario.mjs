import { checkPlayback, observePlayback } from "../../tests/playback-observation.mjs";
import { analyzePoint } from "./model.js";

export default async function ({ page, work, assert, width, browserName, checkBackground }) {
  const get = selector => work.locator(selector);
  const data = name => work.getAttribute("data-" + name);
  const hit = get(".dsa-plot-hit");
  const region = get("[data-region-name]");
  const gap = get("[data-gap]");
  const view = [".dsa-pair", ".dsa-plot", ".dsa-chain", ".dsa-tools", ".dsa-readout", ".dsa-tile-key"];
  const controls = [".dsa-plot-hit", "[data-weight]", "[data-reset]", "select"];
  const awaitWeights = () => page.waitForSelector('[data-example][data-moving="false"]');

  assert.equal(await data("point"), "0.00000,0.00000");
  assert.equal(await data("region"), "liquid");
  assert.equal(await gap.textContent(), "0.000");
  await checkBackground();
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await hit.scrollIntoViewIfNeeded();
  await observePlayback(work, controls, view);
  const controlsPoints = await hit.evaluate(node => {
    const screen = (x, y) => {
      const p = new DOMPoint(160 + 48 * x, 160 - 48 * y).matrixTransform(node.getScreenCTM());
      return [p.x, p.y];
    };
    return { center: screen(0, 0), inside: screen(-.3, -.3), frozen: screen(-2, -2) };
  });
  const waitInside = () => page.waitForFunction(() => {
    const work = document.querySelector("[data-example]");
    return work.dataset.region === "liquid" && Number(work.dataset.point.split(",")[0]) < -.2;
  });
  if (width === 390 && browserName === "chromium") {
    const cdp = await page.context().newCDPSession(page);
    const input = (type, point) => cdp.send("Input.dispatchTouchEvent", {
      type, touchPoints: point ? [{ x: point[0], y: point[1] }] : [],
    });
    try {
      await input("touchStart", controlsPoints.center);
      await input("touchMove", controlsPoints.inside);
      await waitInside();
      await input("touchMove", controlsPoints.frozen);
      await input("touchEnd");
    } finally {
      await cdp.detach();
    }
  } else {
    await page.mouse.move(...controlsPoints.center);
    await page.mouse.down();
    await page.mouse.move(...controlsPoints.inside, { steps: 5 });
    await waitInside();
    await page.mouse.move(...controlsPoints.frozen, { steps: 8 });
    await page.mouse.up();
  }
  assert.equal(await data("region"), "frozen");
  assert.equal(await get(".dsa-studio").getAttribute("data-dominant"), "0");
  assert.equal(await region.textContent(), "凍結相");
  assert.ok(Number(await gap.textContent()) > .7);
  const terminalGap = await get(".dsa-residual").getAttribute("d");
  assert.ok((await get(".dsa-projections").getAttribute("d")).includes("V"));
  const frozenOnPaint = await get('[data-region-shape="0"]').evaluate(node => {
    const probe = document.querySelector(".dsa-probe");
    return node.isPointInFill(new DOMPoint(Number(probe.getAttribute("cx")), Number(probe.getAttribute("cy"))));
  });
  assert.ok(frozenOnPaint);
  await hit.press("Home");
  assert.equal(await data("region"), "liquid");
  assert.equal(await data("point"), "0.00000,0.00000");
  assert.notEqual(await get(".dsa-residual").getAttribute("d"), terminalGap);
  assert.equal(await get(".dsa-projections").getAttribute("d"), "");

  const horizontal = get('[data-weight="horizontal"]');
  const vertical = get('[data-weight="vertical"]');
  const contour = get('[data-contour="2"]');
  const initialContour = await contour.getAttribute("points");
  await horizontal.press("Enter");
  const midway = await page.waitForFunction(() => {
    const root = document.querySelector("[data-example]");
    const [a, b, c] = root.dataset.weights.split(",").map(Number);
    if (root.dataset.moving === "true" && b > .25 && b < .82) {
      return { weights: [a, b, c], point: root.dataset.point, gap: Number(root.dataset.gap), region: root.dataset.region };
    }
    return false;
  });
  const captured = await midway.jsonValue();
  assert.equal(captured.point, "0.00000,0.00000");
  const prediction = analyzePoint([0, 0], captured.weights);
  assert.equal(captured.region, prediction.region);
  assert.ok(Math.abs(captured.gap - prediction.residual) < 2e-5);
  assert.notEqual(await contour.getAttribute("points"), initialContour);
  await checkBackground();

  await awaitWeights();
  assert.equal(await data("region"), "frozen");
  assert.equal(await get(".dsa-studio").getAttribute("data-dominant"), "1");
  assert.equal(await gap.textContent(), "0.167");
  assert.ok(await horizontal.evaluate(node => node === document.activeElement));
  await vertical.press("Space");
  await awaitWeights();
  assert.equal(await get(".dsa-studio").getAttribute("data-dominant"), "2");
  assert.equal(await data("point"), "0.00000,0.00000");

  const saved = await contour.getAttribute("points");
  const state = await data("weights");
  for (const palette of ["obsidian", "botanical", "mineral"]) {
    await get("select").selectOption(palette);
    assert.equal(await data("weights"), state);
    assert.equal(await contour.getAttribute("points"), saved);
    assert.equal(await data("region"), "frozen");
  }
  const stability = await checkPlayback(page, assert);
  assert.deepEqual(stability.labels, [], "controls retain their labels");

  await page.emulateMedia({ reducedMotion: "reduce" });
  await horizontal.press("Enter");
  assert.equal(await data("moving"), "false");
  assert.equal(await get(".dsa-studio").getAttribute("data-dominant"), "1");
  await hit.press("Shift+ArrowLeft");
  await hit.press("Shift+ArrowLeft");
  assert.equal(await data("point"), "-0.96000,0.00000");
  assert.equal(await data("region"), "liquid");
  await get("[data-reset]").press("Enter");
  assert.equal(await data("point"), "0.00000,0.00000");
  assert.equal(await data("weight"), "equal");
  assert.equal(await data("moving"), "false");
  assert.equal(await contour.getAttribute("points"), initialContour);
  await checkBackground();
}
