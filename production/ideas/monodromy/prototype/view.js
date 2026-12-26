import { SCENES, Family, dual } from "./model.js";
import { stage } from "./gl.js";
import { flat } from "./flat.js";
const $ = s => document.querySelector(s), COL = [["赤", "#ff4b3e"], ["黄色", "#ffc928"], ["緑", "#22d3a0"], ["青", "#4aa3ff"]], rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255), COLORS = COL.map(c => rgb(c[1]));
const surf = $("#surf"), pad = $("#pad"), arrows = $("#arrows"), donut = $("#donut"), calm = matchMedia("(prefers-reduced-motion: reduce)");
// 曲面を描く係。WebGL で描けなければ canvas ごと取りかえて、もう一度だけ試し、それでもだめなら平面の描き方にする
let canvas = $("#surface"), G = null, tries = 0, lostAt = 0;
const swap = () => { const c = canvas.cloneNode(false); canvas.replaceWith(c); canvas = c; };
function start() { lostAt = 0; if (tries) swap(); try { G = tries < 2 ? stage(canvas) : null; } catch (e) { console.warn(e); G = null; } if (!G) { if (tries++ || canvas.width) swap(); tries = 9; G = flat(canvas); } canvas.dataset.by = tries < 9 ? "webgl" : "flat"; }
function solid() { G.size(); if (G.draw(F, COLORS, view, clock, atBase() && moved && !same(M) ? F.homeArcs : null)) { lostAt = 0; return; }
  lostAt ||= performance.now(); dirty = true; if (performance.now() - lostAt > 900) { tries++; start(); } }
let F, scene, queue = [], view = { yaw: -.42, pitch: .5 }, held = null, trail = [], M = null, moved = false, dirty = true, clock = 0, dir = 1, last = 0, laps = 0, still = 0, lapMark = null, word = [];
const name = i => ["赤い", "黄色い", "緑の", "青い"][i], made = {}, dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), base = () => F.s.base, atBase = () => dist(F.t, base()) < 1e-9;
const same = (A, sign = 1) => A.every((r, i) => r.every((v, j) => v === (i === j ? sign : 0)));

function open(i) { scene = SCENES[i]; F = made[i] ??= new Family(scene); F.reset(); clear(); document.querySelectorAll("#tabs button").forEach((b, j) => b.setAttribute("aria-pressed", j === i)); build(); say(scene.holes.length > 1 ? "色のついた穴をたたくと、玉がそのまわりを一周します。玉を指で引っぱってもかまいません。" : "赤い穴をたたくと、玉がそのまわりを一周します。玉を指で引っぱってもかまいません。"); }
function clear() { queue = []; trail = [[...F.t]]; moved = false; laps = 0; lapMark = null; word = []; M = F.arcs.map((_, i) => F.arcs.map((_, j) => +(i === j))); held = null; dirty = true; ledger(); }
function say(t) { const e = $("#say"); if (e.textContent !== t) e.textContent = t; }
const beads = (row, big) => { const out = []; row.forEach((v, j) => { if (!v) return; const n = Math.abs(v), c = `<i class="${v < 0 ? "neg" : ""}" style="--c:${COL[j][1]}"></i>`; out.push(n > 3 ? `${c}<b>×${n}</b>` : c.repeat(n)); }); return out.join('<u>＋</u>'); };
const words = row => { const p = row.map((v, j) => [v, j]).filter(q => q[0]); return p.map(([v, j]) => `${v < 0 ? "逆向きの" : ""}${COL[j][0]}${Math.abs(v) > 1 ? "が" + Math.abs(v) + "本" : ""}`).join("と"); };
function build() {
  $("#ledger").innerHTML = F.arcs.map((_, i) => `<li><i style="--c:${COL[i][1]}"></i><span class="to" aria-hidden="true"></span><span class="sum"></span></li>`).join("");
  $("#holes").innerHTML = F.s.holes.map((_, i) => `<button type="button" data-loop="${i}"><i style="--c:${COL[i][1]}"></i>${name(i)}穴を一周</button>`).join("") + (F.s.outer ? `<button type="button" data-loop="all">全部の外を一周</button>` : "");
  $("#donutbox").dataset.genus = F.s.genus; ledger(); dirty = true;
}
function ledger() { document.querySelectorAll("#ledger li").forEach((li, i) => { if (!M[i]) return; li.querySelector(".sum").innerHTML = beads(M[i]); li.setAttribute("aria-label", `${name(i)}輪は、もとの${words(M[i])}`); li.classList.toggle("new", !(M[i].every((v, j) => v === +(i === j)))); });
  const T = (A, el) => el.innerHTML = `<table>${A.map(r => `<tr>${r.map(v => `<td>${String(v).replace("-", "−")}</td>`).join("")}</tr>`).join("")}</table>`; T(M, $("#h1")); T(dual(M), $("#h2")); }

