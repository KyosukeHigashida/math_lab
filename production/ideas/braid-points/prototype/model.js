// 数学の部分。画面には触れない。
// 点の配置の道のり(ブレイド)を三つの姿で持つ。
//   word    … となりどうしの入れかえの列。+i は左から i 番目と i+1 番目が反時計回りに入れかわること
//   Threads … 時刻ごとの配置を積み重ねた糸。両端を留めたまま、ぶつからずに張っていく
//   Shore   … 点を通る岸の線。点に引きずられる膜の上の線で、点を乗り越えずに縮む
export const GAP = .2;      // 玉どうしはこれより近づけない
export const LIMIT = .8;    // 玉が動ける半径。膜のふちは半径 1
export const home = n => Array.from({ length: n }, (_, i) => [n === 1 ? 0 : -.56 + 1.12 * i / (n - 1), 0]);

// ---- ブレイドの語 ----
export function freeReduce(w) { const o = []; for (const g of w) o.at(-1) === -g ? o.pop() : o.push(g); return o; }
// デホルノワの取っ手簡約。空の語になることと、ブレイドが自明であることは同値
export function handleReduce(w, max = 20000) {
  w = freeReduce(w);
  for (let guard = 0; guard < max; guard++) {
    let found = null;
    for (let q = 1; q < w.length && !found; q++) for (let p = q - 1; p >= 0; p--) {
      const a = Math.abs(w[p]), b = Math.abs(w[q]);
      if (a === b) { if (w[p] === -w[q]) found = [p, q]; break; }
      if (a === b - 1) break;
    }
    if (!found) return w;
    const [p, q] = found, j = Math.abs(w[p]), e = Math.sign(w[p]), mid = [];
    for (const g of w.slice(p + 1, q)) Math.abs(g) === j + 1 ? mid.push(-e * (j + 1), Math.sign(g) * j, e * (j + 1)) : mid.push(g);
    w = freeReduce([...w.slice(0, p), ...mid, ...w.slice(q + 1)]);
  }
  return null;
}
export const isTrivial = w => handleReduce(w)?.length === 0;
// order[s] = 席 s にいる玉
export function permutation(w, n) { const o = Array.from({ length: n }, (_, i) => i); for (const g of w) { const i = Math.abs(g) - 1; [o[i], o[i + 1]] = [o[i + 1], o[i]]; } return o; }
// 配置の列を正面から見て、交差を読む。order は左から順の玉の番号で、書きかえられる
export function readStep(order, at, out) {
  for (let again = true; again;) { again = false;
    for (let i = 0; i + 1 < order.length; i++) { const l = order[i], r = order[i + 1];
      if (at(l)[0] > at(r)[0]) { out.push(at(l)[1] < at(r)[1] ? i + 1 : -(i + 1)); order[i] = r; order[i + 1] = l; again = true; } } }
}

