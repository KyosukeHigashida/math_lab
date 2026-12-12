import test from 'node:test';
import assert from 'node:assert/strict';
import {angleNear,arc,character,compare,fit,frequencyChoices,fromOffset,irregular,local,move,norm,polar,resample,specimen,sub,toOffset,transform,unit} from './model.js';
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

test('cyclic moves compose on current IDs and never modify their stored values', () => {
  for (const n of [3, 6, 8, 16]) {
    const initial = specimen(n).map((value, id) => ({ value, id }));
    const moved = move(move(move(initial, 1), 1), 1);
    assert.deepEqual(moved, move(initial, 3));
    assert.equal(moved[3 % n], initial[0]);
    assert.deepEqual(move(moved, -1), move(initial, 2));
    let full = initial;
    for (let k = 0; k < n; k++) full = move(full, 1);
    assert.deepEqual(full, initial);
    const edited = moved.map((entry, j) => j === 0 ? { id: entry.id, value: [0, 0] } : entry);
    assert.equal(move(edited, 1)[1], edited[0]);
  }
});

test('relative complex operations preserve IDs, rotate, dilate and handle zero', () => {
  const source = [[1, 0], [0, 1], [0, 0], [.7, -.2]].map((value, id) => ({value, id}));
  for (const factor of [[1, 0], [0, 1], [-1, 0], [2, 0], [0, 0], [.3, -.75]]) {
    for (const [j, {id, value}] of transform(source, factor).entries()) {
      assert.equal(id, j);
      assert(Math.abs(norm(value) - norm(source[j].value) * norm(factor)) < 1e-9);
      close(fromOffset(toOffset(value, 40), 40), value);
    }
  }
  close(transform(transform(source, [0, 1]), [2, 0])[0].value, [0, 2]);
  close(transform(source, [0, 1])[0].value, [0, 1]);
  close(source[0].value, [1, 0]);
  assert(angleNear(-Math.PI + .02, Math.PI - .02) > Math.PI);
  assert(angleNear(Math.PI - .02, -Math.PI + .02) < -Math.PI);
});

test('periodic resampling uses the seam and every signed character is exact', () => {
  const fixed = [[0, 0], [0, 2], [2, 0]];
  assert.deepEqual(resample(fixed, 6), [[0, 0], [0, 1], [0, 2], [1, 1], [2, 0], [1, 0]]);
  for (const n of [3, 6, 8, 16]) {
    const choices = frequencyChoices(n);
    assert.equal(new Set(choices.map(k => (k + n) % n)).size, n);
    choices.forEach(k => assert(compare(character(n, k), unit(-k, n)).match));
  }
});
