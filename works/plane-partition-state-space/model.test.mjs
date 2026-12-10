import test from 'node:test';
import assert from 'node:assert/strict';
import { box, contains, enumerate, graphOf, keyOf, macMahon, move, specimen, volume } from './model.js';

function bruteForceIdeals() {
  const legal = [];
  for (let mask = 0; mask < 256; mask++) {
    const occupied = (x, y, z) => Boolean(mask & (1 << (x * 4 + y * 2 + z)));
    const heights = [0, 0, 0, 0];
    let ideal = true;
    for (let x = 0; x < 2; x++) {
      for (let y = 0; y < 2; y++) {
        for (let z = 0; z < 2; z++) {
          if (!occupied(x, y, z)) continue;
          heights[x * 2 + y]++;
          if ((x && !occupied(x - 1, y, z)) || (y && !occupied(x, y - 1, z)) || (z && !occupied(x, y, z - 1))) {
            ideal = false;
          }
        }
      }
    }
    if (ideal) legal.push(keyOf(heights));
  }
  return legal.sort();
}

test('enumeration agrees with all subsets of the eight cells, rank counts, and MacMahon', () => {
  const states = enumerate(box);
  assert.deepEqual(states.map(keyOf).sort(), bruteForceIdeals());
  assert.equal(macMahon(box), 20n);
  const ranks = Array.from({ length: 9 }, (_, rank) => states.filter(state => volume(state) === rank).length);
  assert.deepEqual(ranks, [1, 1, 3, 3, 4, 3, 3, 1, 1]);
  for (const dims of [[1, 1, 3], [2, 1, 4], [3, 2, 2], [3, 3, 2], [3, 3, 3]]) {
    assert.equal(BigInt(enumerate(dims).length), macMahon(dims));
  }
});

test('the 32 edges are exactly the one-cell differences, in both directions', () => {
  const { states, covers } = graphOf(box);
  assert.equal(covers.length, 32);
  for (const a of states) {
    for (const b of states) {
      const difference = a.heights.reduce((sum, h, i) => sum + Math.abs(b.heights[i] - h), 0);
      const edge = a.up.find(item => item.high === b);
      assert.equal(Boolean(edge), difference === 1 && a.rank < b.rank);
      if (edge) {
        assert.equal(b.down.find(item => item.low === a), edge);
        assert.deepEqual(move(a.heights, box, edge.column, 1), b.heights);
        assert.deepEqual(move(b.heights, box, edge.column, -1), a.heights);
      }
    }
  }
  assert.equal(states[0].down.length, 0);
  assert.equal(states.at(-1).up.length, 0);
  assert.equal(move(specimen, box, 0, 1), null);
});

test('reachability by upward covers is inclusion; meet and join stay in the graph', () => {
  const { states, byKey } = graphOf(box);
  for (const a of states) {
    const reached = new Set([a]);
    const open = [a];
    for (const state of open) for (const { high } of state.up) {
      if (reached.has(high)) continue;
      reached.add(high);
      open.push(high);
    }
    for (const b of states) {
      assert.equal(reached.has(b), contains(b.heights, a.heights));
      assert(byKey.has(keyOf(a.heights.map((h, i) => Math.min(h, b.heights[i])))));
      assert(byKey.has(keyOf(a.heights.map((h, i) => Math.max(h, b.heights[i])))));
    }
  }
});
