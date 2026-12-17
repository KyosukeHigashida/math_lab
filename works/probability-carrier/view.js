import { playbackControl } from "../../assets/playback-control.js";
import { examples, tokens, planInfo, optimum, dual, certificate, distance, transportFrame, massAtPositions } from "./model.js";

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const origin = [72, 382];
const unit = 76;
const interaction = { pickupRadius: 20, landingRadius: 24, dockMs: 340, transportMs: 2700 };
const position = ([x, y]) => [origin[0] + x * unit, origin[1] - y * unit];
let mountId = 0;
const colors = ["#f3be7b", "#9ce0c8", "#f9de8e", "#b6c7ff"];
const grid = `<path class="pc-grid" d="${Array.from({length: 7}, (_, i) => `M${origin[0] + i * unit},44V396`).join("")} ${Array.from({length:5},(_,i)=>`M53,${origin[1] - i*unit}H554`).join("")}"/>`;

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
      <div class="pc-viewport" data-work-surface="荷物と輸送経路を描く座標面"><svg class="pc-map" viewBox="0 0 606 444" role="group" aria-label="荷物と届け先。Tabで点を選びEnterで操作。" aria-describedby="${helpId}">
        <g data-map></g><g data-motion></g><g data-prompt></g>
      </svg>
      <div class="pc-distributions" hidden>
        <figure><figcaption>自分の計画 <span>途中費用 <span data-own-cost></span></span></figcaption><svg role="img" aria-label="自分の計画の途中の分布"><g data-own-atoms></g></svg></figure>
        <figure><figcaption><span data-reference-title>最適な計画</span> <span>途中費用 <span data-reference-cost></span></span></figcaption><svg role="img" aria-label="比較計画の途中の分布"><g data-reference-atoms></g></svg></figure>
      </div>
      </div><div class="pc-legend"><span class="origin-key">● 出発</span><span class="dest-key">■ 到着</span><span data-reference-key hidden></span><span data-mass-key hidden></span><span data-height-key hidden>破線は高さの制約を超えた点の組</span></div>
    </div>
    <p class="pc-feedback" role="status"></p>
    <section class="pc-lab" aria-label="輸送の比較">
      <div class="pc-controls pc-run" data-control-strip>
        <button data-control="primary" data-play>輸送を再生</button>
        <label>速さ <select data-speed><option value=".5">ゆっくり</option><option value="1" selected>通常</option><option value="2">速く</option></select></label>
      </div>
      <label class="pc-timeline">輸送の途中 <input type="range" data-time min="0" max="1000" value="1000"></label>
      <p class="pc-frame-caption" data-frame-caption></p>
      <button data-control="outline" data-edit-plan disabled>割当の編集に戻る</button>
      <div class="pc-controls pc-compare-options">
        <label><input type="checkbox" data-compare> 最適な計画を比較</label>
        <label><input type="checkbox" data-saved-reference> 保存した計画を比較</label>
        <label data-layout-control>見比べ方 <select data-compare-layout><option value="split">並べる</option><option value="overlay">重ねる</option></select></label>
      </div>
      <details class="pc-storage"><summary>保存と復元</summary>
      <div class="pc-controls pc-memory" data-control-strip>
        <button data-control="outline" data-save>計画を保存</button><button data-control="quiet" data-restore>保存した計画に戻す</button>
      </div></details>
    </section>
    <section class="pc-height-controls" aria-label="高さの実験" hidden>
      <p>丸い先端を上下へ動かし、どの二点で高さの差が距離を超えるか確かめよう。</p>
      <button data-certificate>最適性を示す高さの例</button>
    </section>
    <div class="pc-controls" data-control-strip>
      <label>題材 <select data-control="outline" data-scenario><option value="greedy">直線の配達</option><option value="garden">庭の配達</option></select></label>
      <label>触る対象 <select data-control="outline" data-mode-choice><option value="cargo">荷物と輸送線</option><option value="position">点の位置</option><option value="dual">ポテンシャルの高さ</option></select></label>
      <button data-control="quiet" data-reset>リセット</button>
    </div>
    <details><summary>操作の補足</summary><p id="${helpId}">荷物は届け先からも動かせます。出発点に戻すと割当を取り消せます。線を二本選ぶと行き先を交換します。キーボードは Tab で荷物・届け先・線を選び、Enter または Space。位置や高さの編集では矢印キーで動かせます。</p></details>
    <details><summary>操作と図の読み方</summary>
      <p>「重ねる」では、破線の輪が比較する計画を表します。費用は、配達した荷物の道のりの合計を、未配達の分も含む荷物の総数で割った値です。</p>
      <p data-result></p>
      <p>右の値は、すべての配達を終えた計画のうち最も小さい費用です。</p>
    </details>`;
  const svg = root.querySelector("svg"), map = svg.querySelector("[data-map]");
  const motionLayer = svg.querySelector("[data-motion]"), prompt = svg.querySelector("[data-prompt]");
  const feedback = root.querySelector(".pc-feedback");
  const source = () => tokens(state.supply);
  const timeline = root.querySelector("[data-time]");
  const caption = root.querySelector("[data-frame-caption]");
  const savedToggle = root.querySelector("[data-saved-reference]");
  const bestToggle = root.querySelector("[data-compare]");
  const reference = () => savedToggle.checked && saved ? saved : bestToggle.checked ? best.assignment : null;
  const playButton = root.querySelector("[data-play]");
  function updatePlay(label) { playbackControl(playButton, label, mode !== "dual" && planInfo(state, assignment).complete); }
  const referenceKey = root.querySelector("[data-reference-key]");
  const massKey = root.querySelector("[data-mass-key]");
  const distribution = root.querySelector(".pc-distributions");
  const ownAtoms = root.querySelector("[data-own-atoms]");
  const referenceAtoms = root.querySelector("[data-reference-atoms]");
  const layout = root.querySelector("[data-compare-layout]");
  const experiment = root.querySelector(".pc-lab");
  const heightControls = root.querySelector(".pc-height-controls");

  let exchanged = [];

  function reset() {
    cancelDrag();
    exchanged = [];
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
    bestToggle.checked = savedToggle.checked = false;
    layout.value = "split";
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
    // A line experiment should read as a line. The full canvas remains available
    // for vertical editing and whenever the points have left that line.
    const onLine = mode === "cargo" && state.points.every(([, y]) => Math.abs(y - 2) < 1e-8);
    const xs = positions.map(([x]) => x);
    const padding = 54;
    const left = Math.min(...xs) - padding;
    const width = Math.max(...xs) - left + padding;
    svg.setAttribute("viewBox", onLine ? `${left} 115 ${Math.max(380, width)} 207` : "0 0 606 444");
    const viewBox = svg.getAttribute("viewBox");
    for (const atoms of [ownAtoms, referenceAtoms]) atoms.ownerSVGElement.setAttribute("viewBox", viewBox);
    const available = assignment.map((dest, index) => dest === null ? null : index).filter(index => index !== null);
    const choices = available.length === 2 || chosenRoute !== null ? available : [];
    const routes = mode === "dual" ? "" : assignment.map((dest, i) => {
      if (dest === null) return "";
      const [ax, ay] = positions[source()[i]], [bx, by] = positions[dest];
      const path = routePath(i, dest);
      return `<g role="button" tabindex="0" aria-pressed="${chosenRoute === i}" aria-label="荷物${i + 1}の出発${source()[i] + 1}から到着${dest + 1}への線"
          data-focus="route-${i}" data-route="${i}" class="pc-route ${chosenRoute === i ? "chosen" : ""}">
        ${choices.includes(i) || exchanged.includes(i) ? `<path class="pc-route-choice ${exchanged.includes(i) ? 'pc-exchanged' : ''}" d="${path}"/>` : ''}
        <path class="pc-route-ink" d="${path}" stroke="${colors[i]}"/>
        <circle class="pc-route-end" cx="${ax}" cy="${ay}" r="24" stroke="${colors[i]}"/>
        <rect class="pc-route-end" x="${bx-24}" y="${by-24}" width="48" height="48" rx="8" stroke="${colors[i]}"/>
        <path class="pc-line-hit" d="${path}"/>
      </g>`;
    }).join("");
    const comparison = reference();
    const ghost = mode !== "dual" && comparison
      ? comparison.map((dest, i) => `<path class="pc-best" d="${routePath(i, dest, true)}"/>`).join("") : "";
    const heightScene = mode === "dual" ? `
      ${positions.map((p, i) => `<path class="pc-stem" d="M${p}L${raised(i)}"/>`).join("")}
      ${violations().map(({i, j}) => `<path class="pc-violation" d="M${positions[i]}L${positions[j]}M${raised(i)}L${raised(j)}"/>`).join("")}
      ${positions.map((_, i) => `<g data-height="${i}" data-focus="height-${i}" tabindex="0" role="button" aria-label="点${i+1}の高さ ${heights[i].toFixed(2)}。上下矢印で調整">
        <circle class="pc-handle" cx="${raised(i)[0]}" cy="${raised(i)[1]}" r="14"/>
        <text x="${raised(i)[0]}" y="${raised(i)[1]-19}" class="pc-y-value">${heights[i].toFixed(1)}</text>
      </g>`).join("")}` : "";
    map.innerHTML = `
      ${grid}
      ${ghost}${routes}
      ${positions.map(([x, y], i) => {
        const supply = state.supply[i] > 0;
        const capacity = state.supply[i] || state.demand[i];
        const available = !supply && mode === "cargo" && chosenCargo !== null && canDeliver(chosenCargo, i);
        return `<g data-station="${i}" data-focus="station-${i}" data-available="${available}" ${mode === "dual" ? "" : 'tabindex="0" role="button"'}
          aria-label="${supply ? "出発点" : "届け先"} ${i+1}、容量 ${capacity}">
          ${supply
            ? `<circle class="pc-supply" cx="${x}" cy="${y}" r="20"/>`
            : `<rect class="pc-dest" x="${x-20}" y="${y-20}" width="40" height="40" rx="7"/>`}
          <text class="pc-name" x="${x}" y="${y+42}">${supply ? "出発" : "到着"}${i+1}</text>
          <text class="pc-capacity" x="${x}" y="${y+5}">${capacity}</text>
        </g>`;
      }).join("")}
      ${heightScene}
      ${mode === "cargo" ? assignment.map((_, i) => {
        const [x, y] = parcelPosition(i);
        return `<g data-parcel="${i}" data-focus="parcel-${i}" tabindex="0" role="button" aria-label="荷物${i+1}、${assignment[i] === null ? "未配達" : "届け先"+(assignment[i]+1)}">
          <circle class="pc-touch" cx="${x}" cy="${y}" r="19"/>
          <path class="pc-station-tether" d="M${x},${y+13}L${x},${y+18}" stroke="${colors[i]}"/>
          <circle class="pc-parcel ${chosenCargo === i ? "chosen" : ""}" cx="${x}" cy="${y}" r="13" fill="${colors[i]}"/>
        </g>`;
      }).join("") : ""}`;
    if (active) map.querySelector(`[data-focus="${active}"]`)?.focus({ preventScroll: true });
    drawMotion();
  }
  function drawMotion() {
    const compared = reference();
    const transporting = Boolean(motion && !motion.docking);
    const splitAvailable = compared && layout.value === "split" && mode !== "dual";
    const split = transporting && splitAvailable;
    distribution.hidden = !split;
    svg.classList.toggle("pc-map-hidden", Boolean(split));
    svg.toggleAttribute("inert", Boolean(split));
    layout.disabled = mode === "dual" || !compared;
    massKey.hidden = !transporting;
    referenceKey.hidden = mode === "dual" || !compared || Boolean(split);
    const legendText = "破線は比較する計画";
    if (referenceKey.textContent !== legendText) referenceKey.textContent = legendText;
    if (motion?.docking) {
      const t = 1 - (1 - clamp(progress, 0, 1)) ** 3;
      motionLayer.innerHTML = motion.docking.map(({ i, from }) => {
        const [x, y] = parcelPosition(i);
        return `<circle class="pc-moving" cx="${from[0] + (x-from[0])*t}" cy="${from[1] + (y-from[1])*t}" r="11" fill="${colors[i]}"/>`;
      }).join("");
      return;
    }
    if (!motion) {
      root.querySelector("[data-edit-plan]").disabled = true;
      motionLayer.replaceChildren();
      ownAtoms.replaceChildren();
      referenceAtoms.replaceChildren();
      timeline.value = "1000";
      caption.textContent = planInfo(state, assignment).complete ? "再生するか、つまみを動かして途中の様子を見てみましょう。" : "すべて届けると途中の分布を追えます。";
      return;
    }
    const current = transportFrame(state, assignment, progress);
    root.querySelector("[data-edit-plan]").disabled = false;
    const other = compared ? transportFrame(state, compared, progress) : null;
    const start = source().map(index => position(state.points[index]));
    const trails = (points, referenceMarks) => points.map((point, index) => {
      const [x, y] = position(point);
      return `<path class="${referenceMarks ? 'pc-reference-trail' : 'pc-travelled'}" d="M${start[index]}L${x},${y}" stroke="${colors[index]}"/>`;
    }).join("");
    const marks = (points, referenceMarks, outlined) => massAtPositions(points).map(({point, indices}) => {
      const [x,y] = position(point);
      const count = indices.length;
      const radius = (outlined ? 17 : split ? 15 : 11) * Math.sqrt(count);
      const fill = outlined ? "none" : count > 1 ? "#f4e4ad" : colors[indices[0]];
      return `<circle cx="${x}" cy="${y}" class="${referenceMarks ? 'pc-reference-mass' : 'pc-moving'} ${outlined ? 'pc-outline' : ''}" r="${radius}" fill="${fill}" data-mass-count="${count}"/>
        ${count > 1 && !outlined ? `<text x="${x}" y="${y}" class="pc-mass-count">${count}</text>` : ""}`;
    }).join("");
    if (split) {
      const footprints = stations().map(([x,y], index) => state.supply[index]
        ? `<circle class="pc-footprint origin-key" cx="${x}" cy="${y}" r="12"/>`
        : `<rect class="pc-footprint dest-key" x="${x-11}" y="${y-11}" width="22" height="22" rx="3"/>`).join("");
      const background = grid + footprints;
      ownAtoms.innerHTML = background + trails(current.points, false) + marks(current.points, false, false);
      referenceAtoms.innerHTML = background + trails(other.points, true) + marks(other.points, true, false);
      root.querySelector("[data-own-cost]").textContent = current.cost.toFixed(2);
      root.querySelector("[data-reference-cost]").textContent = other.cost.toFixed(2);
      const title = root.querySelector("[data-reference-title]");
      const referenceName = savedToggle.checked ? "保存した計画" : "最適な計画";
      if (title.textContent !== referenceName) title.textContent = referenceName;
      motionLayer.replaceChildren();
    } else {
      ownAtoms.replaceChildren();
      referenceAtoms.replaceChildren();
      motionLayer.innerHTML = trails(current.points, false) + (other ? trails(other.points, true) : "") +
        marks(current.points, false, false) + (other ? marks(other.points, true, true) : "");
    }
    const massText = `一粒の質量は全体の1/${start.length}。数字は同じ場所にある粒の数。`;
    if (massKey.textContent !== massText) massKey.textContent = massText;
    timeline.value = String(Math.round(Math.min(1, progress) * 1000));
    root.dataset.transportTime = Math.min(1, progress).toFixed(3);
    caption.textContent = split
      ? `${Math.round(Math.min(1, progress) * 100)}% · 二つの図は同じ時刻・同じ縮尺`
      : `${Math.round(Math.min(1, progress) * 100)}% · ここまでの費用 ${current.cost.toFixed(2)}${other ? ` ／ 比較 ${other.cost.toFixed(2)}` : ''}`;
  }
  function stopMotion({ updateButton = true } = {}) {
    cancelAnimationFrame(frame);
    frame = 0;
    motion = null;
    delete root.dataset.transportTime;
    motionLayer?.replaceChildren();
    for (const item of map.querySelectorAll("[data-docking]")) delete item.dataset.docking;
    if (updateButton && state && assignment) updatePlay("輸送を再生");
    root.classList.remove("pc-playing");
    root.classList.remove("pc-transporting");
  }
  function tick(now) {
    if (!motion || motion.paused || disposed) return;
    if (motion.previous !== null) progress += Math.min(now-motion.previous, 60) / (motion.docking ? interaction.dockMs : interaction.transportMs / velocity);
    motion.previous = now;
    drawMotion();
    if (motion.docking && progress >= 1) { stopMotion(); drawMotion(); return; }
    if (progress >= 1) {
      motion.paused = true;
      updatePlay("最初から再生");
      return;
    }
    frame = requestAnimationFrame(tick);
  }
  function inspect(time, label) {
    if (!planInfo(state, assignment).complete || mode === "dual") return;
    stopMotion({ updateButton: false });
    progress = time;
    motion = { paused: true, previous: null };
    root.classList.add("pc-playing");
    root.classList.add("pc-transporting");
    updatePlay(label ?? (time >= 1 ? "最初から再生" : "ここから再生"));
    drawMotion();
  }
  function play() {
    if (!planInfo(state, assignment).complete || mode === "dual") return;
    if (reduced.matches) {
      const time = !motion || progress >= 1 ? 0 : Math.min(1, progress + .25);
      inspect(time, time >= 1 ? "最初の時刻を見る" : "次の時刻を見る");
      return;
    }
    if (!motion || motion.docking || progress >= 1) inspect(0, "一時停止");
    motion.paused = !motion.paused;
    motion.previous = null;
    cancelAnimationFrame(frame);
    if (!motion.paused) frame = requestAnimationFrame(tick);
    updatePlay(motion.paused ? "再開" : "一時停止");
  }

  function draw({renderMath = true} = {}) {
    drawMap();
    const info = planInfo(state, assignment), value = dual(state, heights);
    const failure = mode === "dual" ? violations()[0] : null;
    const comparison = reference();
    const placed = assignment.filter(i=>i !== null).length;
    const optimal = Math.abs(value.value - best.normalized) < 1e-7 && value.feasible;
    experiment.hidden = mode === "dual";
    heightControls.hidden = mode !== "dual";
    root.querySelector("[data-height-key]").hidden = mode !== "dual";
    root.dataset.complete = String(info.complete);
    root.dataset.mode = mode;
    root.dataset.cost = String(info.cost);
    root.dataset.optimum = String(best.cost);
    root.dataset.dualFeasible = String(value.feasible);
    root.dataset.dualOptimal = String(optimal);
    const message = mode === "dual"
      ? failure
        ? `点${failure.i+1}と点${failure.j+1}：高さの差 ${failure.delta.toFixed(2)} が距離 ${failure.bound.toFixed(2)} を超えています。`
        : `距離の制約を満たす高さです。下界 ${value.value.toFixed(2)}${optimal ? " は最適費用と一致します。" : "。"}`
      : `${placed}/${assignment.length} 個を配達${placed ? ` · ${info.complete ? "費用" : "割当済みの費用"} ${info.normalized.toFixed(2)}` : ""}${comparison ? ` · 比較 ${planInfo(state, comparison).normalized.toFixed(2)}` : ""}。${notice ? " " + notice : ""}`;
    if (!drag && feedback.textContent !== message) feedback.textContent = message;
    timeline.disabled = !info.complete || mode === "dual";
    updatePlay(playButton.textContent);
    savedToggle.disabled = !saved;
    root.querySelector("[data-save]").disabled = !info.complete;
    root.querySelector("[data-restore]").disabled = !saved;
    root.querySelector("[data-result]").dataset.tex = `\\text{${info.complete ? "費用" : "割当済みの費用"}}=${info.normalized.toFixed(2)},\\quad W_1=${best.normalized.toFixed(2)}`;
    if (renderMath) queue = queue.then(() => disposed ? undefined : math.render(root));
  }
  function dock(docking) {
    if (reduced.matches) return;
    stopMotion();
    progress = 0;
    motion = { paused: false, previous: null, docking };
    for (const { i } of docking) map.querySelector(`[data-parcel="${i}"]`).dataset.docking = "true";
    root.classList.add("pc-playing");
    drawMotion();
    frame = requestAnimationFrame(tick);
  }
  function assign(index, destination, from = parcelPosition(index)) {
    stopMotion();
    exchanged = [];
    const next = [...assignment];
    next[index] = destination;
    const info = planInfo(state, next);
    if (info.valid) {
      assignment = next;
      notice = destination === null ? "荷物を出発点に戻しました。" : "";
    } else notice = "届け先がいっぱいです。二本の輸送線を選ぶと行き先を交換できます。";
    chosenCargo = chosenRoute = null;
    draw();
    if (info.valid) dock([{ i: index, from }]);
  }
  function routeChoice(index) {
    stopMotion();
    exchanged = [];
    if (chosenRoute === index) chosenRoute = null;
    else if (chosenRoute === null) {
      chosenRoute = index;
      notice = "交換するもう一本の線を選んでください。";
    } else {
      const previousCost = planInfo(state, assignment).normalized;
      exchanged = [index, chosenRoute];
      const previous = exchanged.map(i => ({ i, from: parcelPosition(i) }));
      [assignment[index], assignment[chosenRoute]] = [assignment[chosenRoute], assignment[index]];
      chosenRoute = null;
      const change = planInfo(state, assignment).normalized - previousCost;
      notice = `二本の線の行き先を交換。費用差 ${change > 0 ? '+' : ''}${change.toFixed(2)}。`;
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
  function canDeliver(index, target) {
    return Boolean(state.demand[target]) && assignment.filter((destination, i) => i !== index && destination === target).length < state.demand[target];
  }
  function nearest(points, event, radius, eligible = () => true) {
    const matrix = svg.getScreenCTM();
    if (!matrix) return undefined;
    let closest, bestDistance = radius;
    points.forEach(([x, y], i) => {
      if (!eligible(i)) return;
      const screen = new DOMPoint(x, y).matrixTransform(matrix);
      const distance = Math.hypot(screen.x - event.clientX, screen.y - event.clientY);
      if (distance < bestDistance) {
        closest = i;
        bestDistance = distance;
      }
    });
    return closest;
  }
  function stationAt(index, event) {
    return nearest(stations(), event, interaction.landingRadius, i => state.demand[i] || source()[index] === i);
  }
  function drawPrompt(point, event) {
    const [x,y] = parcelPosition(drag.index);
    const station = stationAt(drag.index, event);
    const landing = station === undefined ? "" : (() => {
      const [u,v] = position(state.points[station]);
      const open = station === source()[drag.index] || canDeliver(drag.index, station);
      return `<rect class="pc-landing ${open ? 'open' : 'full'}" x="${u-26}" y="${v-26}" width="52" height="52" rx="9"/>
        ${open ? '' : `<path class="pc-full-mark" d="M${u-7},${v-7}l14,14m-14,0l14,-14"/>`}`;
    })();
    prompt.innerHTML = `${landing}<path class="pc-drag-line" d="M${x},${y}L${point}"/><circle class="pc-moving" cx="${point[0]}" cy="${point[1]}" r="13" fill="${colors[drag.index]}"/>`;
  }
  svg.addEventListener("pointerdown", event => {
    if (event.button !== 0 || drag) return;
    // Keep the generous hit areas in screen pixels. Resolve overlap by the
    // nearest centre so a larger target cannot shadow its neighbour.
    const index = mode === "cargo"
      ? nearest(assignment.map((_, i) => parcelPosition(i)), event, interaction.pickupRadius)
      : nearest(mode === "dual" ? heights.map((_, i) => raised(i)) : stations(), event, interaction.pickupRadius);
    if (index === undefined) return;
    stopMotion();
    const point = coords(event);
    drag = { index, id: event.pointerId, at: point, startHeight: heights[index], moved: false };
    if (mode === "cargo") drawPrompt(point, event);
    svg.setPointerCapture(drag.id);
    event.preventDefault();
  }, {signal});
  svg.addEventListener("pointermove", event => {
    if (drag?.id !== event.pointerId) return;
    const point = coords(event);
    if (distance(point, drag.at) > 5) drag.moved = true;
    if (!drag.moved) return;
    if (mode === "cargo") drawPrompt(point, event);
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
    const destination = stationAt(index, event);
    if (destination !== undefined && (destination === source()[index] || canDeliver(index, destination))) {
      assign(index, state.demand[destination] ? destination : null, point);
    } else {
      notice = destination === undefined ? "荷物を置ける場所へ運んでください。" : "届け先がいっぱいです。荷物を戻します。";
      draw();
      dock([{ i: index, from: point }]);
    }
  }, {signal});
  function cancelDrag() {
    if (drag && svg.hasPointerCapture(drag.id)) svg.releasePointerCapture(drag.id);
    drag = null;
    prompt.replaceChildren();
  }
  svg.addEventListener("pointercancel", cancelDrag, {signal});
  svg.addEventListener("lostpointercapture", cancelDrag, {signal});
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
  timeline.addEventListener("input", () => inspect(Number(timeline.value) / 1000), {signal});
  root.addEventListener("change", e => {
    if (e.target.hasAttribute("data-speed")) { velocity = Number(e.target.value); return; }
    if (e.target === bestToggle && bestToggle.checked) savedToggle.checked = false;
    if (e.target === savedToggle && savedToggle.checked) bestToggle.checked = false;
    if (e.target.hasAttribute("data-scenario")) { scenario = e.target.value; reset(); }
    if (e.target.hasAttribute("data-mode-choice")) { cancelDrag(); mode = e.target.value; stopMotion(); }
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
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) return;
    cancelDrag();
    if (!motion || motion.paused) return;
    if (motion.docking) { stopMotion(); draw(); }
    else play();
  }, {signal});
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
