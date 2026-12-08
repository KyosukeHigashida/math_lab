import { EXAMPLES, canCut, commonUnit, cutRod, makeRods, makeWalk, walkStep } from "./model.js";

const INKS = ["#8d4428", "#3b6e50", "#355c84", "#80517c"];
const FILLS = ["#eabb98", "#add0ad", "#acccdf", "#d9b4cf"];
const SCALE = 1.62;
const AXIS_Y = 72;

function rodColors(index) {
  return `--eu-color:${INKS[index]};--eu-fill:${FILLS[index]}`;
}

function expression(lengths, coefficients) {
  return coefficients.reduce((tex, coefficient, index) => {
    if (!coefficient) return tex;
    const factor = Math.abs(coefficient);
    return tex + (coefficient < 0 ? "-" : tex ? "+" : "")
      + (factor === 1 ? "" : `${factor}\\cdot`) + lengths[index];
  }, "");
}

function ruler() {
  let ticks = "";
  for (let value = 0; value <= 50; value++) {
    const x = `${7 + SCALE * value}%`;
    ticks += `<line x1="${x}" x2="${x}" y1="${value % 5 ? 20 : 16}" y2="25"/>`;
    if (value % 10 === 0) ticks += `<text x="${x}" y="11" text-anchor="middle">${value}</text>`;
  }
  return `<svg class="eu-ruler" aria-hidden="true">${ticks}</svg>`;
}

function lineDrawing(walk, center, unit, ink, remainder) {
  const from = center - 55;
  const to = center + 55;
  const x = value => 18 + (value - from) / (to - from) * 384;
  const inside = value => value >= from && value <= to;
  const line = ['<line class="eu-axis" x1="10" x2="410" y1="72" y2="72"/>',
    '<path class="eu-axis" fill="none" d="M15 68l-5 4 5 4M405 68l5 4-5 4"/>'];
  if (unit) {
    for (let value = Math.ceil(from / unit.length) * unit.length; value <= to; value += unit.length) {
      line.push(`<line class="eu-lattice" x1="${x(value)}" x2="${x(value)}" y1="64" y2="80"/>`);
    }
  }
  for (let value = Math.ceil(from / 20) * 20; value <= to; value += 20) {
    line.push(`<text class="eu-tick" x="${x(value)}" y="101" text-anchor="middle">${value}</text>`);
  }
  for (const value of walk.visited) {
    if (inside(value)) line.push(`<circle class="eu-visited" cx="${x(value)}" cy="${AXIS_Y}" r="2.9"/>`);
  }
  if (walk.last && inside(walk.last.start)) {
    const start = x(walk.last.start);
    const end = x(walk.last.end);
    const direction = Math.sign(walk.last.change);
    const label = walk.last.change > 0 ? `+${walk.last.change}` : String(walk.last.change);
    line.push(`<g style="--eu-color:${ink}"><path class="eu-jump" d="M${start} 66Q${(start + end) / 2} 6 ${end} 65"/>
      <path class="eu-jumphead" d="M${end} 65l${-8 * direction} -4 ${5 * direction} -4Z"/>
      <text class="eu-tick" x="${(start + end) / 2}" y="28" text-anchor="middle">${label}</text></g>`);
  }
  if (remainder !== null && inside(0) && inside(remainder)) {
    const start = x(0), end = x(remainder);
    line.push(`<g data-remainder-guide class="eu-remainder-guide"><path d="M${start} 60v-11h${end-start}v11"/>
      <path d="M${end} 43l5 5-5 5-5-5Z"/><text x="${end+8}" y="46">${remainder}</text></g>`);
  }
  line.push(`<circle class="eu-current" data-cursor cx="${x(walk.position)}" cy="${AXIS_Y}" r="6"/>`);
  return { markup: line.join(""), startOffset: walk.last && inside(walk.last.start) ? x(walk.last.start) - x(walk.position) : 0 };
}

