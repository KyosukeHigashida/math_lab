import * as m from "./model.js";
import { program, mapVS, mapFS, ringVS, ringFS } from "./gl.js";
const $ = s => document.querySelector(s), calm = matchMedia("(prefers-reduced-motion: reduce)");
const mapC = $("#map"), pen = $("#pen"), ringC = $("#ring"), flat = $("#flat"), me = $("#me"), say = $("#say");

// ---- いまの場所 ----
// M: 円盤の中心の枠(SL2R)。at: 光る丸の円盤での位置。g: 代表から本当の場所へ戻す整数行列(糸の巻き方の記録)
const START = [0, 1];
let M = [1, 0, 0, 1], at = [0, 0], g = [1, 0, 0, 1], h = m.fold([.01, 1.2]), trail = [], tau = START;
const LIMIT = 26;                                    // 糸が細かくなりすぎる手前で止める
const save = () => ({ M: [...M], at: [...at], g: [...g] });
const load = s => { M = s.M; at = s.at; g = s.g; };
const local = () => m.act(M, m.toPlane(at));
// 数を小さく保つため、いつも代表の近くで計算する。行き先が遠すぎれば false
function settle() {
  const r = m.reduce(local()); M = m.mul(r, M); g = m.mul(g, m.inv(r)).map(Math.round);
  const k = Math.sqrt(Math.abs(m.det(M))); M = M.map(v => v/k); tau = local();
  return Math.max(...g.map(Math.abs)) <= LIMIT && tau[1] < 14;
}
function attempt(f) { const s = save(); f(); if (settle()) return true; load(s); settle(); return false; }
const pan = (a, b) => attempt(() => { M = m.mul(M, m.mul(m.shift(b), m.inv(m.shift(a)))); }); // a の下にあった場所を… b の場所を a へ
const mark = () => { const p = { g: [...g], t: [...tau] }, q = trail.at(-1); if (!q || m.dist(place(q), tau) > .05) trail.push(p); if (trail.length > 500) trail.splice(1, 1); };
const place = p => m.act(m.inv(g), m.act(p.g, p.t)); // 記録した場所を、いまの代表から見た位置に
const home = { g: [1, 0, 0, 1], t: START };

// ---- ドーナツの網 ----
const N = 160, W = N+1, T = new Float32Array(N*N*4), old = new Float32Array(N*N*4), now = new Float32Array(N*N*4), lag = new Float32Array(N*N*4);
const verts = new Float32Array(W*W*9); let lagT = 0, flipG = null, pose, shown = "";
const POSE = { s: 1, a: 120, b: 56 }; pose = POSE; // はじめに二本の糸が見える向き
const wrap = v => ((v%N)+N)%N;
function weave(dt) {
  const f = m.fold(tau, h), gh = m.mul(f, m.inv(g)).map(Math.round), fresh = !flipG;
  h = f;
  // gh: 本当の場所からドーナツの作り方への対応。これが変わったら網を引き継ぐ
  const changed = flipG && gh.some((v, i) => v !== flipG[i]) && gh.some((v, i) => v !== -flipG[i]);
  const te = m.act(h, tau), key = te.map(v => v.toFixed(6))+gh;
  if (key === shown && lagT <= 0) return false;
  if (key !== shown) m.donut(te, N, m.det(h) < 0, T);
  if (changed) {
    old.set(now);
    const J = m.mul(m.inv(m.coords(flipG)), m.coords(gh)).map(Math.round); // 新しい座標 → 前の座標
    let best = 1e9;
    for (const s of [1, -1]) for (let a = 0; a < N; a += 8) for (let b = 0; b < N; b += 8) {
      let d = 0;
      for (let j = 0; j < N && d < best; j += 16) for (let i = 0; i < N; i += 16) {
        const o = 4*(wrap(J[2]*i+J[3]*j)*N+wrap(J[0]*i+J[1]*j)), t = 4*(wrap(s*j+b)*N+wrap(s*i+a));
        d += (old[o]-T[t])**2+(old[o+1]-T[t+1])**2+(old[o+2]-T[t+2])**2;
      }
      if (d < best-1e-6) { best = d; pose = { s, a, b }; }
    }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const o = 4*(wrap(J[2]*i+J[3]*j)*N+wrap(J[0]*i+J[1]*j)), t = 4*(wrap(pose.s*j+pose.b)*N+wrap(pose.s*i+pose.a)), n = 4*(j*N+i);
      for (let k = 0; k < 4; k++) lag[n+k] = old[o+k]-T[t+k];
    }
    lagT = 1;
  }
  flipG = gh; shown = key;
  lagT = calm.matches || fresh ? 0 : Math.max(0, lagT-dt/.6);
  const l = lagT*lagT*(3-2*lagT);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const t = 4*(wrap(pose.s*j+pose.b)*N+wrap(pose.s*i+pose.a)), n = 4*(j*N+i);
    for (let k = 0; k < 4; k++) now[n+k] = T[t+k]+(l && lag[n+k]*l);
  }
  for (let j = 0, v = 0; j < W; j++) for (let i = 0; i < W; i++, v += 9) {
    const n = 4*((j%N)*N+i%N), a = 4*((j%N)*N+(i+1)%N), b = 4*((j%N)*N+(i+N-1)%N), c = 4*(((j+1)%N)*N+i%N), d = 4*(((j+N-1)%N)*N+i%N);
    const ax = now[a]-now[b], ay = now[a+1]-now[b+1], az = now[a+2]-now[b+2], bx = now[c]-now[d], by = now[c+1]-now[d+1], bz = now[c+2]-now[d+2];
    const nx = ay*bz-az*by, ny = az*bx-ax*bz, nz = ax*by-ay*bx, q = 1/(Math.hypot(nx, ny, nz)||1);
    verts[v] = now[n]; verts[v+1] = now[n+1]; verts[v+2] = now[n+2]; verts[v+3] = now[n+3];
    verts[v+4] = nx*q; verts[v+5] = ny*q; verts[v+6] = nz*q; verts[v+7] = i/N; verts[v+8] = j/N;
  }
  return true;
}

