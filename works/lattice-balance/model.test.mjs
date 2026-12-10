import test from "node:test";
import assert from "node:assert/strict";
import { BASE, LIMITS, START, measureTriangle, snapApex } from "./model.js";

const counts = apex => {
  const { area, interior, boundary } = measureTriangle(apex);
  return [area, interior, boundary];
};

test("one horizontal move exchanges lattice points at constant area", () => {
  assert.deepEqual(counts(START), [12, 7, 12]);
  assert.deepEqual(counts({ x: 5, y: 4 }), [12, 9, 8]);
  assert.deepEqual(counts({ x: 6, y: 4 }), [12, 7, 12]);
  assert.equal(counts({ x: 5, y: 5 })[0], 15);
});

test("independent edge gcd and Pick's theorem match all 45 playable states", () => {
  const gcd = (a, b) => b === 0 ? a : gcd(b, a % b);
  const [left, right] = BASE;
  for (let x = LIMITS.left; x <= LIMITS.right; x++) {
    for (let y = LIMITS.bottom; y <= LIMITS.top; y++) {
      const [area, interior, boundary] = counts({ x, y });
      assert.equal(boundary, right.x - left.x + gcd(Math.abs(x - left.x), y) + gcd(Math.abs(x - right.x), y));
      assert.equal(area, interior + boundary / 2 - 1);
    }
  }
});

test("snapping cannot create a degenerate triangle", () => {
  assert.deepEqual(snapApex(4.7, 3.1), { x: 5, y: 3 });
  assert.deepEqual(snapApex(-10, -1), { x: 1, y: 1 });
  assert.deepEqual(snapApex(22, 18), { x: 9, y: 5 });
});
