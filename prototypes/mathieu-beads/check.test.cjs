/* 画面の文章に書いた数と、図の回転・包含関係を確かめる: node check.test.cjs */
const assert = require('assert'), m = require('./group.js').Mathieu, S = require('./data.js').SCENES; global.window = {}; require('./words.js');
const { Chain, conj, mapping, mul, inv, pow, cycles, fixed } = m, N = window.NODES, M24 = new Chain(m.M24);
const sizes = (g, p = []) => new Chain(g, p).orbits(p.length).map(o => o.length).sort((a, b) => b - a).join('+');
for (const [k, s] of Object.entries(S)) {
  const c = new Chain(s.gens); s.gens.forEach(g => assert(M24.has(g), k));
  if (s.spin) { assert(c.has(s.spin), k + ' spin'); const a = 2 * Math.PI * s.turn; s.spin.forEach((t, i) => { if (t !== i) { const [x, y] = s.pos[i], q = s.pos[t]; assert(Math.hypot(x * Math.cos(a) - y * Math.sin(a) - q[0], x * Math.sin(a) + y * Math.cos(a) - q[1]) < 1e-3, k + ' rotates'); } }); }
  for (let i = 0; i < 24; i++) for (let j = 0; j < i; j++) assert(Math.hypot(s.pos[i][0] - s.pos[j][0], s.pos[i][1] - s.pos[j][1]) > .2, `${k} overlap`);
}
const grp = {}; // 家系図の各点の群。線は同じ見本の中での本当の包含を確かめる
for (const n of N) { const g = n.mark === 'free' ? (n.k ? S['p' + n.k].gens : m.M24) : S[n.mark].gens, pins = n.mark === 'm12' ? S.m12.mark[0].slice(0, n.k) : [];
  const c = new Chain(g, pins); grp[n.id] = c.gens(pins.length); assert.equal(c.order(pins.length), n.order, n.id); console.log(n.id, n.math, n.order, sizes(g, pins)); }
const rows = N.slice().sort((a, b) => b.order - a.order).map(n => n.row); assert.deepEqual(rows, rows.slice().sort((a, b) => a - b));
for (const [a, b] of [['pair', 'p2'], ['triple', 'p3'], ['sextet', 'p4'], ['octad', 'p5'], ['m12x2', 'm12'], ['m12', 'm11'], ['m11', 'm10'], ['m10', 'm9'], ['m9', 'm8']]) { const c = new Chain(grp[a]); if (['m12x2'].includes(a)) assert.deepEqual(S.m12.mark, S.m12x2.mark); assert(grp[b].every(g => c.has(g)), a + '>' + b); }
// 八つ組
const oct = m.orbitOf(m.M24, S.octad.mark[0].slice().sort((a, b) => a - b), m.actSet, m.setKey), is = new Set(oct.map(m.setKey)); assert.equal(oct.length, 759);
for (let t = 0; t < 300; t++) { const p = []; while (p.length < 5) { const x = Math.random() * 24 | 0; if (!p.includes(x)) p.push(x); }
  const o = oct.filter(o => p.every(x => o.includes(x))); assert.equal(o.length, 1); const c = new Chain(m.M24, p); assert.equal(c.order(5), 48); assert(c.orbits(5).some(q => q.length === 3 && q.every(x => o[0].includes(x)))); }
const sx = S.sextet.mark; for (let i = 0; i < 6; i++) for (let j = 0; j < i; j++) assert(is.has(m.setKey([...sx[i], ...sx[j]])));
S.trio.mark.forEach(b => assert(is.has(m.setKey(b))));
// 組の入れ替えがすべて現れるか (S6, S3, A5) と、八つ組の上の A8
const onBlocks = (g, bl) => { const im = g.map(p => bl.map(b => bl.findIndex(c => c.includes(p[b[0]])))), seen = new Set(), q = [bl.map((_, i) => i)]; seen.add(q[0].join()); for (const x of q) for (const p of im) { const y = x.map(i => p[i]); if (!seen.has(y.join())) { seen.add(y.join()); q.push(y); } } return q.length; };
assert.equal(onBlocks(S.sextet.gens, sx), 720); assert.equal(onBlocks(S.trio.gens, S.trio.mark), 6); assert.equal(onBlocks(S.p4.gens, sx.slice(1)), 60);
assert.equal(onBlocks(S.octad.gens, S.octad.mark[0].map(x => [x])), 20160); assert.equal(new Chain(S.octad.gens, S.octad.mark[0]).order(8), 16);
// 表: 5個を選ぶまでの残り方、2個だけ入れ替えたときにこわれる数
{ const pt = [0, 1, 2, 3, 4, 5, 6].slice(0, 5), left = pt.map((_, k) => oct.filter(o => pt.slice(0, k + 1).every(x => o.includes(x))).length); assert.deepEqual(left, [253, 77, 21, 5, 1]);
  for (let a = 0; a < 24; a++) for (let b = 0; b < a; b++) { const p = m.id(); p[a] = b; p[b] = a; const br = oct.filter(o => !is.has(m.setKey(o.map(x => p[x])))); assert.equal(br.length, 352); } }
// 「ばらさない」と書いた皿の分け方を守る手は、その群で全部か (八つの皿は M24 の中の軌道の大きさで確かめる)
{ const key = b => b.map(m.setKey).sort().join('|'), n = m.orbitOf(m.M24, S.l7.mark, (b, g) => b.map(s => m.actSet(s, g)), key).length; assert.equal(n * 168, 244823040); }
// 対合: 数、残る8個が八つ組、どの2席も結べる。M24 の手で残せるのは最大8個
let g; do { const r = M24.random(), n = [2, 4, 6, 8, 10, 12].find(k => m.isId(pow(r, k))); g = n && pow(r, n / 2); } while (!g || fixed(g) !== 8);
const sw = m.orbitOf(m.M24, g, conj, x => x.join()); assert.equal(sw.length, 11385); sw.forEach(x => assert(is.has(m.setKey(x.map((y, i) => y === i ? i : -1).filter(i => i >= 0)))));
for (let a = 0; a < 24; a++) for (let b = 0; b < 24; b++) if (a !== b) assert(sw.some(x => x[a] === b));
for (let i = 0; i < 20000; i++) { const f = fixed(M24.random()); assert(f <= 8 || f === 24); }
// 平面: 3個留めた残りの21点と21直線
const L = oct.filter(o => S.p3.mark[0].every(x => o.includes(x))); assert.equal(L.length, 21);
assert.equal(new Chain(S.m12.gens, S.m12.mark[0].slice(0, 5)).order(5), 1); console.log('1+1:', new Chain(S.m12.gens, [S.m12.mark[0][0], S.m12.mark[1][0]]).order(2));
console.log('ok');
