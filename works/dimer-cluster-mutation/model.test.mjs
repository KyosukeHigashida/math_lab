import assert from 'node:assert/strict';
import test from 'node:test';
import { experiment, matchings, one, plus, presets, rational, times, zero } from './model.js';

function complementaryRingEdge(mask) {
  const complement = mask ^ 15;
  for (let i = 0; i < 4; i++) {
    if (complement === ((1 << i) | (1 << ((i + 1) % 4)))) return i;
  }
  return -1;
}

test('all 16 signatures match the hand-calculated boundary table and exact factor', () => {
  for (const weights of [...presets, [2, 3, 7, 11], [53, 31, 37, 11]]) {
    const { delta, signatures } = experiment(weights);
    assert.equal(delta, BigInt(weights[0] * weights[2] + weights[1] * weights[3]));
    signatures.forEach(({ oldSum, newSum }, mask) => {
      const complementaryEdge = complementaryRingEdge(mask);
      const expected = mask === 0 ? rational(delta) : mask === 15 ? one
        : complementaryEdge < 0 ? zero : rational(BigInt(weights[complementaryEdge]));
      assert.deepEqual(oldSum, expected, `old mask ${mask}`);
      assert.deepEqual(times(newSum, rational(delta)), expected, `new mask ${mask}`);
    });
  }
});

test('matchings cover each available terminal and interior vertex exactly once', () => {
  const { before, after, signatures } = experiment(presets[0]);
  for (const [mask, signature] of signatures.entries()) {
    for (const [graph, solutions] of [[before, signature.before], [after, signature.after]]) {
      for (const solution of solutions) {
        const seen = new Set();
        let weight = one;
        for (const id of solution.edges) {
          const { u, v, weight: edgeWeight } = graph.edges.find(edge => edge.id === id);
          assert(!seen.has(u) && !seen.has(v));
          seen.add(u);
          seen.add(v);
          weight = times(weight, edgeWeight);
        }
        assert.deepEqual([...seen].sort(), Array.from({ length: graph.size }, (_, v) => v).filter(v => !(mask & (1 << v))));
        assert.deepEqual(solution.weight, weight);
      }
    }
  }
});

test('the partition-function factor extends to a weighted exterior with shared terminals', () => {
  const { before, after, delta } = experiment(presets[0]);
  function surround(local) {
    const edge = (id, u, v, weight) => ({ id, u, v, weight: rational(BigInt(weight)) });
    const size = local.size;
    return { size: size + 4, edges: [...local.edges,
      ...Array.from({ length: 4 }, (_, i) => edge(`border-${i}`, i, size + i, i + 1)),
      ...Array.from({ length: 4 }, (_, i) => edge(`perimeter-${i}`, size + i, size + (i + 1) % 4, i + 6)),
    ] };
  }
  const total = side => matchings(surround(side), 0).reduce((sum, item) => plus(sum, item.weight), zero);
  assert.deepEqual(total(before), times(rational(delta), total(after)));
  assert.throws(() => experiment([1, 2, 0, 3]), RangeError);
});
