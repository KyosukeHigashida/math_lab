import {
  advance, composition, DEFAULT_THRESHOLD, EMPTY, EXAMPLE_SEED, HORIZONTAL, initialTown,
  measure, moveResident, neighbors, SIZE, stopReason, VERTICAL,
} from "./model.js";

const CELL = 24;
const BOARD = SIZE * CELL;
const EDGE = 28;
const SLIT_EDGE = 26;
const legacyArt = new Set(["chromatic-tension", "pearl-study"]);
const HIT_DISTANCE = 5;
const TRANSIT_MS = 260;
const INTRO_MOVES = 3;
const ORIGIN_LOOK_MS = 540;
const DESTINATION_LOOK_MS = 620;
const GUIDED_TRANSIT_MS = 480;
const QUICK_TRANSIT_MS = 55;
const position = index => [index % SIZE * CELL + CELL / 2, Math.floor(index / SIZE) * CELL + CELL / 2];
const box = (x, y, inset = 0) => `M${x - CELL / 2 + inset} ${y - CELL / 2 + inset}h${CELL - 2 * inset}v${CELL - 2 * inset}h-${CELL - 2 * inset}Z`;
const mark = (group, x, y) => group === VERTICAL
  ? `M${x - 3} ${y - 8}h6v16h-6Z`
  : `M${x - 8} ${y - 2}h16v4h-16ZM${x - 8} ${y + 5}h16v1h-16Z`;
// Widths, height and split are SVG units. Cell centers and hit areas never change.
const frontages = {
  "lit-facade": { narrow: 5.6, wide: 9.6, height: 18, split: 3.2 },
  "thread-facade": { narrow: 4, wide: 8, height: 15, split: 3 },
  "louver-facade": { narrow: 9, wide: 15, height: 20, split: 3.8 },
  "color-field-facade": { narrow: 13.6, wide: 19.8, height: 22, split: 4 },
};
function slit(frontage, group, x, y) {
  const { narrow, wide, height, split } = frontage;
  const top = y - height / 2;
  const bar = (left, upper, width, length) => `M${left} ${upper}h${width}v${length}h-${width}Z`;
  if (group === VERTICAL) return bar(x - narrow / 2, top, narrow, height);
  const left = x - wide / 2;
  const segment = (height - split) / 2;
  return bar(left, top, wide, segment) + bar(left, y + split / 2, wide, segment);
}
const localGroup = (group, legacy) => group === VERTICAL ? (legacy ? "縦の窓" : "細い光")
  : (legacy ? "横の窓" : "切れ目のある光");
const perc = value => value === null ? "—" : `${(100 * value).toFixed(1)}%`;
const cellName = index => `${Math.floor(index / SIZE) + 1}行・${index % SIZE + 1}列`;
const states = { ready: "停止中", satisfied: "全員が満足", blocked: "移動先が見つからない" };

const streets = Array.from({ length: SIZE + 1 }, (_, index) => {
  const coord = index * CELL;
  return `M${coord} 0v${BOARD}M0 ${coord}h${BOARD}`;
}).join("");
const ribs = Array.from({ length: SIZE / 4 + 1 }, (_, index) => {
  const coord = index * CELL * 4;
  return `M${coord} -7v${BOARD + 14}M-7 ${coord}h${BOARD + 14}`;
}).join("");

