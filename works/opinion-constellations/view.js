import {
  collectOpinions, DEFAULT_EPSILON, initialOpinions, neighborhood, updateOpinions,
} from "./model.js";
import { partialCurve, smoothCurve } from "./media/curves.js";

const LIMIT = 120;
const SCALE_BLOCK = 12;
const WINDOW = 12;
const OPTICAL_WINDOW = 24;
const PRINT_WIDTH = 0.30;
const legacyArt = new Set(["photographic-negative", "monochrome-study"]);
const linearArt = new Set([...legacyArt, "gathering-traces"]);
const RANGE = { min: 0.02, max: 0.50 };
const geometry = { left: 38, right: 39, top: 40, bottom: 35, hit: 22, dragStart: 3 };
const motion = { reference: 170, movement: 230, interval: 125, reducedInterval: 250 };
const marker = { initialRadius: 1.4, activeRadius: 5.3, endpointRadius: 1.3, tick: 3.5 };
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const formatted = value => value.toFixed(2);

function trajectory(values, person, x, y, start = 0) {
  return values.slice(start).map((opinions, step) =>
    `${step === 0 ? "M" : "L"}${x(step + start).toFixed(2)},${y(opinions[person]).toFixed(2)}`).join("");
}

function clock(track) {
  return track.history.length - 1;
}

function canAdvance(track) {
  return !track.settled && clock(track) < LIMIT;
}

function galleryPrint(epsilon) {
  const history = [initialOpinions("uniform")];
  for (let count = 0; count < LIMIT; count++) {
    const result = updateOpinions(history.at(-1), epsilon);
    history.push(result.next);
    if (result.settled) break;
  }
  return history;
}