// ---- 描く ----
const opt = { alpha: true, premultipliedAlpha: true, antialias: true };
const A = mapC.getContext("webgl2", opt), B = ringC.getContext("webgl2", opt);
if (!A || !B) { $("#work").classList.add("nogl"); throw Error("WebGL 2 が使えません"); }
let PA, PB, buf;
function setup() {
  PA = program(A, mapVS, mapFS); A.bindVertexArray(A.createVertexArray());
  PB = program(B, ringVS, ringFS); B.bindVertexArray(B.createVertexArray());
  buf = B.createBuffer(); B.bindBuffer(B.ARRAY_BUFFER, buf); B.bufferData(B.ARRAY_BUFFER, verts, B.DYNAMIC_DRAW);
  [[0, 4, 0], [1, 3, 16], [2, 2, 28]].forEach(([i, n, o]) => { B.enableVertexAttribArray(i); B.vertexAttribPointer(i, n, B.FLOAT, false, 36, o); });
  const ix = new Uint16Array(N*N*6); let k = 0;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j*W+i; ix.set([a, a+1, a+W, a+1, a+W+1, a+W], k); k += 6; }
  B.bindBuffer(B.ELEMENT_ARRAY_BUFFER, B.createBuffer()); B.bufferData(B.ELEMENT_ARRAY_BUFFER, ix, B.STATIC_DRAW); B.enable(B.DEPTH_TEST);
}
setup();
for (const c of [mapC, ringC]) { c.addEventListener("webglcontextlost", e => e.preventDefault()); c.addEventListener("webglcontextrestored", () => { setup(); dirty = true; }); }

let spin = .5, tilt = .95, cord = 1, cordTo = 1, dirty = true, box = {};
const size = c => { const r = c.getBoundingClientRect(), d = Math.min(devicePixelRatio||1, 2), w = Math.round(r.width*d), v = Math.round(r.height*d); if (w && (c.width !== w || c.height !== v)) { c.width = w; c.height = v; } return { w: r.width, h: r.height, d }; };
function measureAll() { box = { map: size(mapC), pen: size(pen), ring: size(ringC), flat: size(flat) }; dirty = true; }
new ResizeObserver(measureAll).observe($("#work"));

