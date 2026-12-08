import test from 'node:test';import assert from 'node:assert/strict';import {matrix,apply,cell,determinant} from './model.js';
const close=(a,b)=>assert(Math.abs(a-b)<1e-10);
test('composition agrees with successive shears and preserves signed cell area',()=>{for(const a of [-1,-.6,0,.37,1])for(const b of [-1,-.2,0,.5,1])for(const order of ['xy','yx']){const m=matrix(a,b,order);close(determinant(m),1);const [x,y]=[.83,-.24],expected=order==='xy'?[x+a*y,y+b*(x+a*y)]:[x+a*(y+b*x),y+b*x];apply(m,[x,y]).forEach((v,i)=>close(v,expected[i]));const c=cell(m);close(c.reduce((s,p,i)=>{const q=c[(i+1)%4];return s+p[0]*q[1]-p[1]*q[0];},0)/2,1);}});
test('order commutes exactly when one shear is zero; shared tile edges match',()=>{assert.notDeepEqual(matrix(.6,.5,'xy'),matrix(.6,.5,'yx'));assert.deepEqual(matrix(0,.5,'xy'),matrix(0,.5,'yx'));const m=matrix(.6,.5),left=cell(m),right=cell(m,1,0);assert.deepEqual(left[1],right[0]);assert.deepEqual(left[2],right[3]);});

import { composeShears, shearHandle } from './model.js';

test('an arbitrary shear chain agrees with successive vertex transforms and preserves area throughout playback', () => {
  const operations = [{ axis: 'x', amount: .6 }, { axis: 'y', amount: -.4 }, { axis: 'x', amount: .8 }, { axis: 'y', amount: .5 }];
  const points = [[0, 0], [0, 1], [1, 0], [.35, -.7]];
  for (let progress = 0; progress <= operations.length; progress += .125) {
    const matrix = composeShears(operations, progress);
    assert(Math.abs(determinant(matrix) - 1) < 1e-12);
    for (const point of points) {
      const expected = operations.reduce(([x, y], operation, i) => {
        const amount = operation.amount * Math.min(1, Math.max(0, progress - i));
        return operation.axis === 'x' ? [x + y * amount, y] : [x, y + x * amount];
      }, point);
      assert(apply(matrix, point).every((value, i) => Math.abs(value - expected[i]) < 1e-12));
    }
  }
  operations.forEach((operation, index) => {
    const { base, direction } = shearHandle(operations, index);
    assert(Math.hypot(...direction) > 0);
    const position = base.map((coordinate, i) => coordinate + direction[i] * operation.amount);
    assert(points.some(point => apply(composeShears(operations), point).every((value, i) => Math.abs(value - position[i]) < 1e-12)));
  });
});