export async function mount(root) {
  const isLegacy = () => legacyArt.has(root.dataset.artwork);
  const frontage = () => frontages[root.dataset.artwork] ?? frontages["color-field-facade"];
  root.innerHTML = `
    <div class="eb-installation">
      <div class="eb-map" tabindex="0" role="group" aria-label="24行24列の街。矢印キーで場所を選び、Enterで住民を選択または空き地へ移す。" aria-describedby="eb-map-note">
        <svg viewBox="-${EDGE} -${EDGE} ${BOARD + 2 * EDGE} ${BOARD + 2 * EDGE}" aria-hidden="true">
          <rect class="eb-plate" x="0" y="0" width="${BOARD}" height="${BOARD}" data-work-surface="24×24の住民の灯りと消灯部分を識別するファサード面"/>
          <path class="eb-ribs" d="${ribs}"/>
          <path class="eb-streets" d="${streets}"/>
          <path class="eb-vacancies"/>
          <g class="eb-city-now">
            <path class="eb-vertical"/><path class="eb-horizontal"/>
            <path class="eb-slit-narrow"/><path class="eb-slit-split"/>
          </g>
          <g class="eb-city-initial">
            <path class="eb-vertical"/><path class="eb-horizontal"/>
            <path class="eb-slit-narrow"/><path class="eb-slit-split"/>
          </g>
          <path class="eb-unsatisfied"/>
          <path class="eb-trace"/>
          <path class="eb-cursor"/>
          <path class="eb-transit"/><path class="eb-transit-slit"/>
          <g class="eb-neighbor-lights">
            <path class="eb-other-narrow"/><path class="eb-other-split"/>
            <path class="eb-same-narrow"/><path class="eb-same-split"/>
          </g>
          <path class="eb-proposed"/>
          <text class="eb-judgment"></text>
        </svg>
      </div>
      <section class="eb-observation" aria-label="街の観測">
        <div class="eb-observation-head">
          <p class="eb-kicker">街区断面</p>
          <p class="eb-grid-caption">24 × 24<span>空き地 約15%</span></p>
        </div>
        <dl class="eb-readings">
          <div><dt>同じ印の割合</dt><dd class="eb-same"></dd></div>
          <div><dt>満足率</dt><dd class="eb-satisfaction"></dd></div>
          <div><dt>移動回数</dt><dd class="eb-moves"></dd></div>
        </dl>
        <p class="eb-scale-title">同じ印の隣人の割合（平均）</p>
        <div class="eb-scale" aria-hidden="true">
          <span class="eb-scale-initial"></span><span class="eb-scale-now"></span>
        </div>
        <div class="eb-scale-key"><span>◇ 初期</span><span>◆ 現在</span></div>
        <div class="eb-selection-readout" aria-label="選択した場所">
          <span class="eb-address">—</span><span class="eb-proportion">—</span>
        </div>
        <p class="eb-state" aria-live="polite"></p>
      </section>
      <div class="eb-toolbar">
        <div class="eb-time" role="group" aria-label="時間操作">
          <button type="button" class="eb-play" aria-pressed="false" aria-label="再生・停止"><span class="eb-play-icon" aria-hidden="true">▶</span> 再生・停止</button>
          <button type="button" class="eb-step">一手</button>
          <button type="button" class="eb-reset">初期配置へ</button>
          <button type="button" class="eb-compare" aria-pressed="false">初期を見る</button>
        </div>
        <label class="eb-threshold">満足の閾値 <span class="eb-threshold-value" aria-hidden="true">40%</span><input class="eb-threshold-range" type="range" min="0" max="100" value="40" aria-valuetext="40%"></label>
        <label class="eb-layout-label">初期配置 <select class="eb-layout"><option value="mixed">混在</option><option value="divided">左右に分離</option></select></label>
      </div>
      <div id="eb-map-note" class="eb-key">
        <span class="eb-old-key"><i class="eb-vertical-key"></i>縦の窓</span><span class="eb-old-key"><i class="eb-horizontal-key"></i>横の窓</span>
        <span class="eb-new-key"><i class="eb-slit-key"></i>細い光</span><span class="eb-new-key"><i class="eb-split-key"></i>切れ目のある光</span>
        <span><i class="eb-empty-key"></i>空き地</span>
        <button type="button" class="eb-numbers" aria-pressed="false">数値</button>
        <label class="eb-new-key"><input type="checkbox" class="eb-show-unhappy"> 不満足を表示</label>
        <span class="eb-old-key"><i class="eb-unsatisfied-key"></i>不満足</span>
      </div>
    </div>`;

  const get = selector => root.querySelector(selector);
  const map = get(".eb-map");
  const svg = get("svg");
  const query = name => get(`.eb-${name}`);
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const events = new AbortController();
  const listen = (target, type, listener, options) => target.addEventListener(type, listener, { ...options, signal: events.signal });
  const drawPath = (name, path) => query(name).setAttribute("d", path);
  const updateText = (name, value) => {
    const node = query(name);
    if (node.textContent !== value) node.textContent = value;
  };

  let town = initialTown();
  let initialBoard = town.board;
  let initialMetrics = measure(initialBoard, DEFAULT_THRESHOLD);
  let threshold = DEFAULT_THRESHOLD;
  let metrics = measure(town.board, threshold);
  let reason = stopReason(town.board, threshold, metrics);
  let playing = false;
  let intro = false;
  let comparing = false;
  let selected = -1;
  let cursor = SIZE * 11 + 12;
  let showCursor = false;
  let transition = null;
  let movingLight = null;
  let press = null;
  let frame = 0;
  let timer = 0;

  function readTown() {
    metrics = measure(town.board, threshold);
    reason = stopReason(town.board, threshold, metrics);
    if (reason !== "ready") {
      intro = false;
      stop();
    }
  }

  function drawTown(board, layer, hidden = -1) {
    const form = frontage();
    let vertical = "", horizontal = "", narrow = "", split = "";
    for (let index = 0; index < board.length; index++) {
      if (index === hidden || board[index] === EMPTY) continue;
      const [x, y] = position(index);
      if (board[index] === VERTICAL) {
        vertical += mark(VERTICAL, x, y);
        narrow += slit(form, VERTICAL, x, y);
      } else {
        horizontal += mark(HORIZONTAL, x, y);
        split += slit(form, HORIZONTAL, x, y);
      }
    }
    for (const [selector, path] of [["vertical", vertical], ["horizontal", horizontal],
      ["slit-narrow", narrow], ["slit-split", split]]) {
      layer.querySelector(`.eb-${selector}`).setAttribute("d", path);
    }
  }

  function drawBoard(board, measured, hidden = -1) {
    drawTown(board, query("city-now"), hidden);
    drawPath("vacancies", measured.vacancies.map(index => box(...position(index), 7)).join(""));
    drawPath("unsatisfied", measured.unhappy.filter(index => index !== hidden).map(index => {
      const [x, y] = position(index);
      return `M${x - 6} ${y - 8}l-3 3`;
    }).join(""));
  }

  const lightPaths = ["other-narrow", "other-split", "same-narrow", "same-split"];
  function clearReading() {
    map.dataset.reading = "false";
    for (const path of lightPaths) drawPath(path, "");
    drawPath("proposed", "");
    updateText("judgment", "");
  }

  function drawReading(at, from, group, before) {
    const removed = before ? -1 : from;
    const { occupied, same, ratio } = composition(town.board, at, group, removed);
    const [x, y] = position(at);
    map.dataset.reading = "true";
    const paths = Object.fromEntries(lightPaths.map(name => [name, ""]));
    for (const index of [...neighbors[at], ...(before ? [at] : [])]) {
      const resident = town.board[index];
      if (index === removed || resident === EMPTY) continue;
      const relation = resident === group ? "same" : "other";
      const shape = resident === VERTICAL ? "narrow" : "split";
      paths[`${relation}-${shape}`] += (isLegacy() ? mark(resident, ...position(index)) : slit(frontage(), resident, ...position(index)));
    }
    for (const path of lightPaths) drawPath(path, paths[path]);
    drawPath("proposed", before ? "" : slit(frontage(), group, x, y));
    const judgment = query("judgment");
    judgment.setAttribute("x", Math.min(BOARD - 82, Math.max(8, x + 15)));
    judgment.setAttribute("y", y < 38 ? y + 44 : y - 18);
    judgment.dataset.satisfied = String(ratio >= threshold);
    updateText("judgment", `${occupied ? `${same}/${occupied}` : "隣人なし"} ${ratio >= threshold ? "✓" : "×"}`);
  }

  function drawFocus() {
    if (!press?.dragging && selected >= 0 && !comparing) drawReading(selected, selected, town.board[selected], true);
    else clearReading();
    drawPath("cursor", showCursor ? box(...position(cursor), 3) : "");
    const marked = showCursor ? cursor : selected;
    let address = "—";
    let proportion = "—";
    if (marked >= 0 && !comparing) {
      address = cellName(marked);
      if (town.board[marked] !== EMPTY) {
        const { occupied, same } = composition(town.board, marked);
        proportion = occupied ? `${localGroup(town.board[marked], isLegacy())} ${same}/${occupied}` : "隣人なし";
      } else {
        proportion = "空き地";
      }
    }
    updateText("address", address);
    updateText("proportion", proportion);
  }

  function drawTrace(move) {
    if (!move) {
      drawPath("trace", "");
      return;
    }
    const [x1, y1] = position(move.from);
    const [x2, y2] = position(move.to);
    const corners = (x, y) => `M${x - 8} ${y - 2}v-6h6M${x + 8} ${y + 2}v6h-6`;
    drawPath("trace", `M${x1} ${y1}L${x2} ${y2}${corners(x1, y1)}${corners(x2, y2)}`);
  }

  function drawMovingLight(light) {
    const path = query("transit-slit");
    movingLight = light;
    drawPath("transit", light ? mark(light.group, light.x, light.y) : "");
    drawPath("transit-slit", light ? slit(frontage(), light.group, light.x, light.y) : "");
    path.dataset.continuous = String(light?.group === VERTICAL);
  }

  function render() {
    drawBoard(town.board, metrics);
    clearReading();
    drawFocus();
    drawTrace(null);
    drawMovingLight(null);
    root.dataset.moves = String(town.moves);
    root.dataset.status = reason;
    root.dataset.intro = intro;
    root.dataset.phase = "settled";
    const observed = comparing ? initialMetrics : metrics;
    updateText("same", perc(observed.meanSameRate));
    updateText("satisfaction", perc(observed.satisfiedRate));
    updateText("moves", String(comparing ? 0 : town.moves));
    query("scale-initial").style.left = perc(initialMetrics.meanSameRate);
    query("scale-now").style.left = perc(observed.meanSameRate);
    query("play").setAttribute("aria-pressed", String(playing));
    updateText("play-icon", playing ? "Ⅱ" : "▶");
    updateText("state", reason === "ready" && playing ? "再生中" : states[reason]);
    query("step").setAttribute("aria-disabled", String(reason !== "ready"));
    query("play").setAttribute("aria-disabled", String(reason !== "ready"));
  }

  function stop() {
    playing = false;
    window.clearTimeout(timer);
    timer = 0;
    query("play").setAttribute("aria-pressed", "false");
    updateText("play-icon", "▶");
    updateText("state", states[reason]);
  }

  function clearTransition() {
    cancelAnimationFrame(frame);
    frame = 0;
    transition = null;
  }

  function finishMove() {
    if (!transition) return;
    const { next, from, to } = transition;
    clearTransition();
    town = next;
    if (selected === from) selected = to;
    readTown();
    render();
    if (playing) timer = setTimeout(run, reduceMotion.matches ? 110 : 30);
  }

  function showMove(next, from, to, { automatic = false } = {}) {
    transition = { next, from, to };
    if (reduceMotion.matches) {
      finishMove();
      return;
    }
    const group = town.board[from];
    const [x1, y1] = position(from);
    const [x2, y2] = position(to);
    const guided = automatic ? town.moves < INTRO_MOVES : town.moves === 0;
    const transit = guided ? GUIDED_TRANSIT_MS : automatic && playing ? QUICK_TRANSIT_MS : TRANSIT_MS;
    const lookBefore = guided ? ORIGIN_LOOK_MS : 0;
    const travelAt = lookBefore + (guided ? DESTINATION_LOOK_MS : 0);
    const startTime = performance.now();
    drawTrace(null);
    drawPath("cursor", "");
    let phase;
    function animate(now) {
      const elapsed = now - startTime;
      const nextPhase = elapsed < lookBefore ? "origin" : elapsed < travelAt ? "destination" : "moving";
      if (phase !== nextPhase) {
        phase = nextPhase;
        root.dataset.phase = phase;
        if (phase === "origin" || phase === "destination") {
          drawReading(phase === "origin" ? from : to, from, group, phase === "origin");
        } else {
          clearReading();
          drawBoard(town.board, metrics, from);
          drawTrace(transition);
        }
      }
      if (phase === "moving") {
        const t = Math.min(1, (elapsed - travelAt) / transit);
        if (t === 1) { finishMove(); return; }
        drawMovingLight({ group, x: x1 + (x2 - x1) * t, y: y1 + (y2 - y1) * t });
      }
      frame = requestAnimationFrame(animate);
    }
    animate(startTime);
  }

  function step() {
    finishMove();
    if (reason !== "ready") return;
    const result = advance(town, threshold);
    if (result.status === "moved") showMove(result.state, result.from, result.to, { automatic: true });
  }

  function run() {
    if (playing) step();
  }

  function setComparison(next) {
    if (next === comparing) return;
    comparing = next;
    if (comparing) drawTown(initialBoard, query("city-initial"));
    map.dataset.comparing = String(comparing);
    root.dataset.comparing = String(comparing);
    query("compare").setAttribute("aria-pressed", String(comparing));
    updateText("compare", comparing ? "現在を見る" : "初期を見る");
    render();
  }

  function cancelPress() {
    if (press && svg.hasPointerCapture(press.pointer)) svg.releasePointerCapture(press.pointer);
    press = null;
  }

  function reset() {
    intro = false;
    stop();
    clearTransition();
    cancelPress();
    town = initialTown(EXAMPLE_SEED, query("layout").value);
    initialBoard = town.board;
    setComparison(false);
    selected = -1;
    initialMetrics = measure(initialBoard, threshold);
    readTown();
    render();
  }

  function mapPoint(event, matrix) {
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    const index = point.x >= 0 && point.x < BOARD && point.y >= 0 && point.y < BOARD
      ? Math.floor(point.y / CELL) * SIZE + Math.floor(point.x / CELL) : -1;
    return { index, x: point.x, y: point.y };
  }

  function selectOrMove(index) {
    if (index < 0) return false;
    if (town.board[index] !== EMPTY) {
      selected = selected === index ? -1 : index;
      drawFocus();
      return true;
    }
    if (selected >= 0) {
      const from = selected;
      const next = moveResident(town, from, index);
      if (next !== town) {
        showMove(next, from, index);
        return true;
      }
    }
    return false;
  }

  function presentArtwork() {
    const edge = isLegacy() ? EDGE : SLIT_EDGE;
    svg.setAttribute("viewBox", `-${edge} -${edge} ${BOARD + 2 * edge} ${BOARD + 2 * edge}`);
    drawBoard(town.board, metrics, transition?.from ?? (press?.dragging ? press.index : -1));
    drawMovingLight(movingLight);
    if (!transition) drawFocus();
    if (comparing) drawTown(initialBoard, query("city-initial"));
  }
  listen(query("show-unhappy"), "change", event => {
    map.dataset.unhappy = String(event.target.checked);
  });
  const artwork = new MutationObserver(presentArtwork);
  artwork.observe(root, { attributes: true, attributeFilter: ["data-artwork"] });
  presentArtwork();

  listen(svg, "pointerdown", event => {
    if (event.button !== 0 || press) return;
    const matrix = svg.getScreenCTM();
    if (!matrix) return;
    const { index } = mapPoint(event, matrix);
    if (index < 0) return;
    stop();
    finishMove();
    setComparison(false);
    showCursor = false;
    drawFocus();
    press = { pointer: event.pointerId, index, matrix, x: event.clientX, y: event.clientY, dragging: false };
    svg.setPointerCapture(event.pointerId);
  });

  listen(svg, "pointermove", event => {
    if (!press || event.pointerId !== press.pointer || town.board[press.index] === EMPTY) return;
    if (!press.dragging) {
      if (Math.hypot(event.clientX - press.x, event.clientY - press.y) < HIT_DISTANCE) return;
      press.dragging = true;
      selected = press.index;
      drawBoard(town.board, metrics, selected);
      drawFocus();
      root.dataset.phase = "dragging";
    }
    const point = mapPoint(event, press.matrix);
    drawMovingLight(point.index < 0 ? null : { group: town.board[press.index], x: point.x, y: point.y });
    drawPath("cursor", town.board[point.index] === EMPTY ? box(...position(point.index), 2) : "");
  });

  listen(svg, "pointerup", event => {
    if (!press || event.pointerId !== press.pointer) return;
    const { index, dragging, matrix } = press;
    const dest = mapPoint(event, matrix).index;
    cancelPress();
    render();
    if (dragging) {
      const next = moveResident(town, index, dest);
      if (next !== town) showMove(next, index, dest);
    } else if (index === dest) {
      selectOrMove(dest);
    }
  });
  listen(svg, "pointercancel", () => {
    cancelPress();
    render();
  });

  listen(map, "focus", () => { showCursor = true; drawFocus(); });
  listen(map, "blur", () => { showCursor = false; drawFocus(); });
  listen(map, "keydown", event => {
    const [x, y] = [cursor % SIZE, Math.floor(cursor / SIZE)];
    const destination = { ArrowLeft: [x - 1, y], ArrowRight: [x + 1, y], ArrowUp: [x, y - 1], ArrowDown: [x, y + 1] }[event.key];
    if (!destination && !["Enter", " ", "Escape"].includes(event.key)) return;
    event.preventDefault();
    stop();
    finishMove();
    setComparison(false);
    showCursor = true;
    if (destination) {
      const bounded = coord => Math.min(SIZE - 1, Math.max(0, coord));
      cursor = bounded(destination[1]) * SIZE + bounded(destination[0]);
    } else if (event.key === "Escape") selected = -1;
    else selectOrMove(cursor);
    if (!transition) drawFocus();
  });

  function startRunning() {
    if (reason !== "ready") return;
    setComparison(false);
    playing = true;
    updateText("play-icon", "Ⅱ");
    updateText("state", "再生中");
    query("play").setAttribute("aria-pressed", "true");
    run();
  }
  listen(query("play"), "click", () => {
    intro = false;
    if (playing) {
      stop();
      finishMove();
    } else startRunning();
  });
  listen(query("step"), "click", () => {
    intro = false;
    stop();
    setComparison(false);
    step();
  });
  listen(query("compare"), "click", () => {
    intro = false;
    stop();
    clearTransition();
    setComparison(!comparing);
  });
  listen(query("numbers"), "click", () => {
    const visible = root.dataset.numbers !== "true";
    root.dataset.numbers = String(visible);
    query("numbers").setAttribute("aria-pressed", String(visible));
  });
  listen(query("reset"), "click", reset);
  listen(query("layout"), "change", reset);
  listen(query("threshold-range"), "input", () => {
    firstView.disconnect();
    intro = false;
    stop();
    setComparison(false);
    finishMove();
    const value = query("threshold-range").value;
    threshold = Number(value) / 100;
    initialMetrics = measure(initialBoard, threshold);
    updateText("threshold-value", `${value}%`);
    query("threshold-range").setAttribute("aria-valuetext", `${value}%`);
    readTown();
    render();
  });
  listen(document, "visibilitychange", () => {
    if (document.hidden) {
      intro = false;
      stop();
      finishMove();
    }
  });
  listen(reduceMotion, "change", () => {
    if (!reduceMotion.matches) return;
    if (intro) stop();
    intro = false;
    finishMove();
  });

  const firstView = new IntersectionObserver(([entry]) => {
    if (entry.intersectionRatio < .18 || document.hidden) return;
    firstView.disconnect();
    if (reduceMotion.matches || location.pathname.endsWith("/compare/")) return;
    intro = true;
    root.dataset.intro = "true";
    startRunning();
  }, { threshold: .18 });
  const handOver = event => {
    if (event.target.closest?.(".eb-numbers") || event.type === "keydown" && event.key === "Tab") return;
    firstView.disconnect();
    if (!intro || query("play").contains(event.target)) return;
    intro = false;
    stop();
    clearTransition();
    render();
  };
  listen(root, "pointerdown", handOver, { capture: true });
  listen(root, "keydown", handOver, { capture: true });
  listen(root, "click", handOver, { capture: true });
  listen(root, "input", handOver, { capture: true });
  listen(root, "change", handOver, { capture: true });
  firstView.observe(svg);
  render();
  root.dataset.ready = "true";
  return { destroy() {
    events.abort();
    artwork.disconnect();
    firstView.disconnect();
    stop();
    clearTransition();
    cancelPress();
    root.replaceChildren();
  } };
}
