import test from 'node:test';
import assert from 'node:assert/strict';
import {bend,cis,cumulative,density,evaluate,forward,grid,inverse,mul,periodic,scale,tau} from './model.js';
const params={kind:'gaussian',center:.6,width:1.1,modulation:1.25};
const error=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
test('ガウスの解析変換と周期化積分、平行移動と変調の符号',()=>{
  for(const L of [12,24,48,96,Infinity]){
    const xi=L===Infinity?1.74:4*tau/L,{center,width,modulation}=params;
    const q=xi-modulation;
    const expected=scale(cis(-q*center),Math.sqrt(tau)*width*Math.exp(-((width*q)**2)/2));
    assert(error(density(xi,params),expected)<1e-12);
    const approx=cumulative(forward(xi,L,params,4096).terms).at(-1);
    assert(error(approx,expected)<1e-9);
    if(L!==Infinity){
      assert(error(periodic(.6,L,params),periodic(.6+L,L,params))<1e-12);
      assert(error(scale(approx,1/L),scale(expected,1/L))<1e-9);
    }
  }
  const base={...params,center:0,modulation:0};
  assert(error(density(1.3,{...base,center:.6}),mul(cis(-.78),density(1.3,base)))<1e-12);
  assert(error(density(1.3,{...base,modulation:.6}),density(.7,base))<1e-12);
});
test('局所曲率と周波数間隔を周長と連動させ、幅は固定する',()=>{
  assert(bend(2,12)[1]>bend(2,24)[1]);
  assert.deepEqual(bend(2,Infinity),[2,0]);
  assert.equal(grid(12).step,grid(24).step*2);
  assert(grid(96).points.length>grid(48).points.length);
  assert(error(evaluate(params.center,params),periodic(params.center,24,params))<1e-10);
});
test('逆変換の格子重み、窓幅への収束、矩形の端点平均',()=>{
  for(const L of [12,24,48,Infinity]){
    const result=inverse(.8,L,params);
    assert(result.terms.every(term=>Math.abs(term.weight-result.step/tau)<1e-12));
    assert(error(cumulative(result.terms).at(-1),periodic(.8,L,params))<1e-9);
  }
  const box={kind:'box',center:0,width:1,modulation:0};
  const tent={...box,kind:'tent'};
  for(const [example,t] of [[box,1],[tent,.5]]){
    const a=cumulative(inverse(t,Infinity,example,12,.0125).terms).at(-1);
    const b=cumulative(inverse(t,Infinity,example,60,.0125).terms).at(-1);
    const exact=evaluate(t,example);
    assert(error(b,exact)<.007);
    assert(error(b,exact)<=error(a,exact)+.0001);
  }
});

test('長周期でも幅の狭い函数と矩形の跳びを分解して積分する',()=>{
  for(const kind of ['gaussian','box','tent']){
    const p={kind,center:1.37,width:.43,modulation:-.48},L=192,xi=120*tau/L;
    const result=forward(xi,L,p),numerical=cumulative(result.terms).at(-1);
    assert(error(numerical,density(xi,p))<.00045);
    assert(result.dx<=p.width/14+1e-12);
  }
});

test('固定した整数を追跡し、同一尺度で密度を周長で割る',async()=>{
  const {frequencySamples,frequencyAt,spectrumValue}=await import('./model.js');
  for(const L of [12,15.5,24,47.2,192]){
    const k=5, record=frequencySamples(L).find(p=>p.k===k);
    assert.equal(record.xi,frequencyAt(k,L));
    assert(error(spectrumValue(record.xi,L,params,true),scale(spectrumValue(record.xi,L,params),1/L))<1e-12);
  }
  assert(frequencySamples(Infinity).every(p=>p.k===null));
});
