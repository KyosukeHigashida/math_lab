// 白紙から地図を作る、七つの段階。左(せまい画面では上)が「ドーナツ」、右(下)が「地図」。
import * as m from "./model.js";
import * as P from "./plane.js";
import { $, calm, INK, PAPER, css, clamp, fit, line, dot, grip, when } from "./kit.js";

const PLAIN = m.HUES.square, H = 2.3, U = 30, V = 64, RED = "#b83219";
// 紙を丸めてドーナツにする
function roll(size, t) {
    const { g, w, h } = size, e = v => { v = clamp(v, 0, 1); return v*v*(3-2*v); }, a = Math.max(.001, e(t*2)), b = Math.max(.001, e(t*2-1));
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
}

const STEPS = [
  { name: "丸める", h: "ドーナツは、一枚の紙からできる", p: "黒い辺どうしをつなぐと筒、白い辺どうしをつなぐとドーナツになります。つなぎ目に残るのが、<b>黒い糸</b>と<b>白い糸</b>です。{R}は、これから作る地図の用紙です。まだ何もありません。", say: "つまみを右へ動かしてください。" },
  { name: "かたち", h: "「同じかたち」とは、どういうことか", p: "紙を回しても、大きくしても、かたちは同じとみなします。伸ばしたり傾けたりすると、ちがうかたちです。いまのかたちを、<b>{R}の用紙に一つの点</b>で表します。三つのボタンで、点が動くかどうか見てください。", say: "{L}の白と黒の丸をつまんで、紙を変えることもできます。" },
  { name: "点", h: "ひとつの点に、ひとつのドーナツ", p: "{R}の点を動かすと、その場所のかたちが{L}に出ます。地図のどこを押しても、必ず一つのかたちがあり、<b>ちがう場所には、ちがう紙</b>があります。{R}の地図は「かたちを並べた図鑑」です。", say: "地図のあちこちを押すと、そこにある紙が見えるようになります。" },
  { name: "円", h: "果てのない地図を、円に縮める", p: "地図は上にも左右にも果てしなく続きます。一目で見たいので、角度を保ったまま円の中へ縮めます。並んでいる紙は、縮める前と同じものです。<b>円は、広い地図を見わたすための写し方</b>にすぎません。", say: "ふちは、限りなくほそ長くつぶれていくかたち。どこまで歩いても着きません。" },
  { name: "糸", h: "同じかたちが、別の場所にもある", p: "紙の上の辺を、横へずらしていきます。黒い点は、敷きつめた紙の角です。ドーナツの上では、どれも同じ一点になります。<b>ちょうど一枚ぶんずらすと、点の並びが元に重なります。</b>", say: "つまみを右の端まで動かしてください。" },
  { name: "座標", h: "良い座標：長さと、ひねり", p: "ドーナツを白い糸で切ると、筒になります。筒は、<b>切り口の長さ</b>と、貼りなおすときの<b>ひねり</b>の二つだけで決まります。しかも、どんな組み合わせも作れます。だから二つの数が、そのまま地図の縦と横の目盛りになります。", say: "二つのつまみを動かして、点がどの線に沿って動くか見てください。" },
  { name: "色", h: "うねる模様の正体", p: "最後に、同じかたちの場所を同じ色で塗ります。最初の一枚に、すべてのかたちが一度ずつ入っています。ひねるたびに同じ一枚がくり返され、円を埋めつくします。<b>模様は、かたちの目じるしです。空間そのものは、下にある白い円のほうです。</b>", say: "つまみを右へ動かすと、同じ一枚が広がっていきます。" },
];

const L = $("#hand"), R = $("#sheet"), bar = $("#bar"), bar2 = $("#bar2"), say = $("#first-say"), SET = P.spots();
let n = 0, w1 = [1, 0], w2 = [.3, 1.1], stamps = [], shrink = 0, paint = 0, moving = 0, view, tiles;
const tau = () => { const k = w1[0]**2+w1[1]**2; return [(w2[0]*w1[0]+w2[1]*w1[1])/k, (w2[1]*w1[0]-w2[0]*w1[1])/k]; };
const set = t => { const k = 1/Math.sqrt(t[1]); w1 = [k, 0]; w2 = [t[0]*k, t[1]*k]; }; // 面積 1 にそろえる
const tell = s => { if (say.textContent !== s) say.textContent = s; };
const narrow = matchMedia("(max-width:760px)"), where = s => s.replaceAll("{L}", narrow.matches ? "上" : "左").replaceAll("{R}", narrow.matches ? "下" : "右");
const SHIFT = [-.34, 1.12];

