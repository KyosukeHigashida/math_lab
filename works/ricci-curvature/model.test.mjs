import {test} from 'node:test';
import assert from 'node:assert/strict';
import {beam,models} from './model.js';
const near=(a,b,e=1e-9)=>assert(Math.abs(a-b)<e,`${a} != ${b}`);
test('a product has unequal Jacobi directions and trace depends on heading',()=>{
  near(beam('product',0,1.3).ricci,1);
  near(beam('product',Math.PI/2,1.3).ricci,0);
  near(beam('product',Math.PI/2,1.3).ratio,1);
  for(const name of ['flat','sphere','hyper']) {
    const a=beam(name,.71,1.2);
    near(a.ricci,(models[name].dimension-1)*models[name].k);
    near(a.scales[0],a.scales[1]);
  }
});
test('zero trace does not imply no deformation or finite volume equality',()=>{
  const a=beam('balanced',Math.PI/4,1.45);
  near(a.ricci,0);
  assert(a.scales[0]<a.scales[1]&&a.scales[1]<a.scales[2]);
  assert(Math.abs(a.ratio-1)>1e-4);
});
test('the determinant coefficient recovers the trace at small distance',()=>{
  const t=.006;
  for(const model of Object.keys(models)) {
    const a=beam(model,.62,t);
    near((1-a.ratio)*6/t**2,a.ricci,2e-5);
    near(beam(model,.62,0).ratio,1);
  }
});
