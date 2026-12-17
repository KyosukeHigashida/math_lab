import { normal, equal } from "../model.js";

export function mountStars(container) {
  const host = document.createElement("div");
  container.append(host);
  const el = host.attachShadow({ mode: "open" });
  el.innerHTML = `<style>main{margin:auto;max-width:1600px;display:grid;grid-template-columns:minmax(0,1fr) min(28vw,378px);padding:0 6vw 0 2vw;height:calc(100svh - 218px);min-height:495px;gap:2vw;align-items:center}
#scene{width:100%;height:100%;position:relative}canvas{position:absolute;width:100%;height:100%;touch-action:none;cursor:crosshair}#scene small{position:absolute;left:2vw;bottom:8px;pointer-events:none;font:11px "Zen Kaku Gothic New";letter-spacing:.12em;color:#aaa6b6}
aside{min-width:0}#caption{font-size:12px;letter-spacing:.18em;color:#c4bdcb;display:flex;align-items:center;gap:13px}#caption i{width:28px;height:1px;background:var(--f)}
#eq{display:flex;align-items:center;gap:18px;height:clamp(99px,15vh,156px);font:italic 76px/1 "Cormorant Garamond",Georgia;white-space:nowrap}#eq button{display:flex;align-items:center;justify-content:center;position:relative;min-width:38px;height:80%;max-width:43%}#eq button[aria-pressed=true]:after{content:'';position:absolute;bottom:1px;width:22px;height:2px;background:currentColor}#w0{color:var(--f)}#w1{color:var(--s)}#op{font:normal 34px Georgia;color:#e2dacc}#eq sup{font-size:.49em;align-self:center;transform:translateY(-.49em)}#meaning{font-size:16px;line-height:1.9;letter-spacing:.06em;margin:10px 0 14px;height:4em;text-wrap:pretty}
#edit{border-top:1px solid var(--line);padding:18px 0 0}#tools,.row{display:flex;align-items:center;justify-content:space-between;gap:8px}#tools button{flex:1;border:1px solid #ffffff35;border-radius:50%;max-width:50px;aspect-ratio:1;font:italic 27px "Cormorant Garamond",Georgia;line-height:1}#tools sup{font-size:.52em}#tools button:last-child{font:20px "Zen Kaku Gothic New";border:0}#tools button:disabled{opacity:.27;cursor:default}#tools{color:var(--f)}
.row{margin-top:16px;color:var(--dim);font-size:13px;letter-spacing:.05em}.row button{padding:6px 0}#tip{color:var(--dim);line-height:1.9;font-size:13px;margin:12px 0 0}#preset{border-bottom:1px solid #ffffff38}#reset{font-size:13px}
footer{height:138px;margin:0 4vw;border-top:1px solid var(--line);gap:5vw}#play{display:flex;align-items:center;gap:14px;min-width:124px;font-size:13px;white-space:nowrap}#play span{border:1px solid #ffffff77;width:50px;height:50px;border-radius:50%;display:grid;place-items:center}#play svg{width:18px;fill:currentColor}#track{flex:1;position:relative;height:94px;margin-right:1vw}#track input{position:absolute;inset:0;width:100%;height:34px;appearance:none;background:transparent;cursor:ew-resize;margin:0}#track:before,#fill{content:'';display:block;height:1px;position:absolute;top:17px;left:7px;right:7px;background:#ffffff45}#fill{background:var(--f);right:auto;width:0}input::-webkit-slider-thumb{appearance:none;height:14px;width:14px;background:var(--f);border-radius:50%;box-shadow:0 0 18px var(--f)}input::-moz-range-thumb{height:14px;width:14px;background:var(--f);border:0;border-radius:50%}#track button{position:absolute;top:33px;text-align:left;color:var(--dim);font-size:15px;line-height:1.5;letter-spacing:.11em;white-space:nowrap}#track button:before{content:'';position:absolute;top:-18px;left:5px;width:4px;height:4px;border-radius:50%;background:#ece5da;pointer-events:none}#track button:nth-of-type(2){left:50%;transform:translateX(-50%);text-align:center}#track button:nth-of-type(2):before{left:calc(50% - 2px)}#track button:last-of-type{right:0;text-align:right}#track button:last-of-type:before{left:auto;right:5px}#track button.active{color:#fff}#track em{display:block;font:italic 22px "Cormorant Garamond",Georgia;letter-spacing:.03em}#track button.active em{color:var(--f)}
@media(max-width:800px){header{height:60px}header img{width:100px}header div{width:100px}header h1{font-size:15px;letter-spacing:.08em}header button{width:auto}main{padding:0;height:auto;display:block;min-height:0}#scene{height:clamp(300px,47svh,560px)}#scene small{font-size:10px;bottom:3px;left:4vw}aside{margin:0 5vw;padding:5px 0 12px;display:grid;grid-template-columns:1fr 1fr;gap:6px 12px;align-items:center}#caption,#tip{display:none}#eq{height:65px;gap:9px;font-size:44px}#eq button{height:100%;min-width:25px}#op{font-size:23px}#meaning{font-size:13px;line-height:1.6;min-height:3lh;height:auto;margin:0;display:flex;align-items:center}#edit{grid-column:1/-1;padding:8px 0 0;display:flex;align-items:center;justify-content:space-between;gap:8px}#tools{gap:6px;flex:1;max-width:295px}#tools button{font-size:22px;max-width:43px}.row{margin:0;font-size:12px;gap:10px;white-space:nowrap}#reset{font-size:0}#reset:before{content:'↺';font-size:21px}footer{height:112px;gap:4vw}#play{min-width:38px;font-size:0;gap:0}#play span{width:39px;height:39px}#track{height:82px}#track button{font-size:12px;letter-spacing:.01em}#track em{font-size:17px}#track button:nth-of-type(2){left:47%}#track button:nth-of-type(2):before{left:calc(50% + 3vw - 2px)}}
:host{display:block;--dim:#c3bfcd;--line:#ffffff30;--f:#fff0a6;--s:#a7b3ff;color:#f5efe4;font:15px "Zen Kaku Gothic New",sans-serif}
*{box-sizing:border-box}
button{font:inherit;color:inherit;border:0;background:none;padding:0;cursor:pointer}
button:focus-visible,canvas:focus-visible,input:focus-visible{outline:2px solid var(--f);outline-offset:2px}
button:hover{filter:brightness(1.25)}
footer{display:flex;align-items:center;justify-content:space-between}
@media(min-width:801px){main{height:clamp(480px,65svh,780px);min-height:0;padding:0 2vw 0 0}footer{margin:0;height:119px}}
@media(max-width:800px){aside,footer{margin-inline:0}#scene small{left:0}}
@media(max-width:370px){#track button{font-size:11px}#track em{font-size:15px}#tools{gap:1px}#tools button{font-size:18px}#eq{font-size:37px}}
</style><main><div id="scene"><canvas tabindex="0" aria-label="ケイリーグラフ。点を選んで道を描く。左右キーで変形"></canvas><small id="count"></small></div>
<aside><div id="caption"><i></i>二つの道</div><div id="eq"><button id="w0"></button><span id="op">≠</span><button id="w1"></button></div>
<p id="meaning"></p><div id="edit"><div id="tools"><button>a</button><button>b</button><button>a<sup>−1</sup></button><button>b<sup>−1</sup></button><button aria-label="一歩戻す">⌫</button></div>
<div class="row"><button id="preset">次の例　→</button><button id="reset" aria-label="最初に戻る">↺　最初に戻る</button></div></div><p id="tip">道を選び、図の点に触れて行き先を変えます。<br>下のつまみで、重なる瞬間を行き来できます。</p></aside></main>
<footer><button id="play"><span><svg viewBox="0 0 24 24"><path d="M6 3L21 12L6 21Z"/></svg></span><strong>自動再生</strong></button><div id="track"><div id="fill"></div><input type="range" min="0" max="2000" value="0" aria-label="関係式を加える変形の進み具合"><button>自由な木<em>F(a, b)</em></button><button>交換する<em>ab = ba</em></button><button>三歩で戻る<em>a³ = b³ = e</em></button></div></footer>
`;
  const observers = [];
  let raf,
    disposed = false;
  function watch(fn, target) {
    const observer = new ResizeObserver(fn);
    observer.observe(target);
    observers.push(observer);
  }
  const $ = (s) => el.querySelector(s),
    cv = $("canvas"),
    ctx = cv.getContext("2d"),
    range = $("input"),
    PI = Math.PI,
    T = 2 * PI,
    { sin, cos, sqrt, hypot, min, max } = Math,
    clamp = (x) => max(0, min(1, x)),
    mix = (a, b, t) => a + (b - a) * t,
    ease = (x) => x * x * (3 - 2 * x),
    blend = (a, b, t) => a.map((x, i) => mix(x, b[i], t)),
    modes = ["free", "abelian", "torus"],
    buttons = [...el.querySelectorAll("#track button")],
    ws = [$("#w0"), $("#w1")],
    letters = "abAB",
    examples = [
      ["ab", "ba"],
      ["aaa", ""],
      ["abAB", ""],
      ["abb", "bab"],
      ["aab", "ABB"],
      ["aba", "bab"],
    ];
  let W,
    H,
    R,
    X,
    Y,
    phase = 0,
    sel = 0,
    ex = 0,
    words = examples[0].slice(),
    yaw = -0.47,
    pitch = 0.74,
    hover = null,
    drag = null,
    anim = null,
    auto = false,
    clock = 0,
    wait = 0,
    leg = 1,
    now = 0,
    points = [],
    visible = [],
    edgeGeom = [],
    cursor = -1;
  const root = { w: "", xy: [0, 0], disk: [0, 0], id: 0 },
    nodes = [root],
    byword = new Map([["", root]]);
  // Reserve disjoint angular sectors for each of the three forward steps.
  // Each outward arc stays inside its parent sector and its own radial band.
  function disk(w, f = 1) {
    const turns = [0, 0, 28, 9.3, 3.09, 1.02],
      radii = [0, 0.6, 0.809, 0.917, 0.975, 1.012];
    let angle = -PI / 4 - (letters.indexOf(w[0]) * PI) / 2,
      r = 0,
      last = 0,
      da = 0;
    for (let j = 0; j < w.length; j++) {
      const d = j + 1,
        k = j ? (letters.indexOf(w[j]) - letters.indexOf(w[j - 1]) + 4) % 4 : 0;
      da = ((k === 3 ? 1 : -k) * turns[d] * PI) / 180;
      angle += da;
      last = r;
      r =
        radii[d] -
        (d === 2 ? 0.035 : d === 3 ? 0.014 : d === 4 ? 0.006 : 0) *
          Math.abs(k === 3 ? 1 : k);
    }
    const a = angle - da * (1 - f) * (1 - 0.18 * f),
      l = mix(last, r, f) + Math.abs(da) * 0.16 * f * (1 - f);
    return [l * cos(a), l * sin(a)];
  }
  const grid = ([x, y]) => [(x - y) * 0.156, -(x + y) * 0.156];
  for (const n of nodes) {
    if (n.w.length == 5) continue;
    for (const c of letters) {
      let w = n.w + c;
      if (normal([...w], "free").length < w.length) continue;
      let xy = normal([...w], "abelian"),
        o = {
          id: nodes.length,
          w,
          xy,
          parent: n,
          disk: disk(w),
          arc: Array.from({ length: 13 }, (_, i) => disk(w, i / 12)),
        };
      nodes.push(o);
      byword.set(w, o);
    }
  }
  for (let m of modes) {
    let seen = new Map(),
      links = new Map();
    for (const n of nodes) {
      const k = normal([...n.w], m).join(",");
      if (!seen.has(k)) seen.set(k, n.id);
      n[m] = seen.get(k);
      if (n.parent) {
        const pair = [n[m], n.parent[m]].sort((x, y) => x - y).join(":");
        if (!links.has(pair)) links.set(pair, n.id);
        n[m + "Edge"] = links.get(pair);
      }
    }
  }
  function tor(x, y) {
    const a = (x * T) / 3 + yaw,
      b = (y * T) / 3 + 0.54,
      r = 0.699 + 0.292 * cos(b),
      z = 0.292 * sin(b),
      j = r * sin(a);
    return [
      r * cos(a),
      j * sin(pitch) - z * cos(pitch),
      j * cos(pitch) + z * sin(pitch),
    ];
  }
  function layout() {
    const a = clamp(phase),
      b = clamp(phase - 1);
    const mode = modes[Math.floor(phase)];
    visible = [];
    edgeGeom = [];
    for (let n of nodes) {
      if (n[mode] !== n.id) {
        points[n.id] = points[n[mode]];
        continue;
      }
      let p = grid(n.xy);
      points[n.id] = b
        ? blend([...p, 0], tor(...n.xy), b)
        : blend(n.disk, p, a);
      visible.push(n);
    }
    for (let n of nodes) {
      if (!n.parent || n[mode + "Edge"] !== n.id) continue;
      const s = n.parent.xy,
        d = n.xy;
      let path = [];
      if (!b)
        path = n.arc.map((p, i) => blend(p, grid(blend(s, d, i / 12)), a));
      else
        for (let i = 0; i <= 28; i++) {
          let u = blend(s, d, i / 28);
          path.push(blend([...grid(u), 0], tor(...u), b));
        }
      edgeGeom.push({ n, path });
    }
  }
  function resize() {
    W = cv.clientWidth;
    H = cv.clientHeight;
    let d = min(2.5, devicePixelRatio || 1);
    cv.width = W * d;
    cv.height = H * d;
    ctx.setTransform(d, 0, 0, d, 0, 0);
    R = min(W * 0.44, H * 0.436);
    X = W / 2;
    Y = H * 0.5;
    layout();
  }
  watch(resize, cv);
  function line(path, col, width, alpha = 1) {
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = col;
    ctx.lineWidth = width;
    ctx.beginPath();
    for (let p of path) ctx.lineTo(X + p[0] * R, Y + p[1] * R);
    ctx.stroke();
  }
  function dot(p, r, c, alpha = 1, stroke = 0) {
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.arc(X + p[0] * R, Y + p[1] * R, r, 0, T);
    if (stroke) {
      ctx.strokeStyle = c;
      ctx.lineWidth = stroke;
      ctx.stroke();
    } else {
      ctx.fillStyle = c;
      ctx.fill();
    }
  }
  function halo(p, r, col, a) {
    let x = X + p[0] * R,
      y = Y + p[1] * R,
      g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, col);
    g.addColorStop(1, col + "00");
    dot(p, r, g, a);
  }
  function trace(w) {
    const paths = [],
      legs = [],
      m = modes[Math.floor(phase)];
    let prev = root;
    for (let c of w) {
      let next = byword.get(normal([...prev.w, c], "free").join(""));
      const edge = next.w.length > prev.w.length ? next : prev;
      const entry = edgeGeom.find((x) => x.n.id == edge[m + "Edge"]);
      let arr = entry.path;
      if (entry.n.parent[m] !== prev[m]) arr = arr.slice().reverse();
      legs.push(arr);
      paths.push(...arr);
      prev = next;
    }
    return { paths, legs, p: points[prev.id] };
  }

  const ink = [
    "#fff0a6",
    "#a7b3ff",
    "#b2b8c9",
    "#88a5ce",
    "#1d1630",
    "#0e1024",
    "#060716",
  ];
  const colors = ink.slice(0, 2);
  const space = document.createElement("div");
  space.id = "rs-sky";
  space.setAttribute("aria-hidden", "true");
  document.body.prepend(space);
  const layers = Array.from({ length: 3 }, () => {
    const el = document.createElement("canvas");
    space.append(el);
    return el;
  });
  let lastField = "";
  function field() {
    if (disposed) return;

    const w = space.clientWidth,
      h = space.clientHeight,
      d = min(2, devicePixelRatio || 1, Math.sqrt(4200000 / (w * h)));
    const box = cv.getBoundingClientRect(),
      origin = space.getBoundingClientRect();
    const cx = box.left - origin.left + X,
      cy = box.top - origin.top + Y;
    const key = [w, h, d, cx, cy, R].join();
    if (key === lastField || !R) return;
    lastField = key;
    const surfaces = layers.map((el, j) => {
      const scale = j ? min(1, d) : d;
      el.width = Math.ceil(w * scale);
      el.height = Math.ceil(h * scale);
      const g = el.getContext("2d");
      g.scale(scale, scale);
      return g;
    });
    let seed = 1529;
    const rand = () =>
      (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    const safe = [
      ...el.querySelectorAll("aside,footer,#count"),
      ...document.querySelectorAll(
        ".site-header,.ind > :not([data-example],script)",
      ),
    ].map((el) => {
      const b = el.getBoundingClientRect();
      return [
        b.left - origin.left,
        b.top - origin.top,
        b.right - origin.left,
        b.bottom - origin.top,
      ];
    });
    function mask(x, y) {
      let r = hypot(x - cx, y - cy) / R;
      let a =
        0.065 +
        0.36 * ease(clamp((r - 0.44) / 0.38)) +
        0.57 * ease(clamp((r - 1.02) / 0.26));
      a *= 1 - 0.71 * Math.exp(-(((r - 0.96) / 0.135) ** 2));
      for (const [l, t, right, b] of safe) {
        const dist = hypot(max(0, l - x, x - right), max(0, t - y, y - b));
        a *= 0.2 + 0.8 * ease(clamp(dist / 63));
      }
      return a;
    }
    const tint = ["#f4e7d7", "#d0e1ff", "#97bbff", "#f0f4ff", "#dfc6ff"];
    function haze(g, x, y, r, c, a) {
      let z = g.createRadialGradient(x, y, 0, x, y, r);
      z.addColorStop(0, c);
      z.addColorStop(1, c + "00");
      g.fillStyle = z;
      g.globalAlpha = a;
      g.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    const belt = (x) =>
      cy + 0.46 * R - 0.57 * (x - cx) + 0.14 * R * sin(x * 0.008);
    for (let j = 0; j < 320; j++) {
      const x = rand() * w,
        y = belt(x) + R * (rand() + rand() - 1) * 0.87;
      haze(
        surfaces[0],
        x,
        y,
        R * (0.07 + 0.38 * rand()),
        j % 3 ? "#527bce" : "#a56ab3",
        mask(x, y) * 0.035,
      );
    }
    const total = Math.round(min(15500, (w * h) / 136));
    for (let j = 0; j < total; j++) {
      const x = rand() * w,
        y =
          j % 4
            ? rand() * h
            : belt(x) + R * (rand() + rand() + rand() - 1.5) * 0.76;
      if (y < 0 || y > h) continue;
      const m = mask(x, y),
        hot = rand() ** 10,
        c = tint[Math.floor(rand() * 5)];
      const g = surfaces[j % 8 < 2 ? 1 + (j % 2) : 0],
        r = 0.24 + 0.27 * rand() + hot * 0.76;
      const a = m * (0.26 + 0.46 * rand() + 0.27 * hot);
      if (hot > 0.53) haze(g, x, y, r * 5, c, a * 0.32);
      g.globalAlpha = a;
      g.fillStyle = c;
      g.beginPath();
      g.arc(x, y, r, 0, T);
      g.fill();
      if (hot > 0.95 && m > 0.65) {
        g.globalAlpha = a * 0.5;
        g.fillRect(x - 0.38, y - 3.1, 0.76, 6.2);
        g.fillRect(x - 2.4, y - 0.38, 4.8, 0.76);
      }
    }
  }
  watch(field, document.body);
  watch(field, cv);
  document.fonts.ready.then(() => {
    lastField = "";
    field();
  });

  function sampler(path) {
    const d = [0],
      ps = [path[0]],
      joints = [];
    for (let p of path) {
      let last = ps.at(-1),
        l = hypot(p[0] - last[0], p[1] - last[1]) * R;
      if (l <= 0.001) joints.push(d.at(-1));
      if (l > 0.001) {
        ps.push(p);
        d.push(d.at(-1) + l);
      }
    }
    let L = d.at(-1);
    function at(x, y = 0) {
      if (!L) return ps[0];
      x = max(0, min(x, L));
      let j = 1;
      while (j < d.length - 1 && d[j] < x) j++;
      let a = ps[j - 1],
        b = ps[j],
        l = d[j] - d[j - 1],
        dx = (b[0] - a[0]) / l,
        dy = (b[1] - a[1]) / l;
      return [
        a[0] + dx * (x - d[j - 1]) - dy * y,
        a[1] + dy * (x - d[j - 1]) + dx * y,
      ];
    }
    return {
      L,
      at,
      taper: (x) => ease(min(1, ...joints.map((v) => Math.abs(v - x) / 22))),
    };
  }
  // Each pulse is dark at both ends, so a wrap never teleports a lit point.
  const lightEpoch = performance.now() / 1000;
  function flight(seconds, period) {
    const age = max(0, seconds),
      left = period - age;
    const rise = ease(clamp(age / 0.31)),
      after = ease(clamp((0.23 - left) / 0.18));
    const f = clamp((age - 0.19) / (period - 0.42));
    return {
      f,
      light: rise * (1 - after),
      tail: 1 - after,
      seed: rise * (1 - ease(clamp((age - 0.19) / 0.24))),
    };
  }
  function kindle(p, c, b, seed) {
    if (seed > 0) halo(p, (9 + 13 * seed) * b, c, 0.48 * seed);
  }
  let wire = [],
    last = "";
  // The sky is decorative. Keep graph vertices and hit testing in graph coordinates.
  let skyKey = "",
    sky;
  function cosmos(u, b) {
    const key = [W, H, R].join();
    if (key !== skyKey) {
      skyKey = key;
      sky = document.createElement("canvas");
      let size = Math.ceil(R * 2.3),
        d = Math.min(2, devicePixelRatio || 1);
      sky.width = sky.height = Math.ceil(size * d);
      let g = sky.getContext("2d"),
        seed = 451,
        rand = () =>
          (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
      g.translate(sky.width / 2, sky.height / 2);
      g.scale(d, d);
      g.globalCompositeOperation = "lighter";
      for (let k = 0; k < 1150; k++) {
        let v = rand() * T,
          r = R * sqrt(rand()),
          l = (0.25 + rand() ** 4 * 1.1) * b;
        g.globalAlpha = 0.1 + 0.46 * rand();
        g.fillStyle = rand() < 0.6 ? "#fafafa" : ["#ffb4ce", "#a4deff"][k % 2];
        g.fillRect(r * cos(v), r * sin(v), l, l);
      }
    }
    ctx.save();
    ctx.translate(X, Y);
    ctx.globalAlpha = 0.8;
    ctx.drawImage(sky, -1.15 * R, -1.15 * R, 2.3 * R, 2.3 * R);
    ctx.restore();
  }
  function offset(p, x, y) {
    return [p[0] + x / R, p[1] + y / R];
  }
  function flare(p, r, c, a = 1) {
    halo(p, r * 1.65, c, 0.25 * a);
    for (let j = 0; j < 4; j++) {
      let v = (j * PI) / 2,
        x = cos(v),
        y = sin(v),
        l = r * (j % 2 ? 0.7 : 1);
      for (let k = 0; k < 6; k++)
        line(
          [p, offset(p, (x * l * (k + 1)) / 6, (y * l * (k + 1)) / 6)],
          c,
          1.4 - k * 0.18,
          a * 0.27,
        );
    }
    dot(p, r * 0.16, "#fffdee", a);
  }
  function stellarRoute(route, i, u, b) {
    const c = colors[i],
      segments = route.legs;
    const duration = 1.38,
      elapsed = u % (duration * segments.length + 0.58);
    const idx = min(segments.length - 1, Math.floor(elapsed / duration)),
      age = elapsed - idx * duration;
    const { f, light, tail, seed } = flight(age, duration);
    const reset =
      1 - ease(clamp((elapsed - duration * segments.length) / 0.55));

    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let j = 0; j < segments.length; j++) {
      const path = segments[j],
        lit = ease(clamp((elapsed - j * duration) / 0.31)) * reset;
      ctx.setLineDash([1.3, 5]);
      line(path, c, 1.55 * b, 0.46 * (1 - lit));
      ctx.setLineDash([]);
      line(path, c, 1.55 * b, 0.89 * lit);
      line(path, c, 6 * b, 0.04 + 0.08 * lit);
      if (j < segments.length - 1) {
        const hit = ease(clamp((elapsed - (j + 1) * duration + 0.32) / 0.25));
        if (hit > 0) flare(path.at(-1), 9 * b, c, 0.78 * hit * reset);
      }
    }
    const { at, L } = sampler(segments[idx]),
      x = L * ease(f),
      p = at(x);
    const end = segments[idx].at(-1),
      pulse = clamp((age - duration + 0.33) / 0.33);
    kindle(segments[idx][0], c, b, seed);
    for (let j = 0; j < 16; j++)
      dot(
        at(max(0, x - j * b * 1.55 * tail)),
        b * (2 - j * 0.1),
        c,
        (0.84 - j * 0.05) * light * clamp(x / 16 + 0.025),
      );
    flare(p, 13 * b, c, light);
    if (pulse) {
      const glint = sin(PI * pulse) ** 2;
      flare(end, (12 + 9 * glint) * b, c, 0.68 * glint);
    }
    if (pulse)
      dot(
        end,
        (3 + pulse * 25) * b,
        c,
        (1 - pulse) * ease(clamp(pulse * 4)),
        1.1,
      );

    ctx.restore();
  }
  function stellarLens(color) {
    const tile = document.createElement("canvas");
    tile.width = tile.height = 128;
    const g = tile.getContext("2d");
    g.translate(64, 64);
    const haze = g.createRadialGradient(0, 0, 0, 0, 0, 64);
    for (const [k, alpha] of [
      [0, "ee"],
      [0.13, "af"],
      [0.27, "50"],
      [0.56, "18"],
      [1, "00"],
    ])
      haze.addColorStop(k, color + alpha);
    g.fillStyle = haze;
    g.fillRect(-64, -64, 128, 128);
    for (let k = 0; k < 4; k++) {
      g.rotate(PI / 2);
      const l = k % 2 ? 58 : 45;
      let ray = g.createLinearGradient(0, 0, l, 0);
      ray.addColorStop(0, "#ffffff");
      ray.addColorStop(0.38, "#fffafaed");
      ray.addColorStop(1, color + "00");
      g.fillStyle = ray;
      g.beginPath();
      g.moveTo(0, -10);
      g.quadraticCurveTo(6, -2, l, 0);
      g.quadraticCurveTo(6, 2, 0, 10);
      g.fill();
    }
    return tile;
  }
  const starLens = stellarLens("#adcaff"),
    warmLens = stellarLens("#ffdcad");
  function starVertex(n, p, r, alpha, u, a, q) {
    const depth = n.w.length;
    const focus = depth === 0;
    const flicker = 0.95 + 0.05 * sin(0.93 * u + 2.4 * n.id);
    // Keep the last two generations distinct, even on narrow screens.
    let size = mix(mix([23, 21, 17, 10, 5, 2.45][depth], 12, a), 19, q);
    size *= min(1, R / 250) * flicker;
    const fade =
      phase < 1 && n.abelian !== n.id
        ? 1 - ease(a)
        : phase >= 1 && n.torus !== n.id
          ? 1 - ease(q)
          : 1;
    const alphaCore = alpha * (0.92 + 0.08 * flicker);
    ctx.globalAlpha = fade * (focus ? 1 : 0.88);
    ctx.drawImage(
      focus ? warmLens : starLens,
      X + p[0] * R - size,
      Y + p[1] * R - size,
      2 * size,
      2 * size,
    );
    dot(p, r * 0.84, focus ? "#ffddb0" : "#cfe4ff", alphaCore);
    dot(p, r * 0.56, "#fffef8", alphaCore);
  }

  function render(t) {
    ctx.clearRect(0, 0, W, H);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    const sm = R < 210,
      q = clamp(phase - 1),
      a = clamp(phase),
      u = max(0, t * 0.001 - lightEpoch),
      base = sm ? 0.75 : 1;
    cosmos(u, base);
    const dial = 1 - 0.74 * a;
    dot([0, 0], R * 1.04, "#eee2d7", 0.22 * dial, 0.7);
    for (let i = 0; i < 144; i++) {
      let r = i % 12 === 0 ? 1.08 : i % 3 === 0 ? 1.064 : 1.055,
        j = (i * T) / 144,
        pt = (k) => [cos(j) * k, sin(j) * k];
      line(
        [pt(1.043), pt(r)],
        "#d1c6ea",
        dial * (i % 12 ? 0.55 : 0.95),
        i % 12 ? 0.38 : 0.78,
      );
    }
    if (q > 0.05) {
      let key = yaw + " " + pitch;
      if (last !== key) {
        wire = [];
        last = key;
        for (let k = 0; k < 66; k++)
          wire.push(
            Array.from({ length: 61 }, (_, i) => tor((3 * k) / 66, i / 20)),
          );
        for (let k = 0; k < 24; k++)
          wire.push(
            Array.from({ length: 121 }, (_, i) => tor(i / 40, (3 * k) / 24)),
          );
      }
      for (let path of wire)
        line(path, ink[3], 0.55, clamp((q - 0.37) * 1.6) * 0.22);
    }
    for (let { n, path } of edgeGeom) {
      const depth = n.w.length;
      let opacity = mix([0, 0.88, 0.78, 0.76, 0.71, 0.68][depth], 0.76, a);
      if (phase < 1 && n.abelianEdge !== n.id)
        opacity *= 1 - ease(clamp(a * 1.35));
      if (phase >= 1 && n.torusEdge !== n.id)
        opacity *= 1 - ease(clamp(q * 1.35));
      const az = path[6][2] || 0;
      line(
        path,
        n.w.at(-1).toLowerCase() === "a" ? ink[2] : ink[3],
        base * mix(mix(1.7 - depth * 0.15, 1.15, a), 1.55, q),
        min(1, opacity * (1 + az * 0.36)),
      );
    }
    for (let n of visible) {
      let p = points[n.id],
        d = n.w.length,
        alpha = 1;
      if (phase < 1 && n.abelian !== n.id) alpha = 1 - 0.8 * ease(a);
      if (phase >= 1 && n.torus !== n.id) alpha = 1 - 0.87 * ease(q);
      let r =
        base * mix(mix([4, 3.9, 3.3, 2.45, 1.75, 1.22][d], 3.35, a), 4.7, q);
      starVertex(n, p, r, alpha, u, a, q);
    }
    let routes = words.map(trace);
    for (let i of [1 - sel, sel]) {
      let path = routes[i].paths;
      if (!path.length) continue;
      stellarRoute(routes[i], i, u, base);
    }
    flare(points[0], 14 * base, "#fff5d4");
    dot(points[0], 3.3, "#fff8eb");
    const p = routes[0].p,
      z = routes[1].p;
    const overlap = hypot(p[0] - z[0], p[1] - z[1]) * R < 1;
    for (let i = 0; i < 2; i++) {
      const pt = routes[i].p,
        c = colors[i];
      const radius = base * (overlap ? (i ? 16 : 9) : 12);
      flare(pt, radius * 1.5, c);
      dot(pt, radius * 0.78, c, 0.93, 1);
    }
    if (overlap) dot(p, 3.4, "#fff4d7");
    if (hover && points[hover.id])
      dot(points[hover.id], 12, colors[sel], 0.94, 1.2);
    ctx.globalAlpha = 1;
  }
  function update() {
    container.dataset.words = words.join("|");
    container.dataset.stage = String(phase);

    let m = Math.floor(phase),
      exact = phase === m;
    const same = equal([...words[0]], [...words[1]], modes[m]);
    range.value = Math.round(phase * 1000);
    $("#fill").style.width = "calc((100% - 14px) * " + phase / 2 + ")";
    buttons.forEach((b, i) => b.classList.toggle("active", i === m && exact));
    $("#op").textContent = exact ? (same ? "=" : "≠") : "⋯";
    $("#count").textContent = exact
      ? ["五歩以内　485 点", "五歩以内　61 点", "全体　9 点"][m]
      : "";
    $("#meaning").textContent = !exact
      ? m
        ? "格子の三歩ごとの点を重ねています。"
        : "順番だけが違う道の先を重ねています。"
      : same
        ? [
            "すぐに引き返す二歩を消すと、道が一致します。",
            "二方向の正味の歩数が同じなので、同じ星に着きます。",
            equal([...words[0]], [...words[1]], modes[1])
              ? "格子で重なった行き先は、一緒に移ります。"
              : "三歩ずつの違いが消え、行き先が重なります。",
          ][m]
        : [
            "二つの道は、別々の枝に着きます。",
            "二方向の正味の歩数に違いが残ります。",
            "三歩を一周と数えても、行き先は別々です。",
          ][m];
    layout();
  }
  function edit() {
    ws.forEach((b, i) => {
      let w = words[i];
      b.innerHTML =
        [...w]
          .map((c) => c.toLowerCase() + (c < "a" ? "<sup>−1</sup>" : ""))
          .join("") || "e";
      b.setAttribute("aria-pressed", sel === i);
      b.setAttribute("aria-label", (i ? "右" : "左") + "の道 " + (w || "e"));
      b.style.fontSize = "";
      let size = parseFloat(getComputedStyle(b).fontSize);
      while (b.scrollWidth > b.clientWidth + 1 && size > 16) {
        size -= 2;
        b.style.fontSize = size + "px";
      }
    });
    $("#tools").style.color = colors[sel];
    [...$("#tools").children].forEach(
      (b, i) =>
        (b.disabled = i === 4 ? !words[sel].length : words[sel].length >= 5),
    );
    update();
  }
  function playing(on) {
    auto = on;
    $("#play").setAttribute("aria-label", on ? "一時停止" : "自動再生");
    $("#play strong").textContent = on ? "一時停止" : "自動再生";
    $("#play path").setAttribute(
      "d",
      on ? "M5 4h5v16H5zM14 4h5v16h-5z" : "M6 3L21 12L6 21Z",
    );
  }
  function stop() {
    anim = null;
    playing(false);
    wait = 0;
  }
  function go(target, t = performance.now()) {
    if (phase === target) return;
    let to =
      target > phase
        ? min(target, Math.floor(phase) + 1)
        : max(target, Math.ceil(phase) - 1);
    anim = {
      from: phase,
      to,
      target,
      t,
      duration: max(260, Math.abs(to - phase) * (auto ? 3550 : 1650)),
    };
  }
  function frame(t) {
    now = t;
    if (anim) {
      let a = anim,
        v = clamp((t - a.t) / a.duration);
      phase = v === 1 ? a.to : mix(a.from, a.to, ease(v));
      update();
      if (v === 1) {
        anim = null;
        if (a.target !== phase) go(a.target, t);
        else wait = t + 3100;
      }
    } else if (auto && t > wait) {
      if (phase === 2) leg = -1;
      if (!phase) leg = 1;
      go(leg > 0 ? Math.floor(phase) + 1 : Math.ceil(phase) - 1, t);
    }
    render(t);
    raf = requestAnimationFrame(frame);
  }
  $("#play").onclick = () => {
    if (auto) {
      stop();
      return;
    }
    playing(true);
    wait = 0;
  };
  range.oninput = () => {
    stop();
    phase = +range.value / 1000;
    update();
  };
  range.onchange = () => go(Math.round(phase));
  range.onpointerdown = () => stop();
  range.onkeydown = (e) => {
    if (!["ArrowRight", "ArrowLeft", "ArrowUp", "ArrowDown"].includes(e.key))
      return;
    e.preventDefault();
    stop();
    go(
      ["ArrowRight", "ArrowUp"].includes(e.key)
        ? min(2, Math.floor(phase) + 1)
        : max(0, Math.ceil(phase) - 1),
    );
  };
  buttons.forEach(
    (b, i) =>
      (b.onclick = () => {
        stop();
        go(i);
      }),
  );
  ws.forEach(
    (b, i) =>
      (b.onclick = () => {
        stop();
        go(Math.round(phase));
        sel = i;
        edit();
      }),
  );
  [...$("#tools").children].forEach(
    (b, i) =>
      (b.onclick = () => {
        stop();
        go(Math.round(phase));
        words[sel] =
          i === 4 ? words[sel].slice(0, -1) : words[sel] + letters[i];
        edit();
      }),
  );
  function reset(i) {
    stop();
    ex = i;
    words = examples[i].slice();
    sel = 0;
    phase = 0;
    leg = 1;
    yaw = -0.47;
    pitch = 0.74;
    edit();
  }
  $("#reset").onclick = () => reset(0);
  $("#preset").onclick = () => reset((ex + 1) % examples.length);
  function nearest(e) {
    let minD = e.pointerType === "touch" ? 28 : 18,
      n = null;
    for (let o of visible) {
      let p = points[o.id],
        d = hypot(e.offsetX - X - p[0] * R, e.offsetY - Y - p[1] * R);
      if (d < minD) {
        minD = d;
        n = o;
      }
    }
    return n;
  }
  cv.onpointerdown = (e) => {
    stop();
    cv.setPointerCapture(e.pointerId);
    let n = nearest(e),
      hit = words
        .map((w) => trace(w).p)
        .map(
          (p) => hypot(e.offsetX - X - R * p[0], e.offsetY - Y - R * p[1]) < 17,
        );
    if (hit[0] !== hit[1]) {
      sel = hit[0] ? 0 : 1;
      edit();
    }
    drag = {
      x: e.offsetX,
      y: e.offsetY,
      yaw,
      pitch,
      n,
      turn: phase === 2 && !n,
      moved: false,
      hit: hit.some(Boolean),
    };
  };
  cv.onpointermove = (e) => {
    if (drag) {
      let dx = e.offsetX - drag.x,
        dy = e.offsetY - drag.y;
      drag.moved ||= hypot(dx, dy) > 5;
      if (drag.turn) {
        yaw = drag.yaw + dx * 0.01;
        pitch = min(1.4, max(-1.4, drag.pitch + dy * 0.01));
        layout();
        return;
      }
    }
    hover = nearest(e);
    cv.style.cursor = hover ? "pointer" : phase === 2 ? "grab" : "crosshair";
  };
  cv.onpointerup = (e) => {
    let n = nearest(e);
    if (drag && !drag.turn && n && (!drag.hit || drag.moved)) {
      words[sel] = n.w;
      edit();
    }
    drag = null;
    hover = null;
    go(Math.round(phase));
  };
  cv.onpointercancel = cv.onlostpointercapture = () => {
    drag = null;
    hover = null;
  };
  cv.onpointerleave = () => (hover = null);
  cv.onkeydown = (e) => {
    if (["ArrowLeft", "ArrowRight"].includes(e.key)) {
      e.preventDefault();
      stop();
      go(
        e.key === "ArrowLeft"
          ? max(0, Math.ceil(phase) - 1)
          : min(2, Math.floor(phase) + 1),
      );
    }
  };
  window.addEventListener("resize", edit);
  document.fonts.ready.then(() => {
    if (!disposed) edit();
  });
  resize();
  edit();
  field();
  playing(false);
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    playing(true);
    wait = performance.now() + 5400;
  }
  raf = requestAnimationFrame(frame);

  container.dataset.ready = "true";
  return {
    destroy() {
      disposed = true;
      cancelAnimationFrame(raf);
      observers.forEach((o) => o.disconnect());
      window.removeEventListener("resize", edit);
      space.remove();
      host.remove();
      delete container.dataset.ready;
      delete container.dataset.words;
      delete container.dataset.stage;
    },
  };
}
