// 数学の部分。曲線の族 y² = p(x; t) と、その上の輪(サイクル)を運ぶ計算。画面には触れない。
// 輪は、x 平面で二つの分岐点(p の根)を結ぶ「弧」で表す。弧の上にある y と −y をつなぐと、曲面の上の閉じた輪になる。
const mul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
const div = (a, b) => { const d = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const abs = a => Math.hypot(a[0], a[1]);
const sqrt = a => { const r = abs(a), u = Math.sqrt(Math.max(0, (r + a[0]) / 2)), v = Math.sqrt(Math.max(0, (r - a[0]) / 2)); return [u, a[1] < 0 ? -v : v]; };

// coef(t): 最高次が 1 の多項式の係数(低い次数から)。holes: 曲面がつぶれる t。base: 出発点
export const SCENES = [
  { id: "one", name: "穴ひとつ", genus: 1, base: [1, 0], radius: 1.75, holes: [[0, 0]], hole: .1,
    // (x² − t)(x − 2.3)
    coef: t => [[2.3 * t[0], 2.3 * t[1]], [-t[0], -t[1]], [-2.3, 0]], center: .65, R: 2.75, k: 1.9, extra: [1, 2] },
  { id: "two", name: "穴ふたつ", genus: 1, base: [0, 0], radius: 2, holes: [[-1, 0], [1, 0]], hole: .1, outer: 1.62,
    // x³ − 3x·m² − 2m³t   根がぶつかるのは t = ±1
    coef: t => { const m = .8; return [[-2 * m ** 3 * t[0], -2 * m ** 3 * t[1]], [-3 * m * m, 0], [0, 0]]; }, center: 0, R: 2.45, k: 1.7 },
  { id: "four", name: "穴よっつ", genus: 2, base: [0, 0], radius: 2.05, hole: .1, outer: 1.68,
    holes: [[1, -.62], [-1, -.62], [1, .62], [-1, .62]], five: true, center: 0, R: 2.15, k: 1.5 },
];

// 5次の族: x⁵ + a₃x³ + a₂x² + a₁x + a₀ − σt。極値がちょうど holes になる係数を、チェビシェフ多項式から少しずつ動かして求める
function solveFive(s) {
  const L = 1.55, S = L ** 5 / 16; // 16·(x/L)⁵ … を x⁵ が最高次になるよう割ったもの
  let a = [[0, 0], [5 * L ** 4 / 16, 0], [0, 0], [-20 * L * L / 16, 0]];
  let c = [1, 2, 3, 4].map(j => [L * Math.cos(j * Math.PI / 5), 0]).sort((p, q) => p[0] - q[0]);
  const start = [[1, 0], [-1, 0], [1, 0], [-1, 0]];
  const F = (x, a) => { let r = [1, 0]; for (const q of [[0, 0], a[3], a[2], a[1], a[0]]) { r = mul(r, x); r = [r[0] + q[0], r[1] + q[1]]; } return r; };
  const dF = (x, a) => { let r = [5, 0]; for (const q of [[0, 0], [3 * a[3][0], 3 * a[3][1]], [2 * a[2][0], 2 * a[2][1]], a[1]]) { r = mul(r, x); r = [r[0] + q[0], r[1] + q[1]]; } return r; };
  const ddF = (x, a) => { let r = [20, 0]; for (const q of [[0, 0], [6 * a[3][0], 6 * a[3][1]], [2 * a[2][0], 2 * a[2][1]]]) { r = mul(r, x); r = [r[0] + q[0], r[1] + q[1]]; } return r; };
  const crit = () => { for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) c[j] = sub(c[j], div(dF(c[j], a), ddF(c[j], a))); };
  for (let n = 1; n <= 40; n++) {
    const want = start.map((v, j) => [S * (v[0] + (s.holes[j][0] - v[0]) * n / 40), S * (v[1] + (s.holes[j][1] - v[1]) * n / 40)]);
    for (let it = 0; it < 5; it++) {
      crit();
      // 極値の a による微分は 1, c, c², c³ なので、4元の連立一次方程式になる
      const M = c.map((x, j) => { const x2 = mul(x, x); return [[1, 0], x, x2, mul(x2, x), sub(want[j], F(x, a))]; });
      for (let i = 0; i < 4; i++) {
        let p = i; for (let j = i; j < 4; j++) if (abs(M[j][i]) > abs(M[p][i])) p = j;
        [M[i], M[p]] = [M[p], M[i]];
        for (let j = 0; j < 4; j++) if (j !== i) { const f = div(M[j][i], M[i][i]); for (let k = i; k < 5; k++) M[j][k] = sub(M[j][k], mul(f, M[i][k])); }
      }
      a = a.map((v, i) => { const d = div(M[i][4], M[i][i]); return [v[0] + d[0], v[1] + d[1]]; });
    }
  }
  s.coef = t => [sub(a[0], [S * t[0], S * t[1]]), a[1], a[2], a[3], [0, 0]];
  s.critical = c.map(x => F(x, a).map(v => v / S));
}

