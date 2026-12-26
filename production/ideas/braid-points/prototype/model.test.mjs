// 使い方: node model.test.mjs (全部を並行して) / node model.test.mjs 2 (2組目だけ)
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { Dance, isTrivial, permutation, freeReduce } from "./model.js";
const inv = w => [...w].reverse().map(g => -g), play = (n, w, each = 6) => { const d = new Dance(n); for (const g of w) { for (let k = 1; k <= 40; k++) { if (k === 1) d.tmp = [0, 1].map(e => d.pos.findIndex((_, i) => d.seat(i) === Math.abs(g) - 1 + e)); d.swapAt(Math.abs(g) - 1, Math.sign(g), k / 40, ...d.tmp); d.threads.relax(each); d.shore.relax(2); } } return d; };
const rest = d => { for (let i = 0; i < 700; i++) { d.threads.relax(12); d.shore.relax(3); } return d; };
let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const group = process.argv[2], on = g => group === String(g);
if (!group) { const codes = await Promise.all([1, 2, 3, 4].map(g => new Promise(r => spawn(process.execPath, [process.argv[1], g], { stdio: "inherit" }).on("exit", r)))); assert(codes.every(c => c === 0)); console.log("すべて成功"); process.exit(); }
// 語の判定
assert(isTrivial([1, 2, 1, -2, -1, -2])); assert(isTrivial([1, 3, -1, -3])); assert(!isTrivial([1, 1])); assert(!isTrivial([1, -2, 1, -2, 1, -2])); assert(!isTrivial([1, 2, 1, 2, 1, 2]));
assert.deepEqual(permutation([1, -2, 1, -2, 1, -2], 3), [0, 1, 2]);
const report = (name, d) => console.log(name.padEnd(26), "糸のゆれ", d.threads.sway().toFixed(2), "岸の長さ", d.shore.len.toFixed(2), "刻み", d.threads.s.length, d.shore.pin.length, JSON.stringify(d.shore.counts()));
// 岸の線が玉をすり抜けないことを、線から見た玉のまわりの巻きつき角で確かめる
const angles = S => { const out = []; let a = S.pos.map(() => 0), from = S.pin[0]; for (let k = 1; k < S.pin.length; k++) { S.pos.forEach((c, j) => { const p = [S.x[2 * k - 2] - c[0], S.x[2 * k - 1] - c[1]], q = [S.x[2 * k] - c[0], S.x[2 * k + 1] - c[1]]; a[j] += Math.atan2(p[0] * q[1] - p[1] * q[0], p[0] * q[0] + p[1] * q[1]); }); if (S.pin[k] !== -1) { out.push(a.map((v, j) => j === from || j === S.pin[k] ? 0 : v)); a = S.pos.map(() => 0); from = S.pin[k]; } } return out; };
if (on(4)) for (const [n, w] of [[3, [1, -2, 1, -2, 1, -2]], [3, [2, 2, -1, -1, 2, 1]], [4, [1, -2, 3, 1, -2, 3]]]) { const d = new Dance(n), S = d.shore; let was = angles(S), mesh = S.mesh; S.mesh = function () { mesh.call(S); if (S.over) return; const now = angles(S); now.forEach((r, i) => r.forEach((v, j) => assert(Math.abs(v - was[i][j]) < 3, "岸が玉をすり抜けた"))); was = now; }; for (const g of w) { const t = [0, 1].map(e => d.pos.findIndex((_, i) => d.seat(i) === Math.abs(g) - 1 + e)); for (let k = 1; k <= 40; k++) { d.swapAt(Math.abs(g) - 1, Math.sign(g), k / 40, ...t); S.relax(2); } } S.relax(300); console.log("すり抜けなし", w.join(" "), S.len.toFixed(1)); }
// 動きから読んだ語が、入力と一致する。糸を張っても、同じブレイドのまま
if (on(1)) for (const [n, w] of [[3, [1, 1]], [3, [1, -2, 1, -2, 1, -2]], [3, [1, 2, 1]], [3, [2, 1, 2]], [4, [1, -3, 2, 2, -1]], [3, [1, 2, 1, 2, 1, 2]], [2, [1, 1, 1]]]) { const d = rest(play(n, w)); assert.deepEqual(d.word, freeReduce(w)); assert(isTrivial([...d.threads.word(), ...inv(w)]), "糸がすり抜けた " + w); report(w.join(" "), d); assert(d.threads.sway() > .5); if (n > 1) assert(d.shore.len > 2.05); }
// 手順がちがっても同じ模様
if (on(4)) assert.deepEqual(rest(play(3, [1, 2, 1])).shore.counts().sort(), rest(play(3, [2, 1, 2])).shore.counts().sort());
// ほどけるものは、糸も岸もまっすぐに戻る
const triv = [[1, 2, 1, -2, -1, -2], [1, -1], [2, 1, 1, -1, -1, -2]]; for (let k = 0; k < 6; k++) { const w = Array.from({ length: 4 }, () => (rnd() < .5 ? -1 : 1) * (rnd() < .5 ? 1 : 2)); triv.push([...w, ...inv(w)]); }
if (on(2)) for (const w of triv) { const d = rest(play(3, w)); report("自明 " + w.join(" "), d); assert(d.shore.over || d.shore.len < 2.02); assert(d.threads.sway() < .05); }
// 三つ編みから一本抜くと、残りの二本はほどける
if (on(3)) for (const i of [0, 1, 2]) { const d = play(3, [1, -2, 1, -2, 1, -2]); d.threads.forget(i); d.shore.forget(i); rest(d); report("一本抜く " + i, d); assert(d.threads.sway() < .05); assert(d.shore.len < 2.02); }
// でたらめに引っぱっても、玉は重ならず、糸の読みと語が一致する
if (on(4)) for (let t = 0; t < 6; t++) { const d = new Dance(3); for (let k = 0; k < 25; k++) { const i = rnd() * 3 | 0, a = rnd() * 6.3, r = rnd() * .8; for (let q = 0; q < 12; q++) { d.move(i, [d.pos[i][0] + (r * Math.cos(a) - d.pos[i][0]) * .2, d.pos[i][1] + (r * Math.sin(a) - d.pos[i][1]) * .2]); d.threads.relax(6); d.shore.relax(1); } } for (let i = 0; i < 3; i++) for (let j = 0; j < i; j++) assert(Math.hypot(d.pos[i][0] - d.pos[j][0], d.pos[i][1] - d.pos[j][1]) > .185); assert(isTrivial([...d.threads.word(), ...inv(d.word)]), "ずれ"); report("でたらめ " + t + (d.shore.over ? " (混ざりきり)" : ""), d); }