// ---- 糸 ----
export class Threads {
  constructor(pos) { this.ids = pos.map((_, i) => i); this.s = Array.from({ length: 30 }, () => Float64Array.from(pos.flat())); }
  copy() { const t = Object.create(Threads.prototype); t.ids = [...this.ids]; t.s = this.s.map(a => a.slice()); return t; }
  push(pos) { this.s.push(Float64Array.from(pos.flat())); }
  forget(id) { const k = this.ids.indexOf(id); this.ids.splice(k, 1); this.s = this.s.map(a => a.filter((_, i) => i >> 1 !== k)); }
  relax(times, keep = .19) {
    const n = this.ids.length;
    for (let q = 0; q < times; q++) {
      const s = this.s;
      for (let odd = 1; odd < 3; odd++) for (let k = odd; k < s.length - 1; k += 2) {
        const a = s[k - 1], x = s[k], b = s[k + 1], f = new Float64Array(2 * n);
        for (let i = 0; i < 2 * n; i++) f[i] = .45 * ((a[i] + b[i]) - 2 * x[i]);
        for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) { const u = x[2 * i] - x[2 * j], v = x[2 * i + 1] - x[2 * j + 1], d = Math.hypot(u, v); if (d < keep) { const g = .35 * (keep - d) / d; f[2 * i] += g * u; f[2 * i + 1] += g * v; f[2 * j] -= g * u; f[2 * j + 1] -= g * v; } }
        for (let i = 0; i < n; i++) { const L = Math.hypot(f[2 * i], f[2 * i + 1]), c = L > .02 ? .02 / L : 1; x[2 * i] += f[2 * i] * c; x[2 * i + 1] += f[2 * i + 1] * c; }
        for (let r = 0; r < 3; r++) for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) { const u = x[2 * i] - x[2 * j], v = x[2 * i + 1] - x[2 * j + 1], d = Math.hypot(u, v); if (d < .13) { const g = .5 * (.13 - d) / d; x[2 * i] += g * u; x[2 * i + 1] += g * v; x[2 * j] -= g * u; x[2 * j + 1] -= g * v; } }
      }
      if (q % 8 === 7) this.resample();
    }
  }
  // となりの時刻との差が大きければ間を足し、小さければ間引く。つなぎ目で糸がすり抜けないための刻み
  resample() {
    const s = this.s, o = [s[0]], far = (a, b) => { let m = 0; for (let i = 0; i < a.length; i += 2) m = Math.max(m, Math.hypot(a[i] - b[i], a[i + 1] - b[i + 1])); return m; };
    let left = s.length;
    for (let k = 1; k < s.length; k++) { const p = o.at(-1), d = far(p, s[k]);
      if (d > .05) { const c = Math.ceil(d / .04); for (let i = 1; i < c; i++) o.push(p.map((v, m) => v + (s[k][m] - v) * i / c)); left += c - 1; }
      else if (k < s.length - 1 && left > 30 && k % 2 && far(p, s[k + 1]) < .04) { left--; continue; }
      o.push(s[k]); }
    this.s = o;
  }
  word() { const order = this.ids.map((_, i) => i).sort((a, b) => this.s[0][2 * a] - this.s[0][2 * b]), out = []; for (const x of this.s) readStep(order, i => [x[2 * i], x[2 * i + 1]], out); return freeReduce(out); }
  sway() { let L = 0; for (let k = 1; k < this.s.length; k++) for (let i = 0; i < 2 * this.ids.length; i++) L += Math.abs(this.s[k][i] - this.s[k - 1][i]); return L; }
}

