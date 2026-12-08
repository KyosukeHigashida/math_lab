import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_TILES, fibonacci, appendTo, stages } from './model.js';

test('both first squares have side one and all eight rectangles have the exact Fibonacci sides and area', () => {
  assert.deepEqual(Array.from({ length: 10 }, (_, i) => fibonacci(i)), [0,1,1,2,3,5,8,13,21,34]);
  for (const { n, rectangle, squares, area } of stages()) {
    assert.equal(squares.length, n);
    assert.deepEqual(squares.map(square => square.size), Array.from({ length: n }, (_, i) => fibonacci(i + 1)));
    assert.deepEqual([rectangle.width, rectangle.height].sort((a,b) => a - b), [fibonacci(n), fibonacci(n + 1)]);
    assert.equal(area, fibonacci(n) * fibonacci(n + 1));
    assert.equal(area, rectangle.width * rectangle.height);
  }
});

test('every unit-cell rectangle is tiled without holes or overlaps at each stage', () => {
  for (const { rectangle, squares, area } of stages()) {
    const filled = new Set();
    for (const { x, y, size } of squares) for (let j = y; j < y + size; j++) for (let i = x; i < x + size; i++) {
      assert(i >= rectangle.x && i < rectangle.x + rectangle.width);
      assert(j >= rectangle.y && j < rectangle.y + rectangle.height);
      const key = `${i},${j}`;
      assert(!filled.has(key), `cell ${key} lies in two squares`);
      filled.add(key);
    }
    assert.equal(filled.size, area);
  }
});

test('attachment is edge-to-edge, cycles sides and has an exact terminal state', () => {
  const display = stages();
  for (const [i, state] of display.entries()) {
    if (i + 1 === MAX_TILES) {
      assert.equal(state.next, null);
      assert.equal(state.n, MAX_TILES);
      continue;
    }
    const { rectangle: r, next: tile, direction } = state;
    if (direction === 'right') assert.deepEqual([tile.x, tile.y, tile.size], [r.x + r.width, r.y, r.height]);
    if (direction === 'bottom') assert.deepEqual([tile.x, tile.y, tile.size], [r.x, r.y + r.height, r.width]);
    if (direction === 'left') assert.deepEqual([tile.x + tile.size, tile.y, tile.size], [r.x, r.y, r.height]);
    if (direction === 'top') assert.deepEqual([tile.x, tile.y + tile.size, tile.size], [r.x, r.y, r.width]);
    assert.equal(display[i+1].area - state.area, tile.size ** 2);
  }
  assert.throws(() => appendTo({x:0,y:0,width:1,height:2}, 'right', 1), /full side/);
});