// ---- 左: 紙 ----
let left;
const ends = [grip(L.parentNode, "白い辺の先", false, p => pull(0, p)), grip(L.parentNode, "黒い辺の先", true, p => pull(1, p))];
function pull(i, p) {
  if (!p) return; stopMotion(); const o = i ? w1 : w2, q = [2*(p[0]-left.cx)/left.k+o[0], 2*(left.cy-p[1])/left.k+o[1]], a = i ? w1 : q, b = i ? q : w2, area = a[0]*b[1]-a[1]*b[0];
  if (area < .3 || area > 2.4 || Math.hypot(...a) < .45 || Math.hypot(...b) < .45 || Math.hypot(...q) > 1.8) return; w1 = a; w2 = b; tell("紙が変わると、点も動きます。伸びたり傾いたりしたぶんだけ、かたちが変わりました。"); draw();
}
function drawLeft() {
  const s = fit(L), { g, w, h } = s; ends.forEach(e => { e.hidden = n !== 1; });
  if (n === 0) return roll(s, +bar.value/100);
  const k = Math.min(w/3.5, h/2.5), box = [[0, 0], w1, w2, [w1[0]+w2[0], w1[1]+w2[1]]];
  const cx = (Math.min(...box.map(p => p[0]))+Math.max(...box.map(p => p[0])))/2, cy = (Math.min(...box.map(p => p[1]))+Math.max(...box.map(p => p[1])))/2;
  const wide = Math.max(...box.map(p => p[0]))-Math.min(...box.map(p => p[0])), tall = Math.max(...box.map(p => p[1]))-Math.min(...box.map(p => p[1]));
  const z = n === 4 ? Math.min(w/4.6, h/3) : n === 1 ? Math.min(w, h)/2.75 : Math.min(k, w*.86/wide, h*.86/tall), x = n === 4 ? w*.34 : w/2-cx*z, y = n === 4 ? h*.8 : h/2+cy*z; left = { k: z, cx: w/2, cy: h/2 };
  const f = p => [x+p[0]*z, y-p[1]*z];
  g.beginPath(); for (const p of [[0, 0], w1, box[3], w2]) g.lineTo(...f(p)); g.closePath(); g.fillStyle = css(n === 6 ? m.tint(tau()) : PLAIN); g.fill();
  line(g, [f([0, 0]), f(w2)], false); line(g, [f(w1), f(box[3])], false); line(g, [f([0, 0]), f(w1)], true, 5); line(g, [f(w2), f(box[3])], true, 5);
  if (n === 4) {
    const q = 1/Math.sqrt(SHIFT[1]), o = [SHIFT[0]*q, SHIFT[1]*q];
    for (let j = -1; j < 4; j++) for (let i = -8; i < 9; i++) { g.beginPath(); g.arc(...f([i*w1[0]+j*o[0], j*o[1]]), 8, 0, 7); g.strokeStyle = RED; g.lineWidth = 1.6; g.stroke(); }
    for (let j = -1; j < 4; j++) for (let i = -8; i < 9; i++) dot(g, ...f([i*w1[0]+j*w2[0], j*w2[1]]), 4, INK, null);
  }
  if (n === 1) { ends[0].put(...f(w1)); ends[1].put(...f(w2)); }
}

