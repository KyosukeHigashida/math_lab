import test from 'node:test';
import assert from 'node:assert/strict';
import { adjacent, edges, enumerate, flip, key, place, sizes } from './model.js';

test('全列挙を独立した完全マッチングの抽出と照合する', () => {
  for (const [rows, columns] of [[1, 4], [4, 1], [2, 2], ...sizes]) {
    const expected = new Set(), possible = edges(rows, columns);
    const count = rows * columns / 2;
    function choose(from, selected, used) {
      if (selected.length === count) { expected.add(key(selected)); return; }
      for (let index = from; index < possible.length; index++) {
        const [a, b] = possible[index];
        const mask = 2 ** a + 2 ** b;
        if (!(used & mask)) choose(index + 1, [...selected, [a, b]], used | mask);
      }
    }
    choose(0, [], 0);
    const actual = enumerate(rows, columns);
    assert.equal(actual.length, expected.size);
    assert.deepEqual(new Set(actual.map(key)), expected);
    for (const arrangement of actual) {
      assert.equal(new Set(arrangement.flat()).size, rows * columns);
      assert(arrangement.every(([a, b]) => adjacent(a, b, rows, columns)));
    }
  }
  assert.deepEqual([[2,2], ...sizes].map(([r,c]) => enumerate(r,c).length), [2,5,11,36]);
});

test('全タイリングの合法フリップは可逆で、2×2以外のタイルを保存する', () => {
  for (const [rows, columns] of sizes) {
    const all = enumerate(rows, columns);
    const index = new Set(all.map(key));
    let transitions = 0;
    for (const source of all) for (let corner = 0; corner < rows * columns; corner++) {
      const next = flip(source, corner, rows, columns);
      if (!next) continue;
      transitions++;
      assert(index.has(key(next)));
      assert.notEqual(key(source), key(next));
      assert.equal(key(flip(next, corner, rows, columns)), key(source));
      const square = new Set([corner, corner + 1, corner + columns, corner + columns + 1]);
      assert.deepEqual(next.filter(pair => pair.every(cell => !square.has(cell))),
        source.filter(pair => pair.every(cell => !square.has(cell))));
    }
    assert(transitions > 0);
  }
});

test('重なり、境界横断、斜め、未完成の2×2は拒む', () => {
  const partial = place([], 0, 1, 3, 4);
  assert.deepEqual(partial, [[0, 1]]);
  assert.equal(place(partial, 1, 5, 3, 4), null);
  assert.equal(place(partial, 3, 4, 3, 4), null);
  assert.equal(place(partial, 0, 5, 3, 4), null);
  assert.equal(flip(partial, 0, 3, 4), null);
  assert.equal(flip(partial, 3, 3, 4), null);
});