// 出発点に戻ったときだけ、輪を読んで言葉にする
function arrive() {
  F.settle(4); M = F.classes(); lapMark = null; ledger(); trail = [[...F.t]];
  if (same(M)) return say(moved ? "面も輪も、はじめと同じに戻りました。" : $("#say").textContent);
  if (same(M, -1)) return say("輪はすべて、もとの場所で逆向きになりました。もう同じだけ回ると、向きも戻ります。");
  const ch = M.map((r, i) => [r, i]).filter(([r, i]) => !r.every((v, j) => v === +(i === j))); const [r, i] = ch[0];
  const kinds = r.filter(Boolean).length, now = kinds > 2 ? "いくつもの輪をつないだ輪" : `${words(r)}${kinds > 1 || Math.abs(r.find(Boolean)) > 1 ? "をつないだ輪" : "の輪"}`;
  say(`面は元の形に戻りました。でも${name(i)}輪は、${now}に変わっています。`);
}
function go(which) { if (queue.length > 400) return; held = null; if (!queue.length && !atBase()) queue.push([...base()]); queue.push(...F.loop(which, dir)); say("面が形を変え、輪はちぎれずに運ばれていきます。"); }

// 玉を目標へ動かす。穴には入れない
function step(to, len) {
  let d = dist(to, F.t); if (d < 1e-9) return 0; const s = Math.min(d, len), t = [F.t[0] + (to[0] - F.t[0]) * s / d, F.t[1] + (to[1] - F.t[1]) * s / d];
  for (const h of F.s.holes) { const e = dist(t, h), r = F.s.hole; if (e < r) { let u = [t[0] - h[0], t[1] - h[1]]; const v = [to[0] - F.t[0], to[1] - F.t[1]], c = u[0] * v[1] - u[1] * v[0], k = (c >= 0 ? 1 : -1) * .5 * s; u = [u[0] / (e || 1) * r, u[1] / (e || 1) * r]; const q = Math.atan2(u[1], u[0]) + k / r; t[0] = h[0] + r * 1.001 * Math.cos(q); t[1] = h[1] + r * 1.001 * Math.sin(q); } }
  const e = Math.hypot(...t), R = F.s.radius * .97; if (e > R) { t[0] *= R / e; t[1] *= R / e; }
  const m = dist(t, F.t); F.moveTo(t); return m;
}
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000 || 0); last = now; if (!F) return;
  let left = dt * (held ? 5 : calm.matches ? 2.6 : .95), go = false; const was = atBase();
  if (queue.length) { while (left > 1e-6 && queue.length) { const d = dist(queue[0], F.t); if (d < 1e-9) { queue.shift(); continue; } if (d <= left) { F.moveTo(queue[0]); left -= d; queue.shift(); } else { F.moveTo([F.t[0] + (queue[0][0] - F.t[0]) * left / d, F.t[1] + (queue[0][1] - F.t[1]) * left / d]); left = 0; } moved = go = true; } }
  else if (held && dist(held, F.t) > 1e-4) { let n = 6; while (n-- && left > 1e-4) { const m = step(held, Math.min(left, .06)); if (m < 1e-5) break; left -= m; } moved = go = true; }
  if (go) { const l = trail.at(-1); if (!l || dist(l, F.t) > .02) trail.push([...F.t]); if (trail.length > 900) trail.shift(); dirty = true; still = 0; }
  else if (still < 100) { still++; F.settle(12); dirty = true; }
  if (go && !was && atBase() && !queue.length) arrive();
  const r = canvas.getBoundingClientRect(); if (!calm.matches && r.bottom > -50 && r.top < Math.max(innerHeight, 1) + 50) { clock += dt * .22; if (tries < 9 || (clock * 60 | 0) % 4 === 0) dirty = true; }
  if (dirty) { dirty = false; paint(); }
}
function paint() { disk(); periods(); solid(); if ($("#more").open) ring(); }

