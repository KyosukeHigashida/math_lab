// WebGL が使えないとき、または使えても何も描かれないときの描き方。同じ曲面を、小さな四角形に分けて奥から順に塗る。
import { matrix, heightOf, FLOOR } from "./camera.js";
export function flat(canvas) {
  const c = canvas.getContext("2d"); let w = 0, h = 0, k = 1; const A = 72, B = 20;
  const root = ([a, b]) => { const r = Math.hypot(a, b); return [Math.sqrt(Math.max(0, (r + a) / 2)), (b < 0 ? -1 : 1) * Math.sqrt(Math.max(0, (r - a) / 2))]; };
  return {
    size() { const r = canvas.getBoundingClientRect(); k = Math.min(devicePixelRatio || 1, 2); const W = Math.round(r.width * k), H = Math.round(r.height * k); if (W !== w || H !== h) { canvas.width = w = W; canvas.height = h = H; } },
    draw(f, colors, view, time, ghosts) {
      if (!w || !h) return true; const s = f.s, { m, eye } = matrix(view.yaw, view.pitch, w / h), z = (a, b) => heightOf(s, a, b);
      const P = (x, y, q) => { const e = 1 / (m[3] * x + m[7] * y + m[11] * q + m[15]); return [(1 + (m[0] * x + m[4] * y + m[8] * q + m[12]) * e) * w / 2, (1 - (m[1] * x + m[5] * y + m[9] * q + m[13]) * e) * h / 2, 1 / e]; };
      const at = (i, j) => { const r = i / B, a = 2 * Math.PI * j / A; return [r * Math.cos(a), r * Math.sin(a)]; }, Y = p => root(f.p(p[0] * s.R + s.center, p[1] * s.R)), quads = [];
      for (let i = 0; i < B; i++) for (let j = 0; j < A; j++) { const q = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)], c0 = at(i + .5, j + .5), y0 = Y(c0), ys = q.map(p => { const y = Y(p); return y[0] * y0[0] + y[1] * y0[1] < 0 ? [-y[0], -y[1]] : y; });
        for (const e of [1, -1]) { const v = q.map((p, n) => [...p, e * z(...ys[n])]), a = v[2].map((t, n) => t - v[0][n]), b = v[3].map((t, n) => t - v[1][n]); let N = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; const L = Math.hypot(...N) || 1; N = N.map(t => t / L);
          const l = .42 + .58 * Math.abs(N[0] * -.34 + N[1] * .42 + N[2] * .84), arg = Math.atan2(e * y0[1], e * y0[0]), pr = v.map(t => P(...t)); quads.push([(pr[0][2] + pr[2][2]) / 2, pr, [.90, .84, .88].map((t, n) => Math.round(255 * Math.min(1, l * (.54 * t + .46 * (.62 + .38 * Math.cos(arg + [.3, 2.3, 4.3][n]))))))]); } }
      quads.sort((a, b) => b[0] - a[0]); c.clearRect(0, 0, w, h); c.lineJoin = c.lineCap = "round";
      const line = (pts, col, wide, al) => { c.globalAlpha = al; c.strokeStyle = col; c.lineWidth = wide * k; c.beginPath(); pts.forEach((p, i) => { const q = P(...p); c[i ? "lineTo" : "moveTo"](q[0], q[1]); }); c.stroke(); c.globalAlpha = 1; };
      const css = i => `rgb(${colors[i].map(v => Math.round(v * 255))})`, flatArc = a => { const o = []; for (let i = 0; i < a.x.length; i += 2) o.push([(a.x[i] - s.center) / s.R, a.x[i + 1] / s.R, FLOOR]); return o; }, lift = a => { const up = flatArc(a).map((p, i) => [p[0], p[1], z(a.y[2 * i], a.y[2 * i + 1])]); return [...up, ...up.slice(0, -1).reverse().map(p => [p[0], p[1], -p[2]])]; };
      f.arcs.forEach((a, i) => line(flatArc(a), css(i), 2, .75));
      for (const [, p, col] of quads) { c.beginPath(); p.forEach((q, i) => c[i ? "lineTo" : "moveTo"](q[0], q[1])); c.closePath(); c.fillStyle = `rgba(${col},.82)`; c.fill(); }
      ghosts?.forEach(a => line(lift(a), "#fff", 1.5, .85)); f.arcs.forEach((a, i) => { line(lift(a), "#2a1526", 7, .5); line(lift(a), css(i), 4.5, 1); });
      for (const r of f.roots) { const q = P((r[0] - s.center) / s.R, r[1] / s.R, 0); c.beginPath(); c.arc(q[0], q[1], 5 * k, 0, 7); c.fillStyle = "#fff7fa"; c.fill(); }
      return true;
    },
  };
}
