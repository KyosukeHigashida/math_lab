import test from "node:test";
import assert from "node:assert/strict";
import { BRIDGE_RESISTANCE, INITIAL_RESISTANCE, SETTINGS, SUPPLY, solveBridge } from "./model.js";

const near = (a, b) => assert(Math.abs(a - b) < 1e-10, `${a} should equal ${b}`);

test("a single resistance change gives positive, exactly zero, then negative bridge current", () => {
  const initial = solveBridge(INITIAL_RESISTANCE, true);
  const balanced = solveBridge([2, 3, 4, 6], true);
  const reversed = solveBridge([2, 3, 4, 7], true);
  assert(initial.current[4] > 0);
  assert(reversed.current[4] < 0);
  assert.equal(balanced.current[4], 0);
  assert.equal(balanced.left, balanced.right);
  assert(balanced.current.slice(0, 4).every(current => current > 0));
});

test("an open bridge leaves two independent dividers even when the voltages differ", () => {
  const open = solveBridge(INITIAL_RESISTANCE, false);
  assert.equal(open.current[4], 0);
  assert.equal(open.left, 6);
  near(open.right, 50 / 9);
  assert.notEqual(open.left, open.right);
});

test("all selectable networks obey nodal conservation, Ohm's law and power balance", () => {
  for (const a of SETTINGS) for (const b of SETTINGS) for (const c of SETTINGS) for (const d of SETTINGS) {
    const resistance = [a, b, c, d];
    const { left, right, current } = solveBridge(resistance, true);
    const [inLeft, outLeft, inRight, outRight, across] = current;
    near(inLeft - outLeft, across);
    near(outRight - inRight, across);
    near(left - right, across * BRIDGE_RESISTANCE);
    assert.equal(Math.sign(across), Math.sign(b * c - a * d));
    assert(left > 0 && left < SUPPLY && right > 0 && right < SUPPLY);
    const dissipated = current.reduce((sum, value, index) =>
      sum + value ** 2 * (resistance[index] ?? BRIDGE_RESISTANCE), 0);
    near(dissipated, SUPPLY * (inLeft + inRight));
  }
});