export async function mount(root) {
  const print = galleryPrint(PRINT_WIDTH);
  const previousPrint = galleryPrint(DEFAULT_EPSILON);
  const isOptical = () => !linearArt.has(root.dataset.artwork);
  const isLegacy = () => legacyArt.has(root.dataset.artwork);
  root.innerHTML = `
    <div class="oc-tools" data-control-strip>
      <div class="oc-transport" aria-label="時間の操作">
        <button data-oc-play data-playback-control data-control="primary" type="button" aria-pressed="false">再生／停止</button>
        <button data-oc-step data-playback-control data-control="outline" type="button">一手</button>
        <button data-oc-reset data-control="quiet" type="button">リセット</button>
      </div>
      <label class="oc-epsilon">許容幅
        <input data-oc-epsilon type="range" min="${RANGE.min}" max="${RANGE.max}" step="0.01" value="${DEFAULT_EPSILON}">
        <output data-oc-width></output>
      </label>
    </div>
    <svg class="oc-plate" tabindex="0" role="group" aria-label="意見の軌跡。左右キーで人を選び、上下キーで初期値を変更できます"
      aria-describedby="oc-key-hint" data-work-surface="意見と時刻の座標を刻む感光面">
      <g class="oc-scan" aria-hidden="true"></g>
      <rect class="oc-seed-hit" aria-hidden="true"/>
    </svg>
    <div class="oc-meter">
      <p class="oc-reading"><strong data-oc-time></strong><span data-oc-status role="status"></span></p>
      <p class="oc-reading"><span data-oc-people></span><span data-oc-groups></span></p>
    </div>
    <div class="oc-foot">
      <label>初期配置
        <select data-oc-preset><option value="uniform">一様</option><option value="polar">二極</option><option value="skew">偏り</option></select>
      </label>
      <label class="oc-compare"><input data-oc-compare type="checkbox"> 幅 0.15 と比較</label>
      <label class="oc-whole"><input data-oc-whole type="checkbox"> 全履歴</label>
      <button class="oc-print" type="button" data-oc-print aria-pressed="true">鑑賞例</button>
      <span id="oc-key-hint" class="oc-key-hint">左右キーで人を選択、上下キーで初期値を変更</span>
    </div>
  `;

  const part = name => root.querySelector(`[data-oc-${name}]`);
  const plate = root.querySelector(".oc-plate");
  const scan = root.querySelector(".oc-scan");
  const seedHit = root.querySelector(".oc-seed-hit");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  let width = 640;
  let height = 360;
  let initial = initialOpinions("uniform");
  let selected = 19;
  let epsilon = DEFAULT_EPSILON;
  let compare = false;
  let main;
  let reference;
  let playing = false;
  let pending = null;
  let frame = 0;
  let timer = 0;
  let drag = null;
  let dragFrame = 0;
  let preview = true;
  let whole = false;
  let displayPlot;
  const trackCurves = new WeakMap();
  const dismiss = () => {
    preview = false;
    part("print").setAttribute("aria-pressed", "false");
  };

  const newTrack = () => ({ history: [initial.slice()], settled: false });
  const current = track => track.history.at(-1);
  const active = () => canAdvance(main) || (compare && canAdvance(reference));
  const maxStep = () => Math.max(clock(main), compare ? clock(reference) : 0);
  const set = (key, value) => {
    const node = part(key);
    if (node.textContent !== value) node.textContent = value;
  };

  function geometryOfPlot(printing = false) {
    const legacy = isLegacy();
    const { left, right, top, bottom } = legacy ? geometry
      : { left: width < 500 ? 32 : 49, right: width < 500 ? 31 : 56, top: 25, bottom: 33 };
    const xMax = width - right;
    const yMax = height - bottom;
    const minimum = isOptical() ? OPTICAL_WINDOW : WINDOW;
    const newest = printing ? (isOptical() ? print : previousPrint).length - 1 : maxStep() + Number(Boolean(pending));
    const start = legacy || whole || printing ? 0 : Math.max(0, newest - minimum);
    const steps = printing && isOptical() ? newest + 1
      : legacy || whole ? Math.max(minimum, Math.ceil(newest / SCALE_BLOCK) * SCALE_BLOCK) : minimum;
    return {
      left, top, xMax, yMax, steps, start,
      x: step => left + (step - start) / steps * (xMax - left),
      y: value => top + (1 - value) * (yMax - top),
    };
  }

  function curveFor(track, result, epsilon) {
    const useTangents = root.dataset.artwork !== "common-ease";
    const cached = trackCurves.get(track);
    const length = track.history.length;
    if (cached?.length === length && cached.result === result && cached.useTangents === useTangents) return cached.curve;
    const samples = result ? [...track.history, result.next] : track.history;
    const settled = result ? result.settled : track.settled;
    const forecast = !settled && samples.length <= LIMIT ? updateOpinions(samples.at(-1), epsilon).next : null;
    const curve = smoothCurve(samples, forecast, useTangents);
    trackCurves.set(track, { length, result, useTangents, curve });
    return curve;
  }

  function renderPlot() {
    const legacy = isLegacy();
    const printing = !legacy && preview;
    const { left, top, xMax, yMax, steps, start, x, y } = geometryOfPlot(printing);
    const optical = isOptical();
    const history = printing ? (optical ? print : previousPrint) : main.history;
    const now = history.at(-1);
    const t = history.length - 1;
    seedHit.setAttribute("x", left - geometry.hit);
    seedHit.setAttribute("y", top - 5);
    seedHit.setAttribute("width", 2 * geometry.hit);
    seedHit.setAttribute("height", yMax - top + 10);
    const lo = y(clamp(now[selected] + epsilon, 0, 1));
    const hi = y(clamp(now[selected] - epsilon, 0, 1));
    const groups = collectOpinions(now);
    const grid = legacy ? Array.from({ length: 21 }, (_, i) => {
      const yy = y(i / 20);
      return `<path class="oc-grid ${i % 5 === 0 ? "oc-grid-major" : ""}" d="M${left},${yy}H${xMax}m-${xMax - left},0h-${marker.tick}"/>`;
    }).join("") : "";
    const timeTicks = legacy ? Array.from({ length: 7 }, (_, i) => {
      const step = i * steps / 6;
      const xx = x(step);
      return `<path class="oc-grid ${i % 2 === 0 ? "oc-grid-major" : ""}" d="M${xx},${top}V${yMax + marker.tick}"/>
        <text class="oc-axis" x="${xx}" y="${yMax + 17}" text-anchor="middle">${step}</text>`;
    }).join("") : [start, start + steps].map(step =>
      `<text class="oc-axis" x="${x(step)}" y="${yMax + 17}" text-anchor="middle">${step}</text>`).join("");
    const labels = (legacy ? [0, 0.25, 0.50, 0.75, 1] : [0, 1]).map(v =>
      `<text class="oc-axis" x="${left - 7}" y="${y(v) + 3}" text-anchor="end">${v.toFixed(2)}</text>`).join("");
    const ongoing = !printing && pending?.phase === "movement";
    const progress = pending?.progress ?? 0;
    const mainCurve = optical ? printing
      ? smoothCurve(history, null, root.dataset.artwork !== "common-ease")
      : curveFor(main, pending?.main, epsilon) : null;
    const referenceCurve = optical && compare && !printing
      ? curveFor(reference, pending?.reference, DEFAULT_EPSILON) : null;
    const svgPoint = (time, value) => `${x(time).toFixed(3)},${y(value).toFixed(3)}`;
    function curveSegment(curve, t, person, fraction = 1) {
      const [, b, c, d] = partialCurve(curve(t, person), fraction);
      return `C${svgPoint(t + fraction / 3, b)} ${svgPoint(t + 2 * fraction / 3, c)} ${svgPoint(t + fraction, d)}`;
    }
    function trace(samples, curve, result, person) {
      const end = samples.length - 1;
      if (end < start) return "";
      const moving = ongoing && result;
      if (!curve) {
        const a = samples[end][person];
        return trajectory(samples, person, x, y, start) + (moving
          ? `L${svgPoint(end + progress, a + (result.next[person] - a) * progress)}` : "");
      }
      let path = `M${svgPoint(start, samples[start][person])}`;
      for (let t = start; t < end; t++) path += curveSegment(curve, t, person);
      if (moving) path += curveSegment(curve, end, person, progress);
      return path;
    }
    const compareLines = compare && !printing ? initial.map((_, index) =>
      `<path class="oc-other" d="${trace(reference.history, referenceCurve, pending?.reference, index)}"/>`).join("") : "";
    const paths = initial.map((_, index) =>
      `<path class="oc-trace" d="${trace(history, mainCurve, pending?.main, index)}"/>`).join("");
    displayPlot = { history, curve: mainCurve, moving: ongoing && pending.main, progress };
    const bandX = x(t);
    const bandWidth = Math.min(11, xMax - bandX);
    const band = `<rect class="oc-band" x="${bandX - 4}" y="${lo}" width="${bandWidth + 4}" height="${hi - lo}"/>
      <path class="oc-neighbor-rule" d="M${bandX - 4},${lo}h${bandWidth + 4}m0,${hi - lo}h-${bandWidth + 4}"/>`;
    const seedPoints = (printing ? history[0] : initial).map((value, index) =>
      `<circle class="${index === selected ? "oc-seed oc-seed-selected" : "oc-seed"}" cx="${left}" cy="${y(value)}" r="${index === selected ? marker.activeRadius : marker.initialRadius}"/>`).join("");
    const reading = neighborhood(now, selected, epsilon);
    const visibleCluster = collectOpinions(reading.map(person => now[person]));
    const neighbors = visibleCluster.map(({ value }) =>
      `<path class="oc-neighbor" d="M${bandX + 2},${y(value)}h4"/>`).join("");
    const advancing = ongoing && pending.main;
    const activeX = x(t + (advancing ? progress : 0));
    const activeY = y(!advancing ? now[selected] : mainCurve
      ? partialCurve(mainCurve(t, selected), progress)[3]
      : now[selected] + (pending.main.next[selected] - now[selected]) * progress);
    const averageMark = pending?.main ? (() => {
      const nextX = x(t + 1);
      const nextY = y(pending.main.next[selected]);
      return `<path class="oc-average" d="M${nextX - 3},${nextY}h6m-3,-3v6"/>`;
    })() : "";
    const selectedTrace = trace(history, mainCurve, pending?.main, selected);
    const activeMarker = optical
      ? main.settled ? "" : `<circle class="oc-selected-end" cx="${activeX.toFixed(3)}" cy="${activeY.toFixed(3)}" r="2"/>`
      : `<path class="oc-selected-end" d="M${activeX},${activeY - 4}l4,4l-4,4l-4,-4z"/>`;
    const compareKey = compare ? `<path class="oc-other oc-legend-line" d="M${xMax - 82},22h12"/><text class="oc-axis" x="${xMax - 65}" y="25">幅 0.15</text>` : "";

    let lastLabel = -Infinity;
    const endpoints = (t >= start ? groups : []).slice().reverse().map(({ value, count }) => {
      const yy = y(value);
      const label = t > 0 && count > 1 && yy - lastLabel > 11;
      if (label) lastLabel = yy;
      const endpoint = optical ? "" : `<circle class="oc-end" cx="${bandX}" cy="${yy}" r="${marker.endpointRadius}"/>`;
      return label ? `${endpoint}<text class="oc-cluster" x="${bandX + 7}" y="${yy + 3}">${count}人</text>` : endpoint;
    }).join("");

    scan.innerHTML = `
      <rect class="oc-paper" width="${width}" height="${height}"/>
      ${legacy ? `<path class="oc-rule" d="M${left},29H${xMax} M${left},${yMax}H${xMax} M${left},${top}V${yMax}"/>
        <text class="oc-axis" x="${left}" y="21">意見</text>` : ""}
      <text class="oc-axis" x="${xMax}" y="${height - 7}" text-anchor="end">${printing ? `鑑賞例 · 幅 ${formatted(optical ? PRINT_WIDTH : DEFAULT_EPSILON)}` : "時刻（手）"}</text>
      ${grid}${timeTicks}${labels}${!printing ? compareKey : ""}
      <g class="oc-band-layer">${!printing && t >= start ? band : ""}</g>
      <g class="oc-compare-layer">${compareLines}</g>
      <g class="oc-trajectory-layer">${paths}</g>
      <g class="oc-endpoints">${endpoints}</g>
      <g class="oc-reader">${!printing && t >= start ? `${neighbors}${averageMark}${legacy ? `<path class="oc-selected-keyline" d="${selectedTrace}"/>` : ""}
        <path class="oc-selected-path" d="${selectedTrace}"/>
        ${activeMarker}` : ""}
      </g>
      <g class="oc-seed-points">${seedPoints}</g>
    `;
  }

  function renderReadout() {
    const t = clock(main);
    const now = current(main);
    const members = neighborhood(now, selected, epsilon);
    const groups = collectOpinions(now);
    const biggest = Math.max(...groups.map(group => group.count));
    set("time", `${t} 手`);
    const state = main.settled ? "近似停止" : t >= LIMIT ? "未収束" : playing ? "再生中" : t === 0 ? "初期状態" : "停止中";
    set("status", state);
    set("people", `選択 ${String(selected + 1).padStart(2, "0")}　参照 ${members.length}人`);
    set("groups", `集積 ${groups.length}群　最大 ${biggest}人`);
    set("width", formatted(epsilon));
    root.dataset.step = t;
    root.dataset.preview = String(preview && !isLegacy());
    root.dataset.state = state;
    root.dataset.initialOpinion = initial[selected].toFixed(3);
    root.dataset.selected = selected;
    root.dataset.baselineStep = clock(reference);
    root.dataset.phase = pending?.phase ?? "still";
    const play = part("play");
    play.setAttribute("aria-pressed", String(playing));
    play.setAttribute("aria-disabled", String(!active() && !pending));
    part("step").setAttribute("aria-disabled", String(playing || Boolean(pending) || !active()));
  }

  function render() {
    renderPlot();
    renderReadout();
  }

  function stopClock() {
    playing = false;
    clearTimeout(timer);
    cancelAnimationFrame(frame);
  }

  function resetTracks() {
    stopClock();
    pending = null;
    main = newTrack();
    reference = newTrack();
    render();
  }

  function finishStep() {
    if (!pending) return;
    for (const [track, result] of [[main, pending.main], [reference, pending.reference]]) {
      if (!result) continue;
      track.history.push(result.next);
      track.settled = result.settled;
    }
    pending = null;
    if (!active()) playing = false;
    render();
    if (playing) timer = setTimeout(step, reduce.matches ? motion.reducedInterval : motion.interval);
  }

  function step() {
    if (pending || !active()) return;
    dismiss();
    pending = {
      main: canAdvance(main) ? updateOpinions(current(main), epsilon) : null,
      reference: compare && canAdvance(reference) ? updateOpinions(current(reference), DEFAULT_EPSILON) : null,
      phase: "reference", progress: 0,
    };
    if (reduce.matches) {
      finishStep();
      return;
    }
    render();
    const begin = performance.now();
    function advance(now) {
      const elapsed = now - begin;
      if (elapsed >= motion.reference + motion.movement) {
        finishStep();
        return;
      }
      if (elapsed >= motion.reference) {
        pending.phase = "movement";
        pending.progress = (elapsed - motion.reference) / motion.movement;
        root.dataset.phase = "movement";
        renderPlot();
      }
      frame = requestAnimationFrame(advance);
    }
    frame = requestAnimationFrame(advance);
  }

  function changeOpinion(value) {
    dismiss();
    initial[selected] = clamp(value, 0, 1);
    resetTracks();
  }

  function toPlate(event) {
    const box = plate.getBoundingClientRect();
    return { x: (event.clientX - box.left) * width / box.width, y: (event.clientY - box.top) * height / box.height };
  }

  function nearest(opinions, value) {
    if (Math.abs(opinions[selected] - value) < 0.001) return selected;
    return opinions.reduce((best, opinion, i) =>
      Math.abs(opinion - value) < Math.abs(opinions[best] - value) ? i : best, 0);
  }

  function opinionAt(yy) {
    const { top, yMax } = geometryOfPlot();
    return clamp(1 - (yy - top) / (yMax - top), 0, 1);
  }

  plate.addEventListener("pointerdown", event => {
    if (!event.isPrimary || event.button !== 0) return;
    const view = geometryOfPlot(!isLegacy() && preview);
    const point = toPlate(event);
    if (point.y < view.top - 5 || point.y > view.yMax + 5) return;
    const value = opinionAt(point.y);
    if (Math.abs(point.x - view.left) <= geometry.hit) {
      selected = nearest(initial, value);
      drag = { id: event.pointerId, start: point.y, moved: false, value: null };
      plate.setPointerCapture(event.pointerId);
    } else if (point.x > view.left && point.x <= view.xMax) {
      const { history, curve, moving, progress } = displayPlot;
      const last = history.length - 1;
      const time = clamp(view.start + (point.x - view.left) / (view.xMax - view.left) * view.steps,
        0, last + (moving ? progress : 0));
      const t = Math.floor(time), fraction = time - t;
      const positions = curve && fraction > 0
        ? history[t].map((_, person) => partialCurve(curve(t, person), fraction)[3])
        : history[Math.min(last, Math.round(time))];
      selected = nearest(positions, value);
    } else return;
    dismiss();
    plate.focus({ preventScroll: true });
    render();
  });

  plate.addEventListener("pointermove", event => {
    if (!drag || drag.id !== event.pointerId) return;
    const point = toPlate(event);
    if (!drag.moved && Math.abs(point.y - drag.start) < geometry.dragStart) return;
    drag.moved = true;
    drag.value = opinionAt(point.y);
    if (!dragFrame) dragFrame = requestAnimationFrame(() => {
      dragFrame = 0;
      if (drag) changeOpinion(drag.value);
    });
  });

  function stopDragging(event) {
    if (!drag || event.pointerId !== drag.id) return;
    cancelAnimationFrame(dragFrame);
    dragFrame = 0;
    if (drag.moved) changeOpinion(drag.value);
    drag = null;
  }
  plate.addEventListener("pointerup", stopDragging);
  plate.addEventListener("pointercancel", stopDragging);
  plate.addEventListener("lostpointercapture", stopDragging);

  plate.addEventListener("keydown", event => {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      dismiss();
      selected = (selected + (event.key === "ArrowLeft" ? initial.length - 1 : 1)) % initial.length;
      render();
    } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      changeOpinion(initial[selected] + (event.key === "ArrowUp" ? .01 : -.01));
    } else return;
    event.preventDefault();
  });

  part("play").addEventListener("click", () => {
    if (playing) {
      stopClock();
      finishStep();
      renderReadout();
    } else if (active()) {
      playing = true;
      step();
    }
  });
  part("step").addEventListener("click", () => {
    if (!playing) step();
  });
  part("reset").addEventListener("click", () => {
    dismiss();
    initial = initialOpinions(part("preset").value);
    selected = 19;
    resetTracks();
  });
  part("epsilon").addEventListener("input", event => {
    dismiss();
    epsilon = Number(event.target.value);
    resetTracks();
  });
  part("preset").addEventListener("change", event => {
    dismiss();
    initial = initialOpinions(event.target.value);
    resetTracks();
  });
  part("compare").addEventListener("change", event => {
    dismiss();
    compare = event.target.checked;
    resetTracks();
  });
  reduce.addEventListener("change", () => {
    if (reduce.matches && pending) {
      cancelAnimationFrame(frame);
      finishStep();
    }
  });

  part("whole").addEventListener("change", event => {
    dismiss();
    whole = event.target.checked;
    render();
  });
  part("print").addEventListener("click", () => {
    if (playing || pending) return;
    preview = !preview;
    part("print").setAttribute("aria-pressed", String(preview));
    render();
  });
  new MutationObserver(render).observe(root, { attributes: true, attributeFilter: ["data-artwork"] });
  new ResizeObserver(([entry]) => {
    width = entry.contentRect.width;
    height = entry.contentRect.height;
    plate.setAttribute("viewBox", `0 0 ${width} ${height}`);
    renderPlot();
  }).observe(plate);
  resetTracks();
  root.dataset.ready = "true";
}