export class Family {
  constructor(s) {
    this.s = s; if (s.five && !s.coef) solveFive(s);
    this.t = [...s.base]; const n = s.coef(this.t).length; this.n = n;
    this.roots = Array.from({ length: n }, (_, i) => { const r = 1.3, h = 2 * Math.PI * i / n + .4; return [r * Math.cos(h), r * Math.sin(h)]; });
    for (let i = 0; i < 200; i++) this.polish();
    this.roots.sort((a, b) => a[0] - b[0]);
    this.arcs = [];
    const home = this.roots.map(r => [...r]), found = [];
    for (const h of s.holes) { // 穴のすぐ近くでぶつかる二点を結び、出発点まで運び戻す
      this.t = [...s.base]; this.roots = home.map(r => [...r]); this.arcs = [];
      const d = sub(h, s.base), L = abs(d), near = [h[0] - d[0] / L * .02, h[1] - d[1] / L * .02];
      this.moveTo(near);
      let best = [9, 0, 0]; for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) { const e = abs(sub(this.roots[i], this.roots[j])); if (e < best[0]) best = [e, j, i]; }
      this.arcs = [this.straight(best[1], best[2])]; this.moveTo(s.base); this.settle(400);
      found.push(this.arcs[0]);
    }
    this.t = [...s.base]; this.roots = home.map(r => [...r]);
    if (s.extra) found.push(this.straight(...s.extra));
    this.arcs = found; this.arcs.forEach(a => this.refit(a)); this.settle(300);
    this.homeRoots = home; this.homeRootsNow();
    this.orient();
    this.homeArcs = this.arcs.map(copy); this.basis = this.arcs.map(a => this.periods(a));
  }
  homeRootsNow() { this.homeRoots = this.roots.map(r => [...r]); }
  reset() { this.t = [...this.s.base]; this.roots = this.homeRoots.map(r => [...r]); this.arcs = this.homeArcs.map(copy); }
  p(x, y) { let a = 1, b = 0; for (const r of this.roots) { const u = x - r[0], v = y - r[1], q = a * u - b * v; b = a * v + b * u; a = q; } return [a, b]; }
  polish() { // すべての根を同時に直す(デュラン・ケルナー法)
    const c = this.s.coef(this.t), R = this.roots;
    for (let i = 0; i < R.length; i++) { let v = [1, 0]; for (let k = c.length - 1; k >= 0; k--) { v = mul(v, R[i]); v = [v[0] + c[k][0], v[1] + c[k][1]]; }
      let w = [1, 0]; for (let j = 0; j < R.length; j++) if (j !== i) w = mul(w, sub(R[i], R[j])); R[i] = sub(R[i], div(v, w)); }
  }
  straight(i, j) { const a = this.roots[i], b = this.roots[j], x = [], N = 40; for (let k = 0; k <= N; k++) x.push(a[0] + (b[0] - a[0]) * k / N, a[1] + (b[1] - a[1]) * k / N); const arc = { i, j, x, y: null }; this.refit(arc); return arc; }
  // t をまっすぐ動かす。根と一緒に、弧も引っぱられて動く
  moveTo(to) {
    for (let guard = 0; guard < 4000; guard++) {
      const d = sub(to, this.t), L = abs(d); if (L < 1e-12) return;
      let near = 9; for (const h of this.s.holes) near = Math.min(near, abs(sub(h, this.t)));
      const st = Math.min(L, .03, Math.max(.0015, near * .09));
      this.t = st === L ? [...to] : [this.t[0] + d[0] / L * st, this.t[1] + d[1] / L * st];
      const old = this.roots.map(r => [...r]); for (let i = 0; i < 4; i++) this.polish();
      for (const a of this.arcs) { this.drag(a, old); this.relax(a, 3); this.refit(a); }
    }
  }
  settle(n) { for (const a of this.arcs) { for (let i = 0; i < n; i++) { this.relax(a, 2); if (i % 4 === 3) this.refit(a); } this.refit(a); } }
  drag(a, old) { const x = a.x, R = this.roots, far = 1 / 4 ** 4;
    for (let k = 0; k < x.length; k += 2) { let W = far, u = 0, v = 0, hit = -1;
      for (let j = 0; j < R.length; j++) { const p = x[k] - old[j][0], q = x[k + 1] - old[j][1], d = p * p + q * q; if (d < 1e-18) { hit = j; break; } const w = 1 / (d * d); W += w; u += w * (R[j][0] - old[j][0]); v += w * (R[j][1] - old[j][1]); }
      if (hit >= 0) { x[k] = R[hit][0]; x[k + 1] = R[hit][1]; } else { x[k] += u / W; x[k + 1] += v / W; } }
    this.pin(a);
  }
  pin(a) { const x = a.x, R = this.roots, n = x.length; x[0] = R[a.i][0]; x[1] = R[a.i][1]; x[n - 2] = R[a.j][0]; x[n - 1] = R[a.j][1]; }
  gap(j) { let m = 9; for (let i = 0; i < this.n; i++) if (i !== j) m = Math.min(m, abs(sub(this.roots[i], this.roots[j]))); return m; }
  // ゴムひものように張り直す。ほかの分岐点は決して乗り越えない
  relax(a, times) {
    const R = this.roots, clear = R.map((_, j) => .34 * this.gap(j)); let x = a.x;
    for (let q = 0; q < times; q++) {
      const o = x.slice();
      for (let k = 2; k < x.length - 2; k += 2) {
        const l1 = Math.hypot(o[k] - o[k - 2], o[k + 1] - o[k - 1]) + 1e-9, l2 = Math.hypot(o[k + 2] - o[k], o[k + 3] - o[k + 1]) + 1e-9;
        let u = .5 * ((o[k - 2] * l2 + o[k + 2] * l1) / (l1 + l2) - o[k]), v = .5 * ((o[k - 1] * l2 + o[k + 3] * l1) / (l1 + l2) - o[k + 1]), m = 9;
        for (let j = 0; j < R.length; j++) { if (j === a.i || j === a.j) { continue; } const p = o[k] - R[j][0], w = o[k + 1] - R[j][1], d = Math.hypot(p, w); m = Math.min(m, d); if (d < clear[j]) { const f = .12 * (clear[j] - d) / (d + 1e-9); u += p * f; v += w * f; } }
        const L = Math.hypot(u, v), cap = .12 * m; if (L > cap) { u *= cap / L; v *= cap / L; }
        x[k] = o[k] + u; x[k + 1] = o[k + 1] + v;
      }
    }
    // 刻みを、分岐点の近くほど細かく保つ
    const R2 = R, h = (p, q) => { let m = 9; for (const r of R2) m = Math.min(m, Math.hypot(p - r[0], q - r[1])); return Math.min(.055, Math.max(.0025, .28 * m)); };
    const out = [x[0], x[1]], n = x.length;
    for (let k = 2; k < n; k += 2) { const px = out[out.length - 2], py = out[out.length - 1], d = Math.hypot(x[k] - px, x[k + 1] - py), s = h((x[k] + px) / 2, (x[k + 1] + py) / 2);
      if (d > 1.25 * s) { const c = Math.min(8, Math.ceil(d / s)); for (let i = 1; i < c; i++) out.push(px + (x[k] - px) * i / c, py + (x[k + 1] - py) * i / c); }
      else if (d < .4 * s && k < n - 2) continue;
      out.push(x[k], x[k + 1]); }
    a.x = out;
  }
  // 弧の上の y を、とぎれないようにつなぐ。向きは、弧の中ほどで前の時刻の y に合わせる
  refit(a) {
    const x = a.x, n = x.length / 2, y = new Float64Array(2 * n), m = n >> 1;
    const at = (k, u, v) => { const s = sqrt(this.p(x[2 * k], x[2 * k + 1])); if (s[0] * u + s[1] * v < 0) { s[0] = -s[0]; s[1] = -s[1]; } y[2 * k] = s[0]; y[2 * k + 1] = s[1]; return s; };
    let u = 1, v = 0; if (a.mid) { [u, v] = a.mid.y; // 目印の点から、いまの中ほどまでたどる
      let best = 0, bd = 1e9; for (let k = 1; k < n - 1; k++) { const d = (x[2 * k] - a.mid.x[0]) ** 2 + (x[2 * k + 1] - a.mid.x[1]) ** 2; if (d < bd && Math.abs(k / n - a.mid.f) < .12) { bd = d; best = k; } }
      let s = [u, v]; const c = best || m; s = at(c, u, v); for (let k = c, e = Math.sign(m - c); k !== m && e; ) { k += e; s = at(k, s[0], s[1]); } [u, v] = s; }
    let s = at(m, u, v); const mid = s; for (let k = m + 1; k < n; k++) s = at(k, ...s);
    s = mid; for (let k = m - 1; k >= 0; k--) s = at(k, ...s);
    y[0] = y[1] = y[2 * n - 2] = y[2 * n - 1] = 0; a.y = y; a.mid = { x: [x[2 * m], x[2 * m + 1]], y: [...mid], f: m / n };
  }
  // 周期 ∮ xʲ dx / y (j < 種数)。輪ごとに決まる複素数
  periods(a) {
    const x = a.x, y = a.y, n = x.length / 2, out = [];
    for (let g = 0; g < this.s.genus; g++) { let S = [0, 0]; const f = k => { let w = div([1, 0], [y[2 * k], y[2 * k + 1]]); return g ? mul(w, [x[2 * k], x[2 * k + 1]]) : w; };
      for (let k = 1; k < n; k++) { const d = [x[2 * k] - x[2 * k - 2], x[2 * k + 1] - x[2 * k - 1]];
        let v; if (k === 1 || k === n - 1) { v = mul(f(k === 1 ? 1 : n - 2), d); v = [2 * v[0], 2 * v[1]]; }
        else { // y² を一次式とみなすと ∫dx/y = 2dx/(y₁+y₂)
          const q = div([2, 0], [y[2 * k] + y[2 * k - 2], y[2 * k + 1] + y[2 * k - 1]]); v = mul(q, d); if (g) v = mul(v, [(x[2 * k] + x[2 * k - 2]) / 2, (x[2 * k + 1] + x[2 * k - 1]) / 2]); }
        S = [S[0] + 2 * v[0], S[1] + 2 * v[1]]; }
      out.push(S); }
    return out;
  }
  // 出発点に戻ったとき、それぞれの輪がもとの輪の何本ぶんかを、周期から読む。行 = 輪、列 = もとの輪
  classes() {
    const N = this.arcs.length, B = this.basis; this.error = 0;
    return this.arcs.map(a => { const P = this.periods(a).flat(), M = P.map((v, r) => [...B.map(b => b.flat()[r]), v]);
      for (let i = 0; i < N; i++) { let p = i; for (let j = i; j < N; j++) if (Math.abs(M[j][i]) > Math.abs(M[p][i])) p = j; [M[i], M[p]] = [M[p], M[i]]; for (let j = 0; j < N; j++) if (j !== i) { const f = M[j][i] / M[i][i]; for (let k = i; k <= N; k++) M[j][k] -= f * M[i][k]; } }
      return M.map((r, i) => { const v = r[N] / r[i], z = Math.round(v); this.error = Math.max(this.error, Math.abs(v - z)); return z + 0; }); });
  }
  // 穴1を回ると「2本目 + 1本目」になる、というふうに向きをそろえる
  orient() {
    this.basis = this.arcs.map(a => this.periods(a)); this.homeArcs = this.arcs.map(copy);
    for (let i = 0; i + 1 < this.arcs.length; i++) { for (const q of this.loop(i)) this.moveTo(q); const m = this.classes(); this.reset();
      if (m[i + 1][i] < 0) { const flip = a => { a.y = a.y.map(v => -v); a.mid.y = a.mid.y.map(v => -v); }; flip(this.arcs[i + 1]); flip(this.homeArcs[i + 1]); this.basis = this.arcs.map(a => this.periods(a)); } }
  }
  // 出発点から穴へ近づき、一周して帰る道。which = "all" は、すべての穴の外側を回る。dir = 1 で反時計回り
  loop(which, dir = 1) {
    const b = this.s.base, out = [], ring = (c, r, a0) => { for (let i = 0; i <= 96; i++) { const h = a0 + dir * 2 * Math.PI * i / 96; out.push([c[0] + r * Math.cos(h), c[1] + r * Math.sin(h)]); } };
    if (which === "all") { ring([0, 0], this.s.outer, -Math.PI / 2); } else { const c = this.s.holes[which], d = sub(b, c), L = abs(d); ring(c, this.s.holes.length === 1 ? L : .42, Math.atan2(d[1], d[0])); }
    out.push([...b]); return out;
  }
}
const copy = a => ({ i: a.i, j: a.j, x: [...a.x], y: Float64Array.from(a.y), mid: { x: [...a.mid.x], y: [...a.mid.y], f: a.mid.f } });
// 輪への作用 M (i 行目 = 運ばれた i 番目の輪を、もとの輪で表したもの) の逆行列
export function inverse(M) { const n = M.length, A = M.map((r, i) => [...r, ...r.map((_, j) => +(i === j))]);
  for (let i = 0; i < n; i++) { let p = i; while (!A[p][i]) p++; [A[i], A[p]] = [A[p], A[i]]; const d = A[i][i]; A[i] = A[i].map(v => v / d); for (let j = 0; j < n; j++) if (j !== i) { const f = A[j][i]; A[j] = A[j].map((v, k) => v - f * A[i][k]); } }
  return A.map(r => r.slice(n).map(v => Math.round(v) + 0)); }
// コホモロジーへの作用: i 行目 = 運ばれた双対基底を、もとの双対基底で表したもの (M の逆行列の転置)
export const dual = M => { const A = inverse(M); return A.map((_, i) => A.map(r => r[i])); };
