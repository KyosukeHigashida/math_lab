// 順番に読む解説の、四つの触れる図。上の作品とは状態を分けている。
import * as m from "./model.js";
import { C, roots, jay, follow, weierstrass, short } from "./curve.js";
const $ = s => document.querySelector(s), calm = matchMedia("(prefers-reduced-motion: reduce)");
const INK = "#1d1b22", PAPER = "#fffdf6", css = c => `rgb(${c.map(v => Math.round(255*v))})`;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
function fit(c) { const r = c.getBoundingClientRect(), d = Math.min(devicePixelRatio||1, 2), w = Math.round(r.width*d), h = Math.round(r.height*d); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } const g = c.getContext("2d"); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, r.width, r.height); g.lineCap = g.lineJoin = "round"; return { g, w: r.width, h: r.height }; }
function line(g, pts, white, wide = 4) { const go = (s, w) => { g.beginPath(); pts.forEach((p, i) => g[i ? "lineTo" : "moveTo"](...p)); g.strokeStyle = s; g.lineWidth = w; g.stroke(); }; go(INK, wide+(white ? 2 : 0)); if (white) go(PAPER, wide-1); }
function dot(g, x, y, r, fill = PAPER, ring = INK, w = 2) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = fill; g.fill(); if (ring) { g.strokeStyle = ring; g.lineWidth = w; g.stroke(); } }
// 地図の色を一度だけ塗っておく
function field(w, h, at) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"), I = g.createImageData(w, h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const t = at((i+.5)/w, (j+.5)/h); if (!t) continue; const k = 4*(j*w+i), v = m.tint(t); I.data[k] = 255*v[0]; I.data[k+1] = 255*v[1]; I.data[k+2] = 255*v[2]; I.data[k+3] = 255; }
  g.putImageData(I, 0, 0); return c;
}
let discField;
function disc(c, tau, lamps = []) {
  discField ??= field(360, 360, (x, y) => { const z = [2*x-1, 1-2*y]; return Math.hypot(...z) < .994 ? m.toPlane(z) : null; });
  const { g, w } = fit(c), R = w/2, xy = t => { const z = m.toDisc(t); return [R+z[0]*R, R-z[1]*R]; };
  g.save(); g.beginPath(); g.arc(R, R, R-.5, 0, 7); g.clip(); g.drawImage(discField, 0, 0, w, w); g.restore();
  if (lamps.length > 1) { g.beginPath(); lamps.forEach((t, i) => g[i ? "lineTo" : "moveTo"](...xy(t))); g.strokeStyle = INK; g.lineWidth = 3.5; g.stroke(); g.strokeStyle = PAPER; g.lineWidth = 1.6; g.stroke(); }
  return { g, xy };
}
const here = (g, p) => { dot(g, ...p, 9, PAPER, null); dot(g, ...p, 6, PAPER, INK, 2.6); };
const num = (z, d = 2) => `${z[0].toFixed(d).replace("-", "−")} ${z[1] < 0 ? "−" : "+"} ${Math.abs(z[1]).toFixed(d)}i`;
// つまみ。指の縦の動きをページに譲ったまま、つまみの上だけは自由に動かせる
function grip(box, name, dark, move) {
  const b = document.createElement("button"); b.type = "button"; b.className = "grip"+(dark ? " dark" : ""); b.setAttribute("aria-label", name+"。矢印キーで動かせます"); b.append(document.createElement("i")); box.append(b);
  let on = null, dx = 0, dy = 0; const at = e => { const r = box.getBoundingClientRect(); return [e.clientX-r.left-dx, e.clientY-r.top-dy]; };
  b.addEventListener("pointerdown", e => { if (e.button) return; on = e.pointerId; b.setPointerCapture(on); dx = dy = 0; const p = at(e); dx = p[0]-b.x; dy = p[1]-b.y; });
  b.addEventListener("pointermove", e => { if (e.pointerId === on) move(at(e)); });
  for (const t of ["pointerup", "pointercancel"]) b.addEventListener(t, () => { on = null; move(null); });
  b.addEventListener("keydown", e => { const d = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key]; if (d) { e.preventDefault(); move([b.x+d[0]*8, b.y+d[1]*8], d); } });
  b.put = (x, y) => { b.x = x; b.y = y; b.style.transform = `translate(${x}px,${y}px)`; }; b.put(0, 0); return b;
}
function when(el, draw) { let seen = false; new IntersectionObserver(e => { if (e[0].isIntersecting && !seen) { seen = true; draw(); } }, { rootMargin: "200px" }).observe(el); new ResizeObserver(() => { if (seen) draw(); }).observe(el); }

