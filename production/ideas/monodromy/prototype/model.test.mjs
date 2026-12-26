// node model.test.mjs  族とモノドロミーの計算の点検
import assert from "node:assert/strict";
import { SCENES, Family, inverse, dual } from "./model.js";
const mm = (A, B) => A.map(r => B[0].map((_, j) => r.reduce((s, v, k) => s + v * B[k][j], 0))), I = n => Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => +(i === j)));
const run = (f, w, d = 1) => { for (const q of f.loop(w, d)) f.moveTo(q); f.settle(5); const m = f.classes(); assert(f.error < .1, "周期のずれ " + f.error); return m; };
for (const s of SCENES) {
  const c = performance.now(), f = new Family(s), N = f.arcs.length, T = []; console.log(s.id, "初期化", Math.round(performance.now() - c) + "ms", "根", f.roots.map(r => r.map(v => v.toFixed(2)).join()).join(" "), "弧", f.arcs.map(a => [a.i, a.j, a.x.length / 2].join()).join(" "));
  if (s.critical) s.critical.forEach((v, i) => assert(Math.hypot(v[0] - s.holes[i][0], v[1] - s.holes[i][1]) < 1e-9));
  assert.deepEqual(f.classes(), I(N));
  s.holes.forEach((_, i) => { f.reset(); T[i] = run(f, i); console.log(" 穴", i + 1, JSON.stringify(T[i]), "コホモロジー", JSON.stringify(dual(T[i])), "ずれ", f.error.toExponential(1));
    assert.deepEqual(mm(dual(T[i]), T[i][0].map((_, k) => T[i].map(r => r[k]))), I(N)); // 双対の組は、運んでも双対のまま
    assert.deepEqual(T[i][i], I(N)[i]); // 穴でつぶれる輪は変わらない
    for (let j = 0; j < N; j++) for (let k = 0; k < N; k++) if (k !== i) assert.equal(T[i][j][k], +(j === k)); // ほかは、その輪が何本か足されるだけ
    for (let j = 0; j < N; j++) if (j !== i) assert.equal(Math.abs(T[i][j][i]), +(Math.abs(i - j) === 1)); // 隣どうしだけが交わる
    f.reset(); assert.deepEqual(run(f, i, -1), inverse(T[i])); // 逆回りは逆行列
    f.reset(); run(f, i); assert.deepEqual(run(f, i, -1), I(N)); f.reset(); run(f, i); const three = (run(f, i), run(f, i)); assert.deepEqual(three, mm(T[i], mm(T[i], T[i]))); });
  if (s.holes.length > 1) { f.reset(); const a = run(f, 0), ab = run(f, 1); console.log(" 1→2", JSON.stringify(ab)); f.reset(); run(f, 1); const ba = run(f, 0); console.log(" 2→1", JSON.stringify(ba)); assert.notDeepEqual(ab, ba); f.reset(); run(f, 0); run(f, 1); const x = run(f, 0); f.reset(); run(f, 1); run(f, 0); assert.deepEqual(run(f, 1), x); // 組ひも関係
    f.reset(); let k = 0, m; const seen = []; do { m = run(f, "all"); k++; seen.push(JSON.stringify(m)); } while (JSON.stringify(m) !== JSON.stringify(I(N)) && k < 24); console.log(" 全部の外側:", k, "周で元どおり。1周", seen[0], "半分", seen[k / 2 - 1], "弧の点数", f.arcs.map(a => a.x.length / 2).join()); assert.equal(k, 4 * s.genus + 2); assert.deepEqual(JSON.parse(seen[k / 2 - 1]), I(N).map(r => r.map(v => -v + 0))); }
}
console.log("すべて成功");
