import test from 'node:test';
import assert from 'node:assert/strict';
import { limit, initial, combine } from './model.js';

test('equal initial units give the exact Fibonacci list to the stated limit', () => {
  let state = initial();
  while (state.history.length < limit) {
    const next = combine(state);
    assert.equal(next.pair[0], state.pair[1]);
    assert.equal(next.pair[1], state.pair[0] + state.pair[1]);
    assert.deepEqual(next.history.slice(0,-1),state.history);
    state = next;
  }
  assert.deepEqual(state.history,[1,1,2,3,5,8,13,21]);
  assert.equal(combine(state),null);
  assert.deepEqual(initial().pair,[1,1]);
});
