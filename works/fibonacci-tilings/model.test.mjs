import assert from 'node:assert/strict';
import test from 'node:test';
import { enumerate, fits, maximum, occupied, positions } from './model.js';

test('exact Fibonacci counts include one empty tiling and no duplicates', () => {
  const expected = [1, 1, 2, 3, 5, 8, 13, 21];
  for (let length = 0; length <= maximum; length++) {
    const tilings = enumerate(length);
    assert.equal(tilings.length, expected[length]);
    assert.equal(new Set(tilings.map(tiling => tiling.join(''))).size, tilings.length);
    for (const tiling of tilings) {
      const tiles = positions(tiling);
      assert.equal(tiling.reduce((sum, size) => sum + size, 0), length);
      tiles.forEach((tile, i) => assert(fits(length, tiles.slice(0, i), tile.start, tile.size)));
    }
  }
  assert.deepEqual(enumerate(0), [[]]);
});

test('removing the first tile is a bijection onto the shorter tilings in each class', () => {
  for (let length = 1; length <= maximum; length++) {
    for (const size of [1, 2]) {
      const group = enumerate(length).filter(tiling => tiling[0] === size);
      assert.deepEqual(group.map(tiling => tiling.slice(1)), enumerate(length - size));
    }
  }
});

test('placement rejects overlaps, edge crossings, fractional cells, and foreign shapes', () => {
  const tiles = [{ start: 1, size: 2 }];
  assert(fits(4, tiles, 0, 1));
  assert(fits(4, tiles, 3, 1));
  for (const [start, size] of [[0,2], [1,1], [2,2], [3,2], [-1,1], [.5,1], [0,3]]) {
    assert.equal(fits(4, tiles, start, size), false);
  }
  assert.equal(occupied(tiles, 2), tiles[0]);
  assert.equal(occupied(tiles, 0), undefined);
});