function drawMap() {
  A.viewport(0, 0, mapC.width, mapC.height); A.useProgram(PA.p);
  A.uniform4fv(PA.u.M, M); A.uniform2fv(PA.u.me, tau); A.uniform1f(PA.u.px, 2/mapC.width); A.uniform1f(PA.u.lamps, 1-cord);
  A.drawArrays(A.TRIANGLES, 0, 3);
  const c = pen.getContext("2d"), { w, d } = box.pen, R = w/2, back = m.inv(M), xy = p => { const z = m.toDisc(m.act(back, place(p))); return [R+z[0]*R, R-z[1]*R]; };
  c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, w, w);
  if (cord > .02) {
    c.globalAlpha = cord; c.lineJoin = c.lineCap = "round";
    if (trail.length) {
      c.beginPath(); trail.forEach((p, i) => c[i ? "lineTo" : "moveTo"](...xy(p))); c.lineTo(R+at[0]*R, R-at[1]*R);
      c.strokeStyle = "#1d1b22"; c.lineWidth = 4.5; c.stroke(); c.strokeStyle = "#fffaf0"; c.lineWidth = 2; c.stroke();
    }
    const [x, y] = xy(home); // はじめの場所の旗
    c.beginPath(); c.arc(x, y, 5, 0, 7); c.fillStyle = "#fffaf0"; c.fill(); c.lineWidth = 2; c.strokeStyle = "#1d1b22"; c.stroke();
    if (Math.hypot(x-R-at[0]*R, y-R+at[1]*R) > 34) {
      const u = Math.min(1, (R-Math.hypot(x-R, y-R))/26);
      if (u > .3) { c.globalAlpha = cord*u; c.font = "500 14px 'Zen Kaku Gothic New',sans-serif"; c.textAlign = "center"; c.lineWidth = 4; c.strokeStyle = "#1d1b22"; c.strokeText("はじめ", x, y-12); c.fillStyle = "#fffaf0"; c.fillText("はじめ", x, y-12); }
    }
    c.globalAlpha = 1;
  }
  me.style.transform = `translate(${R+at[0]*R}px,${R-at[1]*R}px)`;
}
const css = c => `rgb(${c.map(v => Math.round(255*v))})`;
function drawRing(fresh) {
  if (fresh) { B.bindBuffer(B.ARRAY_BUFFER, buf); B.bufferSubData(B.ARRAY_BUFFER, 0, verts); }
  const ink = m.tint(tau), te = m.act(h, tau), Q = m.mul(m.inv(m.coords(g)), m.coords(h)).map(Math.round);
  const a = Math.cos(spin), b = Math.sin(spin), p = Math.cos(tilt), q = Math.sin(tilt), { w, h: v } = box.ring, s = Math.min(w/1.12, v)*.98;
  B.viewport(0, 0, ringC.width, ringC.height); B.clearColor(0, 0, 0, 0); B.clear(B.COLOR_BUFFER_BIT|B.DEPTH_BUFFER_BIT); B.useProgram(PB.p);
  B.uniformMatrix3fv(PB.u.R, false, [a, b*q, -b*p, -b, a*q, -a*p, 0, p, q].map(Number));
  B.uniform4f(PB.u.view, s/w, s/v, .93, 0); B.uniform3fv(PB.u.ink, ink); B.uniform2fv(PB.u.tau, te);
  B.uniform4f(PB.u.Q, Q[0], Q[1], Q[2], Q[3]); B.uniform1f(PB.u.cord, cord);
  B.drawElements(B.TRIANGLES, N*N*6, B.UNSIGNED_SHORT, 0);
  // 切りひらいた形: 白い糸と黒い糸を辺にもつ平行四辺形
  const J = m.coords(g), e1 = [J[0]+J[2]*tau[0], J[2]*tau[1]], e2 = [J[1]+J[3]*tau[0], J[3]*tau[1]], c = flat.getContext("2d"), f = box.flat;
  const n = Math.hypot(...e1), rot = z => [(z[0]*e1[0]+z[1]*e1[1])/n, (z[1]*e1[0]-z[0]*e1[1])/n], u = rot(e1), o = rot(e2);
  const span = Math.max(Math.abs(u[0])+Math.abs(o[0]), Math.abs(o[1])*f.w/f.h), z = Math.min(f.w*.86/span, f.h*.5/Math.sqrt(tau[1]));
  const X = f.w/2-(u[0]+o[0])/2*z, Y = f.h/2+o[1]/2*z, P = [[0, 0], u, [u[0]+o[0], o[1]], o].map(k => [X+k[0]*z, Y-k[1]*z]);
  c.setTransform(f.d, 0, 0, f.d, 0, 0); c.clearRect(0, 0, f.w, f.h); c.lineCap = "round"; c.lineJoin = "round";
  c.beginPath(); P.forEach((k, i) => c[i ? "lineTo" : "moveTo"](...k)); c.closePath(); c.fillStyle = css(ink); c.fill();
  const seg = (i, j, col, wd) => { c.beginPath(); c.moveTo(...P[i]); c.lineTo(...P[j]); c.strokeStyle = col; c.lineWidth = wd; c.stroke(); };
  c.globalAlpha = cord;
  for (const [i, j] of [[0, 1], [3, 2]]) { seg(i, j, "#1d1b22", 5); seg(i, j, "#fffdf6", 3); }
  for (const [i, j] of [[0, 3], [1, 2]]) seg(i, j, "#1d1b22", 4);
  c.globalAlpha = 1;
}

