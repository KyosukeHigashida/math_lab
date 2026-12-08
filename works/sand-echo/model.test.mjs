import test from 'node:test';
import assert from 'node:assert/strict';
import { initial, unstable, neighbors, topple, stabilize } from './model.js';
const sum = xs => xs.reduce((a,b)=>a+b,0);
test('角・辺・中心で流出が異なり、砂の収支が保存される', () => {
  for (let i=0;i<9;i++) {
    const board=Array(9).fill(0); board[i]=4;
    const r=topple(board,i);
    assert.equal(sum(r.board)+r.lost,4);
    assert.equal(r.lost,4-neighbors(i).length);
    assert.deepEqual(r.board,board.map((_,j)=>Number(neighbors(i).includes(j))));
  }
  assert.throws(()=>topple(Array(9).fill(0),0));
});
test('既知の単一崩壊と初期状態、合法な異なる順序の最終値・回数一致', () => {
  assert.deepEqual(stabilize([0,0,0,0,4,0,0,0,0]).board,[0,1,0,1,0,1,0,1,0]);
  let seed=128;
  for (let k=0;k<150;k++) {
    const board=k===0 ? initial() : Array.from({length:9},()=>{seed=(1664525*seed+1013904223)>>>0;return seed%13;});
    const a=stabilize(board), b=stabilize(board,true);
    assert.deepEqual(a.board,b.board); assert.deepEqual(a.counts,b.counts); assert.equal(a.lost,b.lost);
    assert.equal(unstable(a.board).length,0); assert.equal(sum(board),sum(a.board)+a.lost);
    // Independent Laplacian reconstruction from the odometer.
    assert.deepEqual(a.board,board.map((v,i)=>v-4*a.counts[i]+neighbors(i).reduce((s,j)=>s+a.counts[j],0)));
    let current=[...board];
    for (const i of a.history) { assert(current[i]>=4); current=topple(current,i).board; }
    assert.deepEqual(current,a.board);
  }
});

test('snapshot waves preserve mass and agree with individual stabilization', async () => {
  const { firingWave } = await import('./model.js');
  const starting = [2, 3, 0, 5, 14, 3, 4, 2, 5];
  const expected = stabilize(starting);
  let board = starting;
  const counts = Array(9).fill(0);
  let escaped = 0;
  for (let i = 0; i < 100; i++) {
    const wave = firingWave(board, 3);
    board = wave.board;
    escaped += wave.lost;
    for (const cell of wave.fired) counts[cell]++;
    if (!wave.fired.length) break;
  }
  assert.deepEqual(board, expected.board);
  assert.deepEqual(counts, expected.counts);
  assert.equal(escaped, expected.lost);

  const side = 41;
  const field = Array(side ** 2).fill(3);
  const center = Math.floor(field.length / 2);
  field[center]++;
  const first = firingWave(field, side);
  assert.deepEqual(first.fired, [center]);
  assert.deepEqual(firingWave(first.board, side).fired, [center - side, center - 1, center + 1, center + side]);
  assert.equal(first.board.reduce((a, b) => a + b, first.lost), 3 * side ** 2 + 1);
});
