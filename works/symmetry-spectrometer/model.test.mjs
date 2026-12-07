import test from "node:test";
import assert from "node:assert/strict";
import {
  group,
  types,
  act,
  project,
  sum,
  decompose,
  dot,
  editComponent,
} from "./model.js";
const close = (v, w) => v.forEach((x, i) => assert(Math.abs(x - w[i]) < 1e-12));
const basis = Array.from({ length: 9 }, (_, j) =>
  Array.from({ length: 9 }, (_, i) => +(i === j)),
);
test("all nine basis vectors: idempotent orthogonal projections summing to identity, commuting with all eight actions", () => {
  for (const v of basis) {
    close(sum(types.map((t) => project(v, t))), v);
    for (const t of types) {
      close(project(project(v, t), t), project(v, t));
      for (const u of types)
        if (t !== u) close(project(project(v, t), u), Array(9).fill(0));
      for (const g of group)
        close(project(act(v, g), t), act(project(v, t), g));
    }
  }
});
test("actual ranks 3,0,1,1,4; component drawing stays in its isotypic space", () => {
  assert.deepEqual(
    types.map((t) => basis.reduce((s, e, i) => s + project(e, t)[i], 0)),
    [3, 0, 1, 1, 4],
  );
  const v = [1, -1, 0.5, 0, 1, 0, 0.25, 0, -1],
    p = decompose(v);
  for (const t of types) {
    const q = editComponent(p, t, 0, 0.25);
    close(project(q[t], t), q[t]);
  }
  for (const t of types)
    for (const u of types)
      if (t !== u) assert(Math.abs(dot(p[t], p[u])) < 1e-12);
});
