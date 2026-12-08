import test from 'node:test';
import assert from 'node:assert/strict';
import { at, cycle, amplitude, phase, pendulumAngle, maxAngle, limitState, releaseFrom } from './model.js';

const near=(x,y,tol=1e-10)=>assert(Math.abs(x-y)<tol,`${x} differs from ${y}`);
test('flow, speed, energy and period are consistent for arbitrary initial phase',()=>{
  const starts=[{q:.82,v:0},{q:.1,v:.8},{q:-.9,v:.3},{q:0,v:0}];
  for(const start of starts)for(const t of [.01,Math.PI/2,Math.PI,8.41]){
    const x=at(start,t), stepped=at(at(start,t/3),t*2/3), period=at(start,t+cycle);
    near(x.q,stepped.q);near(x.v,stepped.v);
    near(x.q,period.q);near(x.v,period.v);
    near(amplitude(start),amplitude(x));
    const a=at(start,t-1e-5), b=at(start,t+1e-5);
    near((b.q-a.q)/2e-5,x.v,1e-8);
    near((b.v-a.v)/2e-5,-x.q,1e-8);
    const phi=phase(start);
    near(x.q,phi===null?0:amplitude(start)*Math.cos(t+phi));
  }
});
test('editing is bounded, release has zero speed, and pendulum stays small-angle',()=>{
  const start=limitState(4,-3);
  near(start.q,.8);near(start.v,-.6);
  assert.equal(phase({q:0,v:0}),null);
  for(const q of [-10,-.4,0,.6,12]){
    const release=releaseFrom(q);
    assert.equal(release.v,0);
    assert(amplitude(release)<=1);
    for(let t=0;t<cycle;t+=.1){
      const angle=pendulumAngle(at(release,t));
      assert(Math.abs(angle)<=maxAngle+1e-10);
      assert(Math.abs(Math.sin(angle)-angle)<.0014);
    }
  }
});
