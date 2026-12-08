import test from 'node:test';
import assert from 'node:assert/strict';
import { parity, defects, flip, propagate, walk } from './model.js';
const bits = n => Array.from({ length: 6 }, (_, i) => (n >> i) & 1);
test('全64通りの接続 × 全64配置：解の存在、欠陥の偶奇、局所反転', () => {
  for (let e = 0; e < 64; e++) {
    const edges = bits(e); let solutions = 0;
    for (let b = 0; b < 64; b++) {
      const state = { edges, bits: bits(b) }, d = defects(state);
      if (!d.some(Boolean)) solutions++;
      assert.equal(d.filter(Boolean).length % 2, parity(edges));
      for (let i = 0; i < 6; i++) {
        const next = defects(flip(state, i));
        assert.deepEqual(next.map((v,j) => v !== d[j]), Array.from({length:6},(_,j)=>j===i || j===(i+5)%6));
        assert.deepEqual(flip(flip(state, i), i), state);
      }
    }
    assert.equal(solutions, parity(edges) ? 0 : 2);
    const propagated = propagate({ edges, bits: bits(0) });
    assert.deepEqual(defects(propagated), [false,false,false,false,false,Boolean(parity(edges))]);
    assert.equal(walk(edges).at(-1), parity(edges));
  }
});

test("minimumRepair agrees with exhaustive assignments and every suggested move reduces distance", async () => {
  const { minimumRepair, puzzle, flip, defects } = await import("./model.js");
  for (let index = 0; index < 5; index++) {
    let state = puzzle(index);
    let answer = minimumRepair(state);
    const expected = Math.min(...Array.from({length:64}, (_, mask) => {
      const bits = Array.from({length:6}, (_, j) => (mask >> j) & 1);
      return defects({...state, bits}).some(Boolean) ? Infinity : bits.reduce((cost, value, j) => cost + (value !== state.bits[j]), 0);
    }));
    assert.equal(answer.cost, expected);
    while (answer.cost) {
      const prior = answer.cost;
      state = flip(state, answer.next[0]);
      answer = minimumRepair(state);
      assert.equal(answer.cost, prior - 1);
    }
    assert(defects(state).every(value => !value));
  }
});
