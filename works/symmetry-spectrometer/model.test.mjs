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
  projectedBrush,
  brushCoverage,
  projectDelta,
  addDelta,
  recompose,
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

test('25×25 generic orbit activates A2 and supports sparse projected brush edits', () => {
  const basis = Array(625).fill(0);
  basis[4 * 25 + 7] = 1;
  const parts = decompose(basis);
  close(sum(Object.values(parts)), basis);
  assert.equal(parts.A2.filter(value => value !== 0).length, 8);
  const transformed = editComponent(parts, 'A2', 4 * 25 + 7, .55);
  for (const t of types) {
    close(project(transformed[t], t), transformed[t]);
    if (t !== 'A2') assert.equal(transformed[t], parts[t]);
  }
  for (const t of types) for (const g of group) {
    close(act(parts[t], g), project(act(basis, g), t));
  }
});


test('recomposition weights change only the observation, independently in each projected layer', () => {
  const v = Array.from({ length: 625 }, (_, i) => i % 11 === 1 ? .7 : 0);
  const parts = decompose(v);
  close(recompose(parts, {}), v);
  for (const type of types) {
    const mixed = recompose(parts, { [type]: 1.8 });
    for (const other of types) {
      close(project(mixed, other), parts[other].map(value => other === type ? value * 1.8 : value));
    }
  }
  const none = recompose(parts, Object.fromEntries(types.map(type => [type, 0])));
  assert.deepEqual(none, Array(625).fill(0));
  close(recompose(parts, {}), v);
});


test('sparse brush agrees with every full 25×25 projection, including stabilizer cancellation', () => {
  const n = 25, size = n*n;
  for (const index of [0, 1, 8*n+8, 12*n+12, 2*n+5, 12*n+22]) {
    const basis = Array(size).fill(0);
    basis[index] = 1;
    for (const type of types) {
      const sparse = projectedBrush(size, type, index);
      assert(sparse.size <= 8);
      close(project(basis, type), basis.map((_, i) => sparse.get(i) ?? 0));
    }
  }
});


test('long strokes cover every sample on their centerline; batched edits match full projections at 65×65', () => {
  const n = 65, length = n*n;
  const samples = brushCoverage(n, [3.5, 8.5], [56.5, 8.5], 4);
  for (let x=3;x<=56;x++) assert.equal(samples.get(8*n+x), 1);
  assert.equal(samples.get(2*n+30), undefined);
  const samplesReversed = brushCoverage(n, [56.5,8.5], [3.5,8.5], 4);
  for (const [i, weight] of samples) assert(Math.abs(weight-samplesReversed.get(i)) < 1e-12);
  const zero = Array(length).fill(0), v=addDelta(zero,samples);
  for (const type of types) close(addDelta(zero, projectDelta(length,type,samples)), project(v,type));
  const part = project(v,'A2');
  const remove = new Map([...samples].map(([i, weight]) => [i, -part[i]*weight]));
  const erased=addDelta(part,projectDelta(length,'A2',remove));
  close(project(erased,'A2'), erased);
  assert(dot(erased,erased) < dot(part,part));
});
