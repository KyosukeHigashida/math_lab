import test from 'node:test';
import assert from 'node:assert/strict';
import {arc,cis,coefficient,difference,integralPath,sample,sub,tau,value,weightedPath} from './model.js';
const error=(a,b)=>Math.hypot(...sub(a,b));
test('密度倍増で既存点と値を残す。別名は固定整数の極限と区別する',()=>{
  for(let n=8;n<256;n*=2){
    const f=sample(n,-3),fine=sample(2*n,-3);
    assert.deepEqual(f,fine.filter((_,j)=>j%2===0));
    sample(n,n-3).forEach(({z},j)=>assert(error(z,f[j].z)<1e-12));
  }
  assert(error(cis(tau*2),[1,0])<1e-12);
  assert(error(cis(tau*2.1),[1,0])>.5);
  assert(error(arc(-.5,tau,200),arc(.5,tau,200))<1e-12);
});
test('同じ三角多項式で標本和の中間点が実際の累積積分へ近づく',()=>{
  for(const k of [-6,-3,-1,0,2,4,5]){
    let previous=Infinity;
    for(let n=16;n<=256;n*=2){
      const discrete=weightedPath(n,k).points;
      const max=Math.max(...discrete.map((z,j)=>error(z,integralPath(tau*j/n,k))));
      assert(max<=previous+1e-11);
      assert(error(discrete.at(-1),coefficient(k))<1e-12);
      previous=max;
    }
    assert(previous<.006);
    assert(error(integralPath(tau,k),coefficient(k))<1e-12);
  }
  const theta=1.9;
  assert(error(value(theta,4),value(theta))<1e-12);
  assert(error(value(theta,0),value(theta))>.1);
});
test('固定整数の差分倍率が負の微分へ収束する',()=>{
  for(const k of [-4,-1,0,2,5]){
    const limit=[0,-k];
    assert.deepEqual(difference(k,0),limit);
    const a=error(difference(k,tau/128),limit),b=error(difference(k,tau/512),limit);
    assert(b<=a*.26+1e-12);
    assert(b<.16);
  }
});

test('指定角と同じ移動から差を作り、実差だけを1/h倍する',async()=>{
  const {movement,differenceFrame,spectrum,harmonic,mul,scale}=await import('./model.js');
  for(const k of [-4,0,4])for(const h of [tau/8,tau/128]){
    const v=movement(k,.85,h);
    assert(error(v.shifted,mul(v.original,v.lambda))<1e-12);
    assert(error(v.delta,sub(v.shifted,v.original))<1e-12);
    assert(error(differenceFrame(k,.85,h,0).shown,v.delta)<1e-12);
    assert(error(differenceFrame(k,.85,h,1).shown,scale(v.delta,1/h))<1e-12);
  }
  for(const {k,mu} of spectrum(0))assert(error(mu,[0,-k])<1e-12);
  assert(error(movement(2,.43,.91).shifted,harmonic(2,.43-.91))<1e-12);
});
