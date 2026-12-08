import test from 'node:test';import assert from 'node:assert/strict';import {orbit} from './model.js';
test('cyclic and dihedral orbit–stabilizer, axes and origin',()=>{for(let n=2;n<=12;n++)for(const mirror of [false,true])for(const r of [0,1,245])for(const a of [0,Math.PI/n,Math.PI/n*.37]){const o=orbit(n,mirror,r,a);assert.equal(o.images.length*o.stabilizer,o.order);for(const p of o.images)assert(Math.abs(Math.hypot(p.x,p.y)-r)<1e-8);if(r===0)assert.equal(o.images.length,1);else assert.equal(o.images.length,mirror&&a!==0&&a!==Math.PI/n?2*n:n);}});
test('orbit is closed under rotation and reflection',()=>{for(let n=2;n<=12;n++){const {images}=orbit(n,true,123,.123);for(const p of images){const t=2*Math.PI/n;for(const [x,y] of [[p.x*Math.cos(t)-p.y*Math.sin(t),p.x*Math.sin(t)+p.y*Math.cos(t)],[p.x,-p.y]])assert(images.some(q=>Math.hypot(q.x-x,q.y-y)<1e-7));}}});

import { transformStroke } from './model.js';

test('a fixed anchor can have two different reflected strokes', () => {
  const seed = [[30, 0], [31, 15], [34, 24]];
  const reversed = transformStroke(seed, 24, 0, true);
  assert.equal(reversed[0][0], seed[0][0]);
  assert.equal(Math.abs(reversed[0][1]), seed[0][1]);
  assert.deepEqual(reversed.slice(1), [[31, -15], [34, -24]]);
  assert.equal(orbit(24, true, 30, 0).images.length, 24);
  for (let turn = 0; turn < 24; turn++) {
    const rotated = transformStroke(seed, 24, turn, false);
    assert(Math.abs(Math.hypot(...rotated[2]) - Math.hypot(...seed[2])) < 1e-10);
  }
});
