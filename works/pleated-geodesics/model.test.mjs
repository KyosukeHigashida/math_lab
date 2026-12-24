import test from 'node:test';
import assert from 'node:assert/strict';
import {road,route,between,edges,logMap,surface,radius} from './model.js';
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
test('a road rebuilt from any of its frames, or from its rim points, is the same road',()=>{
 for(const d of [-1.2,0,1.1,2.45])for(const k of [-.85,-.3,0,.5,.85]){
  const old=road(d,k,.45),way=route(old.at(.4),k);
  assert.ok(Math.abs(way.end-(old.end-.4))+Math.abs(way.start+old.end+.4)<1e-8);
  for(const s of [-1,0,1.3])way.at(s).q.forEach((v,i)=>assert.ok(Math.abs(v-old.at(s+.4).q[i])<1e-8));
  const again=route(between(old.at(-old.end).t,old.at(old.end).t,k),k);
  for(const [s,t] of [[again.start,old.at(-old.end).t],[again.end,old.at(old.end).t]])
   assert.ok(Math.cos(again.at(s).t-t)>1-1e-8,`${d} ${k}`);
 }
});
test('the two edges have equal length exactly on a straight road',()=>{
 const w=.13;
 for(const k of [-.85,0,.4]){
  const way=route(road(.6,k).at(0),k);let left=0,right=0,a,b;
  const side=(s,x)=>{const {q,L}=way.at(s);return q.map((v,i)=>v*Math.cosh(x)+L[i]*Math.sinh(x))};
  const gap=(p,q)=>Math.acosh(Math.max(1,p[2]*q[2]-p[0]*q[0]-p[1]*q[1]));
  for(let i=0;i<=400;i++){
   const s=i/200,l=side(s,w),r=side(s,-w);
   if(a){left+=gap(a,l);right+=gap(b,r)}
   a=l;b=r;
  }
  const [el,er]=edges(k,w);
  assert.ok(Math.abs(left-2*el)+Math.abs(right-2*er)<1e-3);
  assert.equal(Math.sign(er-el),Math.sign(k));
 }
});
