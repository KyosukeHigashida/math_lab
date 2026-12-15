import { observePlayback, checkPlayback } from "../../tests/playback-observation.mjs";
import { moves, key, shortestDistance } from "./model.js";

export default async function ({ page, work, width, browserName, assert }) {
  const select = work.locator("[data-count]"), play = work.locator("[data-play]");
  const reset = work.locator("[data-reset]"), graph = work.locator(".hanoi-graph");
  const state = () => work.getAttribute("data-state");
  const at = id => work.locator(`[data-node="${id}"]`);
  const peg = id => work.locator(`[data-peg="${id}"]`);
  const disk = id => work.locator(`[data-disk="${id}"]`);
  const trail = work.locator("[data-trail]");
  const marker = work.locator("[data-marker]");
  await work.locator("[data-speed]").selectOption("2");
  for (let n = 1; n <= 5; n++) {
    await reset.click();
    await select.selectOption(String(n));
    const target = "2".repeat(n), start = "0".repeat(n);
    assert.equal(await state(), start);
    assert.equal(await work.locator("[data-node]").count(), 3 ** n);
    assert.equal(await work.locator("[data-edge]").count(), (3 ** (n + 1) - 3) / 2);
    const [left, top, right] = await Promise.all(["0", "1", "2"].map(label => at(label.repeat(n)).getAttribute("transform")));
    const [l, m, r] = [left, top, right].map(transform => transform.slice(10, -1).split(" ").map(Number));
    assert(l[0] < m[0] && m[0] < r[0] && m[1] < l[1]);
    assert(Math.abs(l[1] - r[1]) < 1e-8);
    await disk(0).press("Enter");
    await peg(1).press("Enter");
    const from = await state();
    assert.equal(from, "1" + start.slice(1));
    await play.click();
    await work.locator(`[data-node="${target}"][data-current="true"]`).waitFor();
    assert.equal(await state(), target);
    const total = shortestDistance([...from].map(Number), [...target].map(Number));
    assert.equal(+await work.getAttribute("data-moves"), total + 1);
    assert.equal((await trail.getAttribute("points")).split(" ").length, total + 1);
  }
  await reset.click();
  await select.selectOption("3");
  await work.locator("details summary").click();
  await work.locator("[data-mini-toggle]").check();
  assert.equal(await work.locator(".hanoi-mini").count(), 27);
  await select.selectOption("5");
  assert.equal(await work.locator(".hanoi-mini").count(), 1);
  await at("22222").focus();
  assert.equal(await work.locator(".hanoi-mini").count(), 2);
  await work.locator("[data-mini-toggle]").uncheck();
  assert.equal(await work.locator(".hanoi-mini").count(), 0);
  await work.locator("details summary").click();

  await select.selectOption("3");
  // A touch-generated click with detail 0 must not undo the pointer selection.
  // A non-pointer click (assistive activation) must still place the disk.
  await peg(0).click({ position: { x: 8, y: 12 } });
  await peg(0).evaluate(el => el.dispatchEvent(new PointerEvent("click", {
    bubbles: true, pointerType: "touch", detail: 0,
  })));
  assert.equal(await work.locator(".candidate").count(), 2);
  await peg(2).dispatchEvent("click", { detail: 0 });
  assert.equal(await state(), "200");
  await reset.click();

  // Pick up from empty space well outside the disk, then land on an occupied peg.
  await peg(0).click({ position: { x: 8, y: 12 } });
  assert.equal(await work.locator(".candidate").count(), 2);
  await peg(2).click();
  assert.equal(await state(), "200");
  await peg(2).click({ position: { x: 8, y: 12 } });
  await disk(1).click();
  assert.equal(await state(), "000");
  await reset.click();
  await disk(0).scrollIntoViewIfNeeded();
  const a = await disk(0).boundingBox(), b = await peg(1).boundingBox();
  const start = {x: a.x + a.width / 2, y: a.y + a.height / 2};
  const end = {x: b.x + b.width / 2, y: b.y + b.height / 2};
  if (browserName === "chromium" && width === 390) {
    const input = await page.context().newCDPSession(page);
    try {
      await input.send("Input.dispatchTouchEvent", {type:"touchStart",touchPoints:[start]});
      for (let i = 1; i <= 5; i++) {
        await input.send("Input.dispatchTouchEvent", {type:"touchMove",touchPoints:[{
          x: start.x + (end.x - start.x) * i / 5, y: start.y + (end.y - start.y) * i / 5,
        }]});
      }
      await input.send("Input.dispatchTouchEvent", {type:"touchEnd",touchPoints:[]});
    } finally { await input.detach(); }
  } else {
    await page.mouse.move(start.x,start.y);
    await page.mouse.down();
    await page.mouse.move(end.x,end.y,{steps:6});
    await page.mouse.up();
  }
  assert.equal(await state(), "100");
  await disk(1).press("Enter");
  await peg(1).press("Enter");
  assert.equal(await state(), "100");
  assert.match(await work.locator("[data-status]").textContent(), /小さい円盤/);
  await at("200").press("Shift+Enter");
  assert.equal(await work.getAttribute("data-goal"), "200");

  await page.emulateMedia({ reducedMotion: "no-preference" });
  await work.locator("[data-speed]").selectOption(".65");
  await play.scrollIntoViewIfNeeded();
  const layout = () => work.evaluate(root => {
    const boxes = [root, ...root.querySelectorAll(".hanoi-board,.hanoi-graph,.hanoi-controls,[data-play],[data-status]")]
      .map(node => { const {x,y,width,height} = node.getBoundingClientRect(); return [x,y,width,height]; });
    return { boxes, scroll: [scrollX, scrollY] };
  });
  const initial = await layout();
  await observePlayback(work, ["[data-play]", "[data-reset]"], [".hanoi-board",".hanoi-graph"]);
  const markerX = () => marker.getAttribute("cx");
  const x = await markerX();
  await play.click();
  assert(moves([1,0,0]).some(next=>key(next)==="200"));
  await page.waitForFunction(x => document.querySelector("[data-marker]").getAttribute("cx") !== x, x);
  await play.click();
  assert.equal(await work.getAttribute("data-playback"), "paused");
  const frozen = await markerX();
  const frozenTrace = await trail.getAttribute("points");
  assert.equal(await state(), "100");
  const g = await graph.getAttribute("viewBox");
  // Advance the browser by several animation frames while paused.
  await page.evaluate(() => new Promise(resolve => {
    let frames = 5;
    const frame = () => --frames ? requestAnimationFrame(frame) : resolve();
    requestAnimationFrame(frame);
  }));
  assert.equal(await markerX(), frozen);
  assert.equal(await trail.getAttribute("points"), frozenTrace);
  assert.deepEqual(await layout(), initial);
  await play.click();
  await work.locator('[data-node="200"][data-current="true"]').waitFor();
  assert.equal(await graph.getAttribute("viewBox"), g);
  assert.equal((await trail.getAttribute("points")).split(" ").length, 2);
  assert.deepEqual(await layout(), initial);
  assert.match(await work.locator("[data-status]").textContent(), /目標に着きました/);

  await reset.click();
  await play.click();
  await reset.click();
  assert.equal(await state(), "000");
  assert.equal(await work.getAttribute("data-transition"), "");
  assert.equal(await trail.getAttribute("points"), "");
  assert.deepEqual(await layout(), initial);
  await checkPlayback(page, assert);

  // Adding a disk embeds the current state in the left copy. Removing it is the inverse.
  await work.locator("[data-speed]").selectOption("2");
  await select.selectOption("4");
  await graph.locator("use").first().waitFor({ state: "attached" });
  assert.equal(await graph.locator("use").count(), 3);
  assert.equal(await graph.locator(".links path").count(), 3);
  assert.equal(await graph.locator("polygon,pattern").count(), 0);
  await at("0000").waitFor();
  await select.selectOption("3");
  await at("000").waitFor();
  assert.equal(await state(), "000");
  await page.emulateMedia({ reducedMotion: "reduce" });
}
