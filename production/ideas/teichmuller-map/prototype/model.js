// かたちの地図の数学。画面には依存しない。
// 行列は [a,b,c,d]。上半平面の点は [x,y]。
export const mul = (m, n) => [m[0]*n[0]+m[1]*n[2], m[0]*n[1]+m[1]*n[3], m[2]*n[0]+m[3]*n[2], m[2]*n[1]+m[3]*n[3]];
export const det = m => m[0]*m[3]-m[1]*m[2];
export const inv = m => { const k = det(m); return [m[3]/k, -m[1]/k, -m[2]/k, m[0]/k]; };
// det<0 の行列は、共役をとってから作用させる(鏡映)
export function act([a, b, c, d], [x, y]) {
  const s = a*d-b*c < 0 ? -1 : 1, u = c*x+d, v = c*y, n = u*u+v*v;
  return [((a*x+b)*u+a*y*v)/n, s*(a*d-b*c)*y/n];
}
export const dist = ([x, y], [u, v]) => Math.acosh(Math.max(1, 1+((x-u)**2+(y-v)**2)/(2*y*v)));

// 円盤と上半平面。中心が i、上の端が無限遠
export function toPlane([p, q]) { const n = (1-q)**2+p*p; return [2*p/n, (1-p*p-q*q)/n]; }
export function toDisc([x, y]) { const n = x*x+(y+1)**2; return [2*x/n, (x*x+y*y-1)/n]; }
// 円盤の中心を z へ運ぶ平行移動
export function shift([p, q]) {
  const r = Math.min(Math.hypot(p, q), .999999); if (r < 1e-12) return [1, 0, 0, 1];
  const f = -Math.atan2(p, q)/2, e = Math.sqrt((1+r)/(1-r)), c = Math.cos(f), s = Math.sin(f);
  return mul(mul([c, s, -s, c], [e, 0, 0, 1/e]), [c, -s, s, c]);
}
// 同じかたちの代表(基本領域)へ運ぶ整数行列
export function reduce(t) {
  let g = [1, 0, 0, 1];
  for (let i = 0; i < 200; i++) {
    const n = Math.round(t[0]);
    if (n) { g = mul([1, -n, 0, 1], g); t = [t[0]-n, t[1]]; }
    if (t[0]*t[0]+t[1]*t[1] > 1-1e-9) break;
    g = mul([0, -1, 1, 0], g); t = act([0, -1, 1, 0], t);
  }
  return g;
}
// h で移した先の格子の座標を、元の格子の座標に直す行列
export const coords = ([a, b, c, d]) => [d, b, c, a];

// ---- 本物のドーナツ (Pinkall の Hopf トーラス) ----
// 球面上の閉曲線 tan(ρ/2)=t·exp(e·cos nφ) の上にある円をすべて集めると、
// 平らなトーラスになる。囲む面積 A と長さ L だけで形が決まり、τ=(A+iL)/4π。
export const LOBES = 5;
const M = 48;
function measure(t, e) {
  let A = 0, L = 0;
  for (let k = 0; k < M; k++) {
    const w = 2*Math.PI*k/M, m = t*Math.exp(e*Math.cos(w)), q = 1+m*m;
    A += m*m/q; L += m/q*Math.sqrt(1+(LOBES*e*Math.sin(w))**2);
  }
  return [A/M, L/M]; // = A/4π, L/4π
}
export function solveCurve([x, y]) {
  const forE = e => { let a = -14, b = 4; for (let i = 0; i < 34; i++) { const c = (a+b)/2; measure(Math.exp(c), e)[0] < x ? a = c : b = c; } return Math.exp((a+b)/2); };
  let a = 0, b = 2.2;
  for (let i = 0; i < 30; i++) { const c = (a+b)/2; measure(forE(c), c)[1] < y ? a = c : b = c; }
  const e = (a+b)/2; return { t: forE(e), e };
}
// N×N の格子点での位置と、そこでの拡大率。(p,q) は格子 1, τ の座標
export function donut(tau, N, mirror, out = new Float32Array(N*N*4)) {
  const { t, e } = solveCurve(tau), K = 1536, S = new Float64Array(K+1), G = new Float64Array(K+1), h = 2*Math.PI/K;
  const f = u => { const m = t*Math.exp(e*Math.cos(LOBES*u)), q = 1+m*m; return [m/q*Math.sqrt(1+(LOBES*e*Math.sin(LOBES*u))**2), m*m/q]; };
  let old = f(0);
  for (let k = 1; k <= K; k++) { const now = f(k*h); S[k] = S[k-1]+(old[0]+now[0])*h/2; G[k] = G[k-1]-(old[1]+now[1])*h/2; old = now; }
  const turn = -G[K]; let k = 0, far = 0;
  for (let j = 0; j < N; j++) {
    const s = j/N*S[K]; while (S[k+1] < s) k++;
    const r = (s-S[k])/(S[k+1]-S[k]), u = (k+r)*h, g = G[k]+r*(G[k+1]-G[k])+j/N*turn;
    const m = t*Math.exp(e*Math.cos(LOBES*u)), c = 1/Math.sqrt(1+m*m);
    for (let i = 0; i < N; i++) {
      const a = 2*Math.PI*i/N+g, b = a+u, w = 1/(1-m*c*Math.sin(b)), o = 4*(j*N+i);
      out[o] = c*Math.cos(a)*w; out[o+1] = (mirror ? -1 : 1)*c*Math.sin(a)*w; out[o+2] = m*c*Math.cos(b)*w; out[o+3] = w;
      far = Math.max(far, out[o]**2+out[o+1]**2+out[o+2]**2);
    }
  }
  const z = 1/Math.sqrt(far);
  for (let i = 0; i < out.length; i++) out[i] *= z;
  return out;
}

// 上の作り方が使える三角形へ、三枚の鏡で折りたたむ
const walls = [
  [[1, 0, 2, -1], (x, y) => (x-.5)**2+y*y < .25-1e-12],
  [[-1, 1, 0, 1], (x, y, m) => x > .5+m],
  [[1, 0, 1, -1], (x, y, m) => (x-1)**2+y*y > 1+2*m],
];
// h はいまの折りたたみ方。境目でばたつかないよう、少しはみ出すまで変えない
export function fold(tau, h = [1, 0, 0, 1], slack = .03) {
  for (let i = 0; i < 400; i++) {
    const t = act(h, tau), k = walls.findIndex(w => w[1](t[0], t[1], slack*Math.min(1, t[1])));
    if (k < 0) return h;
    h = mul(walls[k][0], h);
  }
  return h;
}

// ---- 色。同じかたちなら同じ色、鏡うつしは明るさだけが違う ----
export const HUES = { square: [.90, .25, .16], hex: [.12, .22, .66], thin: [.98, .78, .36] };
export function tint(tau) {
  let [x, y] = act(reduce(tau), tau); const s = Math.sign(x); x = Math.abs(x);
  const a = dist([x, y], [0, 1]), b = dist([x, y], [.5, Math.sqrt(.75)]);
  const ease = v => { v = Math.min(1, Math.max(0, v)); return v*v*(3-2*v); };
  const u = ease(a/(a+b+1e-6)), v = ease(Math.log(y)/1.7), w = 1+s*2.4*x*(1-2*x)*Math.max(0, 1-1/(x*x+y*y));
  return HUES.square.map((c, i) => Math.min(1, ((c*(1-u)+HUES.hex[i]*u)*(1-v)+HUES.thin[i]*v)*w));
}
