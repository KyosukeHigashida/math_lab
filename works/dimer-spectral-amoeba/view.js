import { analyzePoint, heightBoundaries, logPlotLimit, weightPresets } from "./model.js";

const chartStart = 16;
const chartEnd = 304;
const chartSide = chartEnd - chartStart;
const chartCenter = (chartStart + chartEnd) / 2;
const plotScale = chartSide / (2 * logPlotLimit);
const chainOrigin = [146, 203];
const chainScale = 127;
const duration = 360;
const trace = coordinates => coordinates.map(point => point.map(value => value.toFixed(2)).join(",")).join(" ");
const clamp = value => Math.max(-logPlotLimit, Math.min(logPlotLimit, value));
const chartPoint = ([x, y]) => [chartCenter + x * plotScale, chartCenter - y * plotScale];
const inversePoint = (x, y) => [clamp((x - chartCenter) / plotScale), clamp((chartCenter - y) / plotScale)];
const chainPoint = ([x, y]) => [chainOrigin[0] + x * chainScale, chainOrigin[1] - y * chainScale];
const regionNames = { liquid: "液体相", boundary: "相の境界", frozen: "凍結相" };
const termLabels = ["定数の項", "横の項", "縦の項"];
const weightLabels = ["等重み", "横を重く", "縦を重く"];

function contour(weights) {
  const subdivisions = 128;
  const samples = Array.from({ length: subdivisions + 1 }, (_, i) => {
    const x = 2 * logPlotLimit * i / subdivisions - logPlotLimit;
    return { x, y: heightBoundaries(x, weights) };
  });
  return [0, 1, 2].map(region => {
    const baseline = region === 2 ? chartStart : chartEnd;
    const points = samples.map(({ x, y }) => chartPoint([x, clamp(y[region])]));
    return [trace([[chartStart, baseline], ...points, [chartEnd, baseline]]), trace(points)];
  });
}

function arrowPolygon(start, end, radians) {
  const tip = end;
  const length = Math.hypot(start[0] - tip[0], start[1] - tip[1]);
  const arrowLength = Math.min(9, length * .48);
  const arrowHalfWidth = Math.min(4.4, arrowLength * .49);
  const dx = Math.cos(radians), dy = -Math.sin(radians);
  return trace([
    tip,
    [tip[0] - arrowLength * dx + arrowHalfWidth * dy, tip[1] - arrowLength * dy - arrowHalfWidth * dx],
    [tip[0] - arrowLength * dx - arrowHalfWidth * dy, tip[1] - arrowLength * dy + arrowHalfWidth * dx],
  ]);
}