// ---- 右: 地図 ----
const me = grip(R.parentNode, "いまの場所", false, p => { if (p) { stopMotion(); go(view.back(p)); } });
function go(t) {
  t = [t[0], t[1]]; const z = m.toDisc([t[0], Math.max(t[1], .02)]), r = Math.hypot(...z), k = Math.min(1, .955/r); t = m.toPlane(z.map(v => v*k));
  if (n < 3) t = [clamp(t[0], -1.72, 1.72), clamp(t[1], .1, 2.75)]; set(t); if (n === 2) stamp(t); draw();
}
const stamp = t => { if (!stamps.some(s => m.dist(s, t) < .5)) stamps.push(t); };
R.addEventListener("click", e => { if (n !== 2 && n !== 3 && n !== 6) return; const r = R.getBoundingClientRect(), t = view.back([e.clientX-r.left, e.clientY-r.top]); if (t[1] > .03) { stopMotion(); go(t); } });
function drawRight() {
  const { g, w } = fit(R), s = shrink, k = w*(.27*(1-s)+.24*s), x = w/2, y = w*(.69*(1-s)+.5*s), f = t => { const z = P.shrink(t, s); return [x+z[0]*k, y-z[1]*k]; };
  view = { f, back: p => P.unshrink([(p[0]-x)/k, (y-p[1])/k], s) };
  const edge = P.rim(s); g.save(); g.beginPath();
  if (s < .004) g.rect(0, 0, w, y-edge.low*k); else g.arc(x, y-(edge.low+edge.high)/2*k, (edge.high-edge.low)/2*k, 0, 7);
  g.fillStyle = "#fffefa"; g.fill(); g.clip();
  if (n === 6) paintTiles(g, w);
  if (n === 5) { // 目盛り。長さが同じ線と、ひねりが同じ線
    const path = l => { g.beginPath(); l.forEach((t, i) => g[i ? "lineTo" : "moveTo"](...f(t))); g.stroke(); }, { len, turn } = P.measure(tau());
    g.lineWidth = 1; g.strokeStyle = "#a9a59a"; for (const l of [.45, .6, .8, 1, 1.3, 1.7, 2.3, 3.2]) path(Array.from({ length: 241 }, (_, i) => [Math.sinh((i-120)/18)*.4, 1/l**2]));
    for (let a = -4; a <= 4; a++) path(Array.from({ length: 90 }, (_, i) => [a/2, Math.exp((i-45)/8)]));
    g.lineWidth = 3; g.strokeStyle = RED; path(Array.from({ length: 401 }, (_, i) => [Math.sinh((i-200)/30)*.4, 1/len**2])); g.strokeStyle = INK; path(Array.from({ length: 160 }, (_, i) => [turn, Math.exp((i-80)/12)]));
  }
  if (n > 1 && n < 5) for (const t of stamps) if (n === 4 || m.dist(t, tau()) > .42) mini(g, f, t, n === 4 ? .35 : 1);
  if (n === 4) {
    const a = f(SHIFT), b = tau(), pts = Array.from({ length: 41 }, (_, i) => f([SHIFT[0]+(b[0]-SHIFT[0])*i/40, SHIFT[1]])); line(g, pts, true, 3); dot(g, ...a, 5, RED, PAPER);
  }
  g.restore();
  g.strokeStyle = INK; g.lineWidth = 1.2; g.beginPath(); if (s < .004) { g.moveTo(0, y-edge.low*k); g.lineTo(w, y-edge.low*k); } else g.arc(x, y-(edge.low+edge.high)/2*k, (edge.high-edge.low)/2*k, 0, 7); g.stroke();
  me.hidden = n === 0; me.style.pointerEvents = n === 1 || n === 4 || n === 5 ? "none" : ""; me.put(...f(tau()));
}
// その場所にある紙を、小さく立てる
function mini(g, f, t, alpha) {
  const o = f(t), d = f([t[0], t[1]*1.05]), size = Math.min(46, Math.hypot(d[0]-o[0], d[1]-o[1])/.0488*.43); if (size < 2.5) return;
  const k = 1/Math.sqrt(t[1]), a = [k, 0], b = [t[0]*k, t[1]*k], ext = Math.max(Math.abs(b[0])+k, b[1]), z = size/Math.max(1.25, ext), c = [(a[0]+b[0])/2, b[1]/2], q = p => [o[0]+(p[0]-c[0])*z, o[1]-(p[1]-c[1])*z];
  g.globalAlpha = alpha; g.beginPath(); for (const p of [[0, 0], a, [a[0]+b[0], b[1]], b]) g.lineTo(...q(p)); g.closePath(); g.fillStyle = css(PLAIN); g.fill(); g.lineWidth = size > 14 ? 1.4 : .7; g.strokeStyle = INK; g.stroke(); g.globalAlpha = 1;
}
function paintTiles(g, w) {
  const S = 420;
  if (!tiles) { // 画素ごとの色と「最初の一枚からの遠さ」は一度だけ計算する
    const c = document.createElement("canvas"); c.width = c.height = S; const q = c.getContext("2d"), img = q.createImageData(S, S), far = new Float32Array(S*S).fill(99);
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const z = [((i+.5)/S-.5)/.48, (.5-(j+.5)/S)/.48], o = j*S+i; if (Math.hypot(...z) > .9985) continue; const t = m.toPlane(z), v = m.tint(t); far[o] = P.reach(t); for (let k = 0; k < 3; k++) img.data[4*o+k] = 255*v[k]; }
    tiles = { c, q, img, far, at: -1 };
  }
  if (tiles.at !== paint) { const lim = .3+paint**1.35*7.5; for (let i = 0; i < S*S; i++) tiles.img.data[4*i+3] = 255*clamp((lim-tiles.far[i])*3, 0, 1); tiles.q.putImageData(tiles.img, 0, 0); tiles.at = paint; }
  g.drawImage(tiles.c, 0, 0, w, w);
}
const draw = () => { drawLeft(); drawRight(); };

