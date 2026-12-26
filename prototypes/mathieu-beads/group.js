/* 24個の席の並べかえを扱う、ごく小さな群の計算。p[i] は「席 i の玉が行く先」。 */
(function (root) {
  const N = 24;
  const id = () => Array.from({ length: N }, (_, i) => i);
  const mul = (a, b) => a.map(x => b[x]);            // a をしてから b
  const inv = a => { const r = new Array(N); a.forEach((x, i) => { r[x] = i; }); return r; };
  const conj = (a, h) => { const r = new Array(N); a.forEach((x, i) => { r[h[i]] = h[x]; }); return r; };
  const isId = a => a.every((x, i) => x === i);
  const fixed = a => a.reduce((n, x, i) => n + (x === i), 0);
  const pow = (a, k) => { let r = id(); while (k-- > 0) r = mul(r, a); return r; };
  function cycles(a) {
    const seen = new Set(), out = [];
    for (let i = 0; i < N; i++) if (!seen.has(i)) {
      const c = []; let x = i;
      while (!seen.has(x)) { seen.add(x); c.push(x); x = a[x]; }
      out.push(c);
    }
    return out;
  }
  function transversal(gens, b) {
    const t = new Map([[b, id()]]), q = [b];
    for (const x of q) for (const g of gens) if (!t.has(g[x])) { t.set(g[x], mul(t.get(x), g)); q.push(g[x]); }
    return t;
  }
  /* 固定部分群の鎖 (Schreier-Sims)。base の先頭から順に「その席を動かさない」群へ降りる。 */
  class Chain {
    constructor(gens, first = []) {
      this.base = first.concat(id().filter(i => !first.includes(i)));
      this.lv = this.base.map(b => ({ b, gens: [], t: new Map([[b, id()]]) }));
      gens.forEach(g => this.add(g, 0));
    }
    sift(g, from = 0) {
      for (let i = from; i < N; i++) {
        const u = this.lv[i].t.get(g[this.lv[i].b]);
        if (!u) return { g, i };
        g = mul(g, inv(u));
      }
      return { g, i: N };
    }
    has(g) { return this.sift(g).i === N; }
    add(g, from) {
      const s = this.sift(g, from);
      if (s.i === N) return;
      // from..s.i の各段は g の残りを含む
      for (let k = s.i; k >= from; k--) this.extend(k, s.g);
    }
    extend(k, g) {
      const L = this.lv[k];
      L.gens.push(g); L.t = transversal(L.gens, L.b);
      for (const [x, u] of [...L.t]) for (const h of L.gens) {
        const v = L.t.get(h[x]);
        const sch = mul(mul(u, h), inv(v));
        if (!isId(sch)) this.add(sch, k + 1);
      }
    }
    order(from = 0) { let n = 1; for (let i = from; i < N; i++) n *= this.lv[i].t.size; return n; }
    gens(from = 0) { return this.lv.slice(from).flatMap(l => l.gens); }
    orbits(from = 0) {
      const g = this.gens(from), seen = new Set(), out = [];
      for (let i = 0; i < N; i++) if (!seen.has(i)) {
        const o = [...transversal(g, i).keys()]; o.forEach(x => seen.add(x)); out.push(o.sort((a, b) => a - b));
      }
      return out;
    }
    random(from = 0, rnd = Math.random) {
      let g = id();
      for (let i = N - 1; i >= from; i--) {
        const v = [...this.lv[i].t.values()];
        g = mul(g, v[Math.floor(rnd() * v.length)]);
      }
      return g;
    }
  }
  /* 群の中で a[i] を b[i] へ移すものを一つ。なければ null。 */
  function mapping(gens, a, b) {
    const c = new Chain(gens, a); let g = id();
    let want = b.slice();
    const us = [];
    for (let i = 0; i < a.length; i++) {
      const u = c.lv[i].t.get(want[i]); if (!u) return null;
      us.push(u); const w = inv(u); want = want.map(x => w[x]);
    }
    for (let i = us.length - 1; i >= 0; i--) g = mul(g, us[i]);
    return g;
  }
  function orbitOf(gens, x, act, key) {
    const seen = new Map([[key(x), x]]), q = [x];
    for (const y of q) for (const g of gens) { const z = act(y, g), k = key(z); if (!seen.has(k)) { seen.set(k, z); q.push(z); } }
    return q;
  }
  const setKey = s => s.slice().sort((a, b) => a - b).join();
  const actSet = (s, g) => s.map(x => g[x]).sort((a, b) => a - b);
  /* M24 の生成元。席 0..22 は 23 で割った余り、23 は無限遠。 */
  const M = x => ((x % 23) + 23) % 23, iv = x => { for (let y = 1; y < 23; y++) if (M(x * y) === 1) return y; };
  const QR = new Set(); for (let i = 1; i < 23; i++) QR.add(M(i * i));
  const A = id().map(x => x === 23 ? 23 : M(x + 1));
  const S = id().map(x => x === 23 ? 23 : M(x * 2));
  const G = id().map(x => x === 23 ? 0 : x === 0 ? 23 : M(-iv(x)));
  const D = id().map(x => x === 23 ? 23 : x === 0 ? 0 : QR.has(x) ? M(x * x * x * iv(9)) : M(9 * x * x * x));
  root.Mathieu = { N, id, mul, inv, conj, isId, fixed, pow, cycles, transversal, Chain, mapping, orbitOf, setKey, actSet, L23: [A, S, G], M24: [A, G, D] };
})(typeof module !== 'undefined' ? module.exports : window);
