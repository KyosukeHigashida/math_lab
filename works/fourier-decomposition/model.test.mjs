import test from 'node:test';
import assert from 'node:assert/strict';
import {accumulate,analysis,character,initial,inner,mul,scale,shift,synthesis} from './model.js';
const close=(a,b)=>assert(Math.hypot(a[0]-b[0],a[1]-b[1])<1e-10,JSON.stringify({a,b}));
test('任意入力、零、定数、デルタ、単一成分の往復',()=>{
  for(const n of [6,8,12]){
    const zero=Array.from({length:n},()=>[0,0]), constant=zero.map(()=>[1,-.75]);
    const delta=zero.map((v,j)=>j===0?[1,0]:v);
    const unique=zero.map((v,j)=>j===n-1?[.5,.5]:v);
    for(const f of [initial(n),constant,delta,zero,synthesis(unique)]){
      synthesis(analysis(f)).forEach((v,j)=>close(v,f[j]));
      analysis(shift(f)).forEach((v,k)=>close(v,mul(analysis(f)[k],character(-k,1,n))));
    }
    analysis(delta).forEach(a=>close(a,[1/n,0]));
    analysis(constant).forEach((a,k)=>close(a,k?[0,0]:[1,-.75]));
  }
});
test('全対の直交性と剰余としての負周波数',()=>{
  for(const n of [6,8,12])for(let k=0;k<n;k++)for(let l=0;l<n;l++){
    close(scale(accumulate(inner(k,l,n)).at(-1),1/n),k===l?[1,0]:[0,0]);
    close(character(-1,k,n),character(n-1,k,n));
  }
});

test('三成分と成分ごとの経路は解析後の選択成分へ一致する',async()=>{
  const {woven,separatedAnalysis}=await import('./model.js');
  for(const n of [6,8,12]){
    const {coefficient,values}=woven(n);
    assert.equal(coefficient.filter(z=>Math.hypot(...z)>0).length,3);
    analysis(values).forEach((z,k)=>close(z,coefficient[k]));
    for(let k=0;k<n;k++)for(const {l,path} of separatedAnalysis(coefficient,k)){
      close(path.at(-1),l===k?scale(coefficient[k],n):[0,0]);
    }
  }
});

test('符号付き周波数による補間は格子時刻で巡回シフトに一致する',async()=>{
  const {interpolatedShift,woven}=await import('./model.js');
  for(const n of [6,8,12]){
    const {coefficient,values}=woven(n);
    let expected=values;
    for(let j=0;j<=n;j++){
      const actual=interpolatedShift(coefficient,2*Math.PI*j/n);
      actual.values.forEach((z,k)=>close(z,expected[k]));
      expected=shift(expected);
    }
    const oddStep=interpolatedShift(coefficient,.173);
    oddStep.coefficients.forEach((z,k)=>assert(Math.abs(Math.hypot(...z)-Math.hypot(...coefficient[k]))<1e-12));
    const nyquist=coefficient.map((_,k)=>k===n/2?[1,0]:[0,0]);
    close(interpolatedShift(nyquist,Math.PI/n).coefficients[n/2],[0,-1]);
  }
});