export async function mount(root, { math = window.SiteMath } = {}) {
  await math?.ready;
  root.innerHTML = `
    <div class="dsa-studio" data-palette="mineral">
      <div class="dsa-pair">
        <figure>
          <figcaption>対数平面</figcaption>
          <svg class="dsa-plot" viewBox="0 0 320 320">
            <g data-work-surface="局所相を塗り分けた対数座標面">
              <rect class="dsa-liquid" x="${chartStart}" y="${chartStart}" width="${chartSide}" height="${chartSide}"></rect>
              ${termLabels.map((name, i) => `<polygon class="dsa-region dsa-term-${i}" data-region-shape="${i}"></polygon>`).join("")}
              ${termLabels.map((name, i) => `<polyline class="dsa-contour" data-contour="${i}"></polyline>`).join("")}
              <path class="dsa-axes" d="M16 160H304 M160 16V304"></path>
            </g>
            <rect class="dsa-plot-hit" x="${chartStart}" y="${chartStart}" width="${chartSide}" height="${chartSide}" tabindex="0"
              role="group" aria-label="対数平面の点。矢印キーで移動、Homeキーで原点へ"
              aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight Home"></rect>
            <circle class="dsa-probe" r="8"></circle>
          </svg>
          <div class="dsa-readout">
            <span class="dsa-phase-key" aria-hidden="true"></span>
            <output aria-live="off" data-region-name></output>
          </div>
        </figure>
        <figure>
          <figcaption>三本の辺</figcaption>
          <svg class="dsa-chain" viewBox="0 0 320 320" role="img" aria-label="選んだ点で三つの項を続けて並べた図。閉じない場合は破線がすき間を示す">
            <path class="dsa-reference" d="M18 203H302 M146 70V250"></path>
            <polygon class="dsa-triangle"></polygon>
            ${termLabels.map((name, i) => `<g class="dsa-term-${i}" data-side="${i}">
              <line class="dsa-vector"></line><polygon class="dsa-head"></polygon>
            </g>`).join("")}
            <path class="dsa-projections"></path>
            <path class="dsa-residual"></path>
            <circle class="dsa-origin" cx="${chainOrigin[0]}" cy="${chainOrigin[1]}" r="3"></circle>
          </svg>
          <div class="dsa-readout">
            <span>すき間</span>
            <output aria-live="off" data-gap></output>
          </div>
        </figure>
      </div>
      <div class="dsa-tools" data-control-strip>
        <div class="dsa-weight-row" role="group" aria-label="三方向の重み">
          ${weightPresets.map(({ id }, i) => `<button type="button" data-weight="${id}" data-control="quiet" aria-pressed="${i === 0}">${weightLabels[i]}</button>`).join("")}
        </div>
        <button type="button" data-control="quiet" data-reset>戻す</button>
        <label class="dsa-palette">配色
          <select aria-label="配色"><option value="mineral">Mineral</option><option value="obsidian">Obsidian</option><option value="botanical">Botanical</option></select>
        </label>
      </div>
      <div class="dsa-tile-key">
        ${termLabels.map((name, i) => `<span><i class="dsa-term-${i}"></i>${name}</span>`).join("")}
      </div>
      <p class="dsa-sr" aria-live="polite"></p>
    </div>`;

  const get = selector => root.querySelector(selector);
  const studio = get(".dsa-studio");
  const chart = get(".dsa-plot");
  const hit = get(".dsa-plot-hit");
  const probe = get(".dsa-probe");
  const colorFields = [...root.querySelectorAll("[data-region-shape]")];
  const isolines = [...root.querySelectorAll("[data-contour]")];
  const triangle = get(".dsa-triangle");
  const sides = [...root.querySelectorAll("[data-side]")].map(group => ({
    group, line: group.querySelector("line"), arrow: group.querySelector("polygon"),
  }));
  const residual = get(".dsa-residual");
  const projections = get(".dsa-projections");
  const phaseText = get("[data-region-name]");
  const gapText = get("[data-gap]");
  const palette = get("select");
  const buttons = [...root.querySelectorAll("[data-weight]")];
  const status = get(".dsa-sr");
  const listeners = new AbortController();
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let selection = [0, 0];
  let weights = [...weightPresets[0].logs];
  let dragging = null;
  let dragFrame = 0;
  let pendingPointer = null;
  let weightFrame = 0;
  let analysis;

  function drawRegion() {
    contour(weights).forEach(([polygon, line], i) => {
      colorFields[i].setAttribute("points", polygon);
      isolines[i].setAttribute("points", line);
    });
    root.dataset.weights = weights.map(value => value.toFixed(5)).join(",");
  }

  function drawProbe() {
    const [x, y] = chartPoint(selection);
    probe.setAttribute("cx", x);
    probe.setAttribute("cy", y);
    const state = analyzePoint(selection, weights);
    analysis = state;
    const points = state.vertices.map(chainPoint);
    triangle.setAttribute("points", trace(points.slice(0, 3)));
    const separation = Math.min(1, state.residual / .08);
    for (let i = 0; i < sides.length; i++) {
      const [start, end] = points.slice(i, i + 2);
      const { group, line, arrow } = sides[i];
      line.setAttribute("x1", start[0]);
      line.setAttribute("y1", start[1]);
      line.setAttribute("x2", end[0]);
      line.setAttribute("y2", end[1]);
      // A frozen phase is collinear. Offset its presentation by a few pixels
      // so that all three overlapping segments can still be distinguished.
      group.setAttribute("transform", `translate(0 ${[0, 7, -7][i] * separation})`);
      arrow.setAttribute("points", arrowPolygon(start, end, state.angles[i]));
    }
    const end = points.at(-1);
    const guide = chainOrigin[1] + 18;
    if (state.region === "frozen") {
      projections.setAttribute("d", `M${trace([chainOrigin])} V${guide + 3} M${end[0]} ${end[1] - 7 * separation} V${guide + 3}`);
      residual.setAttribute("d", `M${chainOrigin[0]} ${guide} H${end[0]}`);
    } else {
      projections.setAttribute("d", "");
      residual.setAttribute("d", "");
    }
    studio.dataset.phase = state.region;
    studio.dataset.dominant = state.dominant;
    root.dataset.point = selection.map(value => value.toFixed(5)).join(",");
    root.dataset.region = state.region;
    root.dataset.gap = state.residual.toFixed(7);
    const phase = regionNames[state.region];
    if (phaseText.textContent !== phase) phaseText.textContent = phase;
    const gap = state.residual.toFixed(3);
    if (gapText.textContent !== gap) gapText.textContent = gap;
  }

  const listen = (element, name, action) => element.addEventListener(name, action, { signal: listeners.signal });
  const chartSelection = event => {
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(chart.getScreenCTM().inverse());
    return inversePoint(point.x, point.y);
  };
  const announce = () => {
    status.textContent = `${regionNames[analysis.region]}。最短のすき間は${analysis.residual.toFixed(3)}。`;
  };

  function setWeight(id, animate = true) {
    if (weightFrame) cancelAnimationFrame(weightFrame);
    weightFrame = 0;
    const next = weightPresets.find(preset => preset.id === id).logs;
    buttons.forEach(button => button.setAttribute("aria-pressed", String(button.dataset.weight === id)));
    root.dataset.weight = id;
    if (!animate || motion.matches || weights.every((weight, i) => Math.abs(weight - next[i]) < 1e-10)) {
      weights = [...next];
      root.dataset.moving = "false";
      drawRegion();
      drawProbe();
      announce();
      return;
    }

    const start = [...weights];
    let started;
    root.dataset.moving = "true";
    function step(now) {
      started ??= now;
      const t = Math.min(1, (now - started) / duration);
      const easing = t * t * (3 - 2 * t);
      weights = start.map((weight, i) => weight + (next[i] - weight) * easing);
      drawRegion();
      drawProbe();
      if (t < 1) weightFrame = requestAnimationFrame(step);
      else {
        weightFrame = 0;
        root.dataset.moving = "false";
        announce();
      }
    }
    weightFrame = requestAnimationFrame(step);
  }

  function stopDrag() {
    if (dragFrame) cancelAnimationFrame(dragFrame);
    dragFrame = 0;
    const pointer = dragging;
    dragging = null;
    pendingPointer = null;
    if (pointer !== null && hit.hasPointerCapture(pointer)) hit.releasePointerCapture(pointer);
  }

  function endDrag(event) {
    if (dragging !== event.pointerId) return;
    if (event.type === "pointerup") {
      selection = chartSelection(event);
      drawProbe();
    }
    stopDrag();
    announce();
  }

  listen(hit, "pointerdown", event => {
    if (event.button !== 0 || dragging !== null) return;
    dragging = event.pointerId;
    hit.setPointerCapture(dragging);
    selection = chartSelection(event);
    drawProbe();
  });
  listen(hit, "pointermove", event => {
    if (dragging !== event.pointerId) return;
    pendingPointer = chartSelection(event);
    if (!dragFrame) dragFrame = requestAnimationFrame(() => {
      selection = pendingPointer;
      drawProbe();
      dragFrame = 0;
    });
  });
  for (const event of ["pointerup", "pointercancel", "lostpointercapture"]) listen(hit, event, endDrag);

  listen(hit, "keydown", event => {
    const delta = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[event.key];
    if (event.key !== "Home" && !delta) return;
    event.preventDefault();
    const step = event.shiftKey ? .48 : .12;
    selection = event.key === "Home" ? [0, 0] : selection.map((value, i) => clamp(value + delta[i] * step));
    drawProbe();
    if (!event.repeat) announce();
  });

  buttons.forEach(button => listen(button, "click", () => setWeight(button.dataset.weight)));
  listen(palette, "change", () => { studio.dataset.palette = palette.value; });
  listen(get("[data-reset]"), "click", () => {
    stopDrag();
    selection = [0, 0];
    setWeight("equal", false);
  });
  listen(motion, "change", () => {
    if (motion.matches && weightFrame) setWeight(root.dataset.weight, false);
  });

  setWeight("equal", false);
  root.dataset.ready = "true";
  return {
    destroy() {
      listeners.abort();
      stopDrag();
      if (weightFrame) cancelAnimationFrame(weightFrame);
      root.replaceChildren();
    },
  };
}
