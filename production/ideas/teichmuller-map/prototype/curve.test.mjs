import test from "node:test"; import assert from "node:assert/strict";
import { C, roots, jay, follow, weierstrass, short } from "./curve.js";
const { add, sub, abs, by } = C, close = (a, b, e = 1e-7) => assert.ok(abs(sub(a, b)) < e, `${a} != ${b}`);
const m = [[2.4, .1], [.3, 2.7]];
test("j は正方形で 1728、正三角形で 0、よく知られた値 j(2i)=287496", () => {
  close(jay([[1, 0], [0, 1]]), [1728, 0], 1e-6); close(jay([[1, 0], [.5, Math.sqrt(.75)]]), [0, 0], 1e-6); close(jay([[1, 0], [0, 2]]), [287496, 0], 1e-3);
});
test("℘ は格子の向きで繰り返し、微分方程式を満たす", () => {
  const P = weierstrass(m), z = [.7, .5], h = 1e-4, e = roots(m); close(P(add(z, m[0])), P(z)); close(P(add(z, m[1])), P(z));
  const d = by(sub(P(add(z, [h, 0])), P(sub(z, [h, 0]))), 1/(2*h)); let r = [4, 0]; for (const v of e) r = C.mul(r, sub(P(z), v));
  close(C.mul(d, d), r, 1e-5); close(e.reduce(add), [0, 0]);
});
test("白い糸のひとひねりは、二つの分岐点を入れかえ、残りと j を変えない", () => {
  const n = [m[0], add(m[1], m[0])], a = roots(m), b = roots(n);
  close(a[0], b[0]); close(a[1], b[2]); close(a[2], b[1]); close(jay(m), jay(n), 1e-4);
});
test("分岐点がもう一つのまわりを一周すると、糸はちょうどふたひねり", () => {
  const e = roots(m), r = sub(e[1], e[2]); let k = m;
  for (let i = 1; i <= 120; i++) { const t = 2*Math.PI*i/120; k = follow(k, [e[0], add(e[2], C.mul(r, [Math.cos(t), Math.sin(t)])), e[2]]); assert.ok(k); }
  close(k[0], m[0], 1e-6); const d = C.div(sub(k[1], m[1]), m[0]); assert.ok(Math.abs(Math.abs(d[0])-2) < 1e-6 && Math.abs(d[1]) < 1e-6, String(d));
});
