import {
  dot,
  cross,
  add,
  scale,
  norm,
  unit,
  rotate,
  transport,
  arc,
  area,
  holonomy,
  courseFrame,
  wrap,
  validTriangle,
} from "./model.js";
export async function mount(root, { math = window.SiteMath } = {}) {
  await math.ready;
  const events = new AbortController();
  let vertices = [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ],
    plane = [
      [-0.7, -0.5, 0],
      [0.7, -0.5, 0],
      [0, 0.7, 0],
    ],
    v0 = [0, 1, 0],
    pv = [1, 0, 0],
    mode = "plane",
    yaw = Math.PI / 4,
    pitch = 0.955,
    step = 0,
    v = [1, 0, 0],
    fraction = 0,
    running = false,
    raf = 0,
    last = 0,
    reveal = false,
    disposed = false,
    queue = Promise.resolve(),
    drag = null,
    saved = null,
    memories = new Map(),
    automatic = false,
    speed = 1;
  root.classList.add("holo-studio");
  root.innerHTML = `
    <div class="holo-pair">
      <div class="holo-stage"><svg viewBox="48 15 544 420" aria-label="翡翠色の矢印を閉路の線に沿って運ぶ。頂点や金色の矢先をドラッグして編集。"></svg></div>
      <figure class="holo-local">
        <svg data-tangent viewBox="0 0 180 150" role="img" aria-label="進行方向を基準に見た、現在の接平面"></svg>
        <figcaption>現在の接平面<br><small>右がその辺を進む向き</small></figcaption>
      </figure>
    </div>
    <p class="status" role="status"></p>
    <div class="formula"><p data-result-key hidden></p><div data-result></div></div>
    <div class="toolbar">
      <label>台 <select data-mode><option value="plane">平面</option><option value="sphere">球面</option></select></label>
      <label>再生速度 <select data-speed><option value="1">標準</option><option value="0.5">ゆっくり</option><option value="2">速い</option></select></label>
      <button data-pause disabled>一時停止</button><button data-reverse>逆向き</button>
      <button data-save disabled>この閉路を比較に残す</button><button data-reset>初めに戻す</button>
    </div>
    <p class="legend">翡翠色の矢印の根元を線に沿ってドラッグ。金の矢先で初期方向を調整。球の余白は視点だけを回します。キーボードは頂点で矢印キー、運ぶ矢印で Enter（次の辺）または Shift＋Enter（一周）。</p>
    <details><summary>閉路が残す向きの差</summary>
    <p>球面上では接平面も場所ごとに変わります。同じ辺を進む間、矢印と進行方向のなす角は一定です。頂点で次の辺へ向きを変えると、基準にする進行方向が切り替わります。帰ったところでは、出発時と同じ辺を基準に比較します。紫の破線は保存した閉路です。</p>
    <p data-tex="\\theta\\equiv\\operatorname{Area}_{signed}(\\triangle)\\pmod{2\\pi}"></p>
    <p>球は単位球。辺は短い大円弧です。頂点の一致・ほぼ対蹠・ほぼ一直線の三角形は編集できません。領域は向き付きの小さい側を用い、角度は一周を同一視します。</p></details>`;
  const svg = root.querySelector(".holo-stage svg");
  const tangent = root.querySelector("[data-tangent]");
  svg.style.touchAction = "none";
  function camera(p) {
    const x = p[0] * Math.cos(yaw) - p[1] * Math.sin(yaw),
      y = p[0] * Math.sin(yaw) + p[1] * Math.cos(yaw);
    return [
      x,
      y * Math.cos(pitch) - p[2] * Math.sin(pitch),
      y * Math.sin(pitch) + p[2] * Math.cos(pitch),
    ];
  }
  function inverse(p) {
    const y = p[1] * Math.cos(pitch) + p[2] * Math.sin(pitch),
      z = -p[1] * Math.sin(pitch) + p[2] * Math.cos(pitch);
    return [
      p[0] * Math.cos(yaw) + y * Math.sin(yaw),
      -p[0] * Math.sin(yaw) + y * Math.cos(yaw),
      z,
    ];
  }
  function project(p) {
    const q = mode === "sphere" ? camera(p) : p;
    return [320 + 185 * q[0], 220 - 185 * q[1], q[2]];
  }
  function resetWalk() {
    running = false;
    cancelAnimationFrame(raf);
    step = 0;
    fraction = 0;
    reveal = false;
    automatic = false;
    v = [...(mode === "sphere" ? v0 : pv)];
  }
  function arrow(p, w, color, opacity = 1, handle = false) {
    const a = project(p),
      b = project(add(p, scale(w, 0.34))),
      dx = b[0] - a[0],
      dy = b[1] - a[1],
      len = Math.hypot(dx, dy) || 1;
    return `<g opacity="${opacity}"><path d="M${a[0]},${a[1]}L${b[0]},${b[1]}" stroke="${color}" stroke-width="4"/><path d="M${b[0] - (dx / len) * 12 - (dy / len) * 6},${b[1] - (dy / len) * 12 + (dx / len) * 6}L${b[0]},${b[1]}L${b[0] - (dx / len) * 12 + (dy / len) * 6},${b[1] - (dy / len) * 12 - (dx / len) * 6}" stroke="${color}" fill="none" stroke-width="3"/>${handle ? `<circle data-drag="heading" data-key="heading" role="button" tabindex="0" aria-label="初期方向を回す" cx="${b[0]}" cy="${b[1]}" r="15" fill="${color}" fill-opacity=".3"/>` : ""}</g>`;
  }
  function position(vs, i, t) {
    const a = vs[i % 3], b = vs[(i + 1) % 3];
    return mode === "sphere" ? arc(a, b, t) : add(scale(a, 1 - t), scale(b, t));
  }
  function outline(vs) {
    const points = [];
    for (let i = 0; i < 3; i++)
      for (let j = 0; j <= 48; j++) points.push(project(position(vs, i, j / 48)));
    return points.map((p, i) => `${i ? "L" : "M"}${p[0]},${p[1]}`).join("") + "Z";
  }
  function drawTangent(vs, i, at, w) {
    let forward, left;
    if (mode === "sphere") {
      ({ forward, left } = courseFrame(vs[i], vs[(i + 1) % 3], at));
    } else {
      const direction = add(vs[(i + 1) % 3], scale(vs[i], -1));
      forward = norm(direction) < 1e-12 ? [1,0,0] : unit(direction);
      left = [-forward[1], forward[0], 0];
    }
    const components = vector => [dot(vector,forward),dot(vector,left)];
    const arrow2D = (vector, color, dashed = false) => {
      const [x,y] = components(vector);
      const line = `86,70  ${86+45*x},${70-45*y}`;
      const arrowX = 86+45*x, arrowY = 70-45*y;
      return `<polyline points="${line}" fill="none" stroke="${color}" stroke-width="3"
        ${dashed ? 'stroke-dasharray="5 4"' : ''}/><path d="M${arrowX-10*x-5*y} ${arrowY+10*y-5*x}
        L${arrowX} ${arrowY}L${arrowX-10*x+5*y} ${arrowY+10*y+5*x}" stroke="${color}" fill="none" stroke-width="2"/>`;
    };
    const original = mode === "sphere" ? v0 : pv;
    const originalComponents = components(original);
    const [x,y] = components(w);
    const angle = Math.atan2(y,x);
    const returning=step===3;
    const originAngle=returning?Math.atan2(originalComponents[1],originalComponents[0]):0;
    const difference=wrap(angle-originAngle);
    const steps=Array.from({length:25},(_,k)=>{
      const a=originAngle+difference*k/24;
      return `${86+27*Math.cos(a)},${70-27*Math.sin(a)}`;
    });
    tangent.dataset.heading=angle.toFixed(5);
    tangent.dataset.arc=returning?'return':'course';
    tangent.dataset.difference=difference.toFixed(5);
    tangent.innerHTML = `<rect x="3" y="3" width="174" height="144" rx="7" fill="#f9f8ed" />
      <path d="M20 70H157 M86 17V125" stroke="#97a99d" stroke-width="1.5"/>
      <path d="M149 66L157 70L149 74" fill="none" stroke="#97a99d" stroke-width="1.5"/>
      <text x="119" y="89" font-size="11" fill="#586f66">進む向き</text>
      <polyline points="${steps.join(' ')}" fill="none" stroke="${returning?'#a86a27':'#57968c'}" stroke-width="2.5"/>
      ${step===3 ? arrow2D(original,'#9f661e',true) : ''}
      ${arrow2D(w,'#1b706c')}
      <circle cx="86" cy="70" r="3.5" fill="#1b706c"/>
      <text x="90" y="122" font-size="11" fill="#3c6158">${step===3?'出発と帰還':`${i+1} 辺目`}</text>`;
    const degrees=Math.round(difference*180/Math.PI);
    tangent.setAttribute("aria-label", returning
      ? `出発と帰還の接平面。金の矢印から翡翠色への角度差は ${degrees} 度`
      : `現在の接平面。進行方向に対して矢印は ${degrees} 度`);
  }
  function draw() {
    if (disposed) return;
    const focus = document.activeElement?.dataset.key;
    const vs = mode === "sphere" ? vertices : plane;
    let content = "";
    if (mode === "sphere") {
      content =
        '<circle cx="320" cy="220" r="185" fill="#e4ece4" stroke="#b6c8b8"/>';
      for (let j = -2; j <= 2; j++) {
        let path = "";
        for (let i = 0; i <= 80; i++) {
          const z = j / 3,
            r = Math.sqrt(1 - z * z),
            a = project([
              r * Math.cos((i * Math.PI) / 40),
              r * Math.sin((i * Math.PI) / 40),
              z,
            ]);
          path += `${i ? "L" : "M"}${a[0]},${a[1]}`;
        }
        content += `<path d="${path}" fill="none" stroke="#c2d0c3" stroke-width=".8"/>`;
      }
    }
    if (saved?.mode === mode)
      content += `<path d="${outline(saved.points)}" fill="none" stroke="#8067a6" stroke-width="4" stroke-dasharray="8 8"/>`;
    content += `<path d="${outline(vs)}" fill="#719b85" fill-opacity=".18" stroke="#759581" stroke-width="3"/>`;
    const activeEdge = step < 3 ? Array.from({ length: 53 }, (_, j) => project(position(vs, step, j / 52))) : [];
    if (activeEdge.length) {
      content += `<path d="${activeEdge.map((p, i) => `${i ? "L" : "M"}${p[0]},${p[1]}`).join("")}" stroke="#278e8e" stroke-width="6" fill="none"/>`;
      const [x, y] = activeEdge[35];
      const [px, py] = activeEdge[29];
      const length = Math.hypot(x - px, y - py);
      if (length > 3) {
        const dx = (x - px) / length, dy = (y - py) / length;
        content += `<path d="M${x - dx * 11 - dy * 6},${y - dy * 11 + dx * 6}L${x},${y}L${x - dx * 11 + dy * 6},${y - dy * 11 - dx * 6}"
          stroke="#278e8e" stroke-width="3" fill="none"/>`;
      }

    }
    vs.forEach((p, i) => {
      const a = project(p);
      content += `<circle cx="${a[0]}" cy="${a[1]}" r="13" fill="${i ? "#3e756a" : "#af7b31"}" opacity="${mode === "sphere" && a[2] < 0 ? 0.4 : 1}" stroke="#fffefa" stroke-width="2"/><circle data-drag="${i}" data-key="vertex-${i}" role="button" tabindex="0" aria-label="頂点 ${i + 1} を動かす" cx="${a[0]}" cy="${a[1]}" r="40" fill="transparent"/><text pointer-events="none" x="${a[0] + 18}" y="${a[1] - 10}" font-size="14">${i === 0 ? "出発" : i === 1 ? "第二点" : "第三点"}</text>`;
    });
    const i = step % 3,
      at = fraction
        ? mode === "sphere"
          ? arc(vs[i], vs[(i + 1) % 3], fraction)
          : add(scale(vs[i], 1 - fraction), scale(vs[(i + 1) % 3], fraction))
        : vs[i],
      w =
        fraction && mode === "sphere"
          ? transport(vs[i], vs[(i + 1) % 3], v, fraction)
          : v;
    drawTangent(vs,i,at,w);
    if (mode === "sphere") {
      const side = cross(at, w),
        corners = [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ].map(([a, b]) =>
          project(add(at, add(scale(w, a * 0.2), scale(side, b * 0.2)))),
        );
      content += `<polygon points="${corners.map((p) => p.slice(0, 2).join(",")).join(" ")}" fill="#a8c7bd" fill-opacity=".35" stroke="#629383"/>`;
    }
    content +=
      arrow(
        vs[0],
        mode === "sphere" ? v0 : pv,
        "#af7b31",
        0.5,
        step === 0 && !running,
      ) + arrow(at, w, "#1b706c");
    const anchor = project(at);
    if (step < 3) content += `<circle data-drag="carry" data-key="carry" role="button" tabindex="0"
      aria-label="運ぶ矢印。Enterで次の辺、Shift＋Enterで一周" cx="${anchor[0]}" cy="${anchor[1]}" r="19" fill="#1b706c" fill-opacity=".32" stroke="#1b706c" stroke-width="2"/>`;
    if (saved?.mode === mode) content += arrow(saved.points[0], saved.result, "#8067a6", .65);
    svg.innerHTML = content;
    if (focus) svg.querySelector(`[data-key="${focus}"]`)?.focus({ preventScroll: true });
    root.dataset.step = step;
    root.dataset.mode = mode;
    root.dataset.angle = mode === "sphere" ? holonomy(vertices, v0) : 0;
    const statusText = drag?.turning ? "視点を回しています。接平面での角度は同じです。"
      : step === 3 ? (Math.abs(Number(tangent.dataset.difference))<1e-5
        ? "出発点に帰りました。出発時と帰還時の矢印が同じ向きです。"
        : "出発点に帰りました。小図の金色の弧が、出発時と帰還時の角度差です。")
      : running || fraction > 0 ? `${step + 1} 辺目。接平面の小図では、進む向きと矢印の角度が一定です。`
      : "翡翠色の輪をつかんで、太い青緑の辺に沿って運ぶ。";
    const status = root.querySelector(".status");
    if (status.textContent !== statusText) status.textContent = statusText;
    root.querySelector("[data-pause]").disabled = !running && fraction === 0;
    root.querySelector("[data-pause]").textContent = running ? "一時停止" : "続きを運ぶ";
    root.querySelector("[data-save]").disabled = step < 3;
    root.querySelector("[data-save]").textContent = saved ? "比較をこの閉路に更新" : "この閉路を比較に残す";
    root.dataset.fraction = fraction;
    root.dataset.saved = String(saved?.mode === mode);
  }
  function measure() {
    const output = root.querySelector("[data-result]");
    const key=root.querySelector("[data-result-key]");
    key.hidden=!saved;
    key.textContent=reveal ? "上：今回の閉路　下：保存した紫の閉路" : "保存した紫の閉路";
    if (!reveal && !saved) {
      delete output.dataset.tex;
      output.replaceChildren();
      return;
    }
    const degrees = value => ((value * 180) / Math.PI).toFixed(2);
    const signed = value => value.toFixed(3);
    const measured = reveal ? (() => {
      const angle = mode === "sphere"
        ? Math.atan2(dot(vertices[0],cross(v0,v)),dot(v0,v))
        : Math.atan2(cross(pv,v)[2],dot(pv,v));
      return mode === "sphere"
        ? `\\text{今回}\\quad A=${signed(area(vertices))}\\;\\mathrm{sr},\\quad \\theta=${degrees(angle)}^\\circ`
        : `\\text{今回}\\quad \\theta=${degrees(angle)}^\\circ`;
    })() : "";
    const previous = saved ? (mode === "sphere"
      ? `\\text{保存}\\quad A=${signed(saved.area)}\\;\\mathrm{sr},\\quad \\theta=${degrees(saved.angle)}^\\circ`
      : `\\text{保存}\\quad \\theta=${degrees(saved.angle)}^\\circ`) : "";
    output.dataset.tex = `\\begin{array}{l}${[measured,previous].filter(Boolean).join("\\\\")}\\end{array}`;
    queue = queue.then(() => disposed || !output.dataset.tex ? undefined : math.render(output));
  }
  function arrive() {
    if (mode === "sphere") v = transport(vertices[step % 3], vertices[(step + 1) % 3], v);
    step++;
    fraction = 0;
    if (step === 3) {
      reveal = true;
      running = false;
      automatic = false;
      measure();
    }
  }
  function frame(time) {
    if (!running || disposed) return;
    const dt = last ? Math.min(100, time - last) : 0;
    last = time;
    fraction = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? 1 : Math.min(1, fraction + (dt * speed) / 850);
    if (fraction === 1) {
      arrive();
      if (!automatic) running = false;
    }
    draw();
    if (running) raf = requestAnimationFrame(frame);
  }
  function start(wholeLoop) {
    if (running || step >= 3) return;
    automatic = wholeLoop;
    running = true;
    last = 0;
    draw();
    raf = requestAnimationFrame(frame);
  }
  function carryTo(screen) {
    if (step >= 3) return;
    const vs = mode === "sphere" ? vertices : plane;
    let nearest = fraction, distance = Infinity;
    for (let j = 0; j <= 80; j++) {
      const t = j / 80;
      const p = project(position(vs, step, t));
      const d = Math.hypot(screen.x - p[0], screen.y - p[1]);
      if (d < distance) { distance = d; nearest = t; }
    }
    if (distance > 45) return;
    fraction = nearest;
    if (fraction >= .985) arrive();
  }
  function editVertex(i, screen) {
    const xx = (screen[0] - 320) / 185,
      yy = (220 - screen[1]) / 185;
    if (mode === "plane") {
      plane[i] = [
        Math.max(-1.25, Math.min(1.25, xx)),
        Math.max(-0.9, Math.min(0.9, yy)),
        0,
      ];
      resetWalk();
      return;
    }
    let x = xx,
      y = yy;
    const len = Math.hypot(x, y);
    if (len > 0.98) {
      x *= 0.98 / len;
      y *= 0.98 / len;
    }
    const sign = camera(vertices[i])[2] < 0 ? -1 : 1,
      p = inverse([x, y, sign * Math.sqrt(1 - x * x - y * y)]),
      next = vertices.map((v, j) => (j === i ? p : v));
    if (validTriangle(next)) {
      if (i === 0) {
        const projected = add(v0, scale(p, -dot(p, v0)));
        v0 =
          norm(projected) > 1e-8
            ? unit(projected)
            : unit(cross(p, Math.abs(p[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]));
      }
      vertices = next;
      resetWalk();
    }
  }
  svg.addEventListener(
    "pointerdown",
    (e) => {
      if (!e.isPrimary || e.button !== 0 || (running && e.target.dataset.drag === "carry")) return;
      const target = e.target.dataset.drag;
      if (drag) return;
      drag = { target, id:e.pointerId, x: e.clientX, y: e.clientY };
      svg.setPointerCapture(e.pointerId);
    },
    { signal: events.signal },
  );
  svg.addEventListener(
    "pointermove",
    (e) => {
      if (drag?.id!==e.pointerId) return;
      const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(
        svg.getScreenCTM().inverse(),
      );
      if (drag.target === "carry") carryTo(pt);
      else if (drag.target === "heading") {
        const origin = project(mode === "sphere" ? vertices[0] : plane[0]);
        let t = [(pt.x - origin[0]) / 185, (origin[1] - pt.y) / 185, 0];
        if (mode === "sphere") {
          t = inverse(t);
          t = add(t, scale(vertices[0], -dot(t, vertices[0])));
          if (norm(t) > 0.03) v0 = unit(t);
        } else if (norm(t) > 0.03) pv = unit(t);
        resetWalk();
      } else if (drag.target !== undefined)
        editVertex(+drag.target, [pt.x, pt.y]);
      else if (mode === "sphere") {
        drag.turning=true;
        yaw += (e.clientX - drag.x) * 0.008;
        pitch += (e.clientY - drag.y) * 0.008;
        drag.x = e.clientX;
        drag.y = e.clientY;
      }
      draw();
      measure();
    },
    { signal: events.signal },
  );
  for (const t of ["pointerup", "pointercancel", "lostpointercapture"])
    svg.addEventListener(
      t,
      e => {
        if (drag?.id!==e.pointerId) return;
        const turning=drag.turning;
        drag = null;
        if(turning) draw();
      },
      { signal: events.signal },
    );
  document.addEventListener(
    "visibilitychange",
    () => {
      if (document.hidden && running) {
        running = false;
        last = 0;
        cancelAnimationFrame(raf);
        draw();
      }
    },
    { signal: events.signal },
  );
  const on = (target, type, handler) => target.addEventListener(type, handler, { signal: events.signal });
  on(root.querySelector("[data-mode]"), "change", e => { mode = e.target.value; saved = memories.get(mode) ?? null; resetWalk(); draw(); measure(); });
  on(root.querySelector("[data-speed]"), "change", e => { speed = Number(e.target.value); });
  on(svg, "keydown", e => {
    const target = e.target.dataset.drag;
    const direction = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, -12], ArrowDown: [0, 12] }[e.key];
    if (target === "carry" && ["Enter", " "].includes(e.key)) {
      e.preventDefault();
      start(e.shiftKey);
      return;
    }
    if (direction && target !== undefined && target !== "carry" && target !== "heading") {
      const i = Number(target);
      const p = project(mode === "sphere" ? vertices[i] : plane[i]);
      editVertex(i, [p[0] + direction[0], p[1] + direction[1]]);
    } else if (target === "heading" && ["Enter", " "].includes(e.key)) {
      if (mode === "sphere") v0 = rotate(v0, vertices[0], Math.PI / 12);
      else pv = rotate(pv, [0, 0, 1], Math.PI / 12);
      resetWalk();
    } else return;
    e.preventDefault();
    draw();
    measure();
  });
  on(root, "click", e => {
    const button = e.target.closest("button");
    if (!button) return;
    if (button.hasAttribute("data-pause")) {
      if (running) {
        running = false;
        cancelAnimationFrame(raf);
      } else start(automatic);
    } else if (button.hasAttribute("data-reverse")) {
      [vertices[1], vertices[2]] = [vertices[2], vertices[1]];
      [plane[1], plane[2]] = [plane[2], plane[1]];
      resetWalk();
    } else if (button.hasAttribute("data-save")) {
      saved = {
        mode, points: (mode === "sphere" ? vertices : plane).map(p => [...p]),
        result: [...v], angle: mode === "sphere" ? holonomy(vertices, v0) : 0,
        area: mode === "sphere" ? area(vertices) : null,
      };
      memories.set(mode,saved);
      resetWalk();
    } else if (button.hasAttribute("data-reset")) {
      vertices = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
      plane = [[-0.7, -0.5, 0], [0.7, -0.5, 0], [0, 0.7, 0]];
      v0 = [0, 1, 0];
      pv = [1, 0, 0];
      mode = "plane";
      root.querySelector("[data-mode]").value = mode;
      yaw = Math.PI / 4;
      pitch = 0.955;
      saved = null;
      memories.clear();
      resetWalk();
    } else return;
    draw();
    measure();
  });
  draw();
  await math.render(root);
  root.dataset.ready = "true";
  return {
    destroy() {
      disposed = true;
      running = false;
      cancelAnimationFrame(raf);
      events.abort();
      root.replaceChildren();
      delete root.dataset.ready;
    },
  };
}
