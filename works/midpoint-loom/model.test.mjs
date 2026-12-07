import test from 'node:test';import assert from 'node:assert/strict';import {initial,step,centroid,spread} from './model.js';
test('平均：重心保存、凸包内、広がり非増加、両端条件と収束',()=>{
 const seed=initial(),c=centroid(seed);assert.deepEqual(step(seed,0),seed);assert.deepEqual(step(seed,1),[...seed.slice(1),seed[0]]);
 for(const alpha of [.05,.25,.5,.75,.95]){let p=seed;for(let t=0;t<150;t++){const next=step(p,alpha);assert(spread(next)<=spread(p)+1e-12);centroid(next).forEach((v,i)=>assert(Math.abs(v-c[i])<1e-12));assert(next.every(v=>v[0]>=.12&&v[0]<=.91&&v[1]>=.09&&v[1]<=.88));p=next;}}
 let p=seed;for(let t=0;t<100;t++)p=step(p);assert(spread(p)<1e-15);
});
