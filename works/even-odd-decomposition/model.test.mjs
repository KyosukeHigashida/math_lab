import assert from 'node:assert/strict';
import test from 'node:test';
import { construction, initial, interpolate, parts, points } from './model.js';

const close = (a,b) => assert(Math.abs(a-b)<1e-12, `${a} ≠ ${b}`);

test('interpolant passes all seven editable nodes, commutes with reflection, and is linear', () => {
  points.forEach((x,i) => close(interpolate(initial,x),initial[i]));
  const other = [1,-2,2,-1,0,1,-2];
  const reversed = [...initial].reverse();
  for (let i=0;i<=300;i++) {
    const x = -3+i/50;
    close(interpolate(reversed,x),interpolate(initial,-x));
    close(interpolate(initial.map((v,j)=>v+other[j]),x),interpolate(initial,x)+interpolate(other,x));
  }
});

test('both components are projections with opposite parity and recover the edited original', () => {
  const edits = [...initial]; edits[1] = 2.25; edits[4] = -2.25;
  for (let i=0;i<=300;i++) {
    const x = -3+i/50, a=parts(edits,x), b=parts(edits,-x);
    close(a.even,b.even); close(a.odd,-b.odd); close(a.even+a.odd,a.original);
  }
  close(parts(edits,0).odd,0);
  assert.notEqual(parts(edits,1).odd,0);
});

test('the five animated operations have the stated geometric endpoints', () => {
  for (const x of [-3,-1.25,0,2.1,3]) {
    const a = parts(initial,x);
    const mirror = construction(initial,1,1,-x);
    const invert = construction(initial,3,1,-x);
    close(mirror[0],x); close(mirror[1],a.mirror);
    close(invert[0],x); close(invert[1],a.inverted);
    close(construction(initial,1,.5,x)[1],a.original);
    close(construction(initial,3,.5,x)[1],0);
    close(construction(initial,2,1,x)[1],a.even);
    close(construction(initial,4,1,x)[1],a.odd);
    close(construction(initial,5,0,x)[1],a.odd);
    close(construction(initial,5,1,x)[1],a.original);
  }
});
