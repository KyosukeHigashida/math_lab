import test from "node:test"; import assert from "node:assert/strict";
import * as p from "./plane.js"; import * as m from "./model.js";
const near = (a, b, e = 1e-9) => a.forEach((v, i) => assert.ok(Math.abs(v-b[i]) < e, `${a} != ${b}`));
test("縮める動きは元に戻せ、終わりは作品の円盤と一致する", () => { for (const t of p.spots()) for (const s of [0, .3, .8, 1]) { const z = p.shrink(t, s); near(p.unshrink(z, s), t, 1e-6); if (s === 1) near(z.map(v => v/2), m.toDisc(t)); } });
test("ふちの上下端は、下の線と果てしない遠く", () => { for (const s of [.2, .7, 1]) { near(p.shrink([0, 0], s), [0, p.rim(s).low]); near(p.shrink([0, 1e9], s), [0, p.rim(s).high], 1e-5); } });
test("長さとひねりは自由に選べ、面積は 2 dℓ∧dt になる", () => {
  const h = 1e-5; for (const [l, t] of [[.7, .3], [1.3, -2]]) { near([p.measure(p.place(l, t/l)).len], [l]);
    const f = (l, t) => p.place(l, t/l), a = f(l+h, t), b = f(l-h, t), c = f(l, t+h), d = f(l, t-h), J = ((a[0]-b[0])*(c[1]-d[1])-(a[1]-b[1])*(c[0]-d[0]))/(4*h*h);
    near([Math.abs(J)/f(l, t)[1]**2], [2], 1e-5); }
});
test("どんな三つの長さでも、直角六角形がちょうど閉じる", () => { for (const s of [[1, 1, 1], [.3, 1.5, 2.2], [2.5, .4, .4]]) assert.ok(p.trace(p.hexagon(...s)).gap < 1e-6); });
test("同じ色のタイルは同じ遠さをもつ", () => { near([p.reach([.1, 1.3])], [p.reach([-.2, 2])]); assert.ok(p.reach([1.1, 1.3]) > .5); });