// ---- 岸の線 ----
const hyp = (a, b) => Math.sqrt(a * a + b * b); // Math.hypot は遅い
const MAXLEN = 90;
export class Shore {
  // x: 頂点の座標, pin: 留められた玉の番号(-1 は自由, -2 はふち)
  constructor(pos) {
    this.pos = pos.map(p => [...p]); this.x = [-1, 0]; this.pin = [-2]; this.over = false;
    [...pos.map((p, i) => [p, i]).sort((a, b) => a[0][0] - b[0][0]), [[1, 0], -2]].forEach(([p, i]) => { const a = this.x.slice(-2), c = 8; for (let k = 1; k <= c; k++) { this.x.push(a[0] + (p[0] - a[0]) * k / c, a[1] + (p[1] - a[1]) * k / c); this.pin.push(k === c ? i : -1); } });
    this.live = pos.map((_, i) => i); this.mesh();
  }
  copy() { const t = Object.create(Shore.prototype); Object.assign(t, this, { pos: this.pos.map(p => [...p]), x: this.x.slice(), pin: this.pin.slice(), live: [...this.live] }); return t; }
  forget(id) { this.live = this.live.filter(i => i !== id); this.pin = this.pin.map(p => p === id ? -1 : p); }
  measure() { let L = 0; const x = this.x; for (let k = 2; k < x.length; k += 2) L += hyp(x[k] - x[k - 2], x[k + 1] - x[k - 1]); this.len = L; this.d0 = Math.min(.2, 1.15 * Math.PI / L); this.h0 = Math.min(.045, Math.max(.014, .36 * this.d0)); return L; }
  // 玉が動いた分だけ、膜を引きずる。玉の上では玉と同じだけ、ふちでは 0
  drag(to) {
    if (this.over) { this.pos = to.map(p => [...p]); return; }
    const old = this.pos, x = this.x, D = to.map((p, i) => [p[0] - old[i][0], p[1] - old[i][1]]);
    for (let k = 0; k < x.length; k += 2) { const pin = this.pin[k >> 1]; if (pin === -2) continue; if (pin >= 0) { x[k] = to[pin][0]; x[k + 1] = to[pin][1]; continue; }
      let W = 60, u = 0, v = 0; for (const j of this.live) { const p = x[k] - old[j][0], q = x[k + 1] - old[j][1], d = p * p + q * q + 1e-12, w = 1 / (d * d); W += w; u += w * D[j][0]; v += w * D[j][1]; }
      const r = hyp(x[k], x[k + 1]), e = Math.max(0, Math.min(1, (1 - r) / .12)); x[k] += e * u / W; x[k + 1] += e * v / W; }
    this.pos = to.map(p => [...p]); this.mesh();
  }
  relax(times) { if (this.over) return;
    for (let t = 0; t < times; t++) {
      const x = this.x, N = x.length / 2, pin = this.pin, d0 = this.d0, h0 = this.h0, clear = Math.min(.1, .6 * d0), o = Float64Array.from(x), P = this.live.map(i => this.pos[i]);
      // 近くの線を探すためのます目
      const G = Math.ceil(2.1 / d0), head = new Int32Array(G * G).fill(-1), next = new Int32Array(N), at = k => { const a = Math.min(G - 1, Math.max(0, ((o[2 * k] + 1.05) / d0) | 0)), b = Math.min(G - 1, Math.max(0, ((o[2 * k + 1] + 1.05) / d0) | 0)); return a * G + b; }, cells = new Int32Array(N);
      for (let k = 0; k < N; k++) { const c = cells[k] = at(k); next[k] = head[c]; head[c] = k; }
      const reach = new Int32Array(N).fill(99); let last = -99; for (let k = 0; k < N; k++) { if (pin[k] !== -1) last = k; reach[k] = Math.min(reach[k], k - last); } last = N + 99; for (let k = N - 1; k >= 0; k--) { if (pin[k] !== -1) last = k; reach[k] = Math.min(reach[k], last - k); }
      const arc = new Float64Array(N); for (let k = 1; k < N; k++) arc[k] = arc[k - 1] + hyp(o[2 * k] - o[2 * k - 2], o[2 * k + 1] - o[2 * k - 1]);
      const toPin = new Float64Array(N).fill(9); let lp = -9; for (let k = 0; k < N; k++) { if (pin[k] >= 0) lp = arc[k]; toPin[k] = Math.min(toPin[k], arc[k] - lp); } lp = 1e9; for (let k = N - 1; k >= 0; k--) { if (pin[k] >= 0) lp = arc[k]; toPin[k] = Math.min(toPin[k], lp - arc[k]); }
      for (let k = 1; k < N - 1; k++) { if (pin[k] !== -1) continue; let u = 0, v = 0;
        for (const m of [1, Math.min(5, reach[k])]) { const a = 2 * (k - m), b = 2 * (k + m), l1 = arc[k] - arc[k - m] + 1e-9, l2 = arc[k + m] - arc[k] + 1e-9; u += .28 * ((o[a] * l2 + o[b] * l1) / (l1 + l2) - o[2 * k]); v += .28 * ((o[a + 1] * l2 + o[b + 1] * l1) / (l1 + l2) - o[2 * k + 1]); }
        const ca = (cells[k] / G) | 0, cb = cells[k] % G, ox = o[2 * k], oy = o[2 * k + 1], ak = arc[k], far = 2.4 * d0, dd = d0 * d0; let near = 9;
        for (let a = Math.max(0, ca - 1); a <= Math.min(G - 1, ca + 1); a++) for (let b = Math.max(0, cb - 1); b <= Math.min(G - 1, cb + 1); b++) for (let j = head[a * G + b]; j >= 0; j = next[j]) { const p = ox - o[2 * j], q = oy - o[2 * j + 1], e = p * p + q * q; if (e > dd || e < 1e-18 || Math.abs(arc[j] - ak) < far) continue; const d = Math.sqrt(e); if (d < near) near = d; const g = .07 * d0 * (1 - d / d0) ** 2 / d; u += g * p; v += g * q; }
        let m = 9; for (const c of P) { const p = o[2 * k] - c[0], q = o[2 * k + 1] - c[1], d = hyp(p, q); if (d < m) m = d; if (d < clear && toPin[k] > 2.2 * clear) { const g = .3 * (clear - d) / (d + 1e-9); u += g * p; v += g * q; } }
        const r = hyp(o[2 * k], o[2 * k + 1]); if (r > .985) { u -= o[2 * k] * (r - .985); v -= o[2 * k + 1] * (r - .985); }
        const L = hyp(u, v), cap = Math.min(.2 * m, .3 * d0, .4 * near); const c = L > cap ? cap / L : 1; x[2 * k] = o[2 * k] + u * c; x[2 * k + 1] = o[2 * k + 1] + v * c;
        // 玉のすぐそばには入れない。ここをすり抜けると、模様が別のものになってしまう
        if (toPin[k] > 2.2 * clear) for (const b of P) { const p = x[2 * k] - b[0], q = x[2 * k + 1] - b[1], d = hyp(p, q), w = .4 * clear; if (d < w) { const g = Math.min(w, d * 1.15) / (d + 1e-12); x[2 * k] = b[0] + p * g; x[2 * k + 1] = b[1] + q * g; } } }
      this.mesh();
    }
  }
  mesh() { // 刻みは、玉の近くほど細かい
    this.measure(); if (this.len > MAXLEN) { this.over = true; return; }
    const x = this.x, pin = this.pin, h0 = this.h0, P = this.live.map(i => this.pos[i]), X = [x[0], x[1]], Q = [pin[0]];
    for (let k = 1; k < pin.length; k++) { const a = X[X.length - 2], b = X[X.length - 1], c = x[2 * k], e = x[2 * k + 1], d = hyp(c - a, e - b); let m = 9; for (const p of P) m = Math.min(m, hyp((a + c) / 2 - p[0], (b + e) / 2 - p[1])); const h = Math.max(.003, Math.min(h0, .4 * m));
      if (d > 1.4 * h) { const n = Math.ceil(d / h); for (let i = 1; i < n; i++) { X.push(a + (c - a) * i / n, b + (e - b) * i / n); Q.push(-1); } }
      else if (d < .5 * h && pin[k] === -1) continue;
      X.push(c, e); Q.push(pin[k]); }
    this.x = X; this.pin = Q;
  }
  // 玉ごとに、真上と真下の線を岸が何回横切るか。模様の指紋として使う
  counts() { return this.live.map(i => { const [a, b] = this.pos[i]; let up = 0, down = 0; for (let k = 2; k < this.x.length; k += 2) { const p = this.x[k - 2] - a, q = this.x[k] - a; if (this.pin[k >> 1] === i || this.pin[(k >> 1) - 1] === i || (p < 0) === (q < 0)) continue; const y = this.x[k - 1] + (this.x[k + 1] - this.x[k - 1]) * p / (p - q); y > b ? up++ : down++; } return [up, down]; }); }
}

