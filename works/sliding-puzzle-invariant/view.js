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
    <p class="slide-board-time">移動後・いまの盤</p>
    <div class="slide-board" data-board role="group" aria-label="盤 ${side} のタイル。矢印キーで空白を動かす">
      ${goal.map(() => '<span class="slide-cell" aria-hidden="true"></span>').join("")}
      ${values.map(tile => `<button type="button" class="slide-tile" data-tile="${tile}">${tile}</button>`).join("")}
    </div>
    <div class="slide-reading">
      <div class="slide-caption">
        <button type="button" data-unfold>盤を一列に読む</button>
        <span class="slide-parity" data-parity hidden></span>
      </div>
      <p class="slide-reading-time" data-reading-time></p>
      <div class="slide-graph">
        <svg class="slide-arcs" viewBox="0 0 320 94" preserveAspectRatio="none" aria-hidden="true"></svg>
        <div class="slide-stage" aria-hidden="true">
          ${[0, ...values].map(tile => `<span data-token="${tile}"><b>${tile || ""}</b></span>`).join("")}
        </div>
        <div class="slide-order" role="group" aria-label="空白を除いた読み順" hidden>
          ${values.map((_, index) => `<button type="button" data-chip="${index}"></button>`).join("")}
        </div>
      </div>
      <p class="slide-change" data-change role="status"></p>
      <button type="button" data-next hidden></button>
      <p class="slide-inspection" data-inspection hidden></p>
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
    <div class="slide-foot"><button data-reset type="button">二つの盤を初めに戻す</button>
      <span>キー操作は矢印で空白を動かすか、タイルを選んで Enter。</span></div>
    <details><summary>二盤の違いを数学で確かめる</summary>
      <p>各行を左から右へ、上の行から順に読んで、空白を飛ばします。大きい番号が小さい番号より先に出る組が「反転」です。小図の弧はその組を結びます。番号を選ぶと、関わる組だけを確認できます。</p>
      <p>横に滑らせても番号同士の順番は変わりません。縦に滑らせると、動いた番号はちょうど二つの番号を追い越します。対応する二組は、それぞれ反転になるか反転が消えるかのどちらかです。交換途中に表示される偶奇は列のものです。盤の動きは、二回の交換を合わせた一手に対応します。</p>
      <p data-tex="\\Delta I\\in\\{-2,0,2\\}" data-display="true"></p>
      <p>反転が偶数の盤からは奇数の盤へ移れません。番号順の目標は偶数です。この3×3の盤では、偶数の配置なら目標にたどり着けます。</p>
      <h3>偶数の配置から目標へ</h3>
      <p>まず空白を右下に運びます。任意の2×2部分で、空白を一周させて出発マスに戻すと残りの三つの位置が循環します。離れた2×2部分へは、循環させる三つの位置を避けて空白を運び、回した後に逆の経路で空白を戻せます。</p>
      <p>目標の番号で位置を呼ぶと、右下、左下、右上、左上の2×2から順に、5・6・8、4・5・7、2・3・5、1・2・4の循環が得られます。重なりのある組を順に加えると八つの位置の任意の偶置換が作れます。</p>
      <p>既に任意に偶置換できる位置の集合を <span data-tex="U"></span> とします。新しい位置が一つなら、<span data-tex="U"></span> の偶置換による共役と逆向きの循環で、その新しい位置と古い任意の二位置を循環させられます。新しい位置が二つなら、古い位置が異なる二つの循環の片方を逆向きにして合成し、古い二位置と新しい一位置の循環を得ます。一位置ずつ加えれば、拡張した集合の三位置の循環をすべて作れます。偶置換はこれらの循環の積です。</p>
      <p>奇数幅の盤では縦移動で飛び越す番号の個数が偶数です。偶数幅の盤に、ここで使った反転数だけの判定を当てはめることはできません。</p>
      <p><a href="../mutilated-chessboard/">欠けたチェス盤</a>でも、不変量で到達できない場合を見分けられます。チェス盤では二色の残りが同数でも敷き詰め可能とは限りません。3×3の8パズルでは、反転数の偶奇だけで目標に届くか判定できます。</p>
    </details>`;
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
      changes.added.length ? `<span class="slide-add">＋ ${changes.added.map(pairLabel).join("、")}</span>` : "",
      changes.removed.length ? `<span class="slide-remove">− ${changes.removed.map(pairLabel).join("、")}</span>` : "",
    ].join(" ");
    return `<span>${tile} が縦へ。反転 ${before} → ${after} 組、${parity}のまま。</span><span class="slide-mark">${marks}</span>`;
  }

  function frame(state, current) {
    const { phase, order, count, changes, focus = [], hop = false, text = "" } = current;
    state.phase = phase;
    const inExchange = phase === "exchange" || phase === "observed";
    const readingTime = phase === "ready" || state.readingCurrent ? state.motionTile ? "移動後・いまの盤から" : "いまの盤から"
      : inExchange ? "移動前から移動後へ・途中の列"
      : state.motionTile ? "移動前・一手前の盤から" : "いまの盤から";
    state.element.querySelector('[data-reading-time]').textContent = readingTime;
    state.element.querySelector('.slide-board-time').textContent = state.move ? "移動中の盤" :
      state.evidence ? "移動後・いまの盤" : "いまの盤";
    state.element.dataset.readingPhase = phase;
    state.element.dataset.readingOrder = order.join("");
    state.orderRow.hidden = phase !== "ready";
    state.parity.hidden = !count;
    state.unfold.textContent = state.revealed ? "盤の読み方を再生" : "盤を一列に読む";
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
    state.message.textContent = text;
    if (motion.matches && text) {
      const detail = document.createElement("span");
      detail.className = "slide-speech";
      const sequence = order.map(tile => tile || "空白").join("、");
      detail.textContent = `　読み順 ${sequence}。${count ? state.parity.textContent : ""}`;
      state.message.append(detail);
    }
  }

  function ready(state) {
    const order = reading(state.board);
    state.revealed = true;
    frame(state, { phase: "ready", order, count: order, changes: state.evidence?.changes });
    state.message.innerHTML = settledMessage(state);
  }

  function unfold(board, focus = []) {
    return [
      { phase: "line", order: board, focus, text: "上の行からつなぐ。", label: "一列に並べる", time: 690 },
      { phase: "omit", order: board, focus, text: "空白を飛ばす。", label: "空白を除く", time: 180, motionOnly: true },
      { phase: "compact", order: reading(board), count: reading(board), focus, text: "番号だけの列ができた。", label: "空白を除く", time: 420 },
    ];
  }

  function exchangeFrames(trace) {
    const result = [];
    for (const [index, { withTile, order, changes }] of trace.exchanges.entries()) {
      const text = `列で ${index + 1} 回目 · ${trace.tile} と ${withTile}`;
      const focus = [trace.tile, withTile];
      result.push({
        phase: "exchange", order, focus, hop: true,
        text, label: `${index + 1} 回目の交換`, time: 430, motionOnly: true,
      });
      const sign = changes.added.length ? "＋" : "−";
      result.push({
        phase: "observed", order, count: order, focus, changes,
        text: `${text}　${sign} ${pairLabel(changes.added[0] ?? changes.removed[0])}`,
        label: `${index + 1} 回目の交換`, time: 450,
      });
    }
    return result;
  }

  function discardReading(state) {
    clearTimeout(state.timer);
    state.timer = null;
    state.queue = [];
    state.next.hidden = true;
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
      state.next.hidden = false;
      state.next.textContent = state.queue[0]?.label ?? (state.evidence ? "一手の結果を見る" : "読み順を確かめる");
      return;
    }
    state.next.hidden = true;
    state.timer = setTimeout(() => advance(state), time);
  }

  function advance(state) {
    const current = state.queue.shift();
    if (!current) {
      if (document.activeElement === state.next) state.unfold.focus({preventScroll: true});
      state.next.hidden = true;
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
    frame(state, { phase: "grid", order: state.board, text: "盤の上の行から順につなぎます。" });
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
      count: state.revealed ? oldOrder : undefined, focus: [trace.tile], text: "タイルが空白へ動きます。",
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
        frame(state, { phase: "grid", order: from, focus: [trace.tile], text: "一手前の盤を、上の行から読みます。" });
        plan(state, [...unfold(from, [trace.tile]), ...exchange], 260);
      } else if (exchange.length) {
        frame(state, { phase: "compact", order: trace.start, count: trace.start, focus: [trace.tile], text: "一手前の列から、動かした番号を追う。" });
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
    state.element.querySelector('.slide-board-time').textContent = "移動中の盤";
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
    layout(state);
    frame(state, { phase: "grid", order: state.board });
  }

  for (const state of panels) {
    reset(state);
    state.unfold.addEventListener("click", () => startUnfold(state), { signal });
    state.next.addEventListener("click", () => advance(state), { signal });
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
      if (state.timer !== null || !state.next.hidden) continueReading(state, 0);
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
