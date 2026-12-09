import { playbackControl } from "../../assets/playback-control.js";
import { arrowSource, examples, goal, inversionChanges, inversions, neighbors, reading, readingTrace } from "./model.js";

const values = reading(goal);
const pairLabel = pair => `${Math.floor(pair / 10)}–${pair % 10}`;
const slotX = slot => (slot % 3) * 100 / 3 + "%";
const slotY = slot => Math.floor(slot / 3) * 100 / 3 + "%";
const isSolved = board => board.every((tile, cell) => tile === goal[cell]);
const almost = [1, 2, 3, 4, 5, 6, 8, 7, 0];

function panelMarkup(side) {
  return `<section class="slide-panel" data-panel="${side === "A" ? 0 : 1}" aria-label="盤 ${side}">
    <h2>盤 ${side} <span data-solved hidden>完成</span></h2>
    <p class="slide-board-time">いまの盤</p>
    <div class="slide-board" data-board role="group" aria-label="盤 ${side} のタイル。矢印キーで空白を動かす">
      ${goal.map(() => '<span class="slide-cell" aria-hidden="true"></span>').join("")}
      ${values.map(tile => `<button type="button" class="slide-tile" data-tile="${tile}">${tile}</button>`).join("")}
    </div>
    <div class="slide-reading">
      <div class="slide-caption">
        <button type="button" data-unfold>盤を一列に読む</button>
        <button type="button" data-next aria-disabled="true">次の段階へ</button>
      </div>
      <p class="slide-reading-time" data-reading-time></p>
      <div class="slide-graph">
        <svg class="slide-arcs" viewBox="0 0 320 94" preserveAspectRatio="none" aria-hidden="true"></svg>
        <div class="slide-stage" role="img">
          ${[0, ...values].map(tile => `<span data-token="${tile}"><b>${tile || ""}</b></span>`).join("")}
        </div>
        <div class="slide-order" role="group" aria-label="空白を除いた読み順" hidden>
          ${values.map((_, index) => `<button type="button" data-chip="${index}"></button>`).join("")}
        </div>
      </div>
      <div class="slide-key"><span class="slide-parity" data-parity hidden></span></div>
      <p class="slide-speech" data-change role="status"></p>
      <p class="slide-speech" data-inspection role="status" hidden></p>
    </div>
  </section>`;
}

