import test from "node:test"; import assert from "node:assert/strict";
import * as m from "./model.js";
const near = (a, b, e = 1e-9) => a.forEach((v, i) => assert.ok(Math.abs(v-b[i]) < e, `${a} != ${b}`));
const rnd = (() => { let s = 7; return () => (s = s*16807%2147483647)/2147483647; })();
const pts = Array.from({ length: 200 }, () => [rnd()*8-4, Math.exp(rnd()*5-3.5)]);
test("円盤と上半平面が対応し、平行移動は中心を目的地へ運ぶ", () => {
  for (const t of pts) { const z = m.toDisc(t); near(m.toPlane(z), t, 1e-7); near(m.act(m.shift(z), [0, 1]), t, 1e-7); }
});
test("代表に直しても色は変わらず、基本領域に入る", () => {
  for (const t of pts) {
    const g = m.reduce(t), r = m.act(g, t); assert.equal(m.det(g), 1);
    assert.ok(Math.abs(r[0]) <= .5+1e-9 && r[0]**2+r[1]**2 >= 1-1e-8);
    near(m.tint([t[0]+1, t[1]]), m.tint(t), 1e-5); near(m.tint(m.act([2, 1, 1, 1], t)), m.tint(t), 1e-5);
  }
});
test("折りたたんだ先の格子は、元の格子と相似", () => {
  for (const t of pts) {
    const h = m.fold(t, undefined, 0), e = m.act(h, t), J = m.coords(h);
    assert.equal(Math.abs(m.det(h)), 1);
    assert.ok(e[0] <= .5+1e-9 && (e[0]-.5)**2+e[1]**2 >= .25-1e-9 && (e[0]-1)**2+e[1]**2 <= 1+1e-9);
    // 新しい基底 1, τe の長さの比と、対応する元のベクトルの長さの比
    const len = (s, u) => Math.hypot(s+u*t[0], u*t[1]);
    assert.ok(Math.abs(len(J[1], J[3])/len(J[0], J[2])-Math.hypot(...e)) < 1e-6);
  }
});
test("画面のドーナツは、本当にその場所のかたち(等角)になっている", () => {
  const N = 256;
  for (const t of pts.slice(0, 40)) {
    const [x, y] = m.act(m.fold(t, undefined, 0), t); if (y < .15) continue; // 細すぎる輪は差分の誤差が大きい
    const P = m.donut([x, y], N, false), at = (i, j) => { const o = 4*(((j+N)%N)*N+(i+N)%N); return P.subarray(o, o+4); };
    let bad = 0;
    for (let j = 0; j < N; j += 13) for (let i = 0; i < N; i += 13) {
      const f = (a, b) => [0, 1, 2].map(k => (a[k]-b[k])*N/2), dot = (a, b) => a.reduce((s, v, k) => s+v*b[k], 0);
      const d4 = (g) => { const a = f(g(1), g(-1)), b = f(g(2), g(-2)); return a.map((v, k) => (4*v-b[k]/2)/3); };
      const p = d4(k => at(i+k, j)), q = d4(k => at(i, j+k)), E = dot(p, p);
      bad = Math.max(bad, Math.abs(dot(p, q)/E-x), Math.abs(dot(q, q)/E-x*x-y*y), Math.abs(Math.sqrt(E)/(2*Math.PI*at(i, j)[3])-1));
    }
    assert.ok(bad < .02, `τ=${x},${y} ずれ ${bad}`);
  }
});
