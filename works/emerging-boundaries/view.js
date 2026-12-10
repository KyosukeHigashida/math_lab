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
const INTERVAL_MS = 340;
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
          <path class="eb-neighborhood"/>
          <path class="eb-vertical"/>
          <path class="eb-horizontal"/>
          <path class="eb-slit-narrow"/><path class="eb-slit-split"/>
          <path class="eb-unsatisfied"/>
          <path class="eb-trace-bed"/>
          <path class="eb-trace"/>
          <path class="eb-selection"/>
          <path class="eb-cursor"/>
          <path class="eb-transit"/><path class="eb-transit-slit"/>
        </svg>
      </div>
      <section class="eb-observation" aria-label="街の観測">
        <div class="eb-observation-head">
          <p class="eb-kicker">街区断面</p>
          <p class="eb-grid-caption">24 × 24<span>空き地 約15%</span></p>
        </div>
        <dl class="eb-readings">
          <div><dt>平均同属性率</dt><dd class="eb-same"></dd></div>
          <div><dt>満足率</dt><dd class="eb-satisfaction"></dd></div>
          <div><dt>移動回数</dt><dd class="eb-moves"></dd></div>
        </dl>
        <div class="eb-scale" aria-label="初期と現在の平均同属性率">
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
        </div>
        <label class="eb-threshold">満足の閾値 <span class="eb-threshold-value" aria-hidden="true">40%</span><input class="eb-threshold-range" type="range" min="0" max="100" value="40" aria-valuetext="40%"></label>
        <label class="eb-layout-label">初期配置 <select class="eb-layout"><option value="mixed">混在</option><option value="divided">左右に分離</option></select></label>
      </div>
      <div id="eb-map-note" class="eb-key">
        <span class="eb-old-key"><i class="eb-vertical-key"></i>縦の窓</span><span class="eb-old-key"><i class="eb-horizontal-key"></i>横の窓</span>
        <span class="eb-new-key"><i class="eb-slit-key"></i>細い光</span><span class="eb-new-key"><i class="eb-split-key"></i>切れ目のある光</span>
        <span><i class="eb-empty-key"></i>空き地</span>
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
  const listen = (target, type, listener) => target.addEventListener(type, listener, { signal: events.signal });
  const drawPath = (name, path) => query(name).setAttribute("d", path);
  const updateText = (name, value) => {
    const node = query(name);
    if (node.textContent !== value) node.textContent = value;
  };

  let town = initialTown();
  let initialMean = measure(town.board, DEFAULT_THRESHOLD).meanSameRate;
  let threshold = DEFAULT_THRESHOLD;
  let metrics = measure(town.board, threshold);
  let reason = stopReason(town.board, threshold, metrics);
  let playing = false;
  let selected = -1;
  let cursor = SIZE * 11 + 12;
  let showCursor = false;
  let lastMove = null;
  let transition = null;
  let movingLight = null;
  let press = null;
  let frame = 0;
  let timer = 0;

  function readTown() {
    metrics = measure(town.board, threshold);
    reason = stopReason(town.board, threshold, metrics);
    if (reason !== "ready") stop();
  }

  function drawBoard(board, measured, hidden = -1) {
    const form = frontage();
    let vertical = "";
    let horizontal = "";
    let vacancies = "";
    let narrow = "";
    let split = "";
    let unsatisfied = "";
    for (let index = 0; index < board.length; index++) {
      const [x, y] = position(index);
      if (board[index] === EMPTY || index === hidden) vacancies += box(x, y, 7);
      else if (board[index] === VERTICAL) {
        vertical += mark(VERTICAL, x, y);
        narrow += slit(form, VERTICAL, x, y);
      } else {
        horizontal += mark(HORIZONTAL, x, y);
        split += slit(form, HORIZONTAL, x, y);
      }
    }
    for (const index of measured.unhappy) {
      if (index !== hidden) {
        const [x, y] = position(index);
        unsatisfied += `M${x - 6} ${y - 8}l-3 3`;
      }
    }
    drawPath("vertical", vertical);
    drawPath("horizontal", horizontal);
    drawPath("slit-narrow", narrow);
    drawPath("slit-split", split);
    drawPath("vacancies", vacancies);
    drawPath("unsatisfied", unsatisfied);
  }

  function drawFocus() {
    drawPath("selection", selected < 0 ? "" : box(...position(selected), 2));
    drawPath("neighborhood", selected < 0 ? "" :
      neighbors[selected].map(index => box(...position(index), 1)).join(""));
    drawPath("cursor", showCursor ? box(...position(cursor), 3) : "");
    const marked = showCursor ? cursor : selected;
    let address = "—";
    let proportion = "—";
    if (marked >= 0) {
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
      drawPath("trace-bed", "");
      drawPath("trace", "");
      return;
    }
    const [x1, y1] = position(move.from);
    const [x2, y2] = position(move.to);
    const path = `M${x1} ${y1}L${x2} ${y2}${box(x1, y1, 3)}${box(x2, y2, 3)}`;
    drawPath("trace-bed", path);
    drawPath("trace", path);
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
    drawFocus();
    drawTrace(lastMove);
    drawMovingLight(null);
    root.dataset.moves = String(town.moves);
    root.dataset.status = reason;
    root.dataset.phase = "settled";
    updateText("same", perc(metrics.meanSameRate));
    updateText("satisfaction", perc(metrics.satisfiedRate));
    updateText("moves", String(town.moves));
    query("scale-initial").style.left = perc(initialMean);
    query("scale-now").style.left = perc(metrics.meanSameRate);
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
    lastMove = { from, to };
    if (selected === from) selected = to;
    readTown();
    render();
  }

  function showMove(next, from, to) {
    transition = { next, from, to };
    if (reduceMotion.matches) {
      finishMove();
      return;
    }
    const group = town.board[from];
    const [x1, y1] = position(from);
    const [x2, y2] = position(to);
    const startTime = performance.now();
    root.dataset.phase = "moving";
    drawMovingLight({ group, x: x1, y: y1 });
    drawBoard(town.board, metrics, from);
    drawTrace(transition);
    drawPath("selection", "");
    drawPath("neighborhood", "");
    function animate(now) {
      const t = Math.min(1, (now - startTime) / TRANSIT_MS);
      if (t >= 1) finishMove();
      else {
        const x = x1 + (x2 - x1) * t, y = y1 + (y2 - y1) * t;
        drawMovingLight({ group, x, y });
        frame = requestAnimationFrame(animate);
      }
    }
    frame = requestAnimationFrame(animate);
  }

  function step() {
    finishMove();
    if (reason !== "ready") return;
    const result = advance(town, threshold);
    if (result.status === "moved") showMove(result.state, result.from, result.to);
  }

  function run() {
    if (!playing) return;
    step();
    if (playing) timer = window.setTimeout(run, INTERVAL_MS);
  }

  function cancelPress() {
    if (press && svg.hasPointerCapture(press.pointer)) svg.releasePointerCapture(press.pointer);
    press = null;
  }

  function reset() {
    stop();
    clearTransition();
    cancelPress();
    town = initialTown(EXAMPLE_SEED, query("layout").value);
    selected = -1;
    lastMove = null;
    initialMean = measure(town.board, threshold).meanSameRate;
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
    showCursor = true;
    if (destination) {
      const bounded = coord => Math.min(SIZE - 1, Math.max(0, coord));
      cursor = bounded(destination[1]) * SIZE + bounded(destination[0]);
    } else if (event.key === "Escape") selected = -1;
    else selectOrMove(cursor);
    if (!transition) drawFocus();
  });

  listen(query("play"), "click", () => {
    if (playing) {
      finishMove();
      stop();
      return;
    }
    if (reason !== "ready") return;
    playing = true;
    updateText("play-icon", "Ⅱ");
    updateText("state", "再生中");
    query("play").setAttribute("aria-pressed", "true");
    run();
  });
  listen(query("step"), "click", () => { stop(); step(); });
  listen(query("reset"), "click", reset);
  listen(query("layout"), "change", reset);
  listen(query("threshold-range"), "input", () => {
    stop();
    finishMove();
    const value = query("threshold-range").value;
    threshold = Number(value) / 100;
    updateText("threshold-value", `${value}%`);
    query("threshold-range").setAttribute("aria-valuetext", `${value}%`);
    readTown();
    render();
  });
  listen(document, "visibilitychange", () => {
    if (document.hidden) {
      stop();
      finishMove();
    }
  });
  listen(reduceMotion, "change", () => { if (reduceMotion.matches) finishMove(); });

  render();
  root.dataset.ready = "true";
  return { destroy() {
    events.abort();
    artwork.disconnect();
    stop();
    clearTransition();
    cancelPress();
    root.replaceChildren();
  } };
}
