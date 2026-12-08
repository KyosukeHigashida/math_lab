import test from 'node:test';import assert from 'node:assert/strict';import {initial,step,centroid,spread,modePair,modeNorm,contraction} from './model.js';
test('平均：重心保存、凸包内、広がり非増加、両端条件と収束',()=>{
 const seed=initial(),c=centroid(seed);const bounds=[0,1].map(axis=>[Math.min(...seed.map(v=>v[axis])),Math.max(...seed.map(v=>v[axis]))]);assert.deepEqual(step(seed,0),seed);assert.deepEqual(step(seed,1),[...seed.slice(1),seed[0]]);
 for(const alpha of [.05,.25,.5,.75,.95]){let p=seed;for(let t=0;t<150;t++){const next=step(p,alpha);assert(spread(next)<=spread(p)+1e-12);centroid(next).forEach((v,i)=>assert(Math.abs(v-c[i])<1e-12));assert(next.every(v=>v.every((x,axis)=>x>=bounds[axis][0]-1e-12&&x<=bounds[axis][1]+1e-12)));p=next;}}
 let p=seed;for(let t=0;t<100;t++)p=step(p);assert(spread(p)<1e-15);
});


test('Fourier pairs reconstruct the shape and contract at their own fixed ratios', () => {
  const points = initial();
  const center = centroid(points), slow = modePair(points, 1), fast = modePair(points, 2);
  const near = (a, b) => assert(Math.abs(a-b) < 1e-12);
  points.forEach((point, i) => point.forEach((value, axis) => {
    near(value, center[axis] + slow[i][axis] + fast[i][axis]);
  }));
  near(spread(points), modeNorm(slow)**2 + modeNorm(fast)**2);
  assert(modeNorm(fast) > .4 * modeNorm(slow), "the default shape makes both mode pairs visible");
  for (const ratio of [0, .1, .5, .9, 1]) {
    const stepped = step(points, ratio);
    for (const [k, pair] of [[1, slow], [2, fast]]) {
      near(modeNorm(modePair(stepped,k)), modeNorm(pair) * contraction(ratio,k));
    }
  }
  assert(contraction(.5, 2) < contraction(.5, 1));
  near(modeNorm(modePair(step(points),1)), modeNorm(slow) * Math.cos(Math.PI / 5));
});
