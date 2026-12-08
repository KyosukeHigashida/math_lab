import test from 'node:test';import assert from 'node:assert/strict';import {thresholds,flood,threshold,components,largestMerge} from './model.js';
test('水路：端点、直交接続、単調性、境目の左右',()=>{
 assert.equal(flood([.1,.9,.9,.1],.5,2).spans,false,'斜めには流れない');
 assert.equal(flood([.1,.9,.1,.9],.5,2).spans,true);
 for(const seed of [1,71,72,123]){const v=thresholds(24,seed);assert.deepEqual(v,thresholds(24,seed));assert(!flood(v,0).spans);assert(flood(v,1).spans);
 let prev=Array(v.length).fill(false);for(let p=0;p<=1;p+=.05){const r=flood(v,p);prev.forEach((wet,i)=>{if(wet)assert(r.wet[i]);});prev=r.wet;}
 const t=threshold(v);assert(!flood(v,t).spans);const r=flood(v,t+Number.EPSILON);assert(r.spans);assert(r.path[0]>=24*23);assert(r.path.at(-1)<24);r.path.slice(1).forEach((i,k)=>{const j=r.path[k];assert(Math.abs(i%24-j%24)+Math.abs(Math.floor(i/24)-Math.floor(j/24))===1);});
 }
});

test('96×96の地形で最後の一マスを開くと下端に最短経路が現れる', () => {
 const n = 96;
 const values = thresholds(n, 71);
 const level = threshold(values, n);
 const before = flood(values, level, n);
 const after = flood(values, level + Number.EPSILON, n);
 assert.equal(before.spans, false);
 assert.equal(after.spans, true);
 assert.equal(after.open.filter((open, i) => open && !before.open[i]).length, 1);
 assert(after.path.includes(values.indexOf(level)));
 assert.equal(after.path.length - 1, Math.min(...after.distance.slice(-n).filter(d => d >= 0)));
 for (let i = 0; i < after.path.length; i++) {
  assert.equal(after.distance[after.path[i]], after.path.length - i - 1);
 }
});

test('開いた二成分が一マスの開通によって合流する', () => {
 const before = components([true, false, true, false, false, false, false, false, true], 3);
 const after = components([true, true, true, false, false, false, false, false, true], 3);
 assert.deepEqual(before.sizes, [1, 1, 1]);
 assert.deepEqual(after.sizes, [3, 1]);
 assert.equal(after.largest, 0);
 assert.deepEqual(largestMerge(before, after), { id: 0, parents: new Set([0, 1]) });
 assert.equal(largestMerge(after, before), null);
});

test('固定された開閉は水準を変更しても有効で地形の値を変えない', () => {
 const values = [.2, .8, .2, .8];
 const edits = new Map([[2, false], [3, true]]);
 assert.equal(flood(values, .5, 2).spans, true);
 assert.equal(flood(values, .5, 2, edits).spans, false);
 assert.deepEqual(flood(values, 0, 2, edits).open, [false, false, false, true]);
 assert.deepEqual(flood(values, 1, 2, edits).open, [true, true, false, true]);
 assert.deepEqual(values, [.2, .8, .2, .8]);
});

test('成分の合流では最大の重なりの色を残し、分裂では主な断片が色を引き継ぐ', async () => {
 const { componentColors } = await import('./model.js');
 const before = { labels: [0, 0, 0, -1, 1], sizes: [60, 26] };
 const merge = { labels: [0, 0, 0, 0, 0], sizes: [87] };
 assert.deepEqual(componentColors(merge, 3, before, [2, 1]), [2]);
 assert.deepEqual(componentColors(before, 3, merge, [2]), [2, 0]);
 assert.deepEqual(componentColors(before, 3), [0, 1]);
});

test('連結の変化と起点を正しく対応付ける', async () => {
 const { topologyChange } = await import('./model.js');
 const open = components([true, true, true, false, false, false, false, false, true], 3);
 const split = components([true, false, true, false, false, false, false, false, true], 3);
 assert.deepEqual(topologyChange(open, split, 3), { kind:'split', oldIds:[0], newIds:[0,1], changes:[1], witness:[1] });
 assert.deepEqual(topologyChange(split, open, 3), { kind:'merge', oldIds:[0,1], newIds:[0], changes:[1], witness:[1] });
 assert.equal(topologyChange(open, open, 3), null);
});

test('複数マスの橋を選び、つながりに寄与しない新規枝を除く', async () => {
 const { topologyChange } = await import('./model.js');
 const configuration = cells => components(Array.from({ length: 25 }, (_, cell) => cells.includes(cell)), 5);
 const isolated = configuration([10, 14]);
 const joined = configuration([6, 10, 11, 12, 13, 14, 18]);
 for (const [before, after] of [[isolated, joined], [joined, isolated]]) {
  const change = topologyChange(before, after, 5);
  assert.deepEqual(change.changes, [6, 11, 12, 13, 18]);
  assert.deepEqual(change.witness.toSorted((a, b) => a - b), [11, 12, 13]);
 }
 const old = configuration([5, 6, 10, 14]);
 const mixed = configuration([5, 10, 11, 12, 13, 14]);
 assert.deepEqual(topologyChange(old, mixed, 5).witness, []);
});
