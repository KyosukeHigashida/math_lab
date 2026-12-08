import { examples, tokens, planInfo, optimum, dual, certificate, distance } from "./model.js";

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const origin = [72, 382];
const unit = 76;
const position = ([x, y]) => [origin[0] + x * unit, origin[1] - y * unit];
let mountId = 0;
const colors = ["#f3be7b", "#9ce0c8", "#f9de8e", "#b6c7ff"];

export async function mount(root, { math = window.SiteMath } = {}) {
  await math.ready;
  const events = new AbortController(), signal = events.signal;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const helpId = `pc-keys-${++mountId}`;
  let scenario = "greedy", mode = "cargo";
  let state, assignment, heights, best, drag, chosenCargo, chosenRoute, notice, saved;
  let disposed = false, frame = 0, motion = null, queue = Promise.resolve();
  let progress = 1, velocity = 1;
  root.innerHTML = `
    <div class="pc-stage">
      <svg viewBox="0 0 606 444" role="group" aria-label="荷物と届け先。Tabで点を選びEnterで操作。" aria-describedby="${helpId}">
        <g data-map></g><g data-motion></g><g data-prompt></g>
      </svg>
      <div class="pc-legend"><span class="origin-key">出発点</span><span class="dest-key">届け先</span><span>破線は比較する計画</span></div>
    </div>
    <p class="pc-feedback" role="status"></p>
    <div class="pc-controls">
      <label>題材 <select data-scenario><option value="greedy">直線の配達</option><option value="garden">庭の配達</option></select></label>
      <label>触る対象 <select data-mode-choice><option value="cargo">荷物と輸送線</option><option value="position">点の位置</option><option value="dual">ポテンシャルの高さ</option></select></label>
      <button data-reset>リセット</button>
    </div>
    <details class="pc-lab">
      <summary>比較と再生</summary><div class="pc-controls">
        <label><input type="checkbox" data-compare> 最適な割当を重ねる</label>
        <button data-play>輸送を再生</button>
        <label>速さ <select data-speed><option value=".5">ゆっくり</option><option value="1" selected>通常</option><option value="2">速く</option></select></label>
        <button data-save>計画を保存</button><button data-restore>保存した計画に戻す</button>
        <button data-certificate>最適性を示す高さの例</button>
      </div>
    </details>
    <details><summary>操作の補足</summary><p id="${helpId}">荷物は届け先からも動かせます。出発点に戻すと割当を取り消せます。線を二本選ぶと行先を交換します。キーボードは Tab で荷物・届け先・線を選び、Enter または Space。位置や高さの編集では矢印キーで動かせます。</p></details>
    <details><summary>数学の解説</summary>
      <p>曲線は割当を読むための案内です。輸送の再生では荷物が直線を移動し、費用も直線距離で測ります。未完成の費用は分布間の距離ではありません。近い荷物を先に運ぶと、残りが遠回りすることがあります。</p>
      <p data-tex="W_1(\\mu,\\nu)=\\min_{\\pi}\\sum_{ij}d_{ij}\\pi_{ij}"></p>
      <p data-tex="|f_i-f_j|\\le d_{ij},\\qquad\\sum_i f_i(\\mu_i-\\nu_i)\\le W_1"></p>
      <p>高さの画面は見やすさのための投影です。制約は画面の傾きではなく、数式の通り実際の点間距離と高さの差で判定します。荷物一個の質量は全荷物数の逆数です。</p>
      <p data-result></p>
    </details>`;
  const svg = root.querySelector("svg"), map = svg.querySelector("[data-map]");
  const motionLayer = svg.querySelector("[data-motion]"), prompt = svg.querySelector("[data-prompt]");
  const feedback = root.querySelector(".pc-feedback");
  const source = () => tokens(state.supply);

  function reset() {
    stopMotion();
    state = structuredClone(examples[scenario]);
    assignment = source().map(() => null);
    heights = state.points.map(() => 0);
    best = optimum(state);
    chosenCargo = chosenRoute = null;
    drag = saved = null;
    notice = "";
    mode = "cargo";
    root.querySelector("[data-mode-choice]").value = mode;
    root.querySelector("[data-compare]").checked = false;
  }

  function stations() {
    return state.points.map(position);
  }
  function raised(i) {
    const [x, y] = position(state.points[i]);
    return [x, y - heights[i] * 16];
  }
  function parcelPosition(index, pointIndex = assignment[index] ?? source()[index]) {
    const [x, y] = position(state.points[pointIndex]);
    const peers = source().map((_, i) => i)
      .filter(i => (assignment[i] ?? source()[i]) === pointIndex);
    const rank = peers.indexOf(index);
    return [x + (rank < 0 ? 0 : (rank - (peers.length - 1) / 2) * 20), y - 38];
  }
  function routePath(i, destination, comparison = false) {
    const p = position(state.points[source()[i]]), q = position(state.points[destination]);
    const bend = (comparison ? 1 : -1) * (22 + i * 15);
    return `M${p}Q${(p[0] + q[0]) / 2},${(p[1] + q[1]) / 2 + bend} ${q}`;
  }
  function violations() {
    const failures = [];
    for (let i = 0; i < heights.length; i++)
      for (let j = 0; j < i; j++) {
        const delta = Math.abs(heights[i] - heights[j]);
        const bound = distance(state.points[i], state.points[j]);
        if (delta > bound + 1e-8) failures.push({ i, j, delta, bound });
      }
    return failures.sort((a, b) => (b.delta - b.bound) - (a.delta - a.bound));
  }
  function drawMap() {
    const active = document.activeElement?.dataset.focus, positions = stations();
    const routes = mode === "dual" ? "" : assignment.map((dest, i) => dest === null ? "" :
      `<g role="button" tabindex="0" aria-label="荷物${i + 1}の行先を選ぶ" data-focus="route-${i}" data-route="${i}" class="pc-route ${chosenRoute === i ? "chosen" : ""}"><path d="${routePath(i, dest)}" stroke="${colors[i]}"/><path class="pc-line-hit" d="${routePath(i, dest)}"/></g>`).join("");
    const ghost = mode !== "dual" && root.querySelector("[data-compare]").checked
      ? best.assignment.map((dest, i) => `<path class="pc-best" d="${routePath(i, dest, true)}"/>`).join("") : "";
    const heightScene = mode === "dual" ? `
      ${positions.map((p, i) => `<path class="pc-stem" d="M${p}L${raised(i)}"/>`).join("")}
      ${violations().map(({i, j}) => `<path class="pc-violation" d="M${positions[i]}L${positions[j]}M${raised(i)}L${raised(j)}"/>`).join("")}
      ${positions.map((_, i) => `<g data-height="${i}" data-focus="height-${i}" tabindex="0" role="button" aria-label="点${i+1}の高さ ${heights[i].toFixed(2)}。上下矢印で調整">
        <circle class="pc-handle" cx="${raised(i)[0]}" cy="${raised(i)[1]}" r="14"/>
        <text x="${raised(i)[0]}" y="${raised(i)[1]-19}" class="pc-y-value">${heights[i].toFixed(1)}</text>
      </g>`).join("")}` : "";
    map.innerHTML = `
      <path class="pc-grid" d="${Array.from({length: 7}, (_, i) => `M${origin[0] + i * unit},44V396`).join("")} ${Array.from({length:5},(_,i)=>`M53,${origin[1] - i*unit}H554`).join("")}"/>
      ${ghost}${routes}
      ${positions.map(([x, y], i) => {
        const supply = state.supply[i] > 0;
        const capacity = state.supply[i] || state.demand[i];
        return `<g data-station="${i}" data-focus="station-${i}" ${mode === "dual" ? "" : 'tabindex="0" role="button"'}
          aria-label="${supply ? "出発点" : "届け先"} ${i+1}、容量 ${capacity}">
          ${supply
            ? `<circle class="pc-supply" cx="${x}" cy="${y}" r="20"/>`
            : `<rect class="pc-dest" x="${x-20}" y="${y-20}" width="40" height="40" rx="7"/>`}
          <text class="pc-name" x="${x}" y="${y+39}">${supply ? "出発" : "届け先"}${i+1}</text>
          <text class="pc-capacity" x="${x}" y="${y+5}">${capacity}</text>
        </g>`;
      }).join("")}
      ${heightScene}
      ${mode === "cargo" ? assignment.map((_, i) => {
        const [x, y] = parcelPosition(i);
        return `<g data-parcel="${i}" data-focus="parcel-${i}" tabindex="0" role="button" aria-label="荷物${i+1}、${assignment[i] === null ? "未配達" : "届け先"+(assignment[i]+1)}">
          <circle class="pc-touch" cx="${x}" cy="${y}" r="19"/>
          <circle class="pc-parcel ${chosenCargo === i ? "chosen" : ""}" cx="${x}" cy="${y}" r="11" fill="${colors[i]}"/>
        </g>`;
      }).join("") : ""}`;
    if (active) map.querySelector(`[data-focus="${active}"]`)?.focus({ preventScroll: true });
    drawMotion();
  }
  function drawMotion() {
    const sourceIds = source();
    if (motion?.docking) {
      const t = clamp(progress * 3, 0, 1);
      motionLayer.innerHTML = motion.docking.map(({ i, from }) => {
        const [x, y] = parcelPosition(i);
        return `<circle class="pc-moving" cx="${from[0] + (x-from[0])*t}" cy="${from[1] + (y-from[1])*t}" r="11" fill="${colors[i]}"/>`;
      }).join("");
      return;
    }
    motionLayer.innerHTML = motion ? assignment.map((dest, i) => {
      if (dest === null) return "";
      const [ax, ay] = position(state.points[sourceIds[i]]);
      const [bx, by] = position(state.points[dest]);
      const duration = Math.max(.08, distance(state.points[sourceIds[i]], state.points[dest]) / Math.hypot(6, 4.4));
      const t = Math.min(1, progress / duration);
      return `<circle class="pc-moving" cx="${ax + (bx - ax)*t}" cy="${ay + (by - ay)*t}" r="11" fill="${colors[i]}"/>`;
    }).join("") : "";
  }
  function stopMotion() {
    cancelAnimationFrame(frame);
    frame = 0;
    motion = null;
    motionLayer?.replaceChildren();
    root.querySelector("[data-play]").textContent = "輸送を再生";
    root.classList.remove("pc-playing");
  }
  function tick(now) {
    if (!motion || motion.paused || disposed) return;
    if (motion.previous !== null) progress += Math.min(now-motion.previous, 60) * velocity / 1700;
    motion.previous = now;
    drawMotion();
    if (progress >= (motion.docking ? 1/3 : 1)) { stopMotion(); draw(); return; }
    frame = requestAnimationFrame(tick);
  }
  function play() {
    if (reduced.matches) {
      notice = "動きを減らす設定です。輸送線の始点と終点を比較できます。";
      draw();
      return;
    }
    if (motion) {
      motion.paused = !motion.paused;
      motion.previous = null;
      cancelAnimationFrame(frame);
      if (!motion.paused) frame = requestAnimationFrame(tick);
    } else {
      if (!assignment.some(i => i !== null)) return;
      progress = 0;
      motion = { paused: false, previous: null };
      root.classList.add("pc-playing");
      frame = requestAnimationFrame(tick);
    }
    root.querySelector("[data-play]").textContent = motion.paused ? "再開" : "一時停止";
  }

  function draw({renderMath = true} = {}) {
    drawMap();
    const info = planInfo(state, assignment), value = dual(state, heights);
    const failure = mode === "dual" ? violations()[0] : null;
    const checked = root.querySelector("[data-compare]").checked;
    const placed = assignment.filter(i=>i !== null).length;
    const optimal = Math.abs(value.value - best.normalized) < 1e-7 && value.feasible;
    root.dataset.complete = String(info.complete);
    root.dataset.cost = String(info.cost);
    root.dataset.optimum = String(best.cost);
    root.dataset.dualFeasible = String(value.feasible);
    root.dataset.dualOptimal = String(optimal);
    feedback.textContent = mode === "dual"
      ? failure
        ? `点${failure.i+1}と点${failure.j+1}：高さの差 ${failure.delta.toFixed(2)} が距離 ${failure.bound.toFixed(2)} を超えています。`
        : `距離の制約を満たす高さです。下界 ${value.value.toFixed(2)}${optimal ? " は最適費用と一致します。" : "。"}`
      : `${placed}/${assignment.length} 個を配達 · ${info.complete ? "費用" : "ここまでの費用"} ${info.normalized.toFixed(2)}${checked ? ` · 最適 ${best.normalized.toFixed(2)}` : ""}。${notice ? " " + notice : ""}`;
    root.querySelector("[data-play]").disabled = !placed || mode === "dual";
    root.querySelector("[data-save]").disabled = !info.complete;
    root.querySelector("[data-restore]").disabled = !saved;
    root.querySelector("[data-result]").dataset.tex = `\\text{費用総和}=${info.cost.toFixed(2)},\\quad W_1=${best.normalized.toFixed(2)}`;
    if (renderMath) queue = queue.then(() => disposed ? undefined : math.render(root));
  }
  function dock(docking) {
    if (reduced.matches) return;
    stopMotion();
    progress = 0;
    motion = { paused: false, previous: null, docking };
    root.classList.add("pc-playing");
    root.querySelector("[data-play]").textContent = "一時停止";
    drawMotion();
    frame = requestAnimationFrame(tick);
  }
  function assign(index, destination, from = parcelPosition(index)) {
    stopMotion();
    const next = [...assignment];
    next[index] = destination;
    const info = planInfo(state, next);
    if (info.valid) {
      assignment = next;
      notice = destination === null ? "荷物を出発点に戻しました。" : "";
    } else notice = "届け先がいっぱいです。二本の輸送線を選ぶと行先を交換できます。";
    chosenCargo = chosenRoute = null;
    draw();
    if (info.valid) dock([{ i: index, from }]);
  }
  function routeChoice(index) {
    stopMotion();
    if (chosenRoute === index) chosenRoute = null;
    else if (chosenRoute === null) {
      chosenRoute = index;
      notice = "交換するもう一本の線を選んでください。";
    } else {
      const previous = [index, chosenRoute].map(i => ({ i, from: parcelPosition(i) }));
      [assignment[index], assignment[chosenRoute]] = [assignment[chosenRoute], assignment[index]];
      chosenRoute = null;
      notice = "二本の線の行先を交換しました。";
      draw();
      dock(previous);
      return;
    }
    draw();
  }
  function setPoint(index, x, y) {
    state.points[index] = [clamp(x,0,6), clamp(y,0,4.4)];
    heights.fill(0);
    best = optimum(state);
  }
  function coords(event) {
    const p = new DOMPoint(event.clientX,event.clientY).matrixTransform(svg.getScreenCTM().inverse());
    return [p.x,p.y];
  }
  function drawPrompt(point) {
    const [x,y] = parcelPosition(drag.index);
    prompt.innerHTML = `<path class="pc-drag-line" d="M${x},${y}L${point}"/><circle class="pc-moving" cx="${point[0]}" cy="${point[1]}" r="11" fill="${colors[drag.index]}"/>`;
  }
  svg.addEventListener("pointerdown", event => {
    if (event.button !== 0 || drag) return;
    const item = event.target.closest("[data-parcel], [data-height], [data-station]");
    if (!item) return;
    let index;
    if (mode === "cargo" && item.dataset.parcel !== undefined) index = Number(item.dataset.parcel);
    if (mode === "position" && item.dataset.station !== undefined) index = Number(item.dataset.station);
    if (mode === "dual" && item.dataset.height !== undefined) index = Number(item.dataset.height);
    if (index === undefined) return;
    stopMotion();
    const point = coords(event);
    drag = { index, id: event.pointerId, at: point, startHeight: heights[index], moved: false };
    if (mode === "cargo") drawPrompt(point);
    svg.setPointerCapture(drag.id);
    event.preventDefault();
  }, {signal});
  svg.addEventListener("pointermove", event => {
    if (drag?.id !== event.pointerId) return;
    const point = coords(event);
    if (distance(point, drag.at) > 5) drag.moved = true;
    if (!drag.moved) return;
    if (mode === "cargo") drawPrompt(point);
    else if (mode === "position") {
      setPoint(drag.index, (point[0]-origin[0])/unit, (origin[1]-point[1])/unit);
      draw({renderMath: false});
    } else {
      setHeight(drag.index, drag.startHeight + (drag.at[1]-point[1])/16);
      draw({renderMath: false});
    }
  }, {signal});
  svg.addEventListener("pointerup", event => {
    if (drag?.id !== event.pointerId) return;
    const { index, moved } = drag;
    drag = null;
    prompt.replaceChildren();
    if (mode !== "cargo") { draw(); return; }
    if (!moved) {
      chosenCargo = chosenCargo === index ? null : index;
      notice = chosenCargo === null ? "" : "届け先を選んでください。";
      draw();
      return;
    }
    const point = coords(event);
    const candidates = stations().map((p, i) => ({ i, d: distance(p,point) }))
      .filter(({i,d}) => d < 27 && (state.demand[i] || source()[index] === i)).sort((a,b)=>a.d-b.d);
    const destination = candidates[0]?.i;
    if (destination !== undefined) assign(index, state.demand[destination] ? destination : null, point);
  }, {signal});
  svg.addEventListener("pointercancel", () => { drag = null; prompt.replaceChildren(); }, {signal});
  function setHeight(index, value) {
    const [,y] = position(state.points[index]);
    heights[index] = clamp(value, (y - 406) / 16, (y - 32) / 16);
  }
  function activate(item) {
    if (item.dataset.route !== undefined) routeChoice(Number(item.dataset.route));
    else if (mode === "cargo" && item.dataset.parcel !== undefined) {
      chosenCargo = Number(item.dataset.parcel);
      notice = "届け先を選んでください。";
      draw();
    } else if (mode === "cargo" && chosenCargo !== null && item.dataset.station !== undefined) {
      const i = Number(item.dataset.station);
      if (state.demand[i]) assign(chosenCargo,i);
      else if (source()[chosenCargo] === i) assign(chosenCargo,null);
    }
  }
  svg.addEventListener("click", e => {
    const item = e.target.closest("[data-route], [data-station]");
    if (item) activate(item);
  }, {signal});
  svg.addEventListener("keydown", e => {
    const item = e.target.closest("[data-focus]");
    if (!item) return;
    if (e.key === "Enter" || e.key === " ") activate(item);
    else if (mode === "dual" && item.dataset.height !== undefined && ["ArrowUp","ArrowDown"].includes(e.key)) {
      const i = Number(item.dataset.height);
      setHeight(i, heights[i] + (e.key === "ArrowUp" ? .25 : -.25));
      draw();
    } else if (mode === "position" && item.dataset.station !== undefined && e.key.startsWith("Arrow")) {
      const i = Number(item.dataset.station), [x,y] = state.points[i];
      setPoint(i, x + (e.key === "ArrowRight" ? .15 : e.key === "ArrowLeft" ? -.15 : 0),
        y + (e.key === "ArrowUp" ? .15 : e.key === "ArrowDown" ? -.15 : 0));
      draw();
    } else return;
    e.preventDefault();
  }, {signal});
  root.addEventListener("change", e => {
    if (e.target.hasAttribute("data-speed")) { velocity = Number(e.target.value); return; }
    if (e.target.hasAttribute("data-scenario")) { scenario = e.target.value; reset(); }
    if (e.target.hasAttribute("data-mode-choice")) { mode = e.target.value; stopMotion(); }
    draw();
  }, {signal});
  root.addEventListener("click", e => {
    const item = e.target.closest("button");
    if (!item) return;
    if (item.hasAttribute("data-play")) { play(); return; }
    stopMotion();
    if (item.hasAttribute("data-reset")) reset();
    else if (item.hasAttribute("data-save")) { saved = [...assignment]; notice = "今の計画を保存しました。"; }
    else if (item.hasAttribute("data-restore")) assignment = [...saved];
    else if (item.hasAttribute("data-certificate")) {
      mode = "dual";
      root.querySelector("[data-mode-choice]").value = mode;
      heights = certificate(state);
      const lower = Math.max(...heights.map((h,i)=>(position(state.points[i])[1]-406)/16-h));
      const upper = Math.min(...heights.map((h,i)=>(position(state.points[i])[1]-32)/16-h));
      if (lower<=upper) heights = heights.map(h=>h+clamp(0,lower,upper));
    }
    draw();
  }, {signal});
  reduced.addEventListener("change", () => { if (reduced.matches) { stopMotion(); draw(); } }, {signal});
  document.addEventListener("visibilitychange", () => { if (document.hidden && motion && !motion.paused) play(); }, {signal});
  reset();
  draw();
  await queue;
  root.dataset.ready = "true";
  return { destroy() {
    disposed = true;
    stopMotion();
    events.abort();
    root.replaceChildren();
    delete root.dataset.ready;
  }};
}
