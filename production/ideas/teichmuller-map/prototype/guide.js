// 解説の後半。方程式の三つの分岐点の図。上の作品とは状態を分けている。
import * as m from "./model.js";
import { C, roots, jay, follow, weierstrass, short } from "./curve.js";
import { $, calm, css, clamp, fit, line, disc, here, num, grip, when } from "./kit.js";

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
