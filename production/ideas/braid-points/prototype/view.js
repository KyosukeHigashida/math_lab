import { Dance, Shore, isTrivial } from "./model.js";
import { stage } from "./gl.js";
const $ = s => document.querySelector(s), rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
const COL = [["紅", "#d3173c"], ["黄", "#f7ae00"], ["緑", "#0b9c86"], ["紫", "#7a3cc0"]], PLAIN = "#fff3df", UP = "#fffaf3", LOW = "#233f8f", INK = "#1c1838";
const canvas = $("#stage"), G = stage(canvas), calm = matchMedia("(prefers-reduced-motion: reduce)"), sheet = document.createElement("canvas"), S = innerWidth < 700 ? 768 : 1024; sheet.width = sheet.height = S;
if (!G) $("#nogl").hidden = false;
const NAMES = { 2: ["ふたつを交換"], 3: ["左どうしを交換", "右どうしを交換"], 4: ["左どうしを交換", "真ん中どうしを交換", "右どうしを交換"] };
const SAMPLES = {
  loop: { w: [1, 1], t: "紅と黄が、たがいのまわりを一周しました。どの玉も自分の席なのに、糸は絡んだままです。" },
  plait: { w: [1, -2, 1, -2, 1, -2], t: "三つ編みを六回。どの玉も自分の席です。「一本抜く」で、どれか一本を抜いてみてください。" },
  fake: { w: [1, 2, 1, -2, -1, -2], t: "六回も入れかえたのに、糸も模様も、はじめのまっすぐな姿にほどけました。" },
  aba: { w: [1, 2, 1], t: "左・右・左と入れかえました。「右・左・右」と見くらべてください。" },
  bab: { w: [2, 1, 2], t: "右・左・右と入れかえました。手順はちがうのに、「左・右・左」と同じ編みです。" },
  all: { w: [1, 2, 1, 2, 1, 2], t: "列がまるごと一回転しました。どの二本も、一回ずつ巻きあっています。" },
};
let D, n = 3, plain = false, sign = 1, yaw = -.38, top = 0, topTo = 0, queue = [], act = null, held = new Map(), without = null, dirty = true, fresh = true, quiet = 0, last = 0, turned = null;
const colour = i => plain ? PLAIN : COL[i][1];
const say = t => { const e = $("#say"); if (e.textContent !== t) e.textContent = t; };

function open(k) { n = k; D = new Dance(k); document.querySelectorAll("#tabs button").forEach(b => b.setAttribute("aria-pressed", +b.dataset.n === k)); $("#swaps").innerHTML = NAMES[k].map((t, i) => `<button type="button" data-swap="${i + 1}">${t}</button>`).join(""); beads(); clear(); }
function clear() { queue = []; act = null; held.clear(); without = null; D.reset(); say("玉を指で動かしてみてください。動いた道のりが、糸の編み目になって残ります。"); paintSide(); wake(); }
function beads() { $("#beads").innerHTML = D.pos.map((_, i) => `<button type="button" data-bead="${i}" aria-label="${COL[i][0]}の玉。矢印キーで動かせます"></button>`).join(""); $("#pull").innerHTML = D.pos.map((_, i) => `<button type="button" data-pull="${i}" aria-pressed="false" aria-label="${COL[i][0]}の糸を抜く"><i style="--c:${COL[i][1]}"></i>${COL[i][0]}</button>`).join(""); }
function wake() { dirty = fresh = true; quiet = 0; }

// ---- 編み図 ----
function paintSide() {
  const w = D.word, m = w.length, X = i => 30 + i * (180 / (n - 1)), h = Math.min(38, 236 / Math.max(m, 1)), y0 = 12, end = y0 + 236, o = Array.from({ length: n }, (_, i) => i), P = o.map(i => `M${X(i)} ${y0}`), back = [], front = []; let y = y0;
  const halo = Math.min(13, h * .55 + 3), wide = Math.min(6, h * .28 + 1.6), line = (d, c, over) => `${over ? `<path d="${d}" stroke="var(--bg)" stroke-width="${halo}"/>` : ""}<path d="${d}" stroke="${c}" stroke-width="${wide}"/>`; let svg = "";
  for (const g of w) { const i = Math.abs(g) - 1, a = o[i], b = o[i + 1], c = y + h / 2, e = y + h, r = `M${X(i)} ${y}C${X(i)} ${c} ${X(i + 1)} ${c} ${X(i + 1)} ${e}`, l = `M${X(i + 1)} ${y}C${X(i + 1)} ${c} ${X(i)} ${c} ${X(i)} ${e}`;
    o.forEach((q, s) => { if (s !== i && s !== i + 1) svg += line(`M${X(s)} ${y}V${e}`, colour(q)); });
    svg += g > 0 ? line(l, colour(b)) + line(r, colour(a), 1) : line(r, colour(a)) + line(l, colour(b), 1); o[i] = b; o[i + 1] = a; y = e; }
  o.forEach((q, s) => { if (end > y) svg += line(`M${X(s)} ${y}V${end}`, colour(q)); svg += `<circle cx="${X(s)}" cy="${end}" r="8" fill="${colour(q)}"/><circle cx="${X(s)}" cy="${y0}" r="4" fill="${colour(s)}"/>`; });
  $("#plan").innerHTML = svg; $("#plan").setAttribute("aria-label", m ? `入れかえ ${m} 回ぶんの編み図` : "まだ編まれていない、まっすぐな糸");
  $("#count").textContent = m ? `${m}回` : ""; const f = $("#formula"); if (f) f.innerHTML = m ? w.slice(-40).map(g => `σ<sub>${Math.abs(g)}</sub>${g < 0 ? "<sup>−1</sup>" : ""}`).join(" ") : "1（何もしない編み）";
  document.querySelectorAll("#pull button").forEach((b, i) => { b.setAttribute("aria-pressed", without?.id === i); b.disabled = plain || n < 3; });
}