// ---- 動き ----
let run = null, hold = null, seen = true, last = 0, idle = true;
const smooth = t => t*t*(3-2*t);
// 丸を中心へ戻す。場所は変わらず、地図のほうが寄ってくる
function centre(then) {
  const a = [...at];
  animate(calm.matches ? 0 : 520, t => { const p = [...at], k = 1-smooth(t); at = [a[0]*k, a[1]*k]; M = m.mul(M, m.mul(m.shift(p), m.inv(m.shift(at)))); settle(); }, then);
}
function animate(ms, step, then) { run?.end?.(); run = { ms, step, then, t: 0 }; if (!ms) { step(1); run = null; dirty = true; then?.(); } }
function stop() { run = null; }
function glide(z, then) { // 円盤の z の場所へ、まっすぐ
  const d = 2*Math.atanh(Math.min(.995, Math.hypot(...z))), u = z.map(v => v/(Math.hypot(...z)||1)); let done = 0, hit = false;
  animate(calm.matches ? 0 : 450+260*d, t => {
    while (done < smooth(t)*d-1e-9 && !hit) { const k = Math.tanh(Math.min(.12, smooth(t)*d-done)/2); hit = !pan([0, 0], [u[0]*k, u[1]*k]); done += 2*Math.atanh(k); mark(); }
  }, () => then?.(hit));
}
// 糸に沿って切り、ひとまわしずらして貼りなおす。色模様のまま地図がひとつ先へ進む
function twist(white) {
  finish();
  const D = white ? [1, 1, 0, 1] : [1, 0, 1, 1], L = m.mul(m.mul(m.inv(g), D), g).map(Math.round);
  if (Math.max(...m.mul(D, g).map(Math.abs)) > LIMIT) return tell("far");
  const M0 = [...M], g0 = [...g], n = L.map((v, i) => v-(i === 0 || i === 3 ? 1 : 0)), size = Math.hypot(...n); if (trail.length === 0) mark();
  animate(calm.matches ? 0 : 1900+500*Math.log(1+size), t => {
    const s = smooth(t); M = m.mul(n.map((v, i) => v*s+(i === 0 || i === 3 ? 1 : 0)), M0); g = [...g0]; settle(); mark();
  }, () => tell(white ? "white" : "black"));
}
function finish() { if (run) { const r = run; run = null; r.step(1); if (at[0] || at[1]) { M = m.mul(M, m.shift(at)); at = [0, 0]; settle(); } dirty = true; } }

const WORDS = {
  first: "光る丸をつまんで、動かしてみてください。ドーナツのかたちが変わります。",
  moved: "色は、かたちの目じるしです。離れた同じ色の場所にも行ってみましょう。",
  twin: "はじめと同じかたちです。でも、糸の巻き方がちがいます。だから、別の場所です。",
  back: "はじめの場所です。かたちも糸の巻き方も、もとどおり。",
  white: "かたちはもとどおり。白い糸は同じまま、黒い糸のかかり方が変わりました。",
  black: "かたちはもとどおり。黒い糸は同じまま、白い糸のかかり方が変わりました。",
  far: "ここから先もずっと続いています。糸がとても細かくなるので、ここで止めました。",
  off: "糸がないと、見分けがつきません。灯りのともった場所は、ぜんぶ同じドーナツです。",
};
const tell = k => { if (say.textContent !== WORDS[k]) say.textContent = WORDS[k]; };
// 手をはなした所が、はじめと同じかたちのすぐ近くなら、そこに合わせる
function arrive(hit) {
  if (hit) return tell("far");
  const me0 = m.reduce(START), s = m.act(me0, START), near = [[1, 0, 0, 1], [0, -1, 1, 0]].map(k => m.act(k, s));
  if (cordTo && m.dist(tau, s) < .22) {
    const z = m.toDisc(m.act(m.inv(M), near[0])), same = p => m.dist(place(home), tau) < .3;
    return glide(z, () => tell(same() ? "back" : "twin"));
  }
  tell(cordTo ? "moved" : "off");
}

