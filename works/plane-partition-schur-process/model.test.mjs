import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  size, times, specimen, enumerate, cubeAt, slice, particles, isHorizontalStrip,
  schurPower, indexStates, weight, conditional, randomBits, selectWeighted,
} from './model.js';

const states = indexStates();

test('the 3×3×3 box has 980 ideals and diagonal slices recover all cube columns', () => {
  assert.equal(enumerate(2).length, 20);
  assert.equal(states.length, 980);
  assert(states.some(state => String(state.heights) === String(specimen)));
  for (const { heights, shapes } of states) {
    assert.deepEqual(shapes.at(0), [0, 0, 0]);
    assert.deepEqual(shapes.at(-1), [0, 0, 0]);
    const recovered = Array(size ** 2).fill(null);
    for (const [index, time] of times.entries()) {
      for (const [row, height] of shapes[index].entries()) {
        const [i, j] = cubeAt(time, row, 0);
        if (i >= size || j >= size) {
          assert.equal(height, 0);
          continue;
        }
        assert.equal(recovered[i * size + j], null);
        recovered[i * size + j] = height;
      }
    }
    assert.deepEqual(recovered, heights);
  }
  assert.deepEqual(slice(specimen, 0), [3, 2, 1]);
});

test('interlacing strips give the box volume as the Schur weight exponent', () => {
  assert(!isHorizontalStrip([2, 2, 0], [1, 0, 0]));
  assert.equal(schurPower([1, 0, 0], [2, 2, 0], 0), null);
  assert.equal(schurPower([2, 2, 0], [1, 0, 0], 1), null);
  for (const state of states) {
    let exponentTwice = 0;
    for (let index = 1; index < times.length; index++) {
      const exponent = schurPower(state.shapes[index - 1], state.shapes[index], times[index]);
      assert.notEqual(exponent, null);
      exponentTwice += exponent;
      const sites = particles(state.shapes[index]);
      assert(sites.every((site, i) => !i || site < sites[i - 1]));
    }
    assert.equal(exponentTwice, 2 * state.volume);
    assert.equal(weight(state, 2), 2 ** (exponentTwice / 2));
    assert.equal(weight(state, .5) / 2 ** 27, .5 ** (exponentTwice / 2));
    assert.equal(weight(state, 1), 1);
  }
});

test('conditional masses are exact, including q=1 and a frozen prefix', () => {
  const source = states.find(state => state.heights.join() === specimen.join());
  for (const q of [.5, 1, 2]) {
    for (let index = 0; index < times.length - 1; index++) {
      const groups = conditional(states, source.shapes, index, q);
      const expected = new Map();
      for (const state of states) {
        if (String(state.shapes.slice(0, index + 1)) !== String(source.shapes.slice(0, index + 1))) continue;
        const key = state.shapes[index + 1].join(',');
        expected.set(key, (expected.get(key) ?? 0) + weight(state, q));
      }
      assert.deepEqual(new Map(groups.map(group => [group.shape.join(','), group.mass])), expected);
      for (const group of groups) {
        const selected = selectWeighted(group.states, randomBits(42));
        assert.deepEqual(selected.state.shapes.slice(0, index + 1), source.shapes.slice(0, index + 1));
        assert.deepEqual(selected.state.shapes[index + 1], group.shape);
      }
    }
  }
  assert.equal(conditional(states, source.shapes, 6, 1).length, 0);
  const groups = conditional(states, source.shapes, 0, 1);
  assert.equal(groups.reduce((sum, group) => sum + group.mass, 0), 980);
  assert(new Set(groups.map(group => group.mass)).size > 1);
  assert.equal(selectWeighted(groups, randomBits(717)).mass, selectWeighted(groups, randomBits(717)).mass);
});

test('weighted selection respects exact rank boundaries and rejection', () => {
  const entries = [{ mass: 3 }, { mass: 2 }];
  const generator = (...ranks) => () => ranks.shift();
  assert.equal(selectWeighted(entries, generator(0, 2)), entries[0]);
  assert.equal(selectWeighted(entries, generator(0, 3)), entries[1]);
  assert.equal(selectWeighted(entries, generator(0xffffffff, 0xffffffff, 0, 0)), entries[0]);
});
