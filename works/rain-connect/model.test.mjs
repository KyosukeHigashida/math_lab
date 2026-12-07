import test from 'node:test';import assert from 'node:assert/strict';import {thresholds,flood,threshold} from './model.js';
test('水路：端点、直交接続、単調性、境目の左右',()=>{
 assert.equal(flood([.1,.9,.9,.1],.5,2).spans,false,'斜めには流れない');
 assert.equal(flood([.1,.9,.1,.9],.5,2).spans,true);
 for(const seed of [1,71,72,123]){const v=thresholds(24,seed);assert.deepEqual(v,thresholds(24,seed));assert(!flood(v,0).spans);assert(flood(v,1).spans);
 let prev=Array(v.length).fill(false);for(let p=0;p<=1;p+=.05){const r=flood(v,p);prev.forEach((wet,i)=>{if(wet)assert(r.wet[i]);});prev=r.wet;}
 const t=threshold(v);assert(!flood(v,t).spans);const r=flood(v,t+Number.EPSILON);assert(r.spans);assert(r.path[0]>=24*23);assert(r.path.at(-1)<24);r.path.slice(1).forEach((i,k)=>{const j=r.path[k];assert(Math.abs(i%24-j%24)+Math.abs(Math.floor(i/24)-Math.floor(j/24))===1);});
 }
});
