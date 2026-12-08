import test from "node:test";
import assert from "node:assert/strict";
import { initial, analyze, enumerate, turn, defects } from "./model.js";
test("all simple graphs on four vertices, all ternary transitions: cycle criterion equals exhaustive assignments", () => {
  const pairs = [
    [0, 1],
    [0, 2],
    [0, 3],
    [1, 2],
    [1, 3],
    [2, 3],
  ];
  for (let mask = 0; mask < 64; mask++) {
    const pairsOn = pairs.filter((_, i) => (mask >> i) & 1);
    for (let k = 0; k < 3 ** pairsOn.length; k++) {
      let z = k;
      const e = pairsOn.map(([u, v]) => {
        const t = z % 3;
        z = Math.floor(z / 3);
        return [u, v, t];
      });
      assert.equal(analyze(4, e).solutions, enumerate(4, e));
    }
  }
});
test("gauge preserves every defect and cycle sum, but ordinary turns need not", () => {
  for (const name of ["tree", "triangle", "double", "disconnected"]) {
    const s = initial(name),
      a = analyze(s.n, s.edges);
    for (let v = 0; v < s.n; v++) {
      const t = turn(s, v, true);
      assert.deepEqual(defects(s), defects(t));
      assert.deepEqual(
        analyze(t.n, t.edges).cycles.map((c) => c.sum),
        a.cycles.map((c) => c.sum),
      );
      assert.equal(analyze(t.n, t.edges).solutions, a.solutions);
    }
  }
  const s = initial("triangle");
  assert.equal(analyze(s.n, s.edges).solutions, 3);
  s.edges[2][2] = 0;
  assert.equal(analyze(s.n, s.edges).solutions, 0);
  assert.equal(analyze(4, []).solutions, 81);
});

test('なぞった閉路は向きを反転すると逆元、座標変更で合計不変', async () => {
  const { trace } = await import('./model.js');
  const state = initial('triangle');
  state.edges[2][2] = 0;
  const forward = trace(state.edges, [0, 1, 2, 0]);
  const reverse = trace(state.edges, [0, 2, 1, 0]);
  assert.equal(forward.closed, true);
  assert.equal(forward.total, 2);
  assert.equal(reverse.total, 1);
  assert.equal(trace(turn(state, 1, true).edges, [0, 1, 2, 0]).total, forward.total);
  assert.equal(trace([[0, 1, 2]], [0, 2]), null);
});

test('木を順に合わせた後、閉じる縫い目と非零の閉路和が対応する', () => {
  const state = initial('double');
  const answer = analyze(state.n, state.edges);
  const assigned = new Set();
  for (const { vertex, edge } of answer.assignments) {
    if (edge !== null) {
      const [from, to, shift] = state.edges[edge];
      assert(assigned.has(from) || assigned.has(to));
      assert.equal((answer.values[to] - answer.values[from] - shift + 6) % 3, 0);
    }
    assigned.add(vertex);
  }
  assert.equal(assigned.size, state.n);
  const leftover = defects({ ...state, x: answer.values });
  assert.equal(leftover.filter(Boolean).length, answer.cycles.filter(cycle => cycle.sum !== 0).length);
  for (const cycle of answer.cycles) assert.equal(leftover[cycle.chord], cycle.sum !== 0);
});
