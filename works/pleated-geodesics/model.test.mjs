import test from 'node:test';
import assert from 'node:assert/strict';
import {road,logMap,surface,radius} from './model.js';
test('intrinsic bearings, arc length and disk boundary',()=>{
 for(const d of [0,1.1,2.45])for(const k of [-.85,0,.85]){
  const {at,end}=road(d,k,.45);
  for(const sign of [-1,1])assert.ok(Math.abs(at(sign*end).r-radius)<1e-9);
  for(const s of [-.7,0,.7])for(const t of [-.5,.5]){
   const [x,y]=logMap(at(s),at(s+t).q);
   if(!k)assert.ok(Math.abs(x-t)+Math.abs(y)<1e-10);
   else assert.ok(k*y>0);
  }
 }
});
test('surface covers disk, seams close and spatial lengths approximate intrinsic ones',()=>{
 const sample=surface();
 for(let i=0;i<16;i++){
  const a=i*Math.PI/8,p=sample(radius,a-1e-8).p,q=sample(radius,a+1e-8).p;
  assert.ok(Math.hypot(...p.map((v,j)=>v-q[j]))<1e-5);
 }
 for(const k of [-.85,0,.85]){
  const {at,end}=road(1.1,k);let len=0,prev;
  for(let i=0;i<=600;i++){
   const {r,t}=at(end*(i/300-1)),p=sample(r,t).p;
   if(prev)len+=Math.hypot(...p.map((v,j)=>v-prev[j]));
   prev=p;
  }
  assert.ok(Math.abs(len/(2*end)-1)<.01,len/(2*end));
 }
});
