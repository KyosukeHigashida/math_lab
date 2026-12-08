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

import { fundamentalRegion, projectFundamental, wallpaperStroke } from './model.js';

test('p4m fundamental wedge and its eight transformed representatives tile a unit square', () => {
  const origin = wallpaperStroke(fundamentalRegion, 0, false, 0, 0);
  const point = [.42, .13];
  const images = [];
  for (const reflected of [false, true]) for (let turn = 0; turn < 4; turn++) {
    const triangle = wallpaperStroke(origin, turn, reflected, 0, 0);
    assert(triangle.every(([x, y]) => Math.abs(x) <= .5 + 1e-12 && Math.abs(y) <= .5 + 1e-12));
    const image = wallpaperStroke([point], turn, reflected, 0, 0)[0];
    const translated = wallpaperStroke([point], turn, reflected, 2, -3)[0];
    assert(Math.abs(translated[0] - image[0] - 2) < 1e-12);
    assert(Math.abs(translated[1] - image[1] + 3) < 1e-12);
    images.push(image.map(x => x.toFixed(6)).join(','));
  }
  assert.equal(new Set(images).size, 8);
  assert(projectFundamental([.1, .3]).every(value => Math.abs(value - .2) < 1e-12));
  assert(projectFundamental([.9, .2]).every((value, i) => Math.abs(value - [.5, .2][i]) < 1e-12));
});

import { foldWallpaperStroke, p4Region, wallpaperStrokeDistance } from './model.js';

test('p4 uses four proper rotations and one quadrant as its fundamental region', () => {
  const interior = [.41, .17];
  const quadrants = new Set();
  for (let turn = 0; turn < 4; turn++) {
    const [point, xAxis, yAxis] = wallpaperStroke([interior, [1, 0], [0, 1]], turn, false, 0, 0);
    quadrants.add(point.map(Math.sign).join(','));
    assert(Math.abs(xAxis[0] * yAxis[1] - xAxis[1] * yAxis[0] - 1) < 1e-12);
    assert(wallpaperStroke(p4Region, turn, false, 0, 0).every(p => p.every(v => Math.abs(v) <= .5 + 1e-12)));
    const b = wallpaperStroke([interior], turn, false, 3, -1)[0];
    assert(Math.abs(b[0] - point[0] - 3) < 1e-12 && Math.abs(b[1] - point[1] + 1) < 1e-12);
  }
  assert.equal(quadrants.size, 4);
});

test('the p4 to p4m coordinate fold keeps the actual diagonal crossing in the stroke', () => {
  const original = [[.35, .10], [.10, .35], [.32, .30]];
  const folded = foldWallpaperStroke(original);
  assert.equal(folded.length, 5);
  assert(folded.every(([x,y]) => 0 <= y && y <= x && x <= .5));
  assert(Math.abs(folded[1][0] - .225) < 1e-12);
  assert.equal(folded[1][0], folded[1][1]);
  assert.deepEqual(folded[0], folded[2]);
  assert.equal(wallpaperStrokeDistance([[.1,.1],[.4,.1]], [.25,.1]), 0);
  assert(Math.abs(wallpaperStrokeDistance([[.1,.1],[.4,.1]], [.25,.2]) - .1) < 1e-12);
});
