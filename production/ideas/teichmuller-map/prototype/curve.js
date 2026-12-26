// 楕円曲線 y²=4(x-e₁)(x-e₂)(x-e₃) と、目印つきの格子。画面には依存しない。
// 格子は、白い糸と黒い糸の周期 [m1, m2] で表す。複素数は [実部, 虚部]。
import { reduce } from "./model.js";
export const C = {
  add: (a, b) => [a[0]+b[0], a[1]+b[1]], sub: (a, b) => [a[0]-b[0], a[1]-b[1]], mul: (a, b) => [a[0]*b[0]-a[1]*b[1], a[0]*b[1]+a[1]*b[0]],
  div: (a, b) => { const n = b[0]*b[0]+b[1]*b[1]; return [(a[0]*b[0]+a[1]*b[1])/n, (a[1]*b[0]-a[0]*b[1])/n]; },
  by: (a, k) => [a[0]*k, a[1]*k], abs: a => Math.hypot(...a),
};
const { add, sub, mul, div, by, abs } = C;
// 1/sin²(πu)
function csc2(u) {
  const x = Math.PI*u[0], y = Math.PI*u[1]; if (Math.abs(y) > 40) return [0, 0];
  const s = [Math.sin(x)*Math.cosh(y), Math.cos(x)*Math.sinh(y)]; return div([1, 0], mul(s, s));
}
// 同じ格子の、いちばん短い二本 w1, w2
export function short([m1, m2]) {
  const [a, b, c, d] = reduce(div(m2, m1)); const w1 = add(by(m2, c), by(m1, d)), w2 = add(by(m2, a), by(m1, b));
  return { w1, w2, tau: div(w2, w1) };
}
// ワイエルシュトラスの ℘
export function weierstrass(m) {
  const { w1, w2, tau } = short(m), sq = mul(w1, w1);
  const S = u => { let v = [0, 0]; const k = Math.round(u[1]/tau[1]); u = sub(u, by(tau, k)); for (let n = -5; n <= 5; n++) v = add(v, csc2(add(u, by(tau, n)))); return v; };
  const mean = by(add(add(S([.5, 0]), S(by(tau, .5))), S(add([.5, 0], by(tau, .5)))), 1/3);
  return z => div(by(sub(S(div(z, w1)), mean), Math.PI**2), sq);
}
// 三つの分岐点。並びは糸の半周期 m1/2, m2/2, (m1+m2)/2 に対応する
export function roots(m) { const P = weierstrass(m); return [P(by(m[0], .5)), P(by(m[1], .5)), P(by(add(...m), .5))]; }
export function jay(m) {
  const [a, b, c] = roots(m), l = div(sub(c, b), sub(a, b)), k = sub([1, 0], l), n = add(sub(mul(l, l), l), [1, 0]);
  return div(by(mul(n, mul(n, n)), 256), mul(mul(l, l), mul(k, k)));
}
// 分岐点の差を目標へ動かしたときの格子。いまの格子から続けて追うので、糸もそのままついてくる
export function follow(m, goal) {
  const want = [sub(goal[0], goal[2]), sub(goal[1], goal[2])];
  const F = m => { const e = roots(m); return [sub(sub(e[0], e[2]), want[0]), sub(sub(e[1], e[2]), want[1])]; };
  for (let i = 0; i < 12; i++) {
    const f = F(m); if (abs(f[0])+abs(f[1]) < 1e-10) return m;
    const h = 1e-6, col = k => { const s = m.map((v, i) => i === k ? add(v, [h, 0]) : v), g = F(s); return g.map((v, i) => by(sub(v, f[i]), 1/h)); };
    const [a, c] = col(0), [b, d] = col(1), D = sub(mul(a, d), mul(b, c)); if (abs(D) < 1e-9) return null;
    m = [sub(m[0], div(sub(mul(d, f[0]), mul(b, f[1])), D)), sub(m[1], div(sub(mul(a, f[1]), mul(c, f[0])), D))];
    if (!m.flat().every(Number.isFinite) || div(m[1], m[0])[1] <= 1e-4) return null;
  }
  return null;
}
