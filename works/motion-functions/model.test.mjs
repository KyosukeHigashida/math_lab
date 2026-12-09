import assert from "node:assert/strict";
import test from "node:test";
import { initialTrack, segmentVelocities, positionAt, changeVelocity } from "./model.js";
import { motions, sample } from "./model.js";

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

test("運動の初期位置・停止・帰還と描画サンプリング", () => {
  for (const m of motions) {
    assert.equal(m.value(0), 0);
    assert.equal(sample(m).length, 81);
    assert(sample(m).every(([t, x]) => t >= 0 && t <= 1 && x >= 0 && x <= 1));
  }
  assert.equal(motions[2].value(0.5), 1);
  assert.equal(motions[2].value(0.8), 1);
  assert.equal(motions[3].value(1), 0);
  assert.equal(motions[3].value(0.5), 1);
});
