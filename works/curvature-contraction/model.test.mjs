import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cases,axes,sectional,contraction,apply,dot,pairs,dimensions} from './model.js';
const near=(a,b)=>assert(Math.abs(a-b)<1e-9,`${a} != ${b}`);
test('same Ricci and scalar, different sectional values, nonzero Weyl',()=>{
  const s=contraction(4,cases.sphere.k),p=contraction(4,cases.product.k);
  assert.deepEqual(s.ric,p.ric);assert.equal(s.scalar,4);
  assert(p.weyl.some(x=>x));
  assert(s.weyl.every(x=>Math.abs(x)<1e-12));
  const [x,y]=axes(4,Math.PI/2,0);
  near(sectional(4,cases.sphere.k,x,y),1/3);near(sectional(4,cases.product.k,x,y),0);
  const z=contraction(4,cases.weyl.k);
  assert.deepEqual(z.ric,[0,0,0,0]);assert(z.weyl.some(x=>x));
  assert.equal(contraction(4,cases.mixed.k).scalar,0);
  assert(cases.mixed.k.some(x=>x));
  assert.deepEqual(dimensions(2),[1,1,1]);assert.deepEqual(dimensions(3),[6,6,1]);assert.deepEqual(dimensions(4),[20,10,1]);
});
test('curvature symmetries and first Bianchi',()=>{
  for(const {n,k} of Object.values(cases)) {
    const [x,y,z=x,w=y]=axes(n,.37,.53);
    const T=(a,b,c,d)=>dot(apply(n,k,a,b,c),d);
    near(T(x,y,z,w),-T(y,x,z,w));
    near(T(x,y,z,w),-T(x,y,w,z));
    near(T(x,y,z,w),T(z,w,x,y));
    for(let i=0;i<n;i++)near(apply(n,k,x,y,z)[i]+apply(n,k,y,z,x)[i]+apply(n,k,z,x,y)[i],0);
  }
});
test('contracting in a rotated basis preserves scalar and the directional Ricci',()=>{
  for(const {n,k} of Object.values(cases)) {
    const b=axes(n,.74,.21), res=contraction(n,k);
    near(2*pairs(n).reduce((s,[i,j])=>s+sectional(n,k,b[i],b[j]),0),res.scalar);
    near(b.slice(1).reduce((s,v)=>s+sectional(n,k,b[0],v),0),b[0].reduce((s,v,i)=>s+res.ric[i]*v*v,0));
  }
});