// ---- 段階と、つまみ ----
let motion = 0; const stopMotion = () => { motion++; moving = 0; };
function play(ms, f, then) { const id = ++motion, t0 = performance.now(); if (calm.matches) { f(1); draw(); then?.(); return; } const step = t => { if (id !== motion) return; const s = clamp((t-t0)/ms, 0, 1); f(s*s*(3-2*s)); draw(); if (s < 1) requestAnimationFrame(step); else then?.(); }; requestAnimationFrame(step); }
const BARS = { 0: ["紙", "ドーナツ"], 3: ["ひろい地図", "円"], 4: ["もとの紙", "一枚ぶん"], 6: ["最初の一枚", "円ぜんたい"] };
function onBar() {
  const v = +bar.value/100;
  if (n === 3) shrink = v; if (n === 6) paint = v;
  if (n === 4) { set([SHIFT[0]+v, SHIFT[1]]); tell(v > .995 ? "点の並びが重なりました。丸めれば、同じかたちのドーナツです。でも黒い糸は一周よけいに巻きつき、地図では別の場所に来ました。" : "赤い輪が、はじめの点の並びです。"); }
  if (n === 5) length();
  draw();
}
function length() { const len = .55*Math.exp(+bar.value/100*1.3), turn = +bar2.value/50-1; set(P.place(len, turn)); }
function open(k, focus) {
  stopMotion(); n = clamp(k, 0, STEPS.length-1); const s = STEPS[n];
  $("#first-h").textContent = s.h; $("#first-p").innerHTML = where(s.p); tell(where(s.say));
  document.querySelectorAll("#first ol button").forEach((b, i) => b.setAttribute("aria-current", i === n ? "step" : "false"));
  $("#try").hidden = n !== 1; $("#fill-box").hidden = n !== 2; $("#one").hidden = !(n in BARS) && n !== 5; $("#two").hidden = n !== 5;
  const names = BARS[n] ?? ["切り口の長さ", ""]; $("#bar-a").textContent = names[0]; $("#bar-b").textContent = names[1]; bar.setAttribute("aria-label", names.filter(Boolean).join("から"));
  $("#prev").disabled = n === 0; $("#next").textContent = n === STEPS.length-1 ? "できた地図を歩く" : "次へ";
  shrink = n > 3 ? 1 : 0; if (n > 2) SET.forEach(stamp); if (n < 2) stamps = [];
  if (n === 1) { w1 = [1, 0]; w2 = [.3, 1.1]; } if (n === 2) { set([.27, 1.1]); stamp(tau()); } if (n === 6) set([.27, 1.1]);
  bar.value = n === 5 ? 46 : n === 6 ? 0 : 0; bar2.value = 50; if (n === 6) paint = 0; if (n === 4) set(SHIFT); if (n === 5) length();
  draw(); if (focus) $("#first-h").focus({ preventScroll: true });
  if (n === 0 || n === 3 || n === 6) { const id = motion; setTimeout(() => { if (id === motion) play(n === 6 ? 5200 : 3400, v => { bar.value = v*100; onBar(); }); }, 900); }
}
for (const b of [bar, bar2]) { b.addEventListener("pointerdown", stopMotion); b.addEventListener("input", onBar); }
$("#prev").onclick = () => open(n-1, true); $("#next").onclick = () => n === STEPS.length-1 ? $("#walk").scrollIntoView({ behavior: calm.matches ? "auto" : "smooth" }) : open(n+1, true);
document.querySelectorAll("#first ol button").forEach((b, i) => { b.onclick = () => open(i); });
$("#fill").onclick = () => { stopMotion(); SET.forEach(t => { if (t[1] > .1) stamp(t); }); tell("どの点にも紙があります。すきまも、いくらでも細かく埋まっています。"); draw(); };
const change = (f, text) => () => { if (moving) return; const a = [...w1], b = [...w2]; moving = 1; play(1100, s => { w1 = f(a, s); w2 = f(b, s); }, () => { moving = 0; tell(text); }); };
$("#turn").onclick = change((p, s) => { const q = s*Math.PI/5, c = Math.cos(q), d = Math.sin(q); return [c*p[0]-d*p[1], d*p[0]+c*p[1]]; }, "回しただけなので、点は動きません。同じかたちです。");
let big = false; $("#scale").onclick = () => { if (moving) return; const k = big ? 1/1.35 : 1.35; big = !big; change((p, s) => p.map(v => v*k**s), "大きさを変えただけなので、点は動きません。同じかたちです。")(); };
let longer = false; $("#stretch").onclick = () => { if (moving) return; const k = longer ? 1.45 : 1/1.45, u = [w1[0]/Math.hypot(...w1), w1[1]/Math.hypot(...w1)]; longer = !longer; change((p, s) => { const d = p[0]*u[0]+p[1]*u[1], q = d*(k**s-1); return [p[0]+u[0]*q, p[1]+u[1]*q]; }, "伸び縮みしたので、点が動きました。ちがうかたちです。")(); };