// ---- 席に戻ったとき ----
function arrive(text) {
  if (without) return; paintSide(); const none = isTrivial(D.word);
  if (none && D.word.length) { D.word = []; }
  if (none && D.shore.over) { D.shore = new Shore(D.pos); fresh = true; }
  if (text) return say(text);
  if (none) return say(turned ? "席に戻りました。糸はほどけて、模様もはじめに戻ります。" : $("#say").textContent);
  if (plain) return say("玉を見分けなければ、配置は元どおりです。でも糸と模様は、元どおりではありません。これがブレイドです。");
  if (D.pure()) return say("どの玉も自分の席に戻りました。それでも糸は絡んだままです。これがピュアブレイドです。");
  say("席はぜんぶ埋まりました。でも、玉の色が入れかわっています。");
}
// ---- 一本抜く ----
function pull(i) {
  if (without) { const w = without; without = null; D.threads = w.threads; D.shore = w.shore; if (w.id === i) { say("糸を戻しました。"); paintSide(); return wake(); } }
  if (act || queue.length) return; const id = i; without = { id, threads: D.threads, shore: D.shore }; D.threads = D.threads.copy(); D.shore = D.shore.copy(); D.threads.forget(id); D.shore.forget(id);
  // 残りの糸だけを読んで、ほどけるかどうかを確かめてから言葉にする
  const free = isTrivial(D.threads.word()), was = isTrivial(D.word); say(D.word.length === 0 ? `${COL[id][0]}の糸を抜きました。もう一度押すと戻ります。` : !D.atHome() ? `${COL[id][0]}の糸を抜いて、残りの糸だけを張りました。` : free && !was ? `${COL[id][0]}を抜くと、残りはすっかりほどけました。編み目は、全部の糸で支えあっていたのです。` : free ? `${COL[id][0]}を抜いても、残りはまっすぐのままです。` : `${COL[id][0]}を抜いても、残りの糸はまだ絡んでいます。`);
  paintSide(); wake();
}
function restore() { if (without) { D.threads = without.threads; D.shore = without.shore; without = null; paintSide(); wake(); } }

// ---- 自動の動き ----
const seated = () => D.atHome(), seatOrder = () => { const s = D.pos.map((p, i) => [p[0], i]).sort((a, b) => a[0] - b[0]), t = []; s.forEach(([, i], k) => t[i] = D.home[k]); return t; };
function glide(dt, act) { act.t += dt; let left = false; const go = (calm.matches ? 3 : 1.3) * dt; for (let i = 0; i < n; i++) { const p = D.pos[i], q = act.to[i]; if (!q) continue; const d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < 1e-9) continue; D.move(i, d <= go ? [...q] : [p[0] + (q[0] - p[0]) * go / d, p[1] + (q[1] - p[1]) * go / d]); left = true; } return left && act.t < 5; }
function run(dt) {
  if (!act) { act = queue.shift(); if (!act) return false;
    if (act.g) { if (!seated()) { queue.unshift(act); act = { to: seatOrder(), t: 0 }; if (queue[0].tried) { queue = []; act = null; say("玉がつかえて席に戻れません。「はじめに戻す」を押してください。"); return false; } queue[0].tried = true; } else { const s = Math.abs(act.g) - 1; act.a = D.pos.findIndex((_, i) => D.seat(i) === s); act.b = D.pos.findIndex((_, i) => D.seat(i) === s + 1); act.f = 0; } }
    if (act.say) { arrive(act.say); act = null; return true; } }
  if (act.g) { act.f = Math.min(1, act.f + dt / (calm.matches ? .35 : .95)); const f = act.f, e = f * f * (3 - 2 * f), was = act.e ?? 0, k = Math.ceil((e - was) / .03); for (let i = 1; i <= k; i++) D.swapAt(Math.abs(act.g) - 1, Math.sign(act.g), i === k ? e : was + (e - was) * i / k, act.a, act.b); act.e = e; if (f === 1) act = null; }
  else if (act.to && !glide(dt, act)) act = null;
  turned = true; if (!act && !queue.length && seated()) arrive(); return true;
}
function drags(dt) { let any = false; for (const [i, h] of held) { const p = D.pos[i], d = Math.hypot(h.to[0] - p[0], h.to[1] - p[1]); if (d < 1e-3) continue; const s = Math.min(d, 6 * dt); D.move(i, [p[0] + (h.to[0] - p[0]) * s / d, p[1] + (h.to[1] - p[1]) * s / d]); any = turned = true; } return any; }

