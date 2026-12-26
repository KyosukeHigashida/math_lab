// 白紙の地図の計算。画面には依存しない。
import * as m from "./model.js";
const mul = (a, b) => [a[0]*b[0]-a[1]*b[1], a[0]*b[1]+a[1]*b[0]], div = (a, b) => { const n = b[0]**2+b[1]**2; return [(a[0]*b[0]+a[1]*b[1])/n, (a[1]*b[0]-a[0]*b[1])/n]; };
// 上半平面(s=0)から円(s=1)へ、角度を保って縮める。中心は i、円の半径は 2
export const shrink = ([x, y], s) => { const u = [x, y-1]; return div(u, [1+s*u[1]/2, -s*u[0]/2]); };
export const unshrink = (z, s) => { const u = div(z, [1-s*z[1]/2, s*z[0]/2]); return [u[0], u[1]+1]; };
export const rim = s => ({ low: -1/(1-s/2), high: s ? 2/s : Infinity });     // ふちの下端と上端
// 面積1の紙。白い辺の長さ len と、ひねり turn(白い辺を1周とした割合)で場所が決まる
export const place = (len, turn) => [turn, 1/(len*len)];
export const measure = ([x, y]) => ({ len: 1/Math.sqrt(y), turn: x });
// 中心から等しい間隔で場所を選ぶ
export function spots() {
  const l = [[0, 1]]; for (let k = 1; k < 5; k++) { const d = .74*k, n = Math.round(2*Math.PI*Math.sinh(d)/.86), r = Math.tanh(d/2); for (let i = 0; i < n; i++) { const a = 2*Math.PI*(i+.5*(k%2))/n; l.push(m.toPlane([r*Math.sin(a), r*Math.cos(a)])); } } return l;
}
// 色のタイル一枚ごとの、はじめの一枚からの遠さ
export const reach = t => m.dist(m.act(m.inv(m.reduce(t)), [0, 1.35]), [0, 1.35]);

// ---- 直角六角形 ----
// 一つおきの三辺 a, b, c を決めると、残りの三辺も決まる
export function hexagon(a, b, c) {
  const far = (p, q, r) => Math.acosh((Math.cosh(p)*Math.cosh(q)+Math.cosh(r))/(Math.sinh(p)*Math.sinh(q)));
  return [a, far(a, b, c), b, far(b, c, a), c, far(c, a, b)];
}
// 辺をたどって円盤の点にする。まんなかに置き直し、各辺を n 個に刻む
export function trace(sides, n = 24) {
  const rows = [], T = (d) => [[Math.cosh(d), Math.sinh(d), 0], [Math.sinh(d), Math.cosh(d), 0], [0, 0, 1]], R = [[1, 0, 0], [0, 0, -1], [0, 1, 0]];
  const X = (A, B) => A.map(r => B[0].map((_, j) => r.reduce((s, v, k) => s+v*B[k][j], 0))); let M = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (const d of sides) { for (let i = 0; i <= n; i++) { const P = X(M, T(d*i/n)); rows.push([P[0][0], P[1][0], P[2][0]]); } M = X(X(M, T(d)), R); }
  const c = [0, 0, 0]; for (let k = 0; k < rows.length; k += n+1) rows[k].forEach((v, i) => c[i] += v); const q = Math.sqrt(c[0]**2-c[1]**2-c[2]**2), [t, u, v] = c.map(x => x/q);
  const pts = rows.map(([w, x, y]) => { const e = u*x+v*y, W = t*w-e, k = e/(t+1)-w, X = x+u*k, Y = y+v*k; return [X/(1+W), Y/(1+W)]; });
  return { edges: sides.map((_, k) => pts.slice(k*(n+1), (k+1)*(n+1))), gap: Math.hypot(M[0][0]-1, M[1][0], M[2][0]) };
}
