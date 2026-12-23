import assert from 'node:assert/strict';
import test from 'node:test';
import { AREA, SIDE, adjacent, colour, createBoard, createStudyBoard, cut, place, rotate, remove, remaining, isIsolated, isStuck } from './model.js';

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

test('4×4の比較でも配置では差が固定され、盤編集の一手だけで変わる', () => {
  const difference = board => remaining(board).reduce((white, black) => white - black);
  for (const [example, expected] of [['whole', 0], ['corners', -2], ['pocket', 0]]) {
    const initial = createBoard(example, 4);
    assert.equal(difference(initial), expected);
    let edges = 0;
    for (let a = 0; a < 16; a++) for (let b = 0; b < 16; b++) {
      const next = place(initial, a, b);
      if (!next) continue;
      edges++;
      assert.equal(difference(next), expected);
      assert.equal(colour(a, 4) + colour(b, 4), 1);
    }
    assert(edges > 0);
  }
  const whole = createBoard('whole', 4);
  assert.equal(place(whole, 3, 4), null);
  assert.equal(difference(cut(whole, 0)), -1);
  const corners = createBoard('corners', 4);
  assert.deepEqual(remaining(corners), [6, 8]);
  assert.equal(difference(cut(corners, 0)), -1);
});

test('どちらの広さでも同数の反例が孤立マスを持ち、穴の復元で隣ができる', () => {
  for (const side of [4, 8]) {
    const example = createBoard('pocket', side);
    assert.equal(remaining(example)[0], remaining(example)[1]);
    assert(isIsolated(example, 0));
    assert(!isIsolated(cut(example, 1), 0));
    assert(place(cut(example, 1), 0, 1));
  }
});

test('見本の二枚を残したまま普通の小盤を覆えて、角を抜いた小盤でも同じ見本を使える', () => {
  let whole = createStudyBoard('whole', 4);
  const corners = createStudyBoard('corners', 4);
  assert.deepEqual(whole.pieces, corners.pieces);
  for (const [a, b] of [[0, 1], [4, 5], [6, 7], [9, 13], [10, 14], [11, 15]]) {
    whole = place(whole, a, b);
    assert(whole);
  }
  assert.deepEqual(remaining(whole), [0, 0]);
});

test('置ける場所がなくなったときだけ行き止まりになり、角を抜いた盤では黒が二マス余る', () => {
  let board = createStudyBoard('corners', 4);
  assert(!isStuck(board));
  for (const [a, b] of [[5, 6], [9, 13], [10, 14], [7, 11]]) {
    assert(!isStuck(board));
    board = place(board, a, b);
  }
  assert(isStuck(board));
  assert.deepEqual(remaining(board), [0, 2]);
});
