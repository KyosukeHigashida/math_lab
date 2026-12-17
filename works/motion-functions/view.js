import { playbackControl } from "../../assets/playback-control.js";
import { initialTrack, positionAt, segmentVelocities, changeVelocity } from "./model.js";

export async function mount(root, { math = window.SiteMath } = {}) {
  await math.ready;
  const events = new AbortController();
  const options = { signal: events.signal };
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const initial = initialTrack();
  let positions = [...initial], time = 0, playing = false, frame = 0, previous = 0, drag;
  let velocityEdit = null;
  const left = 52, span = 624, xAt = t => left + t * span;
  const posY = x => 165 - 70 * x, velY = v => 355 - 9 * v;
  const clamp = (v, low, high) => Math.max(low, Math.min(high, v));
  root.classList.add("motion-workbench");
  root.innerHTML = String.raw`
    <svg viewBox="0 0 728 457" aria-label="運動、位置、速度をつないだ実験図">
      <text x="52" y="26">動く点</text>
      <path class="mf-axis" d="M52 53H676 M364 46V60"/>
      <circle data-rail r="8" cy="53"/>
      <text x="52" y="88">位置</text>
      <path class="mf-axis" d="M52 95V235H676 M52 165H676"/>
      <path class="mf-guide" d="M208 95V235 M364 95V235 M520 95V235 M676 95V235"/>
      <rect data-affected-band x="0" y="96" width="0" height="139" pointer-events="none"/>
      <path data-reference class="mf-reference"/>
      <path data-position class="mf-position"/>
      <path data-edit-before pointer-events="none"/><path data-edit-delta pointer-events="none"/>
      <text data-edit-label pointer-events="none" text-anchor="middle"></text>
      <text x="52" y="269">速度</text>
      <path class="mf-axis" d="M52 280V427 M52 355H676"/>
      <path class="mf-guide" d="M208 280V427 M364 280V427 M520 280V427 M676 280V427"/>
      <g data-bars></g>
      <path data-cursor class="mf-cursor"/>
      <g data-knots></g>
      <circle data-position-marker r="6"/>
      <g data-tex="t" data-x="681" data-y="448" data-size="20"></g>
    </svg>
    <label>時刻 <input type="range" aria-label="時刻" min="0" max="1" step="0.01" value="0"></label>
    <div class="mf-controls"><button type="button" data-play>再生</button><label>再生速度 <select data-speed aria-label="再生速度"><option value="0.5">ゆっくり</option><option value="1" selected>標準</option><option value="2">速く</option></select></label><button type="button" data-reset>初期状態に戻す</button></div>
    <p data-observation role="status">白い丸か速度の帯を上下に動かしてみましょう。</p>
  `;
  const svg = root.querySelector(":scope > svg");
  const ns = svg.namespaceURI;
  const query = selector => root.querySelector(selector);
  const make = (tag, attributes, target) => {
    const node = document.createElementNS(ns, tag);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    target.append(node);
    return node;
  };
  // Give the editable points and bands room to grab without exaggerating their values.
  const knots = initial.map((_, i) => make("g", {
    class: "mf-knot", "data-position-index": i,
    tabindex: 0, role: "slider", "aria-label": "位置の折れ点 " + (i + 1),
    "aria-valuemin": -1, "aria-valuemax": 1, "aria-orientation": "vertical",
  }, query("[data-knots]")));
  for (const knot of knots) {
    make("circle", { r: 38, fill: "transparent" }, knot);
    make("circle", { r: 11, class: "mf-point" }, knot);
  }
  const bars = initial.slice(1).map((_, i) => make("g", {
    class: "mf-bar",
    "data-velocity-index": i, tabindex: 0, role: "slider",
    "aria-label": "区間 " + (i + 1) + " の速度", "aria-orientation": "vertical",
  }, query("[data-bars]")));
  const bands = bars.map((bar, i) => {
    const x = xAt(i / 4) + 3, width = span / 4 - 6;
    const hit = make("rect", { x, width, fill: "transparent" }, bar);
    const area = make("rect", { x, width, class: "mf-area" }, bar);
    const cap = make("line", { x1: x, x2: x + width }, bar);
    return { hit, area, cap };
  });
  const track = values => values.map((x, i) => (i ? "L" : "M") + xAt(i / 4) + " " + posY(x)).join(" ");
  query("[data-reference]").setAttribute("d", track(initial));
  const scrub = query("input");
  const observation = query("[data-observation]");
  const play = query("[data-play]");
  function drawTime() {
    const position = positionAt(positions, time);
    const x = xAt(time);
    query("[data-rail]").setAttribute("cx", xAt((position + 1) / 2));
    query("[data-position-marker]").setAttribute("cx", x);
    query("[data-position-marker]").setAttribute("cy", posY(position));
    query("[data-cursor]").setAttribute("d", "M" + x + " 95V427");
    scrub.value = time;
    root.dataset.time = String(time);
  }
  function draw() {
    query("[data-position]").setAttribute("d", track(positions));
    const band = query("[data-affected-band]"), before = query("[data-edit-before]");
    const delta = query("[data-edit-delta]"), label = query("[data-edit-label]");
    band.setAttribute("width", velocityEdit ? span * (1-velocityEdit.i/4) : 0);
    if (velocityEdit) {
      const i = velocityEdit.i, x = xAt((i+1)/4), prior = posY(velocityEdit.before[i+1]), now = posY(positions[i+1]);
      band.setAttribute("x", xAt(i/4));
      before.setAttribute("d", track(velocityEdit.before));
      delta.setAttribute("d", "M"+(x-10)+" "+prior+"h20 M"+x+" "+prior+"V"+now+" M"+(x-10)+" "+now+"h20");
      label.setAttribute("x", Math.min(xAt(1)-43,x+34));
      label.setAttribute("y", Math.max(107,Math.min(prior,now)-10));
      const difference = positions[i+1]-velocityEdit.before[i+1];
      label.textContent = "差 "+(difference>0?"+":"")+difference.toFixed(2);
    } else {
      before.removeAttribute("d"); delta.removeAttribute("d"); label.textContent = "";
    }
    positions.forEach((value, i) => {
      knots[i].setAttribute("transform", `translate(${xAt(i / 4)} ${posY(value)})`);
      knots[i].setAttribute("aria-valuenow", value.toFixed(2));
    });
    segmentVelocities(positions).forEach((value, i) => {
      const y = velY(value), zero = velY(0);
      const { hit, area, cap } = bands[i];
      hit.setAttribute("y", Math.min(y, zero - 36));
      hit.setAttribute("height", Math.max(y, zero + 36) - Math.min(y, zero - 36));
      area.setAttribute("y", Math.min(y, zero));
      area.setAttribute("height", Math.abs(zero - y));
      cap.setAttribute("y1", y);
      cap.setAttribute("y2", y);
      bars[i].setAttribute("aria-valuenow", value.toFixed(2));
      const suffix = positions.slice(i + 1);
      bars[i].setAttribute("aria-valuemin", (value + 4 * (-1 - Math.min(...suffix))).toFixed(2));
      bars[i].setAttribute("aria-valuemax", (value + 4 * (1 - Math.max(...suffix))).toFixed(2));
      bars[i].classList.toggle("mf-negative", y > zero);
      bars[i].classList.toggle("mf-zero", y === zero);
    });
    drawTime();
  }
  function pause() {
    playing = false;
    cancelAnimationFrame(frame);
    playbackControl(play, "再生", true);
    root.dataset.playing = "false";
  }
  function tick(now) {
    if (!playing) return;
    const speed = Number(query("[data-speed]").value);
    time = Math.min(1, time + Math.min(50, now - previous) * speed / 3200);
    previous = now;
    drawTime();
    if (time === 1) pause();
    else frame = requestAnimationFrame(tick);
  }
  function edit(type, i, value) {
    pause();
    if (type === "position") {
      velocityEdit = null;
      positions[i] = clamp(value, -1, 1);
      time = i / 4;
      observation.textContent = i === 0 || i === 4 ? "端点を動かすと、隣の区間の速度が変わります。" : "折れ点を動かすと、左右の区間の速度が変わります。";
    } else {
      velocityEdit = {i, before:drag?.before ?? [...positions]};
      positions = changeVelocity(positions, i, value);
      time = (i + 1) / 4;
      observation.textContent = "茶色の破線が変更前の位置です。次の区間からは速度が同じでも、位置の差は残ります。";
    }
    draw();
  }
  function point(event) {
    return new DOMPoint(event.clientX, event.clientY).matrixTransform(svg.getScreenCTM().inverse());
  }
  function targetOf(node) {
    node = node.closest('[role="slider"]');
    if (!node) return null;
    if (node.hasAttribute("data-position-index")) return ["position", Number(node.dataset.positionIndex)];
    if (node.hasAttribute("data-velocity-index")) return ["velocity", Number(node.dataset.velocityIndex)];
    return null;
  }
  svg.addEventListener("pointerdown", event => {
    const target = targetOf(event.target);
    if (!target || drag) return;
    event.preventDefault();
    event.target.closest('[role="slider"]').focus();
    svg.setPointerCapture(event.pointerId);
    const [type, i] = target;
    pause();
    drag = { type, i, before:[...positions], id: event.pointerId, start: point(event).y, value: type === "position" ? positions[i] : segmentVelocities(positions)[i] };
  }, options);
  svg.addEventListener("pointermove", event => {
    if (drag?.id !== event.pointerId) return;
    const { type, i, start, value } = drag;
    edit(type, i, value + (start - point(event).y) / (type === "position" ? 70 : 9));
  }, options);
  svg.addEventListener("lostpointercapture", () => { drag = null; }, options);
  svg.addEventListener("keydown", event => {
    const target = targetOf(event.target);
    if (!target || !["ArrowUp", "ArrowDown"].includes(event.key)) return;
    event.preventDefault();
    const [type, i] = target;
    const velocity = type === "velocity";
    const value = velocity ? segmentVelocities(positions)[i] : positions[i];
    edit(type, i, value + (event.key === "ArrowUp" ? 1 : -1) * (velocity ? 0.2 : 0.05));
  }, options);
  scrub.addEventListener("input", () => { pause(); time = Number(scrub.value); drawTime(); }, options);
  play.addEventListener("click", () => {
    if (playing) return pause();
    if (time === 1) time = 0;
    playing = true;
    previous = performance.now();
    playbackControl(play, "一時停止", true);
    root.dataset.playing = "true";
    frame = requestAnimationFrame(tick);
  }, options);
  query("[data-reset]").addEventListener("click", () => {
    pause();
    positions = [...initial]; time = 0; velocityEdit = null;
    observation.textContent = "白い丸か速度の帯を上下に動かしてみましょう。";
    draw();
  }, options);
  document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); }, options);
  reduced.addEventListener("change", () => { if (reduced.matches) pause(); }, options);
  pause();
  draw();
  await math.render(root);
  root.dataset.ready = "true";
  return { destroy() { pause(); events.abort(); root.replaceChildren(); delete root.dataset.ready; } };
}
