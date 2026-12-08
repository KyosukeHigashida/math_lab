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

test('order independence includes the entire odometer and escaped mass on the 7 × 7 comparison grid', async () => {
  const { stabilizeGrid } = await import('./model.js');
  const side = 7, source = Array(side ** 2).fill(3);
  source[24] += 3;
  source[10] += 2;
  assert.deepEqual(stabilizeGrid(source, side), stabilizeGrid(source, side, true));
});

test('burning test enumerates 192 recurrent configurations on the wired 2 × 2 grid', async () => {
  const { burningAddition, burningTest, composeSand, sandIdentity } = await import('./model.js');
  assert.deepEqual(burningAddition(2), [2, 2, 2, 2]);
  assert(!burningTest([0, 0, 0, 0], 2).recurrent);
  let recurrent = 0;
  const identity = sandIdentity(2);
  for (let bits = 0; bits < 256; bits++) {
    const stable = Array.from({ length: 4 }, (_, i) => (bits >> (2 * i)) & 3);
    const result = burningTest(stable, 2);
    if (!result.recurrent) continue;
    recurrent++;
    assert.deepEqual(result.board, stable);
    assert.deepEqual(composeSand(identity, stable, 2), stable);
  }
  assert.equal(recurrent, 192); // determinant of the reduced Laplacian
});

test('the actual 5 × 5 group samples close under sum and stabilization and have a nonempty identity', async () => {
  const { composeSand, burningTest, sandIdentity } = await import('./model.js');
  const side = 5, maximum = Array(side ** 2).fill(3);
  const identity = sandIdentity(side);
  const pulse = maximum.map((_, index) => index === 12 ? 1 : 0);
  const a = composeSand(maximum, pulse, side);
  assert(identity.some(Boolean));
  assert(burningTest(identity, side).recurrent);
  assert.deepEqual(composeSand(identity, a, side), a);
  const ab = composeSand(a, maximum, side);
  assert.deepEqual(ab, composeSand(maximum, a, side));
  assert(burningTest(ab, side).recurrent);
  assert.deepEqual(composeSand(ab, a, side), composeSand(a, composeSand(maximum, a, side), side));
});

test('batched stabilization and sparse wave give the same odometer as legal single firings', async () => {
  const { stabilizeGrid, stabilizeBatched, advanceSparseWave } = await import('./model.js');
  const side = 9;
  const input = Array.from({ length: side ** 2 }, (_, i) => (i * 241 + i * i * 13) % 12);
  const expected = stabilizeGrid(input, side);
  const batched = stabilizeBatched(input, side);
  assert.deepEqual([...batched.board], expected.board);
  assert.deepEqual([...batched.counts], expected.counts);
  assert.equal(batched.lost, expected.lost);
  const board = input.slice(), counts = input.map(() => 0);
  let active = new Set(unstable(board));
  let lost = 0;
  while (active.size) {
    const wave = advanceSparseWave(board, side, active, counts);
    active = wave.next;
    lost += wave.lost;
  }
  assert.deepEqual({ board, counts, lost }, expected);
});

test('the stored 257-square identity expands to a true recurrent stable pattern', async () => {
  const { expandOctant, symmetricIdentity, sandIdentity, burningAddition, advanceSparseWave } = await import('./model.js');
  const { IDENTITY_257 } = await import('./media/identity257.js');
  for (const side of [1, 3, 5, 9]) {
    assert.deepEqual([...expandOctant(symmetricIdentity(side), side)], sandIdentity(side));
  }
  const side = 257, size = side * side;
  assert.equal(IDENTITY_257.length, 8385);
  const identity = expandOctant([...IDENTITY_257].map(Number), side);
  assert(identity.every(value => Number.isInteger(value) && value >= 0 && value < 4));
  const edge = burningAddition(side);
  const board = identity.map((value, index) => value + edge[index]);
  const counts = new Float64Array(size);
  let active = new Set(unstable([...board]));
  while (active.size) {
    active = advanceSparseWave(board, side, active, counts).next;
  }
  assert(counts.every(value => value === 1));
  assert.deepEqual(board, identity);
});
