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

test('different positive seed pairs preserve the rule and never modify the prior state', () => {
  let state = initial(2,3);
  assert.deepEqual(state.history,[2,3]);
  while (state.history.length < limit) state = combine(state);
  assert.deepEqual(state.history,[2,3,5,8,13,21,34,55]);
  let other = initial(5,1);
  while (other.history.length < limit) other = combine(other);
  assert.deepEqual(other.history,[5,1,6,7,13,20,33,53]);
  assert.throws(()=>initial(0,2),RangeError);
  assert.throws(()=>initial(2,6),RangeError);
  assert.throws(()=>initial(2.5,2),RangeError);
  assert.deepEqual(initial().history,[1,1]);
});