const fit = (c, max = 2) => { const r = c.getBoundingClientRect(), k = Math.min(devicePixelRatio || 1, max), w = Math.round(r.width * k), h = Math.round(r.height * k); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } const x = c.getContext("2d"); x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, r.width, r.height); return [x, r.width, r.height]; };
const toPad = (p, w) => [w / 2 + p[0] / F.s.radius * w * .47, w / 2 - p[1] / F.s.radius * w * .47];
function disk() {
  const [c, w] = fit(pad), R = w * .47, u = R / F.s.radius, circ = (p, r) => { c.beginPath(); c.arc(...p, r, 0, 7); };
  circ([w / 2, w / 2], R); c.fillStyle = "#efe2ea"; c.fill();
  F.s.holes.forEach((h, i) => { const p = toPad(h, w), r = Math.max(F.s.hole * u, 7); circ(p, r + 4.5); c.fillStyle = COL[i][1]; c.fill(); circ(p, r); c.fillStyle = "#2a1526"; c.fill();
    if (!moved && !calm.matches) { const k = (clock * 2.2 + i * .23) % 1; circ(p, r + 5 + k * 17); c.strokeStyle = COL[i][1]; c.globalAlpha = 1 - k; c.lineWidth = 2; c.stroke(); c.globalAlpha = 1; } });
  if (trail.length > 1) { c.beginPath(); trail.forEach((p, i) => c[i ? "lineTo" : "moveTo"](...toPad(p, w))); c.lineTo(...toPad(F.t, w)); c.strokeStyle = "#7a3f68"; c.lineWidth = 2.5; c.lineJoin = c.lineCap = "round"; c.stroke(); }
  const b = toPad(base(), w); circ(b, 10); c.strokeStyle = "#2a1526"; c.lineWidth = 1.5; c.setLineDash([3, 3]); c.stroke(); c.setLineDash([]);
  const t = toPad(F.t, w); circ(t, 9); c.fillStyle = "#2a1526"; c.fill(); circ([t[0] - 2.5, t[1] - 3], 2.6); c.fillStyle = "#fff"; c.fill();
}
// 周期の矢印。輪ごとに ∮dx/y を一本の矢印として描く
function periods() {
  const [c, w, h] = fit(arrows), P0 = F.basis.map(p => p[0]), m = Math.max(...P0.map(p => Math.hypot(...p))), u = Math.min(w, h) * (F.s.genus > 1 ? .4 : .3) / m, o = [w / 2, h / 2], at = p => [o[0] + p[0] * u, o[1] - p[1] * u];
  if (F.s.genus === 1) { const [a, b] = F.arcs.map(x => F.periods(x)[0]); c.fillStyle = "#d9b9cf"; for (let i = -9; i <= 9; i++) for (let j = -9; j <= 9; j++) { const q = at([a[0] * i + b[0] * j, a[1] * i + b[1] * j]); if (q[0] < -4 || q[1] < -4 || q[0] > w + 4 || q[1] > h + 4) continue; c.beginPath(); c.arc(...q, 1.8, 0, 7); c.fill(); } }
  const arrow = (p, col, wide) => { const q = at(p), l = Math.hypot(q[0] - o[0], q[1] - o[1]); if (l < 2) return; const e = [(q[0] - o[0]) / l, (q[1] - o[1]) / l], k = Math.min(11, l * .6); c.strokeStyle = c.fillStyle = col; c.lineWidth = wide; c.beginPath(); c.moveTo(...o); c.lineTo(q[0] - e[0] * k * .7, q[1] - e[1] * k * .7); c.stroke(); c.beginPath(); c.moveTo(...q); c.lineTo(q[0] - e[0] * k - e[1] * k * .5, q[1] - e[1] * k + e[0] * k * .5); c.lineTo(q[0] - e[0] * k + e[1] * k * .5, q[1] - e[1] * k - e[0] * k * .5); c.fill(); };
  if (moved) P0.forEach((p, i) => { c.globalAlpha = .38; arrow(p, COL[i][1], 1.5); c.globalAlpha = 1; });
  F.arcs.forEach((a, i) => arrow(F.periods(a)[0], COL[i][1], 3.2)); c.beginPath(); c.arc(...o, 3, 0, 7); c.fillStyle = "#fff"; c.fill();
}
// 同じ輪を、見なれたドーナツの上に描く(種数1のとき)
function ring() {
  if (F.s.genus > 1) return; const [c, w, h] = fit(donut), R = 1, r = .43, k = Math.min(w / 3.1, h / 2.35), ti = .95, P = (u, v) => { const q = R + r * Math.cos(v), x = q * Math.cos(u), y = q * Math.sin(u), z = r * Math.sin(v); return [w / 2 + x * k, h / 2 - (y * Math.cos(ti) + z * Math.sin(ti)) * k, z * Math.cos(ti) - y * Math.sin(ti)]; }, face = (u, v) => { const n = [Math.cos(v) * Math.cos(u), Math.cos(v) * Math.sin(u), Math.sin(v)]; return [n[2] * Math.cos(ti) - n[1] * Math.sin(ti), n]; };
  const A = 72, B = 28, quads = []; for (let i = 0; i < A; i++) for (let j = 0; j < B; j++) { const u = i / A * 2 * Math.PI, v = j / B * 2 * Math.PI, du = 2 * Math.PI / A, dv = 2 * Math.PI / B, [f, n] = face(u + du / 2, v + dv / 2); if (f < -.05) continue; quads.push([P(u + du / 2, v + dv / 2)[2], [P(u, v), P(u + du, v), P(u + du, v + dv), P(u, v + dv)], .55 + .45 * Math.max(0, n[0] * -.4 + n[1] * .35 + n[2] * .85)]); }
  quads.sort((a, b) => a[0] - b[0]);
  const lines = M.map(([m, n], i) => { const q = []; for (let s = 0; s <= 400; s++) { const u = -1.1 + n * s / 400 * 2 * Math.PI, v = .5 + i * .9 + m * s / 400 * 2 * Math.PI; q.push([P(u, v), face(u, v)[0]]); } return q; });
  const line = front => lines.forEach((q, i) => { c.strokeStyle = COL[i][1]; c.lineWidth = front ? 4 : 2; c.globalAlpha = front ? 1 : .45; c.lineCap = "round"; c.beginPath(); let on = false; for (const [p, f] of q) { if (f > 0 === front) { c[on ? "lineTo" : "moveTo"](p[0], p[1]); on = true; } else on = false; } c.stroke(); c.globalAlpha = 1; });
  for (const [, q, l] of quads) { c.beginPath(); q.forEach((p, i) => c[i ? "lineTo" : "moveTo"](p[0], p[1])); c.closePath(); c.fillStyle = c.strokeStyle = `rgb(${235 * l | 0},${212 * l | 0},${226 * l | 0})`; c.lineWidth = .7; c.fill(); c.stroke(); }
  line(false); line(true);
}