let words = -1, steps = 0, mark = null;
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.04, (now - last) / 1000 || 0); last = now; if (document.hidden || !D) return;
  const was = D.word, moving = run(dt) | drags(dt); if (moving) { quiet = 0; if (D.shore.over && !words) { words = 1; say("模様が細かく混ざりきって、もう絵に描けません。糸をほどけば、また戻ります。"); } }
  if (!D.shore.over) words = 0; if (was !== D.word) paintSide();
  // 糸と膜は、いつも静かに張っている
  if (quiet < 4) { const t0 = performance.now(); if (moving) { mark = null; quiet = 0; }
    do { D.threads.relax(8); D.shore.relax(1); steps++; } while (performance.now() - t0 < (moving ? 4 : 7));
    // しばらく形が変わらなければ、計算を休む
    if (steps > 90) { steps = 0; const now = [D.threads.sway(), D.shore.len]; quiet = mark && Math.abs(now[0] - mark[0]) < .02 && Math.abs(now[1] - mark[1]) < .012 * now[1] ? quiet + 1 : 0; mark = now; } dirty = fresh = true; }
  if (top !== topTo) { const s = dt * (calm.matches ? 9 : 2.2); top = Math.abs(topTo - top) < s ? topTo : top + Math.sign(topTo - top) * s; dirty = true; }
  if (dirty && seen) { dirty = false; paint(); }
}
let seen = true; new IntersectionObserver(e => { seen = e[0].isIntersecting; dirty = true; }).observe(canvas); new ResizeObserver(() => dirty = true).observe(canvas);

// 盤の模様。上半分と下半分を塗り分けただけの膜が、玉に引きずられていく
function paintSheet() {
  const c = sheet.getContext("2d"), k = S / 2, X = p => k + p * k, Y = p => k - p * k, sh = D.shore, x = sh.x;
  c.fillStyle = UP; c.fillRect(0, 0, S, S);
  if (sh.over) { c.fillStyle = "#8f9bc0"; c.fillRect(0, 0, S, S); }
  else { c.beginPath(); c.moveTo(X(-1.2), Y(0)); for (let i = 0; i < x.length; i += 2) c.lineTo(X(x[i]), Y(x[i + 1])); c.lineTo(X(1.2), Y(0)); c.lineTo(X(1.2), Y(-1.2)); c.lineTo(X(-1.2), Y(-1.2)); c.closePath(); c.fillStyle = LOW; c.fill(); }
  D.home.forEach(h => { c.beginPath(); c.arc(X(h[0]), Y(h[1]), .115 * k, 0, 7); c.lineWidth = .012 * k; c.strokeStyle = "#ec6a7c"; c.setLineDash([.035 * k, .03 * k]); c.stroke(); c.setLineDash([]); });
  D.threads.ids.forEach(i => { const p = D.pos[i], x = X(p[0] + .03), y = Y(p[1] + .035), q = c.createRadialGradient(x, y, .02 * k, x, y, .13 * k); q.addColorStop(0, "#0b0a2499"); q.addColorStop(1, "#0b0a2400"); c.fillStyle = q; c.fillRect(x - .14 * k, y - .14 * k, .28 * k, .28 * k); });
}
function paint() {
  if (!G) return; const e = top * top * (3 - 2 * top); G.camera(yaw * (1 - e), e); if (fresh) paintSheet();
  G.draw({ threads: D.threads, pos: D.pos, cols: D.pos.map((_, i) => rgb(colour(i))), sheet, fresh, top: e, wallCol: rgb("#182c68"), barCol: rgb("#2b1f3d"), held }); fresh = false;
  document.querySelectorAll("#beads button").forEach((b, i) => { const p = G.project([...D.pos[i], G.BALL]); b.style.transform = `translate(${p[0]}px,${p[1]}px)`; b.style.visibility = D.threads.ids.includes(i) ? "" : "hidden"; });
}