export async function mount(root, { math = window.SiteMath } = {}) {
  const listener = new AbortController();
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const on = (element, event, callback) => element.addEventListener(event, callback, { signal: listener.signal });
  root.innerHTML = `<div class="eu-panes">
    <section class="eu-panel" aria-label="棒の作業台">
      <div class="eu-head"><h2>棒の作業台</h2>
        <div class="eu-tools">
          <label>長さ <select aria-label="初めの長さ" data-example-set>
            ${EXAMPLES.map((lengths, index) => `<option value="${index}">${lengths.join("・")}</option>`).join("")}
          </select></label>
          <button type="button" data-reset>初めに戻す</button>
        </div>
      </div>
      <p class="eu-instruction">短い棒を長い棒へ。棒を順に押しても重なります。</p>
      <div class="eu-board" data-board>${ruler()}<div data-rows></div><span class="eu-unit-mark" data-unit-mark hidden></span></div>
      <p class="eu-status" data-cut-status aria-live="polite">始点をそろえると、右に余りが見えます。</p>
      <p class="eu-witness" data-witness hidden>元の棒で同じ長さを作る <span data-witness-tex></span></p>
    </section>
    <section class="eu-panel" aria-label="数直線を歩く">
      <h2>数直線を歩く</h2>
      <p class="eu-instruction">元の棒の長さだけ、左右へ進みます。</p>
      <div class="eu-lineframe">
        <svg viewBox="0 0 420 108" role="img" data-line aria-label="数直線"></svg>
      </div>
      <p class="eu-legend" data-legend>● この操作で着いた点　○ 現在地</p>
      <div class="eu-moves" data-move-controls></div>
      <p class="eu-status" data-walk-status aria-live="polite">現在地 <span data-walk-tex></span></p>
    </section>
  </div>
  <details class="eu-math"><summary>切っても残るもの</summary>
    <p>棒の差を作ることは、数直線で片方の長さだけ進み、もう片方だけ戻ることです。逆に、差に短い棒の長さを足すと元の長い棒へ戻ります。ですから、作れる整数全体はどの一手でも変わりません。</p>
    <p>毎回、棒の長さの総和が減ります。残った正の棒がすべて同じ長さになったら、その長さが最大公約数です。元の棒はどれもその倍数で、最大公約数そのものも元の棒の整数係数で作れます。全到達点はその正負の倍数で、画面に見える金色の目盛りはその一部です。</p>
  </details>`;
  const get = attr => root.querySelector(`[data-${attr}]`);
  const board = get("board");
  const rows = get("rows");
  const picker = get("example-set");
  const line = get("line");
  const overlays = new Set();
  const animations = new Set();
  let original;
  let rods;
  let walk;
  let center = 0;
  let lastInk;
  let cut = null;
  let armed = null;
  let drag = null;
  let version = 0;
  let busy = false;

  function animate(node, frames, milliseconds) {
    if (reduced.matches || document.hidden) return Promise.resolve();
    const animation = node.animate(frames, { duration: milliseconds, easing: "ease-in-out", fill: "both" });
    animations.add(animation);
    return animation.finished.catch(() => {}).finally(() => animations.delete(animation));
  }

  function overlay(index, y, kind, length = rods[index].length) {
    const element = document.createElement("div");
    element.className = "eu-overlay";
    element.dataset.kind = kind;
    element.style.cssText = rodColors(index);
    element.style.setProperty("--eu-width", `${length * SCALE}%`);
    element.style.setProperty("--eu-grain", `${100 / Math.max(length, 1)}%`);
    element.style.top = `${y}px`;
    board.append(element);
    overlays.add(element);
    return element;
  }

  function clearOverlays() {
    for (const element of overlays) element.remove();
    overlays.clear();
  }

  function renderRods() {
    const unit = commonUnit(rods);
    rods.forEach(({ length }, index) => {
      const row = rows.children[index];
      row.style.setProperty("--eu-width", `${length * SCALE / .93}%`);
      row.style.setProperty("--eu-grain", `${100 / Math.max(length, 1)}%`);
      const button = row.firstElementChild;
      button.setAttribute("aria-label", `${index + 1} 本目、長さ ${length}`);
      button.setAttribute("aria-pressed", String(index === armed));
      button.disabled = length === 0;
      delete button.dataset.cutting;
      delete row.dataset.hover;
      row.toggleAttribute("data-cut-remainder", cut?.row === index);
      if (cut?.row === index) row.style.setProperty("--eu-cut-position", `${length * SCALE / .93}%`);
      row.lastElementChild.textContent = length;
    });
    root.dataset.lengths = rods.map(rod => rod.length).join(",");
    root.dataset.unit = unit?.length ?? "";
    get("unit-mark").hidden = !unit;
    get("witness").hidden = !unit;
    if (unit) {
      get("unit-mark").style.setProperty("--eu-width", `${unit.length * SCALE}%`);
      math.setTex(get("witness-tex"), `${expression(original, unit.coefficients)}=${unit.length}`);
    }
  }

  function renderWalk(moving = false) {
    const unit = commonUnit(rods);
    const { markup, startOffset } = lineDrawing(walk, center, unit, lastInk, cut?.length ?? null);
    line.innerHTML = markup;
    line.setAttribute("aria-label", `数直線、現在地 ${walk.position}、表示範囲 ${center - 55} から ${center + 55}`);
    if (moving && startOffset) {
      animate(get("cursor"), [{ transform: `translateX(${startOffset}px)` }, { transform: "translateX(0)" }], 380);
    }
    root.dataset.position = walk.position;
    root.dataset.visited = walk.visited.size;
    get("legend").textContent = unit ? "● 実際に着いた点　○ 現在地　｜ 全到達点（表示範囲内）" : "● 実際に着いた点　○ 現在地";
  }

  function reset() {
    version++;
    for (const animation of animations) animation.cancel();
    clearOverlays();
    drag = null;
    armed = null;
    busy = false;
    root.dataset.cutting = "false";
    original = EXAMPLES[Number(picker.value)];
    rods = makeRods(original);
    walk = makeWalk();
    center = 0;
    lastInk = INKS[0];
    cut = null;
    rows.innerHTML = original.map((_, index) => `<div class="eu-row" data-row="${index}" style="${rodColors(index)}">
      <button type="button" class="eu-rod" data-rod="${index}" aria-description="棒を二本続けて選ぶと重ねられます"></button>
      <span class="eu-length" aria-hidden="true"></span></div>`).join("");
    get("move-controls").innerHTML = original.map((length, index) => `<div class="eu-signs" style="${rodColors(index)}">
      <button type="button" data-move="${index}" data-direction="-1" aria-label="左へ ${length}">−${length}</button>
      <button type="button" data-move="${index}" data-direction="1" aria-label="右へ ${length}">+${length}</button>
      </div>`).join("");
    if (get("walk-status").firstChild) get("walk-status").firstChild.textContent = "現在地 ";
    get("cut-status").textContent = "始点をそろえると、右に余りが見えます。";
    math.setTex(get("walk-tex"), "0");
    renderRods();
    renderWalk();
  }

  function centerY(index) { return rows.children[index].offsetTop + 10; }

  async function commitCut(source, target, initialOffset = { x: 0, y: 0 }) {
    if (busy) return;
    const next = cutRod(rods, source, target);
    if (!next) {
      get("cut-status").textContent = "その棒では切れません。短い方を先に持ってください。";
      return;
    }
    const stateVersion = version;
    const prior = rods[target].length;
    const covered = rods[source].length;
    const remainder = next[target].length;
    const dx = board.clientWidth * SCALE * covered / 100;
    const dy = centerY(target) - centerY(source);
    const targetY = centerY(target);
    busy = true;
    root.dataset.cutting = "true";
    armed = null;
    renderRods();
    const cover = overlay(source, centerY(source), "cover");
    get("cut-status").textContent = "始点をそろえます。";
    await animate(cover, [
      { transform: `translate(${initialOffset.x}px, ${initialOffset.y}px)` },
      { transform: `translate(0, ${dy}px)` },
    ], 245);
    if (version !== stateVersion) return;
    cover.style.top = `${targetY}px`;
    cover.getAnimations().forEach(animation => animation.cancel());
    rows.children[target].firstElementChild.dataset.cutting = "true";
    get("cut-status").textContent = remainder ? "右側に残った分だけを、始点へ戻します。" : "端まで重なりました。余りはゼロです。";
    const tail = remainder && overlay(target, targetY, "tail", remainder);
    cut = { row: target, length: remainder };
    renderWalk();
    const cutting = animate(cover, [{ opacity: .78 }, { opacity: 0 }], 210);
    if (tail) {
      tail.style.transform = `translateX(${dx}px)`;
      await animate(tail, [{ transform: `translateX(${dx}px)` }, { transform: "translateX(0)" }], 380);
    } else await cutting;
    if (version !== stateVersion) return;
    const focused = document.activeElement === rows.children[target].firstElementChild;
    rods = next;
    busy = false;
    root.dataset.cutting = "false";
    clearOverlays();
    renderRods();
    renderWalk();
    if (focused && !remainder) rows.children[source].firstElementChild.focus();
    const unit = commonUnit(rods);
    get("cut-status").textContent = unit
      ? `どの棒も ${unit.length} を一単位にできます。数直線にも同じ間隔が現れました。`
      : `${prior} から ${covered} を切り、${remainder} が残りました。`;
  }

  function choose(index) {
    if (busy || !rods[index].length) return;
    if (armed !== null && armed !== index && canCut(rods, armed, index)) {
      commitCut(armed, index);
      return;
    }
    if (armed !== null && armed !== index) {
      get("cut-status").textContent = `長さ ${rods[index].length} を選び直しました。これより短くない棒に重ねます。`;
    } else {
      get("cut-status").textContent = armed === index
        ? "選択を解除しました。"
        : `長さ ${rods[index].length} を選びました。これより短くない棒に重ねます。`;
    }
    armed = armed === index ? null : index;
    renderRods();
  }

  const rowAt = (x, y) => [...rows.children].findIndex(row => {
    const bounds = row.getBoundingClientRect();
    return y >= bounds.top && y <= bounds.bottom && x >= bounds.left - 10 && x <= bounds.right + 10;
  });
  on(rows, "pointerdown", event => {
    const rod = event.target.closest("[data-rod]");
    if (!rod || rod.disabled || busy || !event.isPrimary || event.button !== 0) return;
    rod.setPointerCapture(event.pointerId);
    drag = { index: +rod.dataset.rod, x: event.clientX, y: event.clientY, id: event.pointerId, ghost: null };
  });
  on(rows, "pointermove", event => {
    if (!drag || event.pointerId !== drag.id) return;
    const x = event.clientX - drag.x;
    const y = event.clientY - drag.y;
    if (!drag.ghost && Math.hypot(x, y) <= 5) return;
    drag.ghost ||= overlay(drag.index, centerY(drag.index), "cover");
    drag.ghost.style.transform = `translate(${x}px, ${y}px)`;
    const row = rowAt(event.clientX, event.clientY);
    [...rows.children].forEach((item, index) => {
      if (index === row && row !== drag.index) item.dataset.hover = canCut(rods, drag.index, row) ? "valid" : "invalid";
      else delete item.dataset.hover;
    });
  });
  function finishPointer(event, cancel) {
    if (!drag || event.pointerId !== drag.id) return;
    const { index, ghost, x, y } = drag;
    drag = null;
    clearOverlays();
    for (const row of rows.children) delete row.dataset.hover;
    if (cancel) return;
    if (!ghost) {
      choose(index);
      return;
    }
    const target = rowAt(event.clientX, event.clientY);
    if (target !== -1 && target !== index) commitCut(index, target, { x: event.clientX - x, y: event.clientY - y });
  }
  on(rows, "pointerup", event => finishPointer(event, false));
  on(rows, "pointercancel", event => finishPointer(event, true));
  on(rows, "click", event => {
    const rod = event.target.closest("[data-rod]");
    if (rod && event.detail === 0) choose(+rod.dataset.rod);
  });
  on(rows, "keydown", event => {
    if (event.key === "Escape") {
      armed = null;
      get("cut-status").textContent = "選択を解除しました。";
      renderRods();
    }
  });
  on(get("move-controls"), "click", event => {
    const button = event.target.closest("[data-move]");
    if (!button) return;
    const source = Number(button.dataset.move);
    const signedLength = original[source] * Number(button.dataset.direction);
    walk = walkStep(walk, signedLength);
    if (Math.abs(walk.position - center) > 50) center = Math.round((walk.position + walk.last.start) / 40) * 20;
    lastInk = INKS[source];
    const start = walk.last.start;
    const change = signedLength > 0 ? `+${signedLength}` : signedLength;
    math.setTex(get("walk-tex"), `${start}${change}=${walk.position}`);
    renderWalk(true);
  });
  on(picker, "change", reset);
  on(get("reset"), "click", reset);
  await math.ready;
  reset();
  await math.render(root);
  root.dataset.ready = "true";
  return {
    destroy() {
      version++;
      listener.abort();
      for (const animation of animations) animation.cancel();
      clearOverlays();
      root.replaceChildren();
    },
  };
}
