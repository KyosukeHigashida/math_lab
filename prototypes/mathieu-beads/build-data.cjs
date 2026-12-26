/* 見せ方ごとの「守るもの」「生成元」「席の並び」を求めて data.js に書く。乱数の種は固定。 */
const m = require('./group.js').Mathieu, { mul, inv, pow, cycles, Chain, fixed } = m;
let sd = 24; const rnd = () => { sd = (sd + 0x6D2B79F5) | 0; let t = Math.imul(sd ^ (sd >>> 15), 1 | sd); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const M24 = new Chain(m.M24), type = g => cycles(g).map(c => c.length).sort((a, b) => a - b).join(' ');
const O0 = [0, 2, 5, 6, 9, 17, 20, 21], octads = m.orbitOf(m.M24, O0, m.actSet, m.setKey), isOct = new Set(octads.map(m.setKey));
const all = [...Array(24).keys()], sortK = bl => bl.map(m.setKey).sort().join('|');
const find = (ch, f, n = 4e5) => { while (n--) { const g = ch.random(0, rnd); if (f(g)) return g; } throw 'not found'; };
/* 印 (組の集まり) を保つ部分群。ordered なら組どうしの入れ替えも許さない */
function stab(blocks, order, ordered) {
  const act = (b, g) => b.map(s => m.actSet(s, g)), key = b => ordered ? b.map(m.setKey).join('|') : sortK(b);
  const t = new Map([[key(blocks), m.id()]]), q = [blocks];
  for (const b of q) for (const g of m.M24) { const c = act(b, g), k = key(c); if (!t.has(k)) { t.set(k, mul(t.get(key(b)), g)); q.push(c); } }
  if (q.length * order !== 244823040) throw `orbit ${q.length} order ${order}`;
  const gens = []; let c = new Chain(gens);
  while (c.order() < order) { const g = M24.random(0, rnd), h = mul(g, inv(t.get(key(act(blocks, g))))); if (!c.has(h)) { gens.push(h); c = new Chain(gens); } }
  return gens;
}
const P = (r, a) => [r * Math.sin(a), -r * Math.cos(a)], T = 2 * Math.PI;
const out = {};
function put(id, o) { const pos = new Array(24); o.seats.forEach(([s, xy]) => { pos[s] = xy.map(v => +v.toFixed(4)); }); if (pos.includes(undefined)) throw id; out[id] = { mark: o.mark || [], gens: o.gens, spin: o.spin, turn: o.turn, pos, order: o.seats.map(s => s[0]), dishes: o.dishes }; }
const ring = (cyc, r, off = 0) => { const n = cyc.length, k = cyc[0].length; return cyc.flatMap((c, j) => c.map((s, i) => [s, P(r, T * (i * n + j) / (n * k) + off)])); };

// 24個の輪: 位数12の元は一つおきの席を回る
const L23 = new Chain(m.L23), g12 = find(L23, g => type(g) === '12 12');
for (const [id, gens] of [['m24', m.M24], ['l23', m.L23]]) put(id, { gens, spin: g12, turn: 1 / 12, seats: ring(cycles(g12), .9), dishes: [[0, 0, .9]] });
// 1個を真ん中に、23個の輪
const A = m.L23[0]; put('p1', { mark: [[23]], gens: stab([[23]], 10200960), spin: A, turn: 1 / 23, seats: [[23, [0, 0]], ...ring([cycles(A)[0]], .9)], dishes: [[0, 0, .9], [0, 0, 0]] });
// 2個と、11個の輪が二つ
{ const g = m.L23[1], cy = cycles(g).filter(c => c.length === 11);
  const seats = [[0, [-.13, 0]], [23, [.13, 0]], ...ring([cy[0]], .9), ...ring([cy[1]], .53, T / 22)], dishes = [[0, 0, .9], [0, 0, .53], [0, 0, 0, .27]];
  put('p2', { mark: [[0, 23]], gens: stab([[0], [23]], 443520, true), spin: g, turn: 1 / 11, seats, dishes });
  put('pair', { mark: [[0, 23]], gens: stab([[0, 23]], 887040), spin: g, turn: 1 / 11, seats, dishes }); }
// 3個と、7個の輪が三つ
{ const g = find(M24, g => type(g) === '1 1 1 7 7 7'), cy = cycles(g), f = cy.filter(c => c.length === 1).map(c => c[0]), s = cy.filter(c => c.length === 7);
  const seats = [...f.map((x, i) => [x, P(.14, T * i / 3)]), ...ring([s[0]], .92), ...ring([s[1]], .67, T / 14), ...ring([s[2]], .42)], dishes = [[0, 0, .92], [0, 0, .67], [0, 0, .42], [0, 0, 0, .27]];
  put('p3', { mark: [f], gens: stab(f.map(x => [x]), 20160, true), spin: g, turn: 1 / 7, seats, dishes });
  put('triple', { mark: [f], gens: stab([f], 120960), spin: g, turn: 1 / 7, seats, dishes }); }
// 4個組が六つ
{ const g = find(M24, g => type(g) === '1 1 1 1 5 5 5 5'), cy = cycles(g), f = cy.filter(c => c.length === 1).map(c => c[0]), five = cy.filter(c => c.length === 5);
  const quad = octads.filter(o => f.every(x => o.includes(x))).map(o => o.filter(x => !f.includes(x)));
  const start = quad[0], cl = five.map(c => { const k = c.findIndex(x => start.includes(x)); return c.slice(k).concat(c.slice(0, k)); });
  const sq = (cx, cy, a) => [0, 1, 2, 3].map(j => { const p = P(.155, a + T * (j + .5) / 4); return [cx + p[0], cy + p[1]]; });
  const seats = sq(0, 0, 0).map((p, j) => [f[j], p]), dishes = [[0, 0, 0, .3]];
  for (let k = 0; k < 5; k++) { const c = P(.71, T * k / 5); sq(...c, T * k / 5).forEach((p, j) => seats.push([cl[j][k], p])); dishes.push([...c, 0, .3]); }
  put('p4', { mark: [f], gens: stab(f.map(x => [x]), 960, true), spin: g, turn: 1 / 5, seats, dishes });
  put('sextet', { mark: [f, ...quad], gens: stab([f, ...quad], 138240), spin: g, turn: 1 / 5, seats, dishes }); }
// 八つ組と、残りの16個
{ const gens = stab([O0], 322560), c = new Chain(gens), g = find(c, g => type(g) === '4 4 4 4 4 4'), cy = cycles(g);
  const a = cy.filter(c => O0.includes(c[0])), b = cy.filter(c => !O0.includes(c[0]));
  const seats = [...ring(a, .4), ...ring(b, .88)], dishes = [[0, 0, .4], [0, 0, .88]], five = seats.slice(0, 8).map(s => s[0]).slice(0, 5);
  put('octad', { mark: [O0], gens, spin: g, turn: 1 / 4, seats, dishes });
  put('p5', { mark: [five], gens: stab(five.map(x => [x]), 48, true), seats, dishes }); }
// 八つ組が三つ
{ const B = octads.find(o => o.every(x => !O0.includes(x)) && true), C = all.filter(x => !O0.includes(x) && !B.includes(x)); if (!isOct.has(m.setKey(C))) throw 'trio';
  const bl = [O0, B, C], gens = stab(bl, 64512), g = find(new Chain(gens), g => type(g) === '3 3 3 3 3 3 3 3' && !m.actSet(O0, g).every((x, i) => x === O0[i]));
  const seats = [], dishes = [];
  for (let k = 0; k < 3; k++) { const a = T * k / 3, c = P(.56, a); dishes.push([...c, .3, .43]); O0.forEach((x, j) => { const p = P(.3, a + T * j / 8); seats.push([pow(g, k)[x], [c[0] + p[0], c[1] + p[1]]]); }); }
  put('trio', { mark: bl, gens, spin: g, turn: 1 / 3, seats, dishes }); }
// 12個組が二つ
{ let D; for (const o of octads) if (o.filter(x => O0.includes(x)).length === 2) { D = all.filter(x => O0.includes(x) !== o.includes(x)); break; }
  const E = all.filter(x => !D.includes(x)), g12_ = stab([D, E], 95040, true), g = find(new Chain(g12_), g => type(g) === '6 6 6 6'), cy = cycles(g);
  const seats = [...ring(cy.filter(c => D.includes(c[0])), .9), ...ring(cy.filter(c => E.includes(c[0])), .52)], dishes = [[0, 0, .9], [0, 0, .52]];
  put('m12', { mark: [D, E], gens: g12_, spin: g, turn: 1 / 6, seats, dishes });
  put('m12x2', { mark: [D, E], gens: stab([D, E], 190080), spin: g, turn: 1 / 6, seats, dishes }); }
// 3個組が八つ: 24席すべてを行き来する位数168の群
{ let gens, c; const root = (g, k) => { const n = cycles(g).reduce((l, c) => { let x = l; while (x % c.length) x += l; return x; }, 1); return n % k ? null : pow(g, n / k); };
  for (;;) { const a = root(M24.random(0, rnd), 3), b = root(M24.random(0, rnd), 2); if (!a || !b || fixed(a) || fixed(b)) continue;
    if (cycles(mul(a, b)).some(c => c.length !== 7 && c.length !== 1)) continue; c = new Chain([a, b]); if (c.order() === 168 && c.orbits().length === 1) { gens = [a, b]; break; } }
  const g = find(c, g => type(g) === '1 1 1 7 7 7'), cy = cycles(g), f = cy.filter(c => c.length === 1).map(c => c[0]);
  const bl = m.orbitOf(gens, f.slice().sort((a, b) => a - b), m.actSet, m.setKey); if (bl.length !== 8) throw 'octern';
  const s0 = bl.find(b => !m.setKey(b).split(',').some(x => f.includes(+x))), cl = cy.filter(c => c.length === 7).map(c => { const k = c.findIndex(x => s0.includes(x)); return c.slice(k).concat(c.slice(0, k)); });
  const seats = f.map((x, i) => [x, P(.13, T * i / 3)]), dishes = [[0, 0, 0, .27]];
  for (let k = 0; k < 7; k++) { const a = T * k / 7, q = P(.72, a); dishes.push([...q, 0, .27]); cl.forEach((c, j) => { const p = P(.13, a + T * j / 3); seats.push([c[k], [q[0] + p[0], q[1] + p[1]]]); }); }
  put('l7', { mark: bl, gens, spin: g, turn: 1 / 7, seats, dishes }); }
require('fs').writeFileSync(__dirname + '/data.js', '/* build-data.cjs が書き出したもの。pos は席の位置、dishes は盆の溝 [x, y, 輪の半径, 皿の半径] */\n(function(r){r.SCENES=' + JSON.stringify(out).replace(/"(\w+)":\{"mark/g, '\n$1:{"mark') + ';})(typeof module!=="undefined"?module.exports:window);\n');
for (const k in out) { const c = new Chain(out[k].gens); console.log(k, c.order(), c.orbits().map(o => o.length).join('+'), out[k].spin ? type(out[k].spin) : '-'); }
