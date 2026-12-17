import { DEFAULT_THRESHOLD, SIZE, adjacency, edgeToggle, examples, makeGraph, planStep } from "./model.js";
import { filamentRoutes, routeLength, wirePath, wirePoint, wireRoutes } from "./media/wire-routing.js";

const W = 720;
const H = 540;
const svgNS = "http://www.w3.org/2000/svg";
const timing = { transmission: 380, judgment: 220, ignition: 115, pause: 135 };
const formerTransmission = 215;
const bridgeDelay = 120;
const refinedArt = new Set(["mineral-filaments", "mineral-circuit"]);
const wireId = (a, b) => a < b ? `${a}-${b}` : `${b}-${a}`;
const bridgeMarks = { radius: 1.95, orbit: 15, spacing: .46 };
const tracer = {
  previous: "M-6-2 3-2 7 0 3 2-6 2Z",
  refined: "M-4.5 0 0-2.1 5.5 0 0 2.1Z",
};
const dragDistance = 5;
const hitRadius = 18; // CSS pixels, independent of the visible diamond.
const legacyArt = new Set(["mineral-light", "mineral-inversion"]);
const clusters = [
  [153, 175, 62, 45, 11, -11, 8],
  [514, 106, 58, 32, -13, 8, 5],
  [312, 411, 62, 34, 12, 9, -7],
  [596, 380, 45, 45, -10, -14, 6],
];
const initialGraph = "communities";
const communityEdges = makeGraph(initialGraph, { bridges: false });
const bridgeEdges = makeGraph(initialGraph).slice(communityEdges.length);
const contains = (edges, a, b) => edges.some(([x, y]) => x === a && y === b);

function svg(tag, attributes = {}, parent) {
  const element = document.createElementNS(svgNS, tag);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
  parent?.append(element);
  return element;
}

function positions(kind, artwork) {
  return Array.from({ length: SIZE }, (_, id) => {
    if (kind === initialGraph) {
      const group = Math.floor(id / 16);
      const column = id % 4;
      const row = Math.floor(id % 16 / 4);
      if (!legacyArt.has(artwork) && artwork !== "balanced-lattice") {
        const [x, y, dx, dy, lean, slope, bend] = clusters[group];
        const u = column - 1.5, v = row - 1.5;
        const local = [x + dx * u + lean * v + bend * v * v / 2, y + dy * v + slope * u + bend * u * u];
        if (artwork !== "mineral-circuit") return local;
        const rotation = [.27, -.31, -.22, .16][group];
        const vx = local[0] - x, vy = local[1] - y;
        return [x + Math.cos(rotation) * vx - Math.sin(rotation) * vy + 7 * Math.sin(id * 2.7),
          y + Math.sin(rotation) * vx + Math.cos(rotation) * vy + 10 * Math.cos(id * 1.9)];
      }
      return [
        72 + group % 2 * 339 + column * 65 + row * 10,
        68 + Math.floor(group / 2) * 242 + row * 45 + column * 9,
      ];
    }
    const column = id % 8;
    const row = Math.floor(id / 8);
    const jitterX = kind === "random" ? (Math.imul(id + 18, 3371) % 43 - 21) : row % 2 * 12;
    const jitterY = kind === "random" ? (Math.imul(id + 18, 6287) % 45 - 22) : column % 2 * 6;
    return [63 + column * 83 + jitterX, 50 + row * 62 + jitterY];
  });
}

function legacyChambers(parent) {
  for (let i = 0; i < 4; i++) {
    const x = 33 + i % 2 * 339;
    const y = 34 + Math.floor(i / 2) * 242;
    const chamber = svg("g", { transform: `translate(${x} ${y})` }, parent);
    svg("path", { class: "cl-cut", d: "M0 21 62 0l202 20 36 39-14 116-57 48L22 193 0 152Z" }, chamber);
    svg("path", { class: "cl-facets", d: "M0 21l54 36 210-37M54 57 22 193m32-136 246 2M22 193l203-41 61 23m-61-23 39-132m-39 132 4 71" }, chamber);
    svg("path", { class: "cl-slit", d: "M0 21 62 0m224 175-57 48" }, chamber);
  }
}

