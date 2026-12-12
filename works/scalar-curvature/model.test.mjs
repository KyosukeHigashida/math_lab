import {test} from 'node:test';
import assert from 'node:assert/strict';
import {density,models,particles,volumeRatio,MAX_RADIUS} from './model.js';
test('volume ratio against the analytic constant-curvature integral',()=>{
  for(const r of [.4,1,MAX_RADIUS]) {
    assert(Math.abs(volumeRatio('sphere',r)-3*(2*r-Math.sin(2*r))/(4*r**3))<1e-6);
    assert(Math.abs(volumeRatio('hyper',r)-3*(Math.sinh(2*r)-2*r)/(4*r**3))<3e-6);
    assert.equal(volumeRatio('flat',r),1);
  }
});
test('small-radius coefficient and finite-volume distinction at zero scalar',()=>{
  const r=.015;
  for(const [model,data] of Object.entries(models)) {
    assert.equal(volumeRatio(model,0),1);
    assert(Math.abs((1-volumeRatio(model,r))*6*(data.dimension+2)/r**2-data.scalar)<.001);
  }
  assert(Math.abs(volumeRatio('balanced',1.4)-1)>.0001);
  for(const q of [0,.21,.5,1])assert(density('balanced',1.4,q)>0);
  assert(Math.abs(volumeRatio('balanced',1.4)-volumeRatio('balanced',1.4,64))<1e-7);
});
test('seeded samples in both dimensions preserve identity and are normalized',()=>{
  for(const n of [3,4]){
    assert.deepEqual(particles(n),particles(n));
    assert.notDeepEqual(particles(n,5),particles(n,6));
    assert(particles(n).every(p=>p.r>0&&p.r<1&&Math.abs(Math.hypot(...p.u)-1)<1e-13));
  }
});
