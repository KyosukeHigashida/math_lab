import { checkWorkBackground } from "../../tests/work-background.mjs";
import { EMPTY, initialTown, SIZE } from "./model.js";

export default async function ({ page, work, assert }) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await work.waitFor();
  const state = name => work.getAttribute("data-" + name);
  const board = work.locator(".eb-map");
  const button = name => work.getByRole("button", { name, exact: true });
  const range = work.getByRole("slider", { name: /満足の閾値/ });
  const layout = work.getByRole("combobox", { name: /初期配置/ });
  const waitFor = (attribute, value) => page.waitForFunction(([attr, expected]) =>
    document.querySelector('[data-example="emerging-boundaries"]').getAttribute('data-' + attr) === expected, [attribute, value]);
  const initial = initialTown().board;

  assert(await work.locator(".eb-streets").isHidden());
  assert(await work.locator(".eb-vacancies").isHidden());
  assert.equal(await work.locator(".eb-map").getAttribute("data-reading"), "false");
  assert(await work.locator(".eb-unsatisfied").isHidden());
  const unhappy = work.getByRole("checkbox", { name: "不満足を表示" });
  await unhappy.check();
  assert(await work.locator(".eb-unsatisfied").isVisible());
  await unhappy.uncheck();

  const geometry = () => work.evaluate(root => {
    const rect = element => {
      const { left, top, width, height } = element.getBoundingClientRect();
      return [left, top, width, height];
    };
    return [
      rect(root), rect(root.querySelector(".eb-map")), rect(root.querySelector(".eb-toolbar")),
      rect(root.querySelector(".eb-observation")), rect(document.querySelector(".work-interpretation")),
    ];
  });

  const point = index => board.locator("svg").evaluate((svg, id) => {
    const p = new DOMPoint((id % 24 + .5) * 24, (Math.floor(id / 24) + .5) * 24).matrixTransform(svg.getScreenCTM());
    return [p.x, p.y];
  }, index);

  assert.equal(await state("moves"), "0");
  assert.equal(await work.locator(".eb-same").textContent(), "51.0%");
  await checkWorkBackground(work);

  await board.scrollIntoViewIfNeeded();
  const from = initial.findIndex((value, index) => value && index > SIZE * 7);
  const to = initial.findIndex((value, index) => value === EMPTY && index > SIZE * 10);
  await page.mouse.click(...await point(from));
  assert.equal(await work.locator(".eb-map").getAttribute("data-reading"), "true");
  assert((await work.locator(".eb-neighbor-lights path[d]:not([d=''])").count()) >= 2);
  await page.mouse.move(...await point(from));
  await page.mouse.down();
  await page.mouse.move(...await point(to), { steps: 7 });
  assert.equal(await state("moves"), "0", "drag display never mutates the model before release");
  assert.equal(await state("phase"), "dragging");
  assert(await work.locator(".eb-transit-slit").getAttribute("d"), "the grabbed light follows the pointer");
  await page.mouse.up();
  await waitFor("moves", "1");

  await button("初期配置へ").click();
  await board.focus();
  await board.press("ArrowRight");
  assert.match(await work.locator(".eb-address").textContent(), /^\d+行・14列$/);
  await layout.selectOption("divided");
  assert(Number.parseFloat(await work.locator(".eb-same").textContent()) > 85);
  await layout.selectOption("mixed");
  assert.equal(await work.locator(".eb-same").textContent(), "51.0%");

  await range.focus();
  await range.press("Home");
  assert.equal(await state("status"), "satisfied");
  await button("一手").evaluate(element => element.click()); // aria-disabled keeps focus while JS ignores requests.
  assert.equal(await state("moves"), "0");
  await range.evaluate(input => { input.value = "40"; input.dispatchEvent(new Event("input")); });
  assert.equal(await state("status"), "ready");

  await page.emulateMedia({ reducedMotion: "no-preference" });
  await button("一手").scrollIntoViewIfNeeded();
  const before = await geometry();
  await button("一手").click();
  await waitFor("phase", "origin");
  assert.match(await work.locator(".eb-judgment").textContent(), /×/);
  assert.equal(await work.locator(".eb-map").getAttribute("data-reading"), "true");
  assert(await work.locator(".eb-same-narrow").getAttribute("d"));
  assert.equal(await work.locator(".eb-judgment").evaluate(el => getComputedStyle(el).opacity), "0");
  await waitFor("phase", "destination");
  assert.match(await work.locator(".eb-judgment").textContent(), /✓/);
  await waitFor("phase", "moving");
  await page.waitForFunction(() => document.querySelector(".eb-transit").getAttribute("d")?.length > 0);
  assert.equal(await state("moves"), "0");
  assert.deepEqual(await geometry(), before);
  await waitFor("moves", "1");
  assert.equal(await state("phase"), "settled");
  assert.equal(await work.locator(".eb-trace").getAttribute("d"), "");
  assert.deepEqual(await geometry(), before);
  await button("数値").press("Enter");
  assert.equal(await work.locator(".eb-readings").evaluate(el => getComputedStyle(el).opacity), "1");
  assert.deepEqual(await geometry(), before);
  await button("数値").press("Enter");
  await checkWorkBackground(work);

  await button("再生・停止").click();
  await waitFor("moves", "2");
  await button("再生・停止").click();
  assert.equal(await button("再生・停止").getAttribute("aria-pressed"), "false");
  await waitFor("phase", "settled");

  await page.emulateMedia({ reducedMotion: "reduce" });
  await button("初期配置へ").click();
  await button("一手").evaluate(element => {
    for (let index = 0; index < 174; index++) element.click();
  });
  assert.equal(await state("moves"), "174");
  assert.equal(await state("status"), "satisfied");
  assert.equal(await work.locator(".eb-same").textContent(), "85.0%");
  assert.equal(await work.locator(".eb-satisfaction").textContent(), "100.0%");
  const field = work.locator(".eb-city-now .eb-slit-narrow");
  const terminal = await field.getAttribute("d");
  await button("初期を見る").click();
  assert.equal(await state("comparing"), "true");
  assert.notEqual(await work.locator(".eb-city-initial .eb-slit-narrow").getAttribute("d"), terminal);
  assert.equal(await field.getAttribute("d"), terminal);
  assert.equal(await work.locator(".eb-moves").textContent(), "0");
  assert.notEqual(await work.locator(".eb-same").textContent(), "85.0%");
  await button("現在を見る").press("Enter");
  assert.equal(await work.locator(".eb-same").textContent(), "85.0%");
  assert.equal(await state("comparing"), "false");
  assert.equal(await state("moves"), "174");
  assert.equal(await field.getAttribute("d"), terminal);
  await checkWorkBackground(work);
  const originalURL = page.url();
  await page.goto(new URL("./compare/", originalURL).href);
  await work.locator(".eb-step").waitFor();
  await button("一手").click();
  const observed = await work.locator(".eb-same").textContent();
  const selector = page.locator("[data-art-comparison] select");
  const originalField = await work.locator(".eb-city-now .eb-slit-narrow").getAttribute("d");
  const samples = await selector.evaluate(async select => {
    const root = document.querySelector('[data-example="emerging-boundaries"]');
    const mark = root.querySelector(".eb-slit-narrow");
    const svg = root.querySelector("svg");
    const readings = root.querySelector(".eb-readings");
    const results = [];
    for (const variant of ["lit-facade", "thread-facade", "louver-facade", "color-field-facade"]) {
      select.value = variant;
      select.dispatchEvent(new Event("change"));
      await Promise.resolve();
      const { width, height } = svg.getBoundingClientRect();
      results.push({
        path: mark.getAttribute("d"),
        bounds: [width, height, svg.getAttribute("viewBox")],
        state: [root.dataset.moves, root.dataset.status, readings.textContent],
      });
    }
    return results;
  });
  assert.equal(new Set(samples.map(sample => sample.path)).size, 4);
  for (const sample of samples) {
    assert.deepEqual(sample.state, samples[0].state);
    assert.deepEqual(sample.bounds, samples[0].bounds);
  }
  assert.equal(samples.at(-1).path, originalField);
  await selector.selectOption("chromatic-tension");
  assert(await work.locator(".eb-streets").isVisible());
  assert.equal(await state("moves"), "1");
  assert.equal(await work.locator(".eb-same").textContent(), observed);
  await page.getByRole("button", { name: "公開版に戻す" }).click();
  assert(await work.locator(".eb-streets").isHidden());
  assert.equal(await state("moves"), "1");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(originalURL);
  await board.scrollIntoViewIfNeeded();
  await waitFor("phase", "origin");
  assert.equal(await state("intro"), "true");
  await range.press("ArrowRight");
  assert.equal(await button("再生・停止").getAttribute("aria-pressed"), "false");
  assert.equal(await state("intro"), "false");
  assert.equal(await state("moves"), "0");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await button("初期配置へ").click();
}
