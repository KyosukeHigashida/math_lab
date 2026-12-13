import { checkWorkBackground } from "../../tests/work-background.mjs";

export default async function ({ page, work, assert, width, browserName, baseURL }) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await work.waitFor();
  const board = work.locator(".cl-board");
  const step = work.getByRole("button", { name: "一手", exact: true });
  const phase = () => work.getAttribute("data-phase");
  const active = () => work.getAttribute("data-active");
  const initial = () => work.getAttribute("data-origins");
  const round = () => work.getAttribute("data-round");
  const node = id => work.locator(`[data-node="${id}"]`);
  const box = () => board.evaluate(element => {
    const { x, y, width, height } = element.getBoundingClientRect();
    return [x, y, width, height, scrollY];
  });

  assert.equal(await active(), "6");
  assert.equal(await round(), "0");
  assert.equal(await work.locator(".cl-chambers path").count(), 0);
  assert.equal(await work.locator(".cl-small-diamond:visible").count(), 64);
  await checkWorkBackground(work);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await step.scrollIntoViewIfNeeded();
  const before = await box();
  await page.clock.install();
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 100);
  await step.evaluate(button => button.click());
  await page.clock.runFor(120);
  assert.equal(await phase(), "transmission");
  assert.equal(await active(), "6", "transmitted wave has not changed the discrete state");
  assert(await work.locator(".cl-pulse").count() > 0);
  const pulseOnWire = await work.locator('.cl-pulse[visibility="visible"]').first().evaluate(marker => {
    const head = marker.transform.baseVal.getItem(0).matrix;
    const tail = marker.previousElementSibling;
    const length = tail.getTotalLength();
    return [tail.getPointAtLength(0), tail.getPointAtLength(length)]
      .some(point => Math.hypot(point.x - head.e, point.y - head.f) < 0.1);
  });
  assert(pulseOnWire, "the visible pulse and its trace share the same curved route");
  assert.deepEqual(await box(), before);
  await page.clock.runFor(280);
  assert.equal(await phase(), "judgment");
  assert.equal(await active(), "6", "judgment is based on the old set");
  assert.equal(await work.locator(".is-candidate").count(), 5);
  assert.deepEqual(await box(), before);
  await page.clock.runFor(340);
  assert.equal(await phase(), "idle");
  await page.clock.resume();
  assert.equal(await active(), "11");
  assert.equal(await round(), "1");
  assert.deepEqual(await box(), before);

  const focus = node(4);
  await focus.focus();
  const previous = await focus.getAttribute("transform");
  await focus.press("Alt+ArrowDown");
  assert.notEqual(await focus.getAttribute("transform"), previous);
  assert.equal(await active(), "11", "position only");

  await page.emulateMedia({ reducedMotion: "reduce" });
  const countsA = [6, 11];
  for (let i = 1; i < 13; i++) {
    await step.click();
    countsA.push(Number(await active()));
  }
  assert.deepEqual(countsA, [6, 11, 15, 18, 22, 28, 36, 42, 47, 52, 56, 60, 63, 64]);
  assert.equal(await phase(), "stable");
  assert(await step.isDisabled());

  const seeds = work.getByLabel("発端の例");
  const transport = work.getByRole("button", { name: "再生", exact: true });
  assert.equal(await board.locator('[data-onset]').count(), 0);
  assert.match(await work.locator(".cl-bridge-wire").first().getAttribute("d"), /Q/);
  await seeds.selectOption("small");
  assert.equal(await phase(), "idle");
  assert.equal(await active(), "6");
  await page.waitForFunction(() => document.querySelector('.cl-play').getAttribute("aria-pressed") === "true");
  await page.waitForFunction(() => document.querySelector('[data-example="cascading-light"]').dataset.round === "1");
  assert.equal(await active(), "12");
  await page.waitForFunction(() => document.querySelector('[data-example="cascading-light"]').dataset.phase === "stable");
  assert.equal(await active(), "16");
  assert(await work.locator('.cl-bridge-reading[data-count="1/4"] circle').count());
  const advanceToStable = async expected => {
    for (let i = 0; i < 20 && await phase() !== "stable"; i++) await step.click();
    assert.equal(await phase(), "stable");
    assert.equal(await active(), expected);
  };
  await work.getByRole("button", { name: "最初に戻す" }).click();
  await seeds.selectOption("spread");
  assert.equal(await transport.getAttribute("aria-pressed"), "false");
  await work.getByRole("button", { name: "群を結ぶ橋" }).click();
  await advanceToStable("16");

  // Pointer drag keeps the stage in the same mathematical state.
  await node(0).scrollIntoViewIfNeeded();
  const origin = await node(0).evaluate(glyph => {
    const point = new DOMPoint().matrixTransform(glyph.getScreenCTM());
    return { x: point.x, y: point.y };
  });
  const geometry = await node(0).getAttribute("transform");
  await page.mouse.move(origin.x, origin.y);
  await page.mouse.down();
  await page.mouse.move(origin.x + 12, origin.y + 12, { steps: 4 });
  await page.mouse.up();
  assert.notEqual(await node(0).getAttribute("transform"), geometry);
  assert.equal(await active(), "16");

  const edge = work.getByRole("button", { name: "導線を編集" });
  await edge.click();
  await node(0).press("Enter");
  const wireCount = await work.locator(".cl-wire").count();
  await node(16).focus();
  await node(16).press("Enter");
  assert.equal(await work.locator(".cl-wire").count(), wireCount + 1);
  assert.equal(await active(), "6");
  assert.equal(await round(), "0");
  await edge.click();

  const threshold = work.getByRole("slider", { name: "点灯の閾値" });
  await threshold.press("End");
  assert.equal(await threshold.getAttribute("aria-valuetext"), "100%");
  await step.click();
  assert.notEqual(await active(), "64");
  await threshold.press("Home");
  for (let i = 0; i < 25; i++) await threshold.press("ArrowRight");
  assert.equal(await threshold.getAttribute("aria-valuetext"), "30%");

  await work.getByLabel("導線", { exact: true }).selectOption("random");
  assert(await work.getByRole("button", { name: "群を結ぶ橋" }).isDisabled());
  await seeds.selectOption("empty");
  await step.click();
  assert.equal(await phase(), "stable");
  assert.equal(await active(), "0");
  const startingNode = node(4);
  const oldCount = await initial();
  await startingNode.focus();
  await startingNode.press("Enter");
  assert.notEqual(await initial(), oldCount);

  await work.getByLabel("導線", { exact: true }).selectOption("communities");
  await work.getByRole("button", { name: "最初に戻す" }).click();
  await checkWorkBackground(work);
  if (width === 390 && browserName === "chromium") {
    const viewport = page.viewportSize();
    await page.setViewportSize({ ...viewport, width: 320 });
    const touch = await page.context().newCDPSession(page);
    await node(0).scrollIntoViewIfNeeded();
    const center = await node(0).evaluate(glyph => {
      const point = new DOMPoint().matrixTransform(glyph.getScreenCTM());
      return { x: point.x, y: point.y };
    });
    await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [center] });
    await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await touch.detach();
    assert.equal(await initial(), "5");
    await page.setViewportSize(viewport);
    await work.getByLabel("発端の例").selectOption("spread");
  }

  const compare = await page.context().browser().newPage({ viewport: page.viewportSize(), reducedMotion: "reduce" });
  try {
    await compare.goto(baseURL + "works/cascading-light/compare/");
    const root = compare.locator("[data-example][data-ready=true]");
    await root.waitFor();
    await root.getByRole("button", { name: "一手", exact: true }).click();
    const artBefore = await root.getAttribute("data-artwork");
    const positionBefore = await root.locator('[data-node="0"]').getAttribute("transform");
    const countBefore = await root.getAttribute("data-active");
    const ownPoint = root.locator('[data-node="4"]');
    await ownPoint.press("Alt+ArrowDown");
    const placed = await ownPoint.getAttribute("transform");
    const color = (selector) => root.locator(".is-active "+selector).first().evaluate(element => getComputedStyle(element).fill);
    const colorBefore = await color(".cl-small-diamond");
    const select = compare.locator("[data-art-comparison] select");
    const positions = () => root.locator(".cl-node").evaluateAll(nodes => nodes.map(node => node.getAttribute("transform")));
    const positionsBefore = await positions();
    const wires = root.locator(".cl-wire");
    const conductors = await wires.count();
    assert.equal(artBefore, "mineral-circuit");
    await select.selectOption("mineral-filaments");
    assert.notDeepEqual(await positions(), positionsBefore);
    assert.equal(await wires.count(), conductors);
    assert.equal(await root.locator(".cl-wire[data-underpass]").count(), 0);
    assert.equal(await root.getAttribute("data-round"), "1");
    assert.equal(await root.getAttribute("data-active"), countBefore);
    const filaments = await positions();
    await select.selectOption("mineral-asymmetry");
    assert.deepEqual(await positions(), filaments);
    await select.selectOption("mineral-inversion");
    assert.equal(await root.getAttribute("data-artwork"), "mineral-inversion");
    assert.notEqual(await color(".cl-face"), colorBefore);
    assert.equal(await root.getAttribute("data-round"), "1");
    assert.equal(await root.getAttribute("data-active"), countBefore);
    assert.notEqual(await root.locator('[data-node="0"]').getAttribute("transform"), positionBefore);
    assert.equal(await ownPoint.getAttribute("transform"), placed);
    await compare.getByRole("button", { name: "公開版に戻す" }).click();
    assert.equal(await root.locator('[data-node="0"]').getAttribute("transform"), positionBefore);
    assert.equal(await root.getAttribute("data-active"), countBefore);
    await root.getByLabel("導線", { exact: true }).selectOption("random");
    const underpass = root.locator(".cl-wire[data-underpass]").first();
    assert.match(await underpass.getAttribute("d"), /M.*M/);
  } finally {
    await compare.close();
  }
}