// ---- 操作 ----
const local = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
const stop = () => { queue = []; if (act?.g) { const a = act; act = null; if (a.f > 0 && a.f < 1) act = null; } else act = null; };
function drop(i) { const h = held.get(i); held.delete(i); if (!h) return; wake(); if (held.size) return; const to = [], taken = new Set(D.pos.map((_, j) => D.seat(j)).filter(s => s >= 0)); D.pos.forEach((p, j) => { if (D.seat(j) >= 0) return; const s = D.home.findIndex((q, k) => !taken.has(k) && Math.hypot(q[0] - p[0], q[1] - p[1]) < .15); if (s >= 0) { to[j] = D.home[s]; taken.add(s); } });
  if (to.some(Boolean)) act = { to, t: 0 }; else if (seated()) arrive(); else say("点線の丸が玉の席です。ぜんぶの席が埋まると、ひとまわりの道のりになります。"); }
$("#beads").addEventListener("pointerdown", e => { const b = e.target.closest("button"); if (!b) return; e.preventDefault(); b.focus({ preventScroll: true }); b.setPointerCapture(e.pointerId); restore(); stop(); const i = +b.dataset.bead, m = G.pick(...local(e), G.BALL), p = D.pos[i]; held.set(i, { id: e.pointerId, off: [p[0] - m[0], p[1] - m[1]], to: [...p] }); wake(); });
$("#beads").addEventListener("pointermove", e => { for (const h of held.values()) if (h.id === e.pointerId) { const m = G.pick(...local(e), G.BALL); h.to = [m[0] + h.off[0], m[1] + h.off[1]]; } });
for (const t of ["pointerup", "pointercancel", "lostpointercapture"]) $("#beads").addEventListener(t, e => { for (const [i, h] of held) if (h.id === e.pointerId) drop(i); });
$("#beads").addEventListener("keydown", e => { const v = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key], b = e.target.closest("button"); if (!v || !b) return; e.preventDefault(); restore(); stop(); const i = +b.dataset.bead, p = D.pos[i]; clearTimeout(b.wait); held.delete(i); D.move(i, [p[0] + v[0] * .07, p[1] + v[1] * .07]); turned = true; paintSide(); wake(); });
$("#beads").addEventListener("keyup", e => { if (!e.key.startsWith("Arrow")) return; const b = e.target.closest("button"); if (b) { held.set(+b.dataset.bead, { to: [...D.pos[+b.dataset.bead]] }); clearTimeout(b.wait); b.wait = setTimeout(() => drop(+b.dataset.bead), 500); } });
let spin = null; canvas.addEventListener("pointerdown", e => { spin = [e.clientX, yaw]; canvas.setPointerCapture(e.pointerId); }); canvas.addEventListener("pointermove", e => { if (spin && !topTo) { yaw = spin[1] - (e.clientX - spin[0]) * .008; dirty = true; } }); for (const t of ["pointerup", "pointercancel"]) canvas.addEventListener(t, () => spin = null);
canvas.addEventListener("keydown", e => { const v = { ArrowLeft: .15, ArrowRight: -.15 }[e.key]; if (v) { yaw += v; dirty = true; e.preventDefault(); } });
document.addEventListener("click", e => { const b = e.target.closest("button"); if (!b || b.disabled) return; const d = b.dataset;
  if (d.n) open(+d.n);
  if (d.swap) { restore(); if (queue.length < 12) { if (act && !act.g) act = null; queue.push({ g: +d.swap * sign }); say("玉が半周ずつ回って、席を入れかわります。"); } }
  if (d.sample) { const s = SAMPLES[d.sample]; n === 3 ? clear() : open(3); queue = [...s.w.map(g => ({ g })), { say: s.t }]; if (plain) mode(false); say("お手本を動かしています。"); }
  if (d.pull) pull(+d.pull);
  if (b.id === "same") mode(!plain);
  if (b.id === "turn") { sign = -sign; b.setAttribute("aria-pressed", sign < 0); }
  if (b.id === "top") { topTo = 1 - topTo; b.setAttribute("aria-pressed", !!topTo); dirty = true; }
  if (b.id === "reset") { turned = null; clear(); } });
function mode(v) { plain = v; restore(); $("#same").setAttribute("aria-pressed", v); paintSide(); wake(); if (!act && !queue.length && seated() && D.word.length) arrive(); else if (!queue.length) say(v ? "玉を見分けないことにしました。どの玉がどの席に戻っても、同じ配置です。" : "玉を色で見分けます。"); }
open(3);
requestAnimationFrame(frame); window.braid = { get D() { return D; } };