// 操作
const from = e => { const r = pad.getBoundingClientRect(), u = F.s.radius / (r.width * .47); return [(e.clientX - r.left - r.width / 2) * u, -(e.clientY - r.top - r.height / 2) * u]; };
let press = null;
pad.addEventListener("pointerdown", e => { if (press) return; e.preventDefault(); const p = from(e); press = { id: e.pointerId, p, x: e.clientX, y: e.clientY, drag: false }; pad.setPointerCapture(e.pointerId); });
pad.addEventListener("pointermove", e => { if (e.pointerId !== press?.id) return; if (!press.drag && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 6) { press.drag = true; queue = []; say("面が形を変え、輪はちぎれずに運ばれていきます。破線の丸に戻ると、輪をくらべられます。"); } if (press.drag) held = from(e); });
const drop = e => { if (e.pointerId !== press?.id) return; const { p, drag } = press; press = null;
  if (drag) { held = null; if (!atBase() && dist(F.t, base()) < .17 * F.s.radius) queue = [[...base()]]; return; }
  if (e.type === "pointercancel") return; const hit = F.s.holes.map((h, i) => [dist(h, p), i]).sort((a, b) => a[0] - b[0])[0]; if (hit[0] < .36) go(hit[1]); else if (!queue.length && dist(p, base()) < .3 && !atBase()) queue = [[...base()]]; };