export async function mount(root) {
  root.innerHTML = `<div class="cl-work">
    <div class="cl-toolbar">
      <div class="cl-transport" role="group" aria-label="時間の操作">
        <button type="button" class="cl-play">再生</button><button type="button" class="cl-step">一手</button>
        <button type="button" class="cl-reset">最初に戻す</button>
      </div>
      <div class="cl-inspection">
        <span class="cl-phase" aria-hidden="true"></span>
        <span class="cl-read" aria-live="polite"></span>
      </div>
    </div>
    <svg class="cl-board" viewBox="0 0 ${W} ${H}" data-work-surface="消灯・伝達・点灯を同じ明度軸で識別する導線の支持面"
         role="group" aria-label="光の導線の図。矢印で点を選び、Enterで発端を入れ替えます。Altと矢印で点を移動できます。">
      <g class="cl-chambers" aria-hidden="true"></g>
      <g class="cl-lines" aria-hidden="true"></g>
      <g class="cl-signals" aria-hidden="true"></g>
      <g class="cl-nodes"></g>
      <g class="cl-bridge-readings" aria-hidden="true"></g>
    </svg>
    <div class="cl-caption">
      <span><i class="cl-source-key" aria-hidden="true"></i>発端 <output class="cl-origin-count"></output></span>
      <span><i class="cl-active-key" aria-hidden="true"></i>点灯 <output class="cl-active-count"></output> / ${SIZE}</span>
      <span><output class="cl-round"></output> 手</span>
    </div>
    <div class="cl-instruments">
      <div class="cl-settings">
        <label>導線 <select class="cl-graph" aria-label="導線"><option value="communities">四つの群</option><option value="grid">格子</option><option value="random">ランダム</option></select></label>
        <label>発端の例 <select class="cl-seeds" aria-label="発端の例"><option value="spread">左上から</option><option value="small">右下から</option><option value="empty">発端なし</option><option value="custom" hidden>手動</option></select></label>
        <label class="cl-threshold-label">点灯の閾値 <output aria-hidden="true">30%</output>
          <input type="range" min="5" max="100" value="30" step="1" aria-label="点灯の閾値" aria-valuetext="30%">
        </label>
        <div class="cl-edit">
          <button type="button" class="cl-bridges" aria-pressed="true">群を結ぶ橋</button>
          <button type="button" class="cl-edge" aria-pressed="false">導線を編集</button>
        </div>
      </div>
      <p class="cl-help">菱形を押すと、初めに光る点を選べます。ドラッグで位置を変えられます。</p>
      <p class="cl-live" role="status"></p>
    </div>
  </div>`;
  const find = selector => root.querySelector(selector);
  const board = find(".cl-board");
  const chambers = find(".cl-chambers");
  const lineLayer = find(".cl-lines");
  const signalLayer = find(".cl-signals");
  const nodeLayer = find(".cl-nodes");
  const bridgeReadings = find(".cl-bridge-readings");
  const readout = find(".cl-read");
  const live = find(".cl-live");
  const thresholdInput = find("input");
  const graphSelect = find(".cl-graph");
  const exampleSelect = find(".cl-seeds");
  const playButton = find(".cl-play");
  const stepButton = find(".cl-step");
  const bridgesButton = find(".cl-bridges");
  const editButton = find(".cl-edge");
  const controller = new AbortController();
  const listen = (element, event, handler, options) => element.addEventListener(event, handler, { ...options, signal: controller.signal });
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

  let kind = initialGraph;
  let art = root.dataset.artwork;
  let points = positions(kind, art);
  const placed = new Set();
  let edges = makeGraph(kind);
  let neighbors = adjacency(SIZE, edges);
  let origins = new Set(examples[kind].spread);
  let active = new Set(origins);
  let focused = 4;
  let round = 0;
  let phase = "idle";
  let threshold = DEFAULT_THRESHOLD;
  let playing = false;
  let intro = false;
  let editing = false;
  let edgeStart = null;
  let timer;
  let animation;
  let projection;
  let drag;
  let lines = [];
  let routes = new Map();
  let signals = [];
  let progress = 0;
  let durationOfWave = timing.transmission;
  let arrivalTime = timing.transmission;
  const hasBridge = (a, b) => kind === initialGraph && Math.floor(a / 16) !== Math.floor(b / 16);
  const isIncoming = (a, b) => active.has(a) !== active.has(b);

  function drawBridgeReadings() {
    bridgeReadings.replaceChildren();
    if (phase !== "judgment" && phase !== "stable") return;
    const plan = projection ?? planStep(neighbors, active, threshold);
    const receivers = new Set();
    for (const [a, b] of edges) {
      if (hasBridge(a, b) && isIncoming(a, b)) receivers.add(active.has(a) ? b : a);
    }
    for (const id of receivers) {
      const { lit, degree } = plan.samples[id];
      const [x, y] = points[id];
      const passing = plan.newlyActive.includes(id);
      const reading = svg("g", { transform: `translate(${x} ${y})`, "data-receiver": id,
        "data-passes": passing, "data-count": `${lit}/${degree}`, class: "cl-bridge-reading" }, bridgeReadings);
      for (let i = 0; i < degree; i++) {
        const angle = (i - (degree - 1) / 2) * bridgeMarks.spacing;
        svg("circle", { cx: Math.sin(angle) * bridgeMarks.orbit, cy: -Math.cos(angle) * bridgeMarks.orbit, r: bridgeMarks.radius,
          class: i < lit ? "cl-tally-lit" : "cl-tally-unlit" }, reading);
      }
    }
  }


  const glyphs = points.map((_, id) => {
    const glyph = svg("g", { class: "cl-node", "data-node": id, role: "button", tabindex: -1 }, nodeLayer);
    svg("path", { class: "cl-small-halo", d: "M0-12 12 0 0 12-12 0Z" }, glyph);
    svg("path", { class: "cl-small-diamond", d: "M0-5.5 6 0 0 5.5-6 0Z" }, glyph);
    svg("circle", { class: "cl-small-origin", r: 2 }, glyph);
    svg("path", { class: "cl-halo", d: "M0-19 19 0 0 19-19 0Z" }, glyph);
    svg("path", { class: "cl-diamond", d: "M0-11 12 0 0 11-12 0Z" }, glyph);
    svg("path", { class: "cl-face", d: "M0-11 12 0 0 2-12 0Z" }, glyph);
    svg("path", { class: "cl-cutline", d: "M-12 0 0 2 12 0" }, glyph);
    svg("path", { class: "cl-origin", d: "M0-5 5 0 0 5-5 0Z" }, glyph);
    svg("circle", { class: "cl-hit", r: 22 }, glyph);
    return glyph;
  });

  function drawGeometry() {
    glyphs.forEach((glyph, id) => glyph.setAttribute("transform", `translate(${points[id].join(" ")})`));
    const next = art === "mineral-circuit" ? filamentRoutes(edges, points, hasBridge) : wireRoutes(edges, points);
    routes = new Map(lines.map(({ line, a, b }, index) => {
      const route = next[index];
      const path = wirePath(route);
      line.setAttribute("d", path);
      line.toggleAttribute("data-underpass", route.some(segment => segment.gaps.length));
      return [wireId(a, b), { route, length: routeLength(route), path }];
    }));
    drawPulseFrame();
    drawBridgeReadings();
  }

  function drawNetwork() {
    chambers.replaceChildren();
    if (kind === initialGraph && legacyArt.has(art)) legacyChambers(chambers);
    lineLayer.replaceChildren();
    lines = edges.map(([a, b]) => {
      const bridge = hasBridge(a, b);
      return { a, b, line: svg("path", { class: bridge ? "cl-wire cl-bridge-wire" : "cl-wire", "data-edge": wireId(a, b) }, lineLayer) };
    });
    drawGeometry();
  }

  function showText(element, value) {
    const text = String(value);
    if (element.textContent !== text) element.textContent = text;
  }

  function drawState() {
    const candidate = projection?.newlyActive ?? [];
    for (const [id, glyph] of glyphs.entries()) {
      const onset = origins.has(id);
      glyph.classList.toggle("is-source", onset);
      glyph.classList.toggle("is-active", active.has(id));
      glyph.classList.toggle("is-focused", focused === id);
      glyph.classList.toggle("is-edge-start", edgeStart === id);
      glyph.classList.toggle("is-candidate", phase === "judgment" && candidate.includes(id));
      glyph.classList.toggle("is-new", phase === "ignition" && candidate.includes(id));
      glyph.setAttribute("tabindex", focused === id ? "0" : "-1");
      glyph.setAttribute("aria-pressed", String(onset));
      glyph.setAttribute("aria-label", `点 ${id + 1}${onset ? "、発端" : active.has(id) ? "、点灯" : "、消灯"}`);
    }
    for (const { line, a, b } of lines) line.classList.toggle("is-conducting", active.has(a) && active.has(b));

    root.dataset.phase = phase;
    root.dataset.round = round;
    root.dataset.active = active.size;
    root.dataset.origins = origins.size;
    root.dataset.intro = intro;
    drawBridgeReadings();
    showText(playButton, playing ? "停止" : "再生");
    playButton.setAttribute("aria-pressed", String(playing));
    stepButton.disabled = phase === "stable";
    showText(find(".cl-origin-count"), origins.size);
    showText(find(".cl-active-count"), active.size);
    showText(find(".cl-round"), round);
    showText(find(".cl-phase"), phase === "stable" ? "安定" : playing || phase !== "idle" ? "進行中" : "待機");
  }

  function inspect() {
    const list = neighbors[focused];
    const count = list.filter(id => active.has(id)).length;
    const next = active.has(focused) ? "点灯中" : !list.length ? "孤立" : count >= threshold * list.length - 1e-12 ? "閾値以上" : "閾値未満";
    const value = `点 ${String(focused + 1).padStart(2, "0")} · ${count} / ${list.length} · ${next}`;
    if (readout.textContent !== value) readout.textContent = value;
  }

  function clearSignals() {
    signalLayer.replaceChildren();
    signals = [];
  }

  function cancel() {
    clearTimeout(timer);
    cancelAnimationFrame(animation);
    playing = false;
    intro = false;
    projection = undefined;
    clearSignals();
  }

  function rewind() {
    cancel();
    active = new Set(origins);
    round = 0;
    phase = "idle";
    live.textContent = "";
    drawState();
    inspect();
  }

  function finish() {
    phase = "stable";
    playing = intro = false;
    clearSignals();
    projection = undefined;
    drawState();
    inspect();
    live.textContent = `安定。点灯は${SIZE}点中${active.size}点。`;
  }

  function drawPulseFrame() {
    const refined = refinedArt.has(art);
    for (const { a, b, track, pulse } of signals) {
      const geometry = routes.get(wireId(a, b));
      if (!geometry?.length) {
        pulse.setAttribute("visibility", "hidden");
        track.removeAttribute("d");
        continue;
      }
      const { route, length, path } = geometry;
      const t = hasBridge(a, b) ? progress : Math.min(1, progress * durationOfWave / arrivalTime);
      const along = t;
      const direction = a < b ? 1 : -1;
      const position = length * (direction > 0 ? along : 1 - along);
      const { point, angle, visible } = wirePoint(route, position);
      const arrival = phase === "judgment";
      const tip = arrival ? (direction > 0 ? length : 0) : position;
      const tail = tip - direction * Math.min(arrival ? 15 : 32, length * 0.36);
      track.setAttribute("d", refined ? wirePath(route, Math.min(tail, tip), Math.max(tail, tip)) : path);
      pulse.setAttribute("visibility", visible && t < 1 ? "visible" : "hidden");
      pulse.setAttribute("transform", `translate(${point.join(" ")}) rotate(${angle + (direction < 0 ? 180 : 0)})`);
      pulse.setAttribute("d", refined ? tracer.refined : tracer.previous);
    }
  }

  function drawSignals(start, duration) {
    progress = 0;
    durationOfWave = duration;
    const incoming = new Set(projection.newlyActive);
    for (const [a, b] of edges) {
      if (active.has(a) === active.has(b)) continue;
      const from = active.has(a) ? a : b;
      const to = from === a ? b : a;
      const candidate = incoming.has(to);
      const track = svg("path", { class: "cl-pulse-track", "data-candidate": candidate }, signalLayer);
      const pulse = svg("path", { class: "cl-pulse", "data-candidate": candidate }, signalLayer);
      signals.push({ a: from, b: to, track, pulse });
    }
    const frame = now => {
      progress = Math.min(1, Math.max(0, (now - start) / duration));
      drawPulseFrame();
      if (progress < 1) animation = requestAnimationFrame(frame);
    };
    frame(start);
  }

  function commit() {
    active = projection.next;
    round++;
    phase = "ignition";
    clearSignals();
    drawState();
    inspect();
    const next = () => {
      projection = undefined;
      if (!planStep(neighbors, active, threshold).newlyActive.length) {
        finish();
        return;
      }
      phase = "idle";
      drawState();
      if (playing) timer = setTimeout(step, reduced.matches ? 320 : timing.pause);
    };
    if (reduced.matches) next();
    else timer = setTimeout(next, timing.ignition);
  }

  function step() {
    if (phase !== "idle") return;
    clearTimeout(timer);
    projection = planStep(neighbors, active, threshold);
    if (!projection.newlyActive.length) {
      finish();
      return;
    }
    if (reduced.matches) {
      commit();
      return;
    }
    phase = "transmission";
    drawState();
    arrivalTime = refinedArt.has(art) ? timing.transmission : formerTransmission;
    const crossing = edges.some(([a, b]) => hasBridge(a, b) && isIncoming(a, b));
    const duration = arrivalTime + (crossing ? bridgeDelay : 0);
    drawSignals(performance.now(), duration);
    timer = setTimeout(() => {
      cancelAnimationFrame(animation);
      signalLayer.querySelectorAll(".cl-pulse").forEach(pulse => pulse.remove());
      phase = "judgment";
      drawPulseFrame();
      drawState();
      timer = setTimeout(commit, timing.judgment);
    }, duration);
  }

  function focusNode(id, focus = false) {
    focused = id;
    drawState();
    inspect();
    if (focus) glyphs[id].focus();
  }

  function choose(id) {
    focusNode(id);
    if (editing) {
      if (edgeStart === null) {
        edgeStart = id;
        live.textContent = `点${id + 1}を選択。導線のもう一端を選んでください。`;
        drawState();
        return;
      }
      const from = edgeStart;
      edgeStart = null;
      if (id === from) {
        drawState();
        return;
      }
      const exists = contains(edges, Math.min(from, id), Math.max(from, id));
      edges = edgeToggle(edges, from, id);
      redrawAndRewind();
      live.textContent = exists ? "導線を外しました。発端から見直せます。" : "導線をつなぎました。発端から見直せます。";
      return;
    }
    if (origins.has(id)) origins.delete(id);
    else origins.add(id);
    exampleSelect.value = "custom";
    rewind();
  }

  function redrawAndRewind() {
    neighbors = adjacency(SIZE, edges);
    bridgesButton.disabled = kind !== initialGraph;
    bridgesButton.setAttribute("aria-pressed", String(kind === initialGraph && bridgeEdges.every(([a, b]) => contains(edges, a, b))));
    drawNetwork();
    rewind();
  }

  function loadExample() {
    const replay = playing || phase === "stable";
    origins = new Set(examples[kind][exampleSelect.value] ?? []);
    rewind();
    if (replay) {
      playing = true;
      drawState();
      timer = setTimeout(step, reduced.matches ? 600 : 760);
    }
  }

  function boardPoint(event) {
    return new DOMPoint(event.clientX, event.clientY).matrixTransform(board.getScreenCTM().inverse());
  }

  function movePoint(id, x, y) {
    placed.add(id);
    points[id] = [Math.max(24, Math.min(W - 24, x)), Math.max(24, Math.min(H - 24, y))];
    drawGeometry();
  }

  listen(board, "focusin", event => {
    const glyph = event.target.closest(".cl-node");
    if (glyph && Number(glyph.dataset.node) !== focused) focusNode(Number(glyph.dataset.node));
  });
  listen(board, "pointerdown", event => {
    if (event.button !== 0 || drag) return;
    const start = boardPoint(event);
    let id;
    if (legacyArt.has(art)) {
      const glyph = event.target.closest(".cl-node");
      if (!glyph) return;
      id = Number(glyph.dataset.node);
    } else {
      const scale = Math.hypot(board.getScreenCTM().a, board.getScreenCTM().b);
      let closest = hitRadius;
      for (const [index, [x, y]] of points.entries()) {
        const distance = Math.hypot(x - start.x, y - start.y) * scale;
        if (distance < closest) {
          id = index;
          closest = distance;
        }
      }
      if (id === undefined) return;
    }
    drag = { id, pointer: event.pointerId, start, clientX: event.clientX, clientY: event.clientY, from: points[id], moved: false };
    board.setPointerCapture(event.pointerId);
    focusNode(id, event.pointerType !== "touch");
  });
  listen(board, "pointermove", event => {
    if (!drag || drag.pointer !== event.pointerId) return;
    const distance = Math.hypot(event.clientX - drag.clientX, event.clientY - drag.clientY);
    if (distance < dragDistance && !drag.moved) return;
    drag.moved = true;
    const next = boardPoint(event);
    movePoint(drag.id, drag.from[0] + next.x - drag.start.x, drag.from[1] + next.y - drag.start.y);
  });
  listen(board, "pointerup", event => {
    if (!drag || drag.pointer !== event.pointerId) return;
    if (!drag.moved) choose(drag.id);
    drag = undefined;
  });
  listen(board, "pointercancel", () => { drag = undefined; });

  const direction = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
  listen(board, "keydown", event => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      choose(focused);
      return;
    }
    const arrow = direction[event.key];
    if (!arrow) return;
    event.preventDefault();
    const [x, y] = points[focused];
    const [u, v] = arrow;
    if (event.altKey) {
      movePoint(focused, x + u * 6, y + v * 6);
      return;
    }
    let target = focused;
    let best = Infinity;
    for (const [id, [nx, ny]] of points.entries()) {
      const forward = (nx - x) * u + (ny - y) * v;
      if (forward <= 0) continue;
      const cross = (nx - x) * v - (ny - y) * u;
      const distance = forward + 2.8 * Math.abs(cross);
      if (distance < best) {
        best = distance;
        target = id;
      }
    }
    focusNode(target, true);
  });

  listen(playButton, "click", () => {
    intro = false;
    if (phase === "stable") rewind();
    playing = !playing;
    if (!playing && phase === "idle") clearTimeout(timer);
    drawState();
    if (playing) step();
  });
  listen(stepButton, "click", () => {
    playing = false;
    drawState();
    step();
  });
  listen(find(".cl-reset"), "click", () => {
    edgeStart = null;
    rewind();
  });
  listen(graphSelect, "change", () => {
    kind = graphSelect.value;
    const community = kind === initialGraph;
    exampleSelect.options[0].textContent = community ? "左上から" : "配置 1";
    exampleSelect.options[1].textContent = community ? "右下から" : "配置 2";
    points = positions(kind, art);
    placed.clear();
    edges = makeGraph(kind);
    edgeStart = null;
    exampleSelect.value = "spread";
    origins = new Set(examples[kind].spread);
    redrawAndRewind();
  });
  listen(exampleSelect, "change", loadExample);
  listen(thresholdInput, "input", () => {
    threshold = Number(thresholdInput.value) / 100;
    const percentage = `${thresholdInput.value}%`;
    thresholdInput.setAttribute("aria-valuetext", percentage);
    find(".cl-threshold-label output").textContent = percentage;
    rewind();
  });
  listen(editButton, "click", () => {
    editing = !editing;
    edgeStart = null;
    editButton.setAttribute("aria-pressed", String(editing));
    live.textContent = editing ? "導線を編集。二つの点を選んでください。" : "発端を選べます。";
    drawState();
  });
  listen(bridgesButton, "click", () => {
    const enabled = bridgesButton.getAttribute("aria-pressed") === "true";
    for (const [a, b] of bridgeEdges) {
      if (contains(edges, a, b) === enabled) edges = edgeToggle(edges, a, b);
    }
    edgeStart = null;
    redrawAndRewind();
  });

  const artwork = new MutationObserver(() => {
    const nextArt = root.dataset.artwork;
    if (nextArt === art) return;
    const next = positions(kind, nextArt);
    points = points.map((point, index) => placed.has(index) ? point : next[index]);
    art = nextArt;
    drawNetwork();
    // Preserve phase and progress while reconnecting the visual paths.
    drawState();
  });
  artwork.observe(root, { attributes: true, attributeFilter: ["data-artwork"] });
  drawNetwork();
  drawState();
  inspect();
  const firstView = new IntersectionObserver(([entry]) => {
    if (entry.intersectionRatio < .18 || document.hidden) return;
    firstView.disconnect();
    if (reduced.matches || location.pathname.endsWith("/compare/")) return;
    intro = playing = true;
    step();
  }, { threshold: .18 });
  const handOver = event => {
    if (event.type === "keydown" && event.key === "Tab") return;
    firstView.disconnect();
    if (!intro || playButton.contains(event.target) || exampleSelect.contains(event.target)) return;
    intro = playing = false;
    if (phase === "transmission" || phase === "judgment") {
      clearTimeout(timer);
      cancelAnimationFrame(animation);
      projection = undefined;
      clearSignals();
      phase = "idle";
    } else if (phase === "idle") clearTimeout(timer);
    drawState();
  };
  listen(root, "pointerdown", handOver, { capture: true });
  listen(root, "keydown", handOver, { capture: true });
  listen(root, "click", handOver, { capture: true });
  listen(root, "input", handOver, { capture: true });
  listen(root, "change", handOver, { capture: true });
  function stopForVisibility() {
    if (!playing) return;
    intro = false;
    playing = false;
    if (phase !== "stable") {
      cancel();
      phase = "idle";
    }
    drawState();
  }
  listen(document, "visibilitychange", () => { if (document.hidden) stopForVisibility(); });
  listen(reduced, "change", () => { if (reduced.matches && intro) stopForVisibility(); });
  firstView.observe(board);
  root.dataset.ready = "true";
  return {
    destroy() {
      controller.abort();
      artwork.disconnect();
      firstView.disconnect();
      cancel();
      root.replaceChildren();
      for (const name of ["ready", "phase", "round", "active", "origins", "intro"]) delete root.dataset[name];
    },
  };
}
