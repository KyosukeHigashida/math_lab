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

  await direction("right");
  assert.equal(await motion.getAttribute("aria-pressed"), "false", "reduced motion starts still");
  await resistance.click();
  await direction("balanced");
  assert(await work.locator(".rb-equilibrium").isVisible());
  assert(await work.locator(".rb-joined").isVisible());
  assert.equal(await left.textContent(), "6.00");
  assert.equal(await left.textContent(), await right.textContent());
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
  const start = await work.locator(".rb-left-level").getAttribute("transform");
  await page.waitForFunction(previous => document.querySelector(".rb-left-level").getAttribute("transform") !== previous, start);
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
}