// ---- 一　紙を丸める ----
{
  const c = $("#roll"), s = $("#rolling"), H = 2.3, U = 30, V = 64;
  const draw = () => {
    const { g, w, h } = fit(c), t = +s.value/100, e = v => { v = clamp(v, 0, 1); return v*v*(3-2*v); }, a = Math.max(.001, e(t*2)), b = Math.max(.001, e(t*2-1));
    const k = 2*Math.PI*a, B = 2*Math.PI*b/H, tilt = .92*b, P = [];
    // 紙の横が筒の長さ。輪にすると、両端(白い辺)が手前で出会う
    for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) {
      const q = (i/U-.5)*k, x = Math.sin(q)/k, y = (Math.cos(q)-1)/k+a/(2*Math.PI), f = (j/V-.5)*H*B, r = 1/B-y, z = r*Math.cos(f)-1/B;
      P.push([r*Math.sin(f), x*Math.cos(tilt)+z*Math.sin(tilt), x*Math.sin(tilt)-z*Math.cos(tilt)]);
    }
    let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const p of P) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    const S = Math.min(w*.86/(x1-x0), h*.86/(y1-y0));
    const xy = p => [w/2+(p[0]-(x0+x1)/2)*S, h/2-(p[1]-(y0+y1)/2)*S], quads = [], ink = m.HUES.square;
    for (let j = 0; j < V; j++) for (let i = 0; i < U; i++) { const o = j*(U+1)+i; quads.push([o, o+1, o+U+2, o+U+1, i, j]); }
    const depth = q => P[q[0]][2]+P[q[2]][2]; quads.sort((p, q) => depth(p)-depth(q));
    for (const q of quads) {
      const [A, D, E, F] = q.map(i => P[i]), p = [D[0]-A[0], D[1]-A[1], D[2]-A[2]], r = [F[0]-A[0], F[1]-A[1], F[2]-A[2]];
      let n = [p[1]*r[2]-p[2]*r[1], p[2]*r[0]-p[0]*r[2], p[0]*r[1]-p[1]*r[0]]; const l = Math.hypot(...n)||1; if (n[2] < 0) n = n.map(v => -v);
      const lit = .5+.55*clamp((n[0]*-.35+n[1]*.55+n[2]*.75)/l, 0, 1), col = css(ink.map(v => Math.min(1, v*lit*1.05+(lit-.8)*.12)));
      g.beginPath(); for (const v of [A, D, E, F]) g.lineTo(...xy(v)); g.closePath(); g.fillStyle = g.strokeStyle = col; g.lineWidth = .8; g.fill(); g.stroke();
      const [, , , , i, j] = q; g.lineCap = "round";
      if (i === 0) line(g, [xy(A), xy(F)], false, 4.5); if (i === U-1) line(g, [xy(D), xy(E)], false, 4.5);
      const cap = (x, y) => { g.lineCap = "butt"; line(g, [xy(x), xy(y)], true, 5); };
      if (j === 0) cap(A, D); if (j === V-1) cap(F, E);
    }
  };
  s.addEventListener("input", draw); when(c, draw);
  let ran = false; // 見えたら一度だけ、ゆっくり丸めて見せる
  new IntersectionObserver(e => { if (!e[0].isIntersecting || ran) return; ran = true; if (calm.matches) { s.value = 100; return draw(); }
    const t0 = performance.now(); let mine = true; s.addEventListener("pointerdown", () => { mine = false; }, { once: true });
    const go = t => { if (!mine) return; s.value = clamp((t-t0-500)/3600, 0, 1)*100; draw(); if (+s.value < 100) requestAnimationFrame(go); }; requestAnimationFrame(go);
  }, { threshold: .7 }).observe(c);
}

