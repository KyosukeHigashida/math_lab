import { checkPlayback, observePlayback } from "../../tests/playback-observation.mjs";
import { specimenCatalog, surface } from "./model.js";

export default async function ({ page, work, assert, width, browserName, checkBackground }) {
  const controls = ["[data-radius]", "[data-next]", "[data-reset]", "select", ".lse-slope-hit"];
  const layout = [".lse-plates", ".lse-slope", ".lse-specimen", ".lse-measure", ".lse-controls", ".lse-frequencies"];
  const get = selector => work.locator(selector);
  const hit = get(".lse-slope-hit");
  const read = name => work.getAttribute("data-" + name);
  const currentOutline = get(".lse-specimen .lse-outline");
  const window = get(".lse-window");
  const outline = await currentOutline.getAttribute("points");
  const initialWindow = await window.getAttribute("points");
  const math = get("[data-entropy]");
  const count = get("[data-count]");
  const catalog = specimenCatalog();
  const across = catalog[2][0].specimens;
  const actualTileIds = () => get("[data-tile]").evaluateAll(nodes => nodes.map(node => node.dataset.tile).sort());

  assert.equal(await read("target"), "0.3333,0.3333,0.3333");
  assert.equal(await read("observed"), "2,2,2");
  assert.equal(await math.textContent(), "0.323");
  assert.equal(await count.textContent(), "416");
  assert.equal((await actualTileIds()).length, 27);
  const startingSpecimen = await read("specimen");
  await checkBackground();
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await hit.scrollIntoViewIfNeeded();
  await observePlayback(work, controls, layout);

  const positions = await hit.evaluate(node => {
    const matrix = node.getScreenCTM();
    const point = (x, y) => {
      const screen = new DOMPoint(x, y).matrixTransform(matrix);
      return [screen.x, screen.y];
    };
    return { start: point(160, 160), passing: point(110, 188), vertex: point(42, 219) };
  });
  if (width === 390 && browserName === "chromium") {
    const cdp = await page.context().newCDPSession(page);
    const dispatch = (type, coordinates) => cdp.send("Input.dispatchTouchEvent", {
      type, touchPoints: coordinates ? [{ x: coordinates[0], y: coordinates[1] }] : [],
    });
    try {
      await dispatch("touchStart", positions.start);
      await dispatch("touchMove", positions.passing);
      await page.waitForFunction(() => document.querySelector("[data-example]").dataset.target.split(",")[0] > .48);
      await dispatch("touchMove", positions.vertex);
      await dispatch("touchEnd");
    } finally {
      await cdp.detach();
    }
  } else {
    await page.mouse.move(...positions.start);
    await page.mouse.down();
    await page.mouse.move(...positions.passing, { steps: 6 });
    await page.waitForFunction(() => document.querySelector("[data-example]").dataset.target.split(",")[0] > .48);
    await page.mouse.move(...positions.vertex, { steps: 5 });
    await page.mouse.up();
  }
  assert.equal(await read("observed"), "6,0,0");
  assert.equal(await count.textContent(), "20");
  assert.equal(await math.textContent(), "0.000");
  assert.equal(await currentOutline.getAttribute("points"), outline);

  const showAll = get('[data-radius="3"]');
  await showAll.press("Enter");
  assert.equal(await read("radius"), "3");
  assert.equal(await read("observed"), "18,18,18");
  assert.equal(await count.textContent(), "980");
  assert.equal(await get(".lse-studio").getAttribute("data-separated"), "true");
  assert.equal(await window.getAttribute("points"), outline);
  const inspectionId = Number(await read("specimen"));
  assert.deepEqual(await actualTileIds(), surface(across[inspectionId].heights).map(tile => tile.id).sort());

  // Change specimens at the same measured slope. Some tile elements must
  // persist and the others briefly show the tint of a newly arrived tile.
  const unchanged = await get("[data-tile]").evaluateAll(nodes => {
    document.querySelector("[data-example]").transientTileSnapshot = new Map(nodes.map(node => [node.dataset.tile, node]));
    return nodes.map(node => node.dataset.tile);
  });
  await get(".lse-specimen-hit").click();
  await page.waitForFunction(() => [...document.querySelectorAll("[data-tile]")].some(tile =>
    tile.getAnimations().some(animation => animation.currentTime >= 0 && animation.currentTime < 220)));
  assert.notEqual(await read("specimen"), String(inspectionId));
  assert.equal(await read("observed"), "18,18,18");
  const stillThere = await actualTileIds();
  assert.notDeepEqual(stillThere, unchanged.sort());
  assert.ok(await get("[data-tile]").evaluateAll(nodes => nodes.some(node =>
    node === document.querySelector("[data-example]").transientTileSnapshot.get(node.dataset.tile))));
  await checkBackground();

  for (const name of ["obsidian", "botanical", "mineral"]) {
    const id = await read("specimen");
    await get("select").selectOption(name);
    assert.equal(await get(".lse-studio").getAttribute("data-palette"), name);
    assert.equal(await read("specimen"), id);
    assert.deepEqual(await actualTileIds(), stillThere);
  }
  await hit.press("Home");
  assert.equal(await read("target"), "0.3333,0.3333,0.3333");
  assert.ok(await hit.evaluate(node => node === document.activeElement));
  await get('[data-radius="2"]').press("Space");
  assert.equal(await read("observed"), "8,8,8");
  assert.equal(await count.textContent(), "80");
  await hit.press("Shift+ArrowLeft");
  await hit.press("Shift+ArrowDown");
  assert.notEqual(await read("target"), "0.3333,0.3333,0.3333");
  const observed = await checkPlayback(page, assert);
  assert.deepEqual(observed.labels, [], "fixed controls and labels");

  await page.emulateMedia({ reducedMotion: "reduce" });
  await get("[data-reset]").press("Enter");
  assert.equal(await read("specimen"), startingSpecimen);
  assert.equal(await read("radius"), "1");
  assert.equal(await read("target"), "0.3333,0.3333,0.3333");
  assert.equal(await read("observed"), "2,2,2");
  assert.equal(await window.getAttribute("points"), initialWindow);
  await get("[data-next]").press("Enter");
  assert.notEqual(await read("specimen"), startingSpecimen);
  assert.equal(await read("observed"), "2,2,2");
  assert.equal(await get(".lse-specimen").evaluate(node => node.getAnimations({ subtree: true }).length), 0);
  assert.ok(await get("[data-next]").evaluate(node => node === document.activeElement));
  await checkBackground();
}
