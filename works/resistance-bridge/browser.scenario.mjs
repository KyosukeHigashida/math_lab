import { checkPlayback, observePlayback } from "../../tests/playback-observation.mjs";
import { checkWorkBackground } from "../../tests/work-background.mjs";

export default async function ({ page, work, assert }) {
  const diagram = work.locator(".rb-diagram");
  const resistance = work.getByRole("button", { name: /^右下の抵抗/ });
  const bridge = work.getByRole("button", { name: "中央の接続" });
  const motion = work.getByRole("button", { name: "粒を動かす" });
  const reset = work.getByRole("button", { name: "はじめに戻す" });
  const left = work.locator(".rb-value-left output");
  const right = work.locator(".rb-value-right output");
  const direction = async expected => assert.equal(await diagram.getAttribute("data-flow"), expected);
  const difference = plot => work.locator(`.rb-${plot}-plot`).evaluate(group => {
    const y = selector => Number(group.querySelector(selector).getAttribute("transform").slice(12, -1));
    return y(".rb-right-level") - y(".rb-left-level");
  });

  await direction("right");
  assert(await work.locator(".rb-fixed-resistor").isVisible());
  assert(Math.abs(await difference("zoom") - 5 * await difference("absolute")) < 1e-9);
  assert.equal(await motion.getAttribute("aria-pressed"), "false", "reduced motion starts still");
  await resistance.click();
  await direction("balanced");
  assert(await work.locator(".rb-equilibrium").isVisible());
  assert.notEqual(await work.locator(".rb-joined").evaluate(path => getComputedStyle(path).display), "none");
  assert.equal(await left.textContent(), "6.00");
  assert.equal(await left.textContent(), await right.textContent());
  assert.equal(await difference("zoom"), 0);
  await resistance.press("ArrowUp");
  await direction("left");
  await bridge.click();
  await direction("open");
  assert(await work.locator(".rb-broken").first().isVisible());
  assert.notEqual(await left.textContent(), await right.textContent());
  await bridge.press("Enter");
  await direction("left");
  await reset.click();
  await direction("right");

  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.waitForFunction(() => document.querySelector(".rb-motion").getAttribute("aria-pressed") === "true");
  await observePlayback(work, [".rb-tools button", ".rb-resistor", ".rb-switch"],
    [".rb-diagram", ".rb-readout", ".rb-status"], [".rb-status"]);
  await resistance.click();
  await page.waitForSelector('[data-example="resistance-bridge"][data-settled="false"]');
  const start = await work.locator(".rb-absolute-plot .rb-left-level").getAttribute("transform");
  await page.waitForFunction(previous => document.querySelector(".rb-absolute-plot .rb-left-level").getAttribute("transform") !== previous, start);
  await checkWorkBackground(work);
  await resistance.press("ArrowUp");
  await page.waitForSelector('[data-example="resistance-bridge"][data-settled="true"]');
  await direction("left");
  const measured = await checkPlayback(page, assert);
  assert.deepEqual(measured.text, ["中央は左へ"], "rapid changes only announce the final state");
  await motion.click();
  assert.equal(await motion.getAttribute("aria-pressed"), "false");
  assert.equal(await work.locator(".rb-particle:visible").count(), 0);
  await reset.click();
  await direction("right");

  const viewport = page.viewportSize();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ ...viewport, width: 320 });
  for (const [button, nearLeftEdge] of [[resistance, true], [work.getByRole("button", { name: /^左下の抵抗/ }), false]]) {
    await button.scrollIntoViewIfNeeded();
    const box = await button.boundingBox();
    const value = await button.textContent();
    await page.mouse.click(nearLeftEdge ? box.x + 3 : box.x + box.width - 3, box.y + box.height / 2);
    assert.notEqual(await button.textContent(), value);
    assert.equal(await bridge.getAttribute("aria-pressed"), "true");
  }
  await bridge.click();
  const leftUpper = work.getByRole("button", { name: /^左上の抵抗/ });
  for (let index = 0; index < 6; index++) await leftUpper.press("ArrowUp");
  assert(await work.getByText("拡大範囲外").isVisible());
  await reset.click();
  assert(await work.getByText("拡大範囲外").isHidden());
  await page.setViewportSize(viewport);
}
