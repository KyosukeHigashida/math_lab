import test from 'node:test';import assert from 'node:assert/strict';import {delta,energy,sweep,random,initial,magnetization} from './model.js';
test('スピン：局所エネルギー差と全エネルギーの一致、零温度単調性、再現性',()=>{
 const rng=random(123);for(let k=0;k<50;k++){const a=Array.from({length:16},()=>rng()<.5?-1:1);for(let i=0;i<16;i++){const b=[...a];b[i]*=-1;assert.equal(energy(b,4)-energy(a,4),delta(a,i,4));}}
 let a=initial(),r=random();for(let t=0;t<25;t++){const before=energy(a);a=sweep(a,0,r).board;assert(energy(a)<=before);assert(a.every(v=>v===1||v===-1));}
 assert.deepEqual(sweep(initial(),2,random()),sweep(initial(),2,random()));assert.equal(energy(Array(576).fill(1)),-1152);assert.equal(magnetization(Array(576).fill(1)),1);
});

import { FIELD_SIZE, seedField, brushCells, updateBoth } from './model.js';

test('the same proposals give exactly the same states at equal temperatures', () => {
  const n = FIELD_SIZE;
  const seed = seedField();
  assert.equal(seed.length, n * n);
  assert.deepEqual(seedField(), seed);
  const left = [...seed], right = [...seed];
  let randomDraws = 0;
  const rng = random();
  updateBoth([left, right], [2, 2], () => { randomDraws++; return rng(); }, n * n);
  assert.equal(randomDraws, 2 * n * n);
  assert.deepEqual(left, sweep(seed, 2, random(), n).board);
  assert.deepEqual(left, right);
  const colder = [...seed];
  updateBoth([colder], [0], random(), n * n);
  assert(energy(colder, n) <= energy(seed, n));
  assert.notDeepEqual(left, colder);
});

test('brush strokes connect pointer samples and wrap across both periodic edges', () => {
  const cells = brushCells({x: 0, y: 0}, {x: 7, y: 0}, 1, 12);
  for (let x = 0; x <= 7; x++) assert(cells.has(x));
  assert(cells.has(11));
  assert(cells.has(11 * 12));
  assert(!cells.has(3 * 12));
});

import { nextProposal, decideProposal, applyProposal } from './model.js';

test('previewing proposals preserves the bulk simulation sequence and state', () => {
  const n = 10;
  const seed = seedField(n);
  const full = [[...seed], [...seed]], stepped = [[...seed], [...seed]];
  const rng = random(52);
  const temperatures = [0, 4];
  updateBoth(full, temperatures, random(52), 320, n);
  for (let i = 0; i < 320; i++) {
    const proposal = nextProposal(rng, n);
    if (proposal.index % n < 4) {
      const before = [...stepped[1]];
      const outcome = decideProposal(stepped[1], temperatures[1], proposal, n);
      assert.deepEqual(stepped[1], before);
      assert.equal(outcome.accepted, proposal.chance < outcome.probability);
    }
    applyProposal(stepped, temperatures, proposal, n);
  }
  assert.deepEqual(stepped, full);
});

test('a proposed flip against four matching neighbors costs eight energy units', () => {
  const n = 10, board = Array(n * n).fill(1), proposal = { index: 0, chance: .1 };
  assert.deepEqual(decideProposal(board, 0, proposal, n), { change: 8, probability: 0, accepted: false });
  assert.deepEqual(decideProposal(board, 4, proposal, n), { change: 8, probability: Math.exp(-2), accepted: true });
});
