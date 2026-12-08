import test from "node:test";
import assert from "node:assert/strict";
import {
  examples,
  tokens,
  planInfo,
  optimum,
  dual,
  certificate,
  distance,
  massAtPositions,
  transportFrame,
} from "./model.js";
const close = (a, b) => assert(Math.abs(a - b) < 1e-8);
function brute(state) {
  const src = tokens(state.supply),
    dst = tokens(state.demand);
  let best = Infinity;
  function visit(remaining, i, cost) {
    if (!remaining.length) {
      best = Math.min(best, cost);
      return;
    }
    remaining.forEach((j, k) =>
      visit(
        remaining.filter((_, l) => l !== k),
        i + 1,
        cost + distance(state.points[src[i]], state.points[j]),
      ),
    );
  }
  visit(dst, 0, 0);
  return best;
}
test("specified greedy trap, normalization and marginal constraints", () => {
  const s = examples.greedy;
  close(planInfo(s, [3, 2]).cost, 6);
  close(planInfo(s, [3, 2]).normalized, 3);
  close(optimum(s).cost, 4);
  close(optimum(s).normalized, 2);
  assert(!planInfo(s, [2, 2]).valid);
  assert(!planInfo(s, [2, null]).complete);
  assert(planInfo(s, [2, 3]).complete);
});
test("DP optimum equals independent exhaustive search; Lipschitz certificate equals primal", () => {
  for (let k = 0; k < 80; k++) {
    const s = structuredClone(examples.garden);
    s.points = s.points.map(([x, y], i) => [
      x + Math.sin(k * 1.7 + i) * 0.7,
      y + Math.cos(k * 0.8 + i) * 0.7,
    ]);
    const o = optimum(s),
      f = certificate(s, o.assignment),
      d = dual(s, f);
    close(o.cost, brute(s));
    assert(planInfo(s, o.assignment).complete);
    assert(d.feasible);
    close(d.value, o.normalized);
    for (let scale = 0; scale <= 1; scale += 0.2) {
      const l = dual(
        s,
        f.map((x) => x * scale),
      );
      assert(l.feasible);
      assert(l.value <= o.normalized + 1e-8);
    }
  }
});

test("two complete plans retain unit mass and interpolate positions at a shared time", () => {
  const state = examples.greedy;
  assert.deepEqual(transportFrame(state, [3, 2], .5), { points: [[2.5, 2],[3.5, 2]], cost: 1.5 });
  assert.deepEqual(transportFrame(state, [2, 3], .5), { points: [[1.5, 2],[4.5, 2]], cost: 1 });
  assert.throws(() => transportFrame(state, [null, 2], .5), /complete/);
});

test("coincident parcels form a single atom without losing their mass or identities", () => {
  const state = examples.garden, assignment = [3, 4, 4, 5];
  for (const fraction of [0, .25, .5, .75, 1]) {
    const {points} = transportFrame(state, assignment, fraction);
    const atoms = massAtPositions(points);
    assert.deepEqual(atoms.flatMap(atom => atom.indices).sort(), [0, 1, 2, 3]);
    assert.equal(atoms.length, fraction === 0 || fraction === 1 ? 3 : 4);
  }
});
