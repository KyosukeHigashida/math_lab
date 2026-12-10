import { checkPlayback, observePlayback } from "../../tests/playback-observation.mjs";
import { checkWorkBackground } from "../../tests/work-background.mjs";

export default async function ({ page, work, assert }) {
  await page.emulateMedia({ reducedMotion: "reduce" });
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
  assert.equal(await attr("preview"), "true");
  assert.equal(await work.locator(".oc-grid,.oc-selected-keyline").count(), 0);
  assert.match(await work.locator(".oc-trace").first().getAttribute("d"), /C/);
  assert.deepEqual(await work.locator(".oc-cluster").allTextContents(), ["60人"]);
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
  const pointBox = await point.boundingBox();
  const x = pointBox.x + pointBox.width / 2;
  const y = pointBox.y + pointBox.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y - 22, { steps: 4 });
  await page.mouse.up();
  assert(Number(await attr("initial-opinion")) > old + .03);
  assert.equal(await attr("step"), "0");
  await reset.click();
  assert.equal(await attr("initial-opinion"), initial);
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
  assert.equal(await attr("step"), "0");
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
  await page.waitForSelector('[data-example="opinion-constellations"][data-phase="reference"]');
  await page.waitForSelector('[data-example="opinion-constellations"][data-phase="movement"]');
  assert.equal(await attr("step"), "0", "drawn interpolation does not mutate the synchronized model");
  assert.equal(await work.locator(".oc-average").count(), 1);
  const endpointError = await plate.evaluate(svg => {
    const path = svg.querySelector(".oc-selected-path");
    const marker = svg.querySelector("circle.oc-selected-end");
    const end = path.getPointAtLength(path.getTotalLength());
    return Math.hypot(end.x - marker.cx.baseVal.value, end.y - marker.cy.baseVal.value);
  });
  assert(endpointError < .01, "the moving marker stays on its curve");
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
}
