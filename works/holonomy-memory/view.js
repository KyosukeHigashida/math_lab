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
    drag = null;
  root.innerHTML = `<div class="toolbar"><button data-mode="plane" aria-pressed="true">平面</button><button data-mode="sphere">球面</button><button data-step>一辺を運ぶ</button><button data-pause disabled>一時停止</button><button data-reverse>道を逆向きにする</button><button data-restart>出発点へ</button><button data-reset>リセット</button></div><div class="stage"><svg viewBox="0 0 640 460" aria-label="頂点と出発の矢印をドラッグできる閉路" tabindex="0"></svg><p class="legend">角の丸印：経路を編集 ／ 金の矢印の先：初期方向 ／ 球の余白をドラッグ：視点だけ回転</p></div><div class="status" aria-live="polite"></div><div class="toolbar"><label>選ぶ頂点 <select data-vertex><option value="0">出発点</option><option value="1">二つ目</option><option value="2">三つ目</option></select></label><button data-move="left">左へ</button><button data-move="right">右へ</button><button data-move="up">上へ</button><button data-move="down">下へ</button><button data-heading>初期方向を回す</button><button data-view>視点を回す</button><button data-measure>帰還の差を測る</button></div><div class="formula" data-result></div><details><summary>一周したあとで：曲面が残す記憶</summary><p>球面上では接平面も場所ごとに変わります。各辺に沿う平行移動は、大円を運ぶ三次元回転そのものです。画面の上向きを保つ操作ではありません。薄い金の矢印を出発点に残し、戻った矢印と比較します。</p><p data-tex="\\theta\\equiv\\operatorname{Area}_{signed}(\\triangle)\\pmod{2\\pi}"></p><p>球は単位球。辺は短い大円弧です。頂点の一致・ほぼ対蹠・ほぼ一直線の三角形は編集できません。領域は向き付きの小さい側を用い、角度は一周を同一視します。</p></details>`;
  const svg = root.querySelector("svg");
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
    v = [...(mode === "sphere" ? v0 : pv)];
  }
  function arrow(p, w, color, opacity = 1, handle = false) {
    const a = project(p),
      b = project(add(p, scale(w, 0.34))),
      dx = b[0] - a[0],
      dy = b[1] - a[1],
      len = Math.hypot(dx, dy) || 1;
    return `<g opacity="${opacity}"><path d="M${a[0]},${a[1]}L${b[0]},${b[1]}" stroke="${color}" stroke-width="4"/><path d="M${b[0] - (dx / len) * 12 - (dy / len) * 6},${b[1] - (dy / len) * 12 + (dx / len) * 6}L${b[0]},${b[1]}L${b[0] - (dx / len) * 12 + (dy / len) * 6},${b[1] - (dy / len) * 12 - (dx / len) * 6}" stroke="${color}" fill="none" stroke-width="3"/>${handle ? `<circle data-drag="heading" cx="${b[0]}" cy="${b[1]}" r="12" fill="${color}" fill-opacity=".3"/>` : ""}</g>`;
  }
  function draw() {
    if (disposed) return;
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
    const boundary = [];
    for (let i = 0; i < 3; i++)
      for (let j = 0; j <= 48; j++) {
        const at =
          mode === "sphere"
            ? arc(vs[i], vs[(i + 1) % 3], j / 48)
            : add(scale(vs[i], 1 - j / 48), scale(vs[(i + 1) % 3], j / 48));
        boundary.push(project(at));
      }
    content += `<path d="${boundary.map((p, i) => `${i ? "L" : "M"}${p[0]},${p[1]}`).join("")}Z" fill="#719b85" fill-opacity=".15" stroke="#5a8270" stroke-width="2"/>`;
    vs.forEach((p, i) => {
      const a = project(p);
      content += `<circle cx="${a[0]}" cy="${a[1]}" r="13" fill="${i ? "#3e756a" : "#af7b31"}" opacity="${mode === "sphere" && a[2] < 0 ? 0.4 : 1}" stroke="#fffefa" stroke-width="2"/><circle data-drag="${i}" cx="${a[0]}" cy="${a[1]}" r="40" fill="transparent"/><text pointer-events="none" x="${a[0] + 18}" y="${a[1] - 10}" font-size="14">${i === 0 ? "出発" : i === 1 ? "第二点" : "第三点"}</text>`;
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
    svg.innerHTML = content;
    root.dataset.step = step;
    root.dataset.mode = mode;
    root.dataset.angle = mode === "sphere" ? holonomy(vertices, v0) : 0;
    root.querySelector(".status").textContent =
      `${step} / 3 辺を運びました。${step === 3 ? "出発点に戻りました。二つの矢印を比べてみよう。" : running ? "移動中も矢印は接平面内にあります。" : "頂点を動かすと出発点からやり直します。"}`;
    root.querySelector("[data-step]").disabled =
      running || step === 3 || fraction > 0;
    root.querySelector("[data-pause]").disabled = !running && fraction === 0;
    root.querySelector("[data-pause]").textContent = running
      ? "一時停止"
      : "続きを運ぶ";
    root.querySelector("[data-measure]").disabled = step < 3;
    root
      .querySelectorAll("[data-mode]")
      .forEach((b) =>
        b.setAttribute("aria-pressed", String(b.dataset.mode === mode)),
      );
  }
  function measure() {
    const angle = mode === "sphere" ? holonomy(vertices, v0) : 0;
    root.querySelector("[data-result]").dataset.tex = reveal
      ? `\\theta=${((angle * 180) / Math.PI).toFixed(2)}^\\circ${mode === "sphere" ? `,\\quad A=${area(vertices).toFixed(4)}` : ""}`
      : "\\text{一周してから差を測ろう}";
    queue = queue.then(() => (disposed ? undefined : math.render(root)));
  }
  function frame(time) {
    if (!running || disposed) return;
    const dt = last ? time - last : 0;
    last = time;
    fraction = Math.min(
      1,
      fraction +
        dt /
          (window.matchMedia("(prefers-reduced-motion: reduce)").matches
            ? 1
            : 850),
    );
    if (fraction === 1) {
      if (mode === "sphere")
        v = transport(vertices[step % 3], vertices[(step + 1) % 3], v);
      step++;
      fraction = 0;
      running = false;
    }
    draw();
    if (running) raf = requestAnimationFrame(frame);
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
      if (running) return;
      const target = e.target.dataset.drag;
      drag = { target, x: e.clientX, y: e.clientY };
      svg.setPointerCapture(e.pointerId);
    },
    { signal: events.signal },
  );
  svg.addEventListener(
    "pointermove",
    (e) => {
      if (!drag) return;
      const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(
        svg.getScreenCTM().inverse(),
      );
      if (drag.target === "heading") {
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
  for (const t of ["pointerup", "pointercancel"])
    svg.addEventListener(
      t,
      () => {
        drag = null;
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
  root.addEventListener(
    "click",
    (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.mode) {
        mode = b.dataset.mode;
        resetWalk();
      } else if (b.hasAttribute("data-step")) {
        running = true;
        last = 0;
        raf = requestAnimationFrame(frame);
      } else if (b.hasAttribute("data-pause")) {
        running = !running;
        last = 0;
        if (running) raf = requestAnimationFrame(frame);
        else cancelAnimationFrame(raf);
      } else if (b.hasAttribute("data-reverse")) {
        [vertices[1], vertices[2]] = [vertices[2], vertices[1]];
        [plane[1], plane[2]] = [plane[2], plane[1]];
        resetWalk();
      } else if (b.hasAttribute("data-restart")) resetWalk();
      else if (b.hasAttribute("data-reset")) {
        vertices = [
          [1, 0, 0],
          [0, 1, 0],
          [0, 0, 1],
        ];
        plane = [
          [-0.7, -0.5, 0],
          [0.7, -0.5, 0],
          [0, 0.7, 0],
        ];
        v0 = [0, 1, 0];
        pv = [1, 0, 0];
        mode = "plane";
        yaw = Math.PI / 4;
        pitch = 0.955;
        resetWalk();
      } else if (b.hasAttribute("data-heading")) {
        if (mode === "sphere") v0 = rotate(v0, vertices[0], Math.PI / 12);
        else pv = rotate(pv, [0, 0, 1], Math.PI / 12);
        resetWalk();
      } else if (b.hasAttribute("data-view")) yaw += Math.PI / 8;
      else if (b.hasAttribute("data-measure")) reveal = true;
      else if (b.dataset.move) {
        const i = +root.querySelector("[data-vertex]").value,
          p = project(mode === "sphere" ? vertices[i] : plane[i]),
          d = { left: [-12, 0], right: [12, 0], up: [0, -12], down: [0, 12] }[
            b.dataset.move
          ];
        editVertex(i, [p[0] + d[0], p[1] + d[1]]);
      } else return;
      draw();
      measure();
    },
    { signal: events.signal },
  );
  draw();
  measure();
  await queue;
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