pad.addEventListener("pointerup", drop); pad.addEventListener("pointercancel", drop);
pad.addEventListener("keydown", e => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (!d) return; e.preventDefault(); queue = []; step([F.t[0] + d[0] * .08, F.t[1] + d[1] * .08], .08); if (dist(F.t, base()) < .05) { F.moveTo(base()); arrive(); } moved = true; trail.push([...F.t]); still = 0; dirty = true; });
let spin = null; surf.addEventListener("pointerdown", e => { spin = [e.clientX, e.clientY, view.yaw, view.pitch, e.pointerId]; surf.setPointerCapture(e.pointerId); });
surf.addEventListener("pointermove", e => { if (spin?.[4] !== e.pointerId) return; view.yaw = spin[2] - (e.clientX - spin[0]) * .009; if (e.pointerType !== "touch") view.pitch = Math.max(-.1, Math.min(1.45, spin[3] + (e.clientY - spin[1]) * .007)); dirty = true; });
for (const t of ["pointerup", "pointercancel"]) surf.addEventListener(t, () => spin = null);
surf.addEventListener("keydown", e => { const d = { ArrowLeft: [-.12, 0], ArrowRight: [.12, 0], ArrowUp: [0, .1], ArrowDown: [0, -.1] }[e.key]; if (!d) return; e.preventDefault(); view.yaw += d[0]; view.pitch = Math.max(-.1, Math.min(1.45, view.pitch + d[1])); dirty = true; });
$("#tabs").addEventListener("click", e => { const b = e.target.closest("button"); if (b) open(+b.dataset.i); });
$("#holes").addEventListener("click", e => { const b = e.target.closest("button"); if (b) go(b.dataset.loop === "all" ? "all" : +b.dataset.loop); });
$("#turn").addEventListener("click", e => { dir = -dir; e.currentTarget.setAttribute("aria-pressed", dir < 0); });
$("#reset").addEventListener("click", () => { F.reset(); clear(); say("はじめに戻しました。"); });
$("#top").addEventListener("click", () => { const up = $("#top").getAttribute("aria-pressed") !== "true"; $("#top").setAttribute("aria-pressed", up); view = up ? { yaw: 0, pitch: 1.45 } : { yaw: -.42, pitch: .5 }; dirty = true; });
$("#more").addEventListener("toggle", () => dirty = true); new ResizeObserver(() => dirty = true).observe($("#play")); addEventListener("resize", () => dirty = true); document.fonts?.ready.then(() => dirty = true);
$("#tabs").innerHTML = SCENES.map((s, i) => `<button type="button" data-i="${i}" aria-pressed="false">${s.name}</button>`).join("");
start(); open(0); paint(); requestAnimationFrame(frame);
if (location.hash === "#test") window.QV = { set t(p) { held = p; }, get F() { return F; }, get M() { return M; }, go, step, view, get busy() { return queue.length; } };
