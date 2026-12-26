// 解説の図で共有する、描画とつまみの部品。
import * as m from "./model.js";
export const $ = s => document.querySelector(s), calm = matchMedia("(prefers-reduced-motion: reduce)");
export const INK = "#1d1b22", PAPER = "#fffdf6", css = c => `rgb(${c.map(v => Math.round(255*v))})`;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export function fit(c) { const r = c.getBoundingClientRect(), d = Math.min(devicePixelRatio||1, 2), w = Math.round(r.width*d), h = Math.round(r.height*d); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } const g = c.getContext("2d"); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, r.width, r.height); g.lineCap = g.lineJoin = "round"; return { g, w: r.width, h: r.height }; }
export function line(g, pts, white, wide = 4) { const go = (s, w) => { g.beginPath(); pts.forEach((p, i) => g[i ? "lineTo" : "moveTo"](...p)); g.strokeStyle = s; g.lineWidth = w; g.stroke(); }; go(INK, wide+(white ? 2 : 0)); if (white) go(PAPER, wide-1); }
export function dot(g, x, y, r, fill = PAPER, ring = INK, w = 2) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = fill; g.fill(); if (ring) { g.strokeStyle = ring; g.lineWidth = w; g.stroke(); } }
// 地図の色を一度だけ塗っておく
export function field(w, h, at) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"), I = g.createImageData(w, h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const t = at((i+.5)/w, (j+.5)/h); if (!t) continue; const k = 4*(j*w+i), v = m.tint(t); I.data[k] = 255*v[0]; I.data[k+1] = 255*v[1]; I.data[k+2] = 255*v[2]; I.data[k+3] = 255; }
  g.putImageData(I, 0, 0); return c;
}
let discField;
export function disc(c, tau, lamps = []) {
  discField ??= field(360, 360, (x, y) => { const z = [2*x-1, 1-2*y]; return Math.hypot(...z) < .994 ? m.toPlane(z) : null; });
  const { g, w } = fit(c), R = w/2, xy = t => { const z = m.toDisc(t); return [R+z[0]*R, R-z[1]*R]; };
  g.save(); g.beginPath(); g.arc(R, R, R-.5, 0, 7); g.clip(); g.drawImage(discField, 0, 0, w, w); g.restore();
  if (lamps.length > 1) { g.beginPath(); lamps.forEach((t, i) => g[i ? "lineTo" : "moveTo"](...xy(t))); g.strokeStyle = INK; g.lineWidth = 3.5; g.stroke(); g.strokeStyle = PAPER; g.lineWidth = 1.6; g.stroke(); }
  return { g, xy };
}
export const here = (g, p) => { dot(g, ...p, 9, PAPER, null); dot(g, ...p, 6, PAPER, INK, 2.6); };
export const num = (z, d = 2) => `${z[0].toFixed(d).replace("-", "−")} ${z[1] < 0 ? "−" : "+"} ${Math.abs(z[1]).toFixed(d)}i`;
// つまみ。指の縦の動きをページに譲ったまま、つまみの上だけは自由に動かせる
export function grip(box, name, dark, move) {
  const b = document.createElement("button"); b.type = "button"; b.className = "grip"+(dark ? " dark" : ""); b.setAttribute("aria-label", name+"。矢印キーで動かせます"); b.append(document.createElement("i")); box.append(b);
  let on = null, dx = 0, dy = 0; const at = e => { const r = box.getBoundingClientRect(); return [e.clientX-r.left-dx, e.clientY-r.top-dy]; };
  b.addEventListener("pointerdown", e => { if (e.button) return; on = e.pointerId; b.setPointerCapture(on); dx = dy = 0; const p = at(e); dx = p[0]-b.x; dy = p[1]-b.y; });
  b.addEventListener("pointermove", e => { if (e.pointerId === on) move(at(e)); });
  for (const t of ["pointerup", "pointercancel"]) b.addEventListener(t, () => { on = null; move(null); });
  b.addEventListener("keydown", e => { const d = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key]; if (d) { e.preventDefault(); move([b.x+d[0]*8, b.y+d[1]*8], d); } });
  b.put = (x, y) => { b.x = x; b.y = y; b.style.transform = `translate(${x}px,${y}px)`; }; b.put(0, 0); return b;
}
export function when(el, draw) { let seen = false; new IntersectionObserver(e => { if (e[0].isIntersecting && !seen) { seen = true; draw(); } }, { rootMargin: "200px" }).observe(el); new ResizeObserver(() => { if (seen) draw(); }).observe(el); }
