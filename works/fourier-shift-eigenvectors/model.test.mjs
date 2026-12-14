import test from 'node:test';
import assert from 'node:assert/strict';
import {angleNear,arc,bendForSpan,character,compare,fit,frequencyChoices,fromOffset,irregular,local,move,norm,polar,resample,snapDirection,specimen,sub,toOffset,transform,unit} from './model.js';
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
  for(const n of [6,8,12,32,64])for(let k=-n;k<n;k++){
    const f=character(n,k,[.3,-.75]),lambda=unit(-k,n);
    assert(compare(f,lambda).match);
    const previous=f[3];f[3]=[.57,.83];
    assert(!compare(f,lambda).match);
    f[3]=previous;assert(compare(f,lambda).match);
  }
});
test('定義域を閉じても端点の不一致と差は残る',()=>{
  for(const n of [6,8,12,32,64]){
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
  for (const n of [3, 6, 8, 16, 32, 64]) {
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
  for (const n of [3, 6, 8, 16, 32, 64]) {
    const choices = frequencyChoices(n);
    assert.equal(new Set(choices.map(k => (k + n) % n)).size, n);
    choices.forEach(k => assert(compare(character(n, k), unit(-k, n)).match));
  }
});

test('standard complex axes place positive reals to the right and positive imaginaries up', () => {
  close(toOffset([1,0], 40), [40,0]);
  close(toOffset([0,1], 40), [0,-40]);
  close(toOffset([0,-1], 40), [0,40]);
});

test('low-density snaps have hysteresis and leave free editing available', () => {
  const root = { root: true };
  const angle = Math.PI / 3;
  const next = (delta, radius, held, options = root) =>
    snapDirection(polar(angle + delta, radius), 6, held, options);
  close(next(.04, 1.05, null).value, unit(1, 6));
  assert.equal(next(.12, 1.13, 1).index, 1);
  assert.equal(next(.12, 1.13, null).index, null);
  assert.equal(next(.23, 1.02, 1).index, null);
  assert.equal(next(.02, 1.19, 1).index, null);
  assert.equal(next(.03, 1.01, 1, { root:true, bypass:true }).index, null);
  const free = polar(.043, 1.05);
  assert.equal(snapDirection(free, 64, null, root).value, free);
  close(next(.04, 1.64, null, {}).value, polar(angle, 1.64));
  assert.equal(snapDirection([0,0], 6, null).index, null);
});

test('an endpoint drag inverts the chord span without changing the arc length', () => {
  for (const bend of [0, .03, .1, .3, .5, .7, .93, 1]) {
    const half = arc(.5, 2 * Math.PI * bend, 300)[0];
    assert(Math.abs(bendForSpan(half / 150) - bend) < 1e-7);
  }
  assert.equal(bendForSpan(-.1), 1);
  assert.equal(bendForSpan(1.1), 0);
});

import { gcd, phaseAt, stepSample, wrap } from './model.js';

test('both motion paths arrive at the same values for every allowed count and frequency', () => {
  for (let n=2; n<=64; n++) for (let k=0; k<n; k++) {
    for (const direction of [-1, 1]) for (const steps of [-5, 0, 4]) {
      for (let j=0; j<n; j++) {
        const shifted=stepSample(n,k,steps,j,'shift',direction,1);
        const turned=stepSample(n,k,steps,wrap(shifted.site,n),'rotate',direction,1);
        close(polar(shifted.angle),polar(turned.angle));
        close(polar(shifted.angle),polar(phaseAt(n,k,steps+direction,wrap(shifted.site,n))));
      }
    }
    const period=n/gcd(k,n);
    close(polar(phaseAt(n,k,period,0)),[1,0]);
    for (let m=1;m<period;m++) assert.notEqual(wrap(k*m,n),0);
  }
});

test('midstep transport keeps direction; rotation fixes roots and chooses the short arc', () => {
  const shift=stepSample(12,3,0,0,'shift',1,.5);
  const turn=stepSample(12,3,0,0,'rotate',1,.5);
  assert.deepEqual(shift,{site:.5,angle:0,turn:0});
  assert.equal(turn.site,0);
  assert.equal(turn.angle,-Math.PI/4);
  assert.equal(stepSample(12,6,0,0,'rotate',1,1).angle,-Math.PI);
  assert.equal(stepSample(12,9,0,0,'rotate',1,1).angle,Math.PI/2);
  assert.equal(Math.abs(stepSample(12,0,0,0,'rotate',1,1).turn),0);
});

import { cadence } from './model.js';
test('playback starts deliberately and scales by density and turn angle', () => {
  for(let n=2;n<=64;n++) for(let k=0;k<n;k++){
    const shift=i=>cadence(n,k,'shift',i);
    const rotation=i=>cadence(n,k,'rotate',i);
    assert.deepEqual(shift(0),{duration:.88,pause:.38});
    assert.equal(rotation(0).duration,1.02);
    for(const timing of [shift,rotation]){
      for(let i=1;i<=3;i++) assert(timing(i).duration<=timing(i-1).duration);
      assert.deepEqual(timing(3),timing(100));
    }
    assert(rotation(3).duration >= shift(3).duration);
    if(k*2===n) assert.equal(rotation(3).duration,1.02);
    if(n<=12) assert.deepEqual(shift(0),shift(3));
  }
  const {duration,pause}=cadence(64,3,'shift',3);
  assert(Math.abs((duration+pause)*64-34.92)<.01);
});
