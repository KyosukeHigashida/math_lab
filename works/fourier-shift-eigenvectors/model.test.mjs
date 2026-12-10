import test from 'node:test';
import assert from 'node:assert/strict';
import {arc,character,compare,fit,irregular,local,norm,polar,sub,unit} from './model.js';
const close=(a,b)=>assert(norm(sub(a,b))<1e-9,JSON.stringify({a,b}));
test('不規則な列では局所一致から全体一致は従わない',()=>{
  for(const n of [6,8,12]){
    const f=irregular(n),lambda=fit(f,3),result=compare(f,lambda);
    close(result.differences[3],[0,0]);
    assert(result.differences.some(d=>norm(d)>.1));
    assert.equal(result.match,false);
  }
  assert.equal(fit([[0,0],[2,1]],0),null);
  assert.equal(compare([[0,0],[0,0]],[1,0]).match,false);
});
test('全指標、複素定数、負周波数、一本の破壊と復元',()=>{
  for(const n of [6,8,12])for(let k=-n;k<n;k++){
    const f=character(n,k,[.3,-.75]),lambda=unit(-k,n);
    assert(compare(f,lambda).match);
    const previous=f[3];f[3]=[.57,.83];
    assert(!compare(f,lambda).match);
    f[3]=previous;assert(compare(f,lambda).match);
  }
});
test('定義域を閉じても端点の不一致と差は残る',()=>{
  for(const n of [6,8,12]){
    assert(local(n,unit(1,n),[.3,.8]).match);
    const incorrect=local(n,polar(Math.PI/9),[.3,.8]);
    if(n!==9)assert(!incorrect.match);
    close(incorrect.difference,sub(incorrect.values[n],incorrect.values[0]));
    assert(!local(n,polar(2*Math.PI/n,1.03),[.3,.8]).match);
    close(arc(-.5,2*Math.PI,300),arc(.5,2*Math.PI,300));
    const initial=local(n,unit(1,n),[.3,.8]).values;
    for(const beta of [0,1e-10,.8,3.4,2*Math.PI]){
      const points=Array.from({length:1001},(_,j)=>arc(j/1000-.5,beta,300));
      const length=points.slice(1).reduce((sum,p,i)=>sum+norm(sub(p,points[i])),0);
      assert(Math.abs(length-300)<.001);
      assert.deepEqual(local(n,unit(1,n),[.3,.8]).values,initial);
    }
  }
});