// ---- 触る ----
const disc = e => { const r = mapC.getBoundingClientRect(); return [(e.clientX-r.left)/r.width*2-1, 1-(e.clientY-r.top)/r.height*2]; };
const inside = z => { const r = Math.hypot(...z), k = Math.min(1, .93/r); return [z[0]*k, z[1]*k]; };
function grab(el, start, move, end) {
  el.addEventListener("pointerdown", e => { if (e.button || hold) return; if (start(e) === false) return; hold = e.pointerId; try { el.setPointerCapture(hold); } catch {} });
  el.addEventListener("pointermove", e => { if (e.pointerId === hold && el.hasPointerCapture(hold)) { move(e); dirty = true; } });
  for (const t of ["pointerup", "pointercancel"]) el.addEventListener(t, e => { if (e.pointerId === hold) { hold = null; end(e, t === "pointercancel"); } });
}
let from, moved, blocked;
grab(me, e => { finish(); from = disc(e); blocked = false; if (!trail.length) mark(); me.classList.add("on"); },
  e => { const z = inside(disc(e)), s = [...at]; // 指まで細かく進む
    for (let i = 1; i <= 6; i++) blocked = !attempt(() => { at = [s[0]+(z[0]-s[0])*i/6, s[1]+(z[1]-s[1])*i/6]; }) || (mark(), false); },
  () => { me.classList.remove("on"); centre(() => arrive(blocked)); });
grab(pen, e => { from = disc(e); if (Math.hypot(...from) > 1) return false; finish(); moved = 0; blocked = false; if (!trail.length) mark(); },
  e => { const z = inside(disc(e)); moved += Math.hypot(z[0]-from[0], z[1]-from[1]); if (moved < .02) return; const f = inside(from); blocked = !pan(z, f); from = z; mark(); },
  (e, lost) => { if (lost) return; if (moved < .02) glide(inside(from), arrive); else arrive(blocked); });
let grip;
grab(ringC, e => { grip = [e.clientX, e.clientY]; idle = false; }, e => { spin += (e.clientX-grip[0])*.009; tilt = Math.min(1.5, Math.max(-.2, tilt-(e.clientY-grip[1])*.008)); grip = [e.clientX, e.clientY]; }, () => { idle = true; });
const DIR = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
me.addEventListener("keydown", e => { const d = DIR[e.key]; if (!d) return; e.preventDefault(); if (run) return; if (!trail.length) mark(); const hit = !pan([0, 0], d.map(v => v*.05)); mark(); dirty = true; tell(hit ? "far" : cordTo ? "moved" : "off"); });
ringC.addEventListener("keydown", e => { const d = DIR[e.key]; if (!d) return; e.preventDefault(); spin += d[0]*.15; tilt = Math.min(1.5, Math.max(-.2, tilt+d[1]*.12)); dirty = true; });
$("#white").onclick = () => twist(true); $("#black").onclick = () => twist(false);
$("#off").onclick = e => { const on = cordTo === 1; cordTo = on ? 0 : 1; $("figure").classList.toggle("gone", on); $("#white").disabled = $("#black").disabled = on; e.currentTarget.setAttribute("aria-pressed", on); e.currentTarget.textContent = on ? "糸をつける" : "糸をはずす"; tell(on ? "off" : "moved"); };
$("#reset").onclick = () => { stop(); M = [1, 0, 0, 1]; at = [0, 0]; g = [1, 0, 0, 1]; trail = []; settle(); h = m.fold([.01, 1.2]); flipG = null; pose = POSE; lagT = 0; shown = ""; if (!cordTo) $("#off").click(); dirty = true; tell("first"); };
new IntersectionObserver(e => { seen = e[0].isIntersecting; }).observe($("#work"));

function frame(t) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (t-last)/1000||0); last = t; if (!seen || document.hidden || !box.map?.w) return;
  if (run) { const r = run; r.t += r.ms ? dt*1000/r.ms : 1; r.step(Math.min(1, r.t)); if (r.t >= 1 && run === r) { run = null; r.then?.(); } dirty = true; }
  if (cord !== cordTo) { cord = calm.matches ? cordTo : cord+Math.sign(cordTo-cord)*Math.min(Math.abs(cordTo-cord), dt*1.6); dirty = true; }
  if (idle && !calm.matches) spin += dt*.16;
  const fresh = weave(dt);
  if (dirty || fresh) drawMap();
  if (dirty || fresh || (idle && !calm.matches)) drawRing(fresh);
  dirty = false;
}
settle(); measureAll(); tell("first"); requestAnimationFrame(frame);
// 点検用: いまの状態を読む
window.teichmuller = { get state() { return { tau, g: [...g], at: [...at], cord, busy: !!run || lagT > 0, trail: trail.length }; } };