// ---- 全体 ----
export class Dance {
  constructor(n) { this.n = n; this.home = home(n); this.reset(); }
  reset() { this.pos = this.home.map(p => [...p]); this.order = this.pos.map((_, i) => i); this.word = []; this.threads = new Threads(this.pos); this.shore = new Shore(this.pos); this.gone = 0; }
  // 玉 i を p へ。ほかの玉にはぶつからず、まわりをすべる。to を配列で渡せば全部同時
  move(i, p) { const d = Math.hypot(p[0] - this.pos[i][0], p[1] - this.pos[i][1]), c = Math.max(1, Math.ceil(d / .02)), a = [...this.pos[i]]; for (let k = 1; k <= c; k++) { const to = this.pos.map(q => [...q]); to[i] = this.free(i, c === 1 ? p : [this.pos[i][0] + (p[0] - a[0]) / c, this.pos[i][1] + (p[1] - a[1]) / c], this.pos[i]); this.commit(to); } }
  free(i, p, from) { p = [...p];
    for (let r = 0; r < 4; r++) { const R = Math.hypot(...p); if (R > LIMIT) { p[0] *= LIMIT / R; p[1] *= LIMIT / R; }
      for (let j = 0; j < this.n; j++) if (j !== i) { const c = this.pos[j]; let u = p[0] - c[0], v = p[1] - c[1], d = Math.hypot(u, v); if (d >= GAP - 1e-9) continue;
        // 真正面からぶつかったときは、必ず片側へよける
        const a = from[0] - c[0], b = from[1] - c[1], s = a * v - b * u, l = Math.hypot(a, b) || 1; let th = Math.atan2(b, a) + (Math.abs(s) < 1e-6 ? .05 : Math.max(-.09, Math.min(.09, Math.sign(s) * Math.max(.03, 6 * Math.abs(s) / (l * GAP))))); p = [c[0] + GAP * Math.cos(th), c[1] + GAP * Math.sin(th)]; } }
    for (let j = 0; j < this.n; j++) if (j !== i && Math.hypot(p[0] - this.pos[j][0], p[1] - this.pos[j][1]) < GAP - .01) return [...from]; // 行き場がなければ動かない
    return p; }
  commit(to) { let m = 0; to.forEach((p, i) => m = Math.max(m, Math.hypot(p[0] - this.pos[i][0], p[1] - this.pos[i][1]))); if (!m) return; this.shore.drag(to); this.pos = to; const w = []; readStep(this.order, i => to[i], w); if (w.length) this.word = freeReduce([...this.word, ...w]); this.gone += m; if (this.gone > .025) { this.gone = 0; this.threads.push(to); } else { const s = this.threads.s; s[s.length - 1] = Float64Array.from(to.flat()); } }
  seat(i) { return this.home.findIndex(h => Math.hypot(h[0] - this.pos[i][0], h[1] - this.pos[i][1]) < 1e-6); }
  atHome() { return this.pos.every((_, i) => this.seat(i) >= 0); }
  pure() { return this.pos.every((_, i) => this.seat(i) === i); }
  // 席 s と s+1 の玉が、半回転で入れかわる途中 (0<=f<=1)。sign=1 で反時計回り
  swapAt(s, sign, f, a, b) { const h = this.home, c = (h[s][0] + h[s + 1][0]) / 2, r = (h[s + 1][0] - h[s][0]) / 2, q = Math.PI * f * sign, to = this.pos.map(p => [...p]), y = Math.max(.7, Math.min(1, .2 / r)); to[a] = f === 1 ? [...h[s + 1]] : [c - r * Math.cos(q), -r * y * Math.sin(q)]; to[b] = f === 1 ? [...h[s]] : [c + r * Math.cos(q), r * y * Math.sin(q)]; this.commit(to); }
  swap(g, steps = 40) { const s = Math.abs(g) - 1, a = this.pos.findIndex((_, i) => this.seat(i) === s), b = this.pos.findIndex((_, i) => this.seat(i) === s + 1); for (let k = 1; k <= steps; k++) this.swapAt(s, Math.sign(g), k / steps, a, b); }
}