let begun = false; when($("#first"), () => { if (begun) draw(); });
new IntersectionObserver((e, o) => { if (e[0].isIntersecting) { o.disconnect(); begun = true; open(0); } }, { threshold: .15 }).observe($("#first"));
window.firstState = () => ({ n, tau: tau(), shrink, paint, stamps: stamps.length });

// ---- 穴が二つ: 三つの長さと、三つのひねり ----
{
  const c = $("#hex"), K = [["#b83219", "朱"], ["#1f3fa8", "青"], ["#a86c00", "黄"]], box = $("#six"), v = [50, 50, 50, 50, 50, 50];
  box.innerHTML = K.map(([col, name], i) => `<fieldset style="--c:${col}"><legend>${name}の切り口</legend><label><span>長さ</span><input id="six-${i}" type="range" min="0" max="100" value="50"></label><label><span>ひねり</span><input id="six-${i+3}" type="range" min="0" max="100" value="50"></label></fieldset>`).join("");
  const draw = () => {
    const { g, w, h } = fit(c), len = [0, 1, 2].map(i => .35*Math.exp(v[i]/100*1.9)), { edges } = P.trace(P.hexagon(...len)), S = Math.min(w*.215, h*.45);
    const tw = [3, 4, 5].map(i => (v[i]-50)/50);
    [[-1, w*.29], [1, w*.71]].forEach(([side, x]) => { // 表と裏の六角形二枚で、ズボン一枚
      const f = p => [x+p[0]*S*side, h*.47-p[1]*S]; g.beginPath(); g.arc(x, h*.47, S, 0, 7); g.strokeStyle = "#c9c7bf"; g.lineWidth = 1; g.stroke();
      g.beginPath(); edges.flat().forEach(p => g.lineTo(...f(p))); g.closePath(); g.fillStyle = "#fffefa"; g.fill(); 
      edges.forEach((e, i) => { g.beginPath(); e.forEach((p, k) => g[k ? "lineTo" : "moveTo"](...f(p))); g.lineWidth = i%2 ? 1.6 : 6; g.strokeStyle = i%2 ? INK : K[i/2][0]; g.lineCap = "butt"; g.stroke(); });
      edges.forEach((e, i) => { if (i%2) return; const k = clamp(.5+(side > 0 ? tw[i/2] : 0)*.5, 0, 1)*(e.length-1), a = e[Math.floor(k)], b = e[Math.ceil(k)], q = k%1; dot(g, ...f([a[0]+(b[0]-a[0])*q, a[1]+(b[1]-a[1])*q]), 5.5, PAPER, INK, 2); });
    });
  };
  v.forEach((_, i) => $(`#six-${i}`).addEventListener("input", e => { v[i] = +e.target.value; draw(); })); when(c, draw);
}
