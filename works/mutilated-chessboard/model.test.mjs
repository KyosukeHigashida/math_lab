import assert from 'node:assert/strict';
import test from 'node:test';
import { AREA, SIDE, adjacent, colour, createBoard, cut, place, rotate, remove, remaining } from './model.js';

test('全順序対で上下左右の隣接だけを許し、ドミノは白黒を一つずつ覆う', () => {
  const board = createBoard('whole');
  let edges = 0;
  for (let a = 0; a < AREA; a++) for (let b = 0; b < AREA; b++) {
    const next = place(board, a, b);
    if (!next) continue;
    edges++;
    assert.notEqual(colour(a), colour(b));
    assert.deepEqual(remaining(next), [31, 31]);
  }
  assert.equal(edges, 4 * SIDE * (SIDE - 1));
  assert.equal(place(board, -1, 0), null);
  assert.equal(place(board, 7, 8), null);
});

test('対角を抜くと差が生まれ、配置・回転・除去で保存される', () => {
  const original = createBoard();
  assert.deepEqual(remaining(original), [30, 32]);
  const placed = place(original, 9, 10);
  assert.deepEqual(remaining(placed), [29, 31]);
  assert.equal(place(placed, 10, 11), null);
  assert.equal(cut(placed, 9), null);
  assert.equal(rotate(placed, 9, 8), null);
  const turned = rotate(placed, 9, 17);
  assert.deepEqual(turned.pieces, [[9, 17]]);
  assert.deepEqual(remaining(turned), [29, 31]);
  assert.deepEqual(remove(turned, 17), original);
  assert.deepEqual(remaining(cut(original, 0)), [31, 32]);
});

test('白黒が同数でも孤立マスのある盤は敷き詰められない', () => {
  const board = createBoard('pocket');
  assert.deepEqual(remaining(board), [30, 30]);
  assert(!board.holes.has(0));
  assert.equal(Array.from({ length: AREA }, (_, cell) => cell).find(cell => adjacent(0, cell) && place(board, 0, cell)), undefined);
});

test('完全な盤には合法手だけで覆える配置がある', () => {
  let board = createBoard('whole');
  for (let cell = 0; cell < AREA; cell += 2) board = place(board, cell, cell + 1);
  assert.equal(board.pieces.length, 32);
  assert.deepEqual(remaining(board), [0, 0]);
});