// ---- 二　角の位置が、そのまま住所 ----
{
  const c = $("#corner"), X = [-1.1, 1.9], Y = [-.25, 2.15]; let tau = [.32, 1.12], bg;
  const xy = (w, h) => p => [(p[0]-X[0])/(X[1]-X[0])*w, h-(p[1]-Y[0])/(Y[1]-Y[0])*h];
  const g0 = grip(c.parentNode, "黒い辺の先", true, p => { if (!p) return; const r = c.getBoundingClientRect(); tau = [clamp(X[0]+p[0]/r.width*(X[1]-X[0]), -.95, 1.05), clamp(Y[1]-p[1]/r.height*(Y[1]-Y[0]), .28, 2)]; draw(); });
  function draw() {
    bg ??= field(330, 264, (x, y) => { const v = Y[1]-y*(Y[1]-Y[0]); return v > .012 ? [X[0]+x*(X[1]-X[0]), v] : null; });
    const { g, w, h } = fit(c), f = xy(w, h); g.globalAlpha = .42; g.drawImage(bg, 0, 0, w, h); g.globalAlpha = 1;
    const O = f([0, 0]), I = f([1, 0]), T = f(tau), Z = f([tau[0]+1, tau[1]]);
    g.beginPath(); for (const p of [O, I, Z, T]) g.lineTo(...p); g.closePath(); g.fillStyle = css(m.tint(tau)); g.fill();
    line(g, [O, T], false); line(g, [I, Z], false); line(g, [O, I], true, 5); line(g, [T, Z], true, 5); g0.put(...T);
    const d = disc($("#corner-disc"), tau); here(d.g, d.xy(tau)); $("#corner-num").textContent = num(tau);
  }
  when(c, draw);
}

// ---- 三　同じ点々に、ちがう平行四辺形 ----
{
  const c = $("#dots"), T = [.22, 1.06], S = 3.1; let a = [1, 0], b = [0, 1], seen = [T], busy = null;
  const pos = v => [v[0]+v[1]*T[0], v[1]*T[1]], area = (u, v) => u[0]*v[1]-u[1]*v[0], tau = () => C.div(pos(b), pos(a));
  let map; const inView = v => { const p = pos(v); return Math.abs(p[0]) < S*.93 && Math.abs(p[1]) < S*.7; };
  const choices = who => { const l = []; for (let k = -9; k < 10; k++) { const v = who ? [b[0]+k*a[0], b[1]+k*a[1]] : [a[0]+k*b[0], a[1]+k*b[1]]; if (inView(v)) l.push(v); } return l; };
  const mover = who => (p, key) => {
    if (!p) { busy = null; draw(); return; }
    busy = key ? null : who; const q = map.back(p), old = who ? b : a; let l = choices(who);
    if (key) { const o = pos(old), ahead = l.filter(v => { const z = pos(v); return (z[0]-o[0])*key[0]-(z[1]-o[1])*key[1] > .05; }); if (!ahead.length) return; l = ahead; const near = v => Math.hypot(pos(v)[0]-o[0], pos(v)[1]-o[1]); l.sort((u, v) => near(u)-near(v)); }
    else l.sort((u, v) => Math.hypot(pos(u)[0]-q[0], pos(u)[1]-q[1])-Math.hypot(pos(v)[0]-q[0], pos(v)[1]-q[1]));
    if (l[0] !== old && String(l[0]) !== String(old)) { if (who) b = l[0]; else a = l[0]; const t = tau(); if (!seen.some(s => m.dist(s, t) < 1e-6)) seen.push(t); }
    draw();
  };
  const ga = grip(c.parentNode, "白い辺の先", false, mover(0)), gb = grip(c.parentNode, "黒い辺の先", true, mover(1));
  function draw() {
    const { g, w, h } = fit(c), k = w/(2*S), f = p => [w/2+p[0]*k, h/2-p[1]*k]; map = { back: p => [(p[0]-w/2)/k, (h/2-p[1])/k] };
    const O = f([0, 0]), A = f(pos(a)), B = f(pos(b)), Z = f(pos([a[0]+b[0], a[1]+b[1]]));
    g.beginPath(); for (const p of [O, A, Z, B]) g.lineTo(...p); g.closePath(); g.fillStyle = css(m.tint(T)); g.fill();
    line(g, [A, Z], false); line(g, [B, Z], true, 5); line(g, [O, B], false); line(g, [O, A], true, 5);
    for (let i = -8; i < 9; i++) for (let j = -4; j < 5; j++) dot(g, ...f(pos([i, j])), 3.6, INK, null);
    if (busy !== null) for (const v of choices(busy)) { const p = f(pos(v)); g.beginPath(); g.arc(...p, 10, 0, 7); g.strokeStyle = "#b83219"; g.lineWidth = 2; g.stroke(); }
    ga.put(...A); gb.put(...B);
    const d = disc($("#dots-disc"), tau()); for (const t of seen) dot(d.g, ...d.xy(t), 4, PAPER, INK, 1.6); here(d.g, d.xy(tau()));
    $("#dots-num").textContent = seen.length;
  }
  $("#dots-reset").onclick = () => { a = [1, 0]; b = [0, 1]; seen = [T]; draw(); };
  when(c, draw);
}

