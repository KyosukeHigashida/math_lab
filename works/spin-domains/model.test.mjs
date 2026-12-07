import test from 'node:test';import assert from 'node:assert/strict';import {delta,energy,sweep,random,initial,magnetization} from './model.js';
test('スピン：局所エネルギー差と全エネルギーの一致、零温度単調性、再現性',()=>{
 const rng=random(123);for(let k=0;k<50;k++){const a=Array.from({length:16},()=>rng()<.5?-1:1);for(let i=0;i<16;i++){const b=[...a];b[i]*=-1;assert.equal(energy(b,4)-energy(a,4),delta(a,i,4));}}
 let a=initial(),r=random();for(let t=0;t<25;t++){const before=energy(a);a=sweep(a,0,r).board;assert(energy(a)<=before);assert(a.every(v=>v===1||v===-1));}
 assert.deepEqual(sweep(initial(),2,random()),sweep(initial(),2,random()));assert.equal(energy(Array(576).fill(1)),-1152);assert.equal(magnetization(Array(576).fill(1)),1);
});