export async function mount(root, { math = window.SiteMath } = {}) {
  await math.ready;
  root.classList.add("slide-lab");
  const events = new AbortController();
  const { signal } = events;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  root.innerHTML = `
    <div class="slide-goal"><span>目標</span><div aria-label="目標の読み順、1から8、最後は空白">
      ${goal.map(tile => `<i aria-hidden="true">${tile || ""}</i>`).join("")}
    </div><span>最初の二盤は 7 と 8 だけが逆。</span></div>
    <div class="slide-pair">${panelMarkup("A")}${panelMarkup("B")}</div>
    <p class="slide-legend">弧は読み順が逆の組。太い実線は増えた組、破線は消えた組。</p>
    <div class="slide-foot"><button data-reset type="button">二つの盤を初めに戻す</button>
      <span>キー操作は矢印で空白を動かすか、タイルを選んで Enter。</span></div>`;
  const panels = [...root.querySelectorAll("[data-panel]")].map((element, index) => ({
    element, index, board: [...examples[index]],
    area: element.querySelector("[data-board]"),
    tiles: [...element.querySelectorAll("[data-tile]")],
    chips: [...element.querySelectorAll("[data-chip]")],
    orderRow: element.querySelector(".slide-order"),
    stage: element.querySelector(".slide-stage"),
    tokens: [...element.querySelectorAll("[data-token]")],
    unfold: element.querySelector("[data-unfold]"),
    next: element.querySelector("[data-next]"),
    plot: element.querySelector(".slide-arcs"),
    parity: element.querySelector("[data-parity]"),
    message: element.querySelector("[data-change]"),
    inspection: element.querySelector("[data-inspection]"),
    solved: element.querySelector("[data-solved]"),
    move: null, evidence: null, inspect: null, phase: "grid", revealed: false, queue: [], timer: null,
  }));

  function layout(state) {
    const blank = state.board.indexOf(0);
    const sources = neighbors(blank);
    state.element.dataset.state = state.board.join("");
    state.area.setAttribute("aria-busy", String(Boolean(state.move)));
    state.tiles.forEach((button, i) => {
      const slot = state.board.indexOf(i + 1);
      const legal = sources.includes(slot);
      button.style.left = slotX(slot);
      button.style.top = slotY(slot);
      button.dataset.legal = String(legal);
      button.tabIndex = legal ? 0 : -1;
      button.setAttribute("aria-disabled", String(!legal));
      button.setAttribute("aria-label", `${i + 1}、${Math.floor(slot / 3) + 1}行${slot % 3 + 1}列${legal ? "。空白へ移動" : ""}`);
    });
    state.solved.hidden = !isSolved(state.board);
  }

  function drawReading(state, order, { added = [], removed = [] } = {}) {
    const active = inversions(order);
    const x = tile => 20 + 40 * order.indexOf(tile);
    const includes = (pair, tile) => Math.floor(pair / 10) === tile || pair % 10 === tile;
    const inspect = state.inspect;
    state.chips.forEach((chip, index) => {
      const tile = order[index];
      chip.textContent = tile;
      chip.dataset.value = String(tile);
      chip.setAttribute("aria-label", `番号 ${tile} に関わる反転の組`);
      chip.setAttribute("aria-pressed", String(inspect === tile));
    });
    if (state.phase === "ready") for (const tile of state.tiles) tile.dataset.linked = String(Number(tile.dataset.tile) === inspect);
    state.plot.innerHTML = [...active, ...removed].sort((a, b) => grade(a) - grade(b)).map(pair => {
      const left = x(Math.floor(pair / 10)), right = x(pair % 10);
      const lift = Math.min(105, 25 + Math.abs(right - left) * .29);
      const kind = added.includes(pair) ? "added" : removed.includes(pair) ? "removed" : "kept";
      return `<path data-arc="${pair}" data-kind="${kind}" data-linked="${inspect !== null && includes(pair, inspect)}" data-muted="${inspect !== null && !includes(pair, inspect)}" d="M${left},94 Q${(left + right) / 2},${94 - lift} ${right},94"/>`;
    }).join("");
    function grade(pair) {
      return Number(added.includes(pair) || removed.includes(pair)) + 2 * Number(inspect !== null && includes(pair, inspect));
    }
    state.parity.textContent = `反転 ${active.length} 組 · ${active.length % 2 ? "奇数" : "偶数"}`;
    state.parity.dataset.parity = String(active.length % 2);
    state.inspection.hidden = inspect === null;
    if (inspect !== null) {
      const pairs = active.filter(pair => includes(pair, inspect)).map(pairLabel);
      state.inspection.textContent = pairs.length ? `${inspect} の反転　${pairs.join("、")}` : `${inspect} に関わる反転はありません。`;
    }
  }

  function settledMessage(state) {
    if (!state.evidence) return "列の番号を押すと、関わる弧を調べられます。";
    const { before, changes, tile, vertical } = state.evidence;
    const after = inversions(state.board).length;
    const parity = after % 2 ? "奇数" : "偶数";
    if (!vertical) {
      return state.board.every((value, slot) => value === almost[slot])
        ? "横の手で読み順は変わらず、7 と 8 の弧が残りました。"
        : `${tile} が横へ。読み順は同じで ${after} 組のまま。`;
    }
    const marks = [
      changes.added.length ? `増えた組 ${changes.added.map(pairLabel).join("、")}。` : "",
      changes.removed.length ? `消えた組 ${changes.removed.map(pairLabel).join("、")}。` : "",
    ].join("");
    return `${tile} が縦へ。反転 ${before} から ${after} 組、${parity}のまま。${marks}`;
  }

  function frame(state, current) {
    const { phase, order, count, changes, focus = [], hop = false } = current;
    state.phase = phase;
    const readingTime = !state.motionTile || state.readingCurrent ? "いまの盤から"
      : phase === "ready" ? "移動後の盤から"
      : phase === "exchange" || phase === "observed" ? "移動前 → 移動後"
      : "移動前の盤から";
    const caption = state.element.querySelector("[data-reading-time]");
    if (caption.textContent !== readingTime) caption.textContent = readingTime;
    state.element.dataset.readingPhase = phase;
    state.element.dataset.readingOrder = order.join("");
    const sequence = order.map(tile => tile || "空白").join("、");
    const stageLabel = `${readingTime}。読み順 ${sequence}`;
    if (state.stage.getAttribute("aria-label") !== stageLabel) state.stage.setAttribute("aria-label", stageLabel);
    state.orderRow.hidden = phase !== "ready";
    state.parity.hidden = !count;

    state.tokens.forEach((token, tile) => {
      const index = order.indexOf(tile);
      const row = Math.floor(index / 3);
      const grid = phase === "grid";
      if (index !== -1) {
        token.style.left = grid ? `${50 + (index % 3 - 1) * 13}%` : `${(index + .5) * 100 / order.length}%`;
        token.style.setProperty("--row", row);
      }
      token.dataset.gone = String(index === -1 || (tile === 0 && phase === "omit"));
      token.dataset.focus = String(focus.includes(tile));
      token.dataset.moved = String(tile === state.motionTile);
      token.dataset.hop = String(hop && tile === focus[0]);
    });
    for (const tile of state.tiles) {
      tile.dataset.linked = String(focus.includes(Number(tile.dataset.tile)));
      tile.dataset.moved = String(Number(tile.dataset.tile) === state.motionTile);
    }
    state.inspection.hidden = true;
    if (count) drawReading(state, count, changes);
    else state.plot.replaceChildren();
  }

  function ready(state) {
    const order = reading(state.board);
    state.revealed = true;
    frame(state, { phase: "ready", order, count: order, changes: state.evidence?.changes });
    const message = settledMessage(state);
    if (state.message.textContent !== message) state.message.textContent = message;
  }

  function unfold(board, focus = []) {
    return [
      { phase: "line", order: board, focus, time: 690 },
      { phase: "omit", order: board, focus, time: 180, motionOnly: true },
      { phase: "compact", order: reading(board), count: reading(board), focus, time: 420 },
    ];
  }

  function exchangeFrames(trace) {
    const result = [];
    for (const { withTile, order, changes } of trace.exchanges) {
      const focus = [trace.tile, withTile];
      result.push({
        phase: "exchange", order, focus, hop: true,
        time: 430, motionOnly: true,
      });
      result.push({
        phase: "observed", order, count: order, focus, changes,
        time: 450,
      });
    }
    return result;
  }

  function discardReading(state) {
    clearTimeout(state.timer);
    state.timer = null;
    state.queue = [];
    playbackControl(state.next, "次の段階へ", false);
  }

  function plan(state, frames, time = 0) {
    discardReading(state);
    state.queue = frames;
    continueReading(state, time);
  }

  function continueReading(state, time) {
    clearTimeout(state.timer);
    state.timer = null;
    if (motion.matches) {
      while (state.queue[0]?.motionOnly) state.queue.shift();
      playbackControl(state.next, "次の段階へ", true);
      return;
    }
    playbackControl(state.next, "次の段階へ", false);
    state.timer = setTimeout(() => advance(state), time);
  }

  function advance(state) {
    const current = state.queue.shift();
    if (!current) {
      playbackControl(state.next, "次の段階へ", false);
      ready(state);
      return;
    }
    frame(state, current);
    continueReading(state, current.time);
  }

  function startUnfold(state) {
    if (state.move) return;
    state.inspect = null;
    state.readingCurrent = true;
    frame(state, { phase: "grid", order: state.board });
    plan(state, unfold(state.board), 100);
    if (motion.matches) advance(state);
  }

  function cancel(state) {
    const move = state.move;
    state.move = null;
    move?.animation.cancel();
    discardReading(state);
  }

  function go(state, source) {
    const trace = readingTrace(state.board, source);
    if (state.move || !trace) return;
    const from = state.board, blank = from.indexOf(0);
    const button = state.tiles[trace.tile - 1];
    discardReading(state);
    state.inspect = null;
    state.motionTile = trace.tile;
    state.readingCurrent = false;
    const oldOrder = state.revealed ? trace.start : from;
    frame(state, {
      phase: state.revealed ? "compact" : "grid", order: oldOrder,
      count: state.revealed ? oldOrder : undefined, focus: [trace.tile],
    });
    function land() {
      state.move = null;
      state.board = trace.next;
      state.evidence = {
        tile: trace.tile, vertical: trace.exchanges.length > 0,
        before: inversions(from).length, changes: inversionChanges(from, trace.next),
      };
      state.inspect = null;
      layout(state);
      const exchange = exchangeFrames(trace);
      if (!state.revealed) {
        frame(state, { phase: "grid", order: from, focus: [trace.tile] });
        plan(state, [...unfold(from, [trace.tile]), ...exchange], 260);
      } else if (exchange.length) {
        frame(state, { phase: "compact", order: trace.start, count: trace.start, focus: [trace.tile] });
        plan(state, exchange, 180);
      } else ready(state);
    }
    if (motion.matches) {
      land();
      return;
    }
    const animation = button.animate([
      { left: slotX(source), top: slotY(source) }, { left: slotX(blank), top: slotY(blank) },
    ], {duration: 320, easing: "cubic-bezier(.25, .7, .25, 1)"});
    state.move = { animation };
    state.area.setAttribute("aria-busy", "true");
    animation.onfinish = () => { if (state.move?.animation === animation) land(); };
  }

  function reset(state) {
    cancel(state);
    state.board = [...examples[state.index]];
    state.evidence = null;
    state.readingCurrent = true;
    state.motionTile = null;
    state.inspect = null;
    state.revealed = false;
    state.message.textContent = "";
    layout(state);
    frame(state, { phase: "grid", order: state.board });
  }

  for (const state of panels) {
    reset(state);
    state.unfold.addEventListener("click", () => startUnfold(state), { signal });
    state.next.addEventListener("click", () => { if (state.next.getAttribute("aria-disabled") === "false") advance(state); }, { signal });
    state.area.addEventListener("click", event => {
      const tile = event.target.closest("[data-tile]");
      if (tile) go(state, state.board.indexOf(Number(tile.dataset.tile)));
    }, { signal });
    state.area.addEventListener("keydown", event => {
      if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) return;
      event.preventDefault();
      const source = arrowSource(state.board.indexOf(0), event.key);
      if (source === null || state.move) return;
      state.tiles[state.board[source] - 1].focus({preventScroll:true});
      go(state, source);
    }, { signal });
    state.element.querySelector(".slide-order").addEventListener("click", event => {
      const chip = event.target.closest("[data-chip]");
      if (!chip) return;
      const tile = Number(chip.dataset.value);
      state.inspect = state.inspect === tile ? null : tile;
      drawReading(state, reading(state.board), state.evidence?.changes);
    }, { signal });
  }
  root.querySelector("[data-reset]").addEventListener("click", () => panels.forEach(reset), { signal });
  motion.addEventListener("change", () => {
    for (const state of panels) {
      if (motion.matches) state.move?.animation.finish();
      if (state.timer !== null || state.next.getAttribute("aria-disabled") === "false") continueReading(state, 0);
    }
  }, { signal });
  await math.render(root);
  root.dataset.ready = "true";
  return { destroy() {
    events.abort();
    panels.forEach(cancel);
    root.replaceChildren();
    root.classList.remove("slide-lab");
    delete root.dataset.ready;
  } };
}
