/* 画面に書いた数と組み合わせの正しさ: node check.test.cjs */
const assert = require('assert'), S = require('./model.js').Steiner, { range, sides } = S;
const sub = (a, t) => t ? a.flatMap((x, i) => sub(a.slice(i + 1), t - 1).map(r => [x, ...r])) : [[]];
function exact(blocks, t, n) { const c = new Map(); blocks.forEach(b => sub(b.slice().sort((x, y) => x - y), t).forEach(s => c.set(s.join(), (c.get(s.join()) || 0) + 1))); const all = sub(range(n), t); assert.equal(c.size, all.length); assert([...c.values()].every(v => v === 1)); return [blocks.length, all.length]; }
assert.deepEqual(exact(S.fano, 2, 7), [7, 21]); assert.deepEqual(exact(S.turned(9), 2, 9), [12, 36]); assert.deepEqual(exact(S.eight, 3, 8), [14, 56]);
const O = S.octads(); assert.deepEqual(exact(O, 5, 24), [759, 42504]); assert.equal(42504 / sub(range(8), 5).length, 759);
// 23回まわしても表は変わらず、形は33種類
const key = b => b.slice().sort((x, y) => x - y).join(), K = new Set(O.map(key)), rot = b => b.map(x => x === 23 ? 23 : (x + 1) % 23); assert(O.every(b => K.has(key(rot(b)))));
{ const seen = new Set(); let n = 0; for (const b of O) if (!seen.has(key(b))) { n++; let c = b; for (let i = 0; i < 23; i++) { seen.add(key(c)); c = rot(c); } } assert.equal(n, 33); }
for (let n = 3; n <= 21; n++) { const m = S.make(n); assert.equal(!!m, (n - 1) % 2 === 0 && n * (n - 1) / 2 % 3 === 0, n); if (m) exact(m, 2, n); if (n <= 9 && n > 3) assert.equal(!!S.finish(n, []), !!m, 'finish ' + n); }
// 7人は行き止まりになりうる。どう完成させても、見本に席がえできる
let stuck = 0, done = 0; for (const n of [7, 9]) for (let t = 0; t < 300; t++) { const b = []; for (;;) { const o = S.open(n, b); if (!o.length) break; b.push(o[Math.random() * o.length | 0]); } const full = b.length === n * (n - 1) / 6; full ? done++ : stuck++; if (!full) assert.equal(S.finish(n, b), null); const f = full ? b : S.finish(n, []), to = S.reseat(n, f), T = new Set(S.turned(n).map(key)); assert(f.every(x => T.has(key(x.map(p => to[p]))))); }
assert(stuck && done); console.log({ stuck, done });
// 6人は最大4回
{ let best = 0; const go = b => { best = Math.max(best, b.length); S.open(6, b).forEach(t => { if (!b.length || t.join() > b[b.length - 1].join()) go([...b, t]); }); }; go([]); assert.equal(best, 4); }
// 7人の輪を回す三角形: 5種類の形のうち、うまくいくのは2種類
{ const seen = new Set(); let shapes = 0, good = 0; sub(range(7), 3).forEach(t => { if (seen.has(key(t))) return; shapes++; const c = range(7).map(i => t.map(x => (x + i) % 7)); c.forEach(x => seen.add(key(x))); if (new Set(c.flatMap(x => sides(7, x))).size === 21) good++; }); assert.deepEqual([shapes, good], [5, 2]); }
console.log('ok');
// 解説の数: i 人を選んだときに残る組の数と、差集合 {0,1,3}
{ const C = (n, k) => { let r = 1; for (let i = 0; i < k; i++) r = r * (n - i) / (i + 1); return r; }; assert.deepEqual(range(6).map(i => C(24 - i, 5 - i) / C(8 - i, 5 - i)), [759, 253, 77, 21, 5, 1]); assert.deepEqual([0, 1, 3].flatMap(a => [0, 1, 3].filter(b => b !== a).map(b => (a - b + 7) % 7)).sort(), [1, 2, 3, 4, 5, 6]); }