// ---- 四　方程式の三つの点 ----
{
  const c = $("#roots"), START = [[2.55, 0], [.62, 2.72]], S = 2.9; let L = START, mid = [0, 0], trail = [], ghost = null, run = 0, map;
  const tau = () => C.div(L[1], L[0]), pts = () => roots(L).map(e => C.add(e, mid)), note = () => { const t = tau(); if (!trail.length || m.dist(trail.at(-1), t) > .04) trail.push(t); if (trail.length > 600) trail.shift(); };
  const coef = l => Math.max(...m.reduce(C.div(l[1], l[0])).map(Math.abs)), fine = l => short(l).tau[1] < 2.5 && coef(l) <= 9;
  const mover = i => p => {
    if (!p) { trail.push(tau()); draw(); return; } if (run) return;
    const now = pts(), z = map.back(p), to = [clamp(z[0], -S*.92, S*.92), clamp(z[1], -S*.72, S*.72)], n = Math.min(80, Math.ceil(C.abs(C.sub(to, now[i]))/.035));
    for (let k = 1; k <= n; k++) {
      const goal = now.map((e, j) => j === i ? C.add(e, C.by(C.sub(to, e), k/n)) : e), l = follow(L, goal); if (!l || !fine(l)) break;
      L = l; mid = C.sub(goal[2], roots(L)[2]); note();
    }
    draw();
  };
  const G = [0, 1, 2].map(i => grip(c.parentNode, `分岐点 ${i+1}`, true, mover(i)));
  function draw() {
    const { g, w, h } = fit(c), k = w/(2*S), f = p => [w/2+p[0]*k, h/2-p[1]*k]; map = { back: p => [(p[0]-w/2)/k, (h/2-p[1])/k] };
    const P = weierstrass(L), n = 70+40*coef(L), arc = (z, d) => Array.from({ length: n+1 }, (_, i) => f(C.add(P(C.add(z, C.by(d, i/n/2))), mid)));
    if (ghost) for (const e of ghost) { g.beginPath(); g.setLineDash([3, 4]); g.arc(...f(e), 13, 0, 7); g.strokeStyle = "#625f58"; g.lineWidth = 1.4; g.stroke(); g.setLineDash([]); }
    line(g, arc(C.by(L[0], .5), L[1]), false); line(g, arc(C.by(L[1], .5), L[0]), true, 5);
    pts().forEach((e, i) => G[i].put(...f(e)));
    const d = disc($("#roots-disc"), tau(), trail); here(d.g, d.xy(tau()));
    const j = jay(L); $("#roots-j").textContent = num(j, 0); $("#roots-tau").textContent = num(tau()); $("#roots-ink").style.background = css(m.tint(tau()));
  }
  function twist(white) {
    if (run) return; const [a, b] = L, end = white ? [a, C.add(b, a)] : [C.add(a, b), b], say = $("#roots-say");
    if (!fine(end)) { say.textContent = "糸がとても細かくなるので、ここまでにしています。「はじめに戻す」でやりなおせます。"; return; }
    const e0 = pts(); ghost = e0; trail.push(tau()); const t0 = performance.now(), T = calm.matches ? 1 : 2200, id = ++run;
    const step = t => { if (run !== id) return; const s = clamp((t-t0)/T, 0, 1), q = s*s*(3-2*s); L = white ? [a, C.add(b, C.by(a, q))] : [C.add(a, C.by(b, q)), b]; note(); draw();
      if (s < 1) requestAnimationFrame(step); else { run = 0; trail.push(tau()); say.textContent = "点の配置も j も、もとどおり。でも二点が入れかわり、もう一本の糸の影が変わって、地図では別の場所に着きました。"; draw(); } };
    requestAnimationFrame(step);
  }
  $("#roots-white").onclick = () => twist(true); $("#roots-black").onclick = () => twist(false);
  $("#roots-reset").onclick = () => { run = 0; L = START; mid = [0, 0]; trail = []; ghost = null; $("#roots-say").textContent = HELLO; draw(); };
  const HELLO = $("#roots-say").textContent; when(c, draw);
  window.rootsState = () => ({ tau: tau(), j: jay(L), e: pts(), run });
}
