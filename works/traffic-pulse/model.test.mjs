import test from 'node:test';import assert from 'node:assert/strict';import {step,initial,density,limitingFlow} from './model.js';
test('交通：全8セル配置の同時更新・保存、全密度の定常流量',()=>{
 for(let mask=0;mask<256;mask++){const row=Array.from({length:8},(_,i)=>(mask>>i)&1),r=step(row);assert.equal(density(r.row),density(row));assert(r.row.every(x=>x===0||x===1));assert.equal(r.moves,row.filter((v,i)=>v&&!row[(i+1)%8]).length);assert.deepEqual(r.row,row.map((v,i)=>v*row[(i+1)%8]+row[(i+7)%8]*(1-v)));}
 for(let count=0;count<=60;count++){let row=initial(count),r;for(let t=0;t<120;t++){r=step(row);row=r.row;}assert(Math.abs(r.moves/60-limitingFlow(count/60))<1e-12);assert.equal(row.reduce((a,b)=>a+b,0),count);}
});
