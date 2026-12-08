import assert from "node:assert/strict";
import test from "node:test";
import { initialTrack, segmentVelocities, positionAt, changeVelocity } from "./model.js";

test('editing one velocity translates the suffix and leaves other segment velocities unchanged', () => {
  const source = initialTrack();
  const result = changeVelocity(source, 1, -1);
  assert.deepEqual(result.slice(0, 2), source.slice(0, 2));
  const before = segmentVelocities(source);
  const after = segmentVelocities(result);
  assert(Math.abs(after[1] + 1) < 1e-12);
  for (const i of [0, 2, 3]) assert(Math.abs(before[i] - after[i]) < 1e-12);
  assert(Math.abs(positionAt(result, 0.375) - 0.145) < 1e-12);
});

test('translation stops at either spatial boundary and interpolation meets all knots', () => {
  for (const target of [-20, 20]) {
    const result = changeVelocity(initialTrack(), 0, target);
    assert(result.every(x => x >= -1 - 1e-12 && x <= 1 + 1e-12));
    assert.equal(result[0], 0);
    result.forEach((x, i) => assert(Math.abs(positionAt(result, i / 4) - x) < 1e-12));
  }
});
