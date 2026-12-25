import test from 'node:test';
import assert from 'node:assert/strict';
import {sides,partner,corner,rim,nearestSide,through,carry,tidy,surface,route,exit,edges} from './model.js';
const {PI,cosh,sinh,abs,hypot,cos,sin}=Math;
const lor=(a,b)=>a[2]*b[2]-a[0]*b[0]-a[1]*b[1];
const polar=(r,t)=>[sinh(r)*cos(t),sinh(r)*sin(t),cosh(r)];
const gap=(p,q)=>Math.acosh(Math.max(1,lor(p,q)));
const start=()=>({q:[0,0,1],T:[cos(.4),sin(.4),0],L:[-sin(.4),cos(.4),0]});
test('the 54-gon closes up: sides pair off, and three corners of 2π/3 meet at every point',()=>{
 partner.forEach((p,i)=>{assert.equal(partner[p],i);assert.notEqual(p,i)});
 // Angle sum gives area, and area gives genus: (54-2)π - 54·2π/3 = 4π(g-1).
 assert.ok(abs(52*PI-54*2*PI/3-16*PI)<1e-9);
 assert.ok(abs(2*Math.atan(1/(cosh(corner)*Math.tan(PI/sides)))-2*PI/3)<1e-9);
 for(let i=0;i<sides;i++){
  // Corner i lies between sides i and i+1. Leave by side i+1, three times.
  let c=i,p=polar(corner,2*PI*(i+.5)/sides);const p0=p;
  for(let n=0;n<3;n++){
   const side=(c+1)%sides;p=through(side,p);c=partner[side];
   assert.ok(gap(p,polar(corner,2*PI*(c+.5)/sides))<1e-5);
  }
  assert.equal(c,i);assert.ok(gap(p,p0)<1e-5);
 }
});
test('crossing a side is an isometry that lands on its partner, and back again',()=>{
 for(let i=0;i<sides;i++)for(const u of [-.03,0,.05]){
  const t=2*PI*i/sides+u,p=polar(rim(t),t),q=through(i,p);
  assert.ok(abs(nearestSide(q).out)<1e-6);assert.equal(nearestSide(q).side,partner[i]);
  assert.ok(abs(gap(p,[0,0,1])-gap(q,[0,0,1]))<1e-6);
  assert.ok(gap(through(partner[i],q),p)<1e-4);
 }
});
test('a long drive never leaves the 54-gon and stays an orthonormal frame',()=>{
 for(const k of [-.6,0,.35]){
  let F=start();
  for(let i=0;i<400;i++){
   const way=route(F,k),s=exit(way),end=way.at(s),{side}=nearestSide(end.q);
   assert.ok(s>1e-6&&s<30);F=tidy(carry(side,end));
   assert.ok(abs(lor(F.q,F.q)-1)+abs(lor(F.T,F.L))+abs(lor(F.q,F.T))<1e-8);
   assert.ok(nearestSide(F.q).out<1e-6);
  }
 }
});
test('roads have unit speed and turn left for positive k; edges compare as computed',()=>{
 const w=.13;
 for(const k of [-.85,0,.4]){
  const way=route(start(),k);let left=0,right=0,a,b;
  assert.ok(abs(gap(way.at(0).q,way.at(1e-3).q)-1e-3)<1e-6);
  if(k)assert.ok(k*-lor(way.at(1).q,start().L)>0);
  const side=(s,x)=>{const {q,L}=way.at(s);return q.map((v,i)=>v*cosh(x)+L[i]*sinh(x))};
  for(let i=0;i<=400;i++){
   const l=side(i/200,w),r=side(i/200,-w);
   if(a){left+=gap(a,l);right+=gap(b,r)}
   a=l;b=r;
  }
  const [el,er]=edges(k,w);
  assert.ok(abs(left-2*el)+abs(right-2*er)<1e-3);assert.equal(Math.sign(er-el),Math.sign(k));
 }
});
test('the sculpture covers the 54-gon and measures intrinsic length',()=>{
 const sample=surface();
 for(let i=0;i<480;i++){const t=(i+.5)*PI/240;assert.ok(sample(rim(t),t).p.every(Number.isFinite))}
 for(const t0 of [0,.3,1.1]){
  const F={q:[0,0,1],T:[cos(t0),sin(t0),0],L:[-sin(t0),cos(t0),0]},way=route(F,.3),end=exit(way);let len=0,prev;
  for(let i=1;i<=600;i++){
   const {q}=way.at(end*i/600*.999),p=sample(Math.acosh(q[2]),Math.atan2(q[1],q[0])).p;
   if(prev)len+=hypot(...p.map((v,j)=>v-prev[j]));
   prev=p;
  }
  assert.ok(abs(len/(end*.999*599/600)-1)<.012,len/end);
 }
});
