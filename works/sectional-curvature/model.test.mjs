import {test} from 'node:test';
import assert from 'node:assert/strict';
import {models,frame,sectional,jacobi,distance,dot,basePoint} from './model.js';
const near=(a,b,epsilon=1e-7)=>assert(Math.abs(a-b)<epsilon,`${a} != ${b}`);
test('orthonormal exchange and constant models',()=>{
  assert.notDeepEqual(basePoint('product',.4),basePoint('product',0));
  near(dot(basePoint('product',.4),basePoint('product',.4)),1);
  for(let i=0;i<12;i++) {
    const {v,w}=frame(i/7,i/8,i/9);
    near(dot(v,v),1);near(dot(v,w),0);
    for(const k of Object.keys(models))near(sectional(k,v,w),sectional(k,w,v));
    for(const [k,val] of [['flat',0],['sphere',1],['hyper',-1]])near(sectional(k,v,w),val);
  }
});
test('horizontal, vertical and mixed product planes',()=>{
  for(const a of [0,.3,.8,Math.PI/2]) {
    const {v,w}=frame(.22,a,.4);
    near(sectional('product',v,w),Math.cos(a)**2);
    near(sectional('negProduct',v,w),-(Math.cos(a)**2));
  }
});
test('same unit-speed paths converge to the Jacobi separation',()=>{
  const {v,w}=frame(.3,.54,.76);
  for(const k of Object.keys(models)) {
    near(distance(k,v,w,1.2,1e-5)/1e-5,jacobi(k,v,w,1.2),4e-6);
    const t=.014;
    near(6*(t-jacobi(k,v,w,t))/t**3,sectional(k,v,w),4e-5);
  }
});
