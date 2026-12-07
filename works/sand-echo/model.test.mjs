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
