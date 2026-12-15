import { playbackControl } from "../../assets/playback-control.js";
import { subgraph, key, moves, shortestRoute } from "./model.js";

const side = 440;
const base = 430;
const corners = [[40, base], [260, base - side * Math.sqrt(3) / 2], [480, base]];
const names = ["左", "中央", "右"];
const labels = ["L", "M", "R"];
const palette = ["#2043c1", "#e44820", "#ecaa09", "#222023", "#188058"];
const nodeRadii = [5, 4.8, 4.1, 3.5, 2.4];
const pegs = [80, 240, 400];
const timing = { travel: 570, rest: 135, reducedRest: 180 };
const mix = (a, b, t) => a + (b - a) * t;
const ease = t => t * t * (3 - 2 * t);
const changed = (a, b) => a.findIndex((peg, disk) => peg !== b[disk]);
const widthOf = disk => 66 + 19 * disk;
const level = (state, disk) => state.slice(disk + 1).filter(peg => peg === state[disk]).length;
const boardPoint = (state, disk) => [pegs[state[disk]], 181 - 26 * level(state, disk)];

export function position(state) {
  const total = 2 ** state.length - 1;
  return [0, 1].map(axis => state.reduce((sum, peg, disk) =>
    sum + 2 ** disk * corners[peg][axis], 0) / total);
}

function configurationLabel(state) {
  return [...state].reverse().map(peg => names[peg]).join("、");
}

function miniature(state, [x, y], scale) {
  const bars = state.map((peg, disk) => {
    const width = 7 + disk * 1.8;
    return `<rect x="${(peg - 1) * 16 - width / 2}" y="${-3 - level(state, disk) * 3.4}" width="${width}" height="3.4" rx=".9" fill="${palette[disk]}"/>`;
  }).reverse().join("");
  return `<g class="hanoi-mini" transform="translate(${x} ${y - 6}) scale(${scale})">
    <rect x="-26" y="-22" width="52" height="25" rx="2" class="hanoi-mini-paper"/>
    <path d="M-24 0h48 M-16 0v-18 M0 0v-18 M16 0v-18"/>${bars}
  </g>`;
}

export async function mount(root, { math = window.SiteMath } = {}) {
  await math.ready;
  const events = new AbortController();
  const { signal } = events;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let count = 4, current, goal, states, points, nodes, disks, focused, inspected;
  let selected = null, drag = null, step = null, run = null, frame = null;
  let trail = [], movesMade = 0;

  root.classList.add("hanoi-example");
  root.innerHTML = `
    <div class="hanoi-field">
      <figure class="hanoi-atlas">
        <svg class="hanoi-graph" viewBox="0 0 520 467" role="group" aria-label="配置空間。矢印キーで点を選び、Enterで操作">
          <g data-edges></g>
          <polyline data-trail/>
          <g data-nodes></g>
          <g data-miniatures aria-hidden="true"></g>
          <path data-goal-mark d="M0 -7L7 0L0 7L-7 0Z"/>
          <circle data-marker r="8"/>
        </svg>
        <figcaption class="hanoi-edge-key" aria-label="小さい円盤から順に、移動を表す辺の色">
          ${palette.map((color, disk) => `<span data-color-key="${disk}" style="--disk-color:${color}"><i></i>円盤 ${disk + 1}</span>`).join("")}
        </figcaption>
      </figure>
      <div class="hanoi-side">
        <svg class="hanoi-board" data-work-surface="円盤を動かす盤" viewBox="0 0 480 246" role="group" aria-label="ハノイの塔の操作盤">
          ${pegs.map((x, peg) => `<g data-peg="${peg}" tabindex="0" role="button" aria-label="${names[peg]}の棒">
            <rect class="hanoi-peg-hit" x="${x - 80}" y="0" width="160" height="246"/>
            <path d="M${x - 74} 211h148 M${x} 48v163"/>
            <text x="${x}" y="237">${labels[peg]}</text>
          </g>`).join("")}
          <g data-disks></g>
        </svg>
        <div class="hanoi-readout"><span>手数 <span data-move-count>0</span></span><span data-status role="status"></span></div>
        <div class="hanoi-controls" data-control-strip>
          <button type="button" data-play data-control="primary">自動ソルブ</button>
          <button type="button" data-reset data-control="quiet">リセット</button>
          <label>円盤 <select data-count data-control="outline" aria-label="円盤の枚数">
            ${[1, 2, 3, 4, 5].map(n => `<option${n === count ? " selected" : ""}>${n}</option>`).join("")}
          </select></label>
          <label>速さ <select data-speed data-control="outline" aria-label="再生速度">
            <option value=".65">ゆっくり</option><option value="1" selected>標準</option><option value="2">速く</option>
          </select></label>
        </div>
        <details><summary>表示と操作</summary>
          <label><input type="checkbox" data-mini-toggle> 頂点に塔の配置を表示</label>
          <label><input type="checkbox" data-target-mode> 点を選んで目標を指定</label>
          <p>棒の周りから一番上の円盤をドラッグできます。移動元と移動先を順にタップしても動かせます。</p>
          <p>4〜5枚では、現在地と、指すかキーで選んだ点に塔を表示します。</p>
          <p>輪が付いた隣の点は一手で移動できます。離れた点は目標になり、ひし形で示します。Shift を押しながら選ぶと、隣の点も目標にできます。</p>
        </details>
      </div>
    </div>`;

  const find = selector => root.querySelector(selector);
  const graph = find(".hanoi-graph"), board = find(".hanoi-board");
  const marker = find("[data-marker]"), goalMark = find("[data-goal-mark]");
  const path = find("[data-trail]"), miniatures = find("[data-miniatures]");
  const play = find("[data-play]"), status = find("[data-status]");
  const miniToggle = find("[data-mini-toggle]"), targetMode = find("[data-target-mode]");
  const speed = find("[data-speed]");

  function statusText(text) {
    if (status.textContent !== text) status.textContent = text;
  }

  function drawMiniatures() {
    if (!miniToggle.checked) {
      miniatures.replaceChildren();
      return;
    }
    const shown = count <= 3 ? states : [...new Set([key(current), inspected].filter(Boolean))];
    const scale = count <= 2 ? .88 : count === 3 ? .66 : .97;
    miniatures.innerHTML = shown.map(id => miniature([...id].map(Number), points.get(id), scale)).join("");
  }

  function buildGraph() {
    const full = subgraph(count);
    states = full.states.map(key);
    points = new Map(full.states.map(state => [key(state), position(state)]));
    find("[data-edges]").innerHTML = full.arcs.map(({ start, end, disk }) =>
      `<line data-edge="${key(start)}:${key(end)}" data-edge-disk="${disk}" x1="${points.get(key(start))[0]}" y1="${points.get(key(start))[1]}"
        x2="${points.get(key(end))[0]}" y2="${points.get(key(end))[1]}" stroke="${palette[disk]}" stroke-width="4.2"/>`).join("");
    find("[data-nodes]").innerHTML = states.map(id =>
      `<g data-node="${id}" role="button" tabindex="-1" transform="translate(${points.get(id).join(" ")})">
        <circle class="hanoi-dot" r="${nodeRadii[count - 1]}"/>
        <circle class="hanoi-node-ring" r="${count === 5 ? 5 : 8}"/>
      </g>`).join("") + corners.map(([x, y], peg) =>
      `<text class="hanoi-corner" x="${x}" y="${y + (peg === 1 ? -33 : 28)}">${names[peg]} ${labels[peg]}</text>`).join("");
    nodes = new Map([...graph.querySelectorAll("[data-node]")].map(node => [node.dataset.node, node]));
    for (const item of root.querySelectorAll("[data-color-key]")) item.hidden = +item.dataset.colorKey >= count;
  }

  function buildBoard() {
    find("[data-disks]").innerHTML = current.map((_, disk) => {
      const r = widthOf(disk) / 2;
      return `<g data-disk="${disk}" fill="${palette[disk]}" role="button">
        <path d="M${-r} 30l8 -26H${r-8}l8 26Z"/>
        <path stroke="none" fill="#171427" opacity=".18" d="M${r-8} 4l8 26h-16Z"/>
      </g>`;
    }).reverse().join("");
    disks = current.map((_, disk) => find(`[data-disk="${disk}"]`));
  }

  function placeDisk(disk, [x, y]) {
    disks[disk].setAttribute("transform", `translate(${x} ${y})`);
  }

  function renderPosition(progress = 0) {
    const from = points.get(key(current));
    let point = from;
    if (step) {
      const to = points.get(key(step.next));
      const t = ease(progress);
      point = from.map((value, axis) => mix(value, to[axis], t));
      const [x0, y0] = step.boardStart;
      const [x1, y1] = boardPoint(step.next, step.disk);
      const lift = 9;
      const horizontal = ease(Math.max(0, Math.min(1, (progress - .22) / .56)));
      const y = progress < .22 ? mix(y0, lift, ease(progress / .22))
        : progress > .78 ? mix(lift, y1, ease((progress - .78) / .22)) : lift;
      placeDisk(step.disk, [mix(x0, x1, horizontal), y]);
    }
    marker.setAttribute("cx", point[0]);
    marker.setAttribute("cy", point[1]);
    path.setAttribute("points", (step && run ? [...trail, point] : trail).map(p => p.join(",")).join(" "));
  }

  function legalMoves() {
    const available = moves(current);
    return selected === null ? available : available.filter(next => changed(current, next) === selected);
  }

  function updateControls() {
    playbackControl(play, run ? (run.paused ? "再開" : "一時停止") : "自動ソルブ", Boolean(run) || !step && key(current) !== key(goal));
    root.dataset.playback = run ? (run.paused ? "paused" : "playing") : "idle";
  }

  function drawState() {
    const currentId = key(current), goalId = key(goal);
    const available = step || run ? [] : legalMoves();
    const destinations = new Set(available.map(key));
    for (const [id, node] of nodes) {
      node.dataset.current = String(id === currentId);
      node.dataset.goal = String(id === goalId);
      node.dataset.adjacent = String(destinations.has(id));
      node.setAttribute("tabindex", id === focused ? "0" : "-1");
      node.setAttribute("aria-label", [
        id === currentId ? "現在地" : "", id === goalId ? "目標" : "",
        destinations.has(id) ? "一手で移動" : "", "円盤の大きい順に " + configurationLabel([...id].map(Number)),
      ].filter(Boolean).join("。"));
    }
    const placementPegs = selected === null ? [] : available
      .filter(next => next[selected] !== current[selected]).map(next => next[selected]);
    for (const edge of graph.querySelectorAll("[data-edge]")) {
      const [a, b] = edge.dataset.edge.split(":");
      edge.classList.toggle("candidate", selected !== null && +edge.dataset.edgeDisk === selected
        && (a === currentId || b === currentId));
    }
    for (const peg of board.querySelectorAll("[data-peg]")) peg.dataset.legal = String(placementPegs.includes(+peg.dataset.peg));
    current.forEach((peg, disk) => {
      const top = current.indexOf(peg) === disk;
      placeDisk(disk, boardPoint(current, disk));
      disks[disk].dataset.top = String(top);
      disks[disk].dataset.selected = String(disk === selected);
      disks[disk].setAttribute("tabindex", top ? "0" : "-1");
      disks[disk].setAttribute("aria-label", `円盤 ${disk + 1}、${names[peg]}の棒`);
    });
    if (step) disks[step.disk].parentNode.append(disks[step.disk]);
    root.dataset.state = currentId;
    root.dataset.goal = goalId;
    root.dataset.moves = String(movesMade);
    root.dataset.transition = step ? key(step.next) : "";
    find("[data-move-count]").textContent = String(movesMade);
    goalMark.setAttribute("transform", `translate(${points.get(goalId).join(" ")})`);
    drawMiniatures();
    renderPosition();
    updateControls();
  }

  function cancelFrame() {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
  }

  function finishStep() {
    current = step.next;
    step = null;
    movesMade++;
    if (run) {
      trail.push(points.get(key(current)));
      run.index++;
      run.wait = 0;
    }
    if (key(current) === key(goal)) {
      run = null;
      statusText("目標に着きました");
    }
    drawState();
  }

  function startStep(next, boardStart) {
    const disk = changed(current, next);
    selected = null;
    step = { next, disk, elapsed: 0, boardStart: boardStart ?? boardPoint(current, disk) };
    if (reduced.matches && !run) {
      finishStep();
      return;
    }
    drawState();
  }

  let lastFrame = null;
  function tick(now) {
    frame = null;
    const delta = lastFrame === null ? 0 : Math.min(48, now - lastFrame) * Number(speed.value);
    lastFrame = now;
    if (step) {
      step.elapsed += delta;
      if (reduced.matches || step.elapsed >= timing.travel) finishStep();
      else renderPosition(step.elapsed / timing.travel);
    } else if (run) {
      run.wait += delta;
      if (run.wait >= (reduced.matches ? timing.reducedRest : timing.rest)) {
        startStep(run.route[run.index + 1]);
      }
    }
    if (step || run) frame = requestAnimationFrame(tick);
  }

  function schedule() {
    lastFrame = null;
    if (frame === null) frame = requestAnimationFrame(tick);
  }

  function cancelDrag() {
    const id = drag?.id;
    drag = null;
    if (id !== undefined && board.hasPointerCapture(id)) board.releasePointerCapture(id);
  }

  function reset(rebuild = false) {
    cancelFrame();
    cancelDrag();
    current = Array(count).fill(0);
    goal = Array(count).fill(2);
    selected = step = run = inspected = null;
    focused = key(current);
    movesMade = 0;
    trail = [];
    statusText("");
    if (rebuild) {
      buildGraph();
      buildBoard();
    }
    drawState();
  }

  function stopForInput() {
    if (drag) return false;
    if (!run?.paused && (step || run)) return false;
    if (run) {
      cancelFrame();
      step = run = null;
    }
    return true;
  }

  function selectDisk(disk) {
    if (!stopForInput() || current.indexOf(current[disk]) !== disk) return false;
    selected = disk;
    statusText("");
    drawState();
    return true;
  }

  function manual(next, start) {
    if (!stopForInput()) return;
    statusText("");
    startStep(next, start);
    if (step) schedule();
  }

  function place(peg, start) {
    if (selected === null || !stopForInput()) return;
    if (current[selected] === peg) {
      selected = null;
      drawState();
      return;
    }
    const next = legalMoves().find(candidate => candidate[selected] === peg);
    if (next) manual(next, start);
    else {
      statusText(peg < 0 ? "" : "小さい円盤が先にあります");
      selected = null;
      drawState();
    }
  }

  function chooseNode(id, forceGoal) {
    if (!stopForInput()) return;
    focused = id;
    const next = !forceGoal && !targetMode.checked && legalMoves().find(candidate => key(candidate) === id);
    if (next) manual(next);
    else if (id !== key(current)) {
      selected = null;
      goal = [...id].map(Number);
      statusText("目標を設定しました");
      drawState();
    } else drawState();
  }

  function closest(event) {
    const matrix = graph.getScreenCTM();
    let best = 19, choice;
    for (const [id, point] of points) {
      const p = new DOMPoint(...point).matrixTransform(matrix);
      const distance = Math.hypot(p.x - event.clientX, p.y - event.clientY);
      if (distance < best) { best = distance; choice = id; }
    }
    return choice;
  }

  graph.addEventListener("click", event => {
    const id = closest(event);
    if (id) chooseNode(id, event.shiftKey);
  }, { signal });
  graph.addEventListener("pointermove", event => {
    if (!miniToggle.checked || count <= 3 || event.pointerType === "touch") return;
    const id = closest(event);
    if (id !== inspected) { inspected = id; drawMiniatures(); }
  }, { signal });
  graph.addEventListener("pointerleave", () => { inspected = null; drawMiniatures(); }, { signal });
  graph.addEventListener("focusin", event => {
    inspected = event.target.dataset.node;
    if (inspected && inspected !== focused) {
      nodes.get(focused).setAttribute("tabindex", "-1");
      focused = inspected;
      nodes.get(focused).setAttribute("tabindex", "0");
    }
    drawMiniatures();
  }, { signal });
  graph.addEventListener("focusout", () => { inspected = null; drawMiniatures(); }, { signal });
  graph.addEventListener("keydown", event => {
    const id = event.target.dataset.node;
    if (!id) return;
    if (["Enter", " "].includes(event.key)) {
      event.preventDefault();
      chooseNode(id, event.shiftKey);
      return;
    }
    const direction = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[event.key];
    if (!direction) return;
    event.preventDefault();
    const point = points.get(id);
    let best = Infinity, choice;
    for (const [candidate, position] of points) {
      const [dx, dy] = position.map((value, axis) => value - point[axis]);
      const ahead = dx * direction[0] + dy * direction[1];
      if (ahead <= .001) continue;
      const score = (dx * dx + dy * dy) / ahead;
      if (score < best) { choice = candidate; best = score; }
    }
    if (choice) nodes.get(choice).focus({ preventScroll: true });
  }, { signal });

  const boardLocal = event => new DOMPoint(event.clientX, event.clientY).matrixTransform(board.getScreenCTM().inverse());
  board.addEventListener("pointerdown", event => {
    if (event.button !== 0 || drag) return;
    const { x, y } = boardLocal(event);
    const peg = Math.floor(x / 160);
    const disk = current.indexOf(peg);
    // Once held, the entire next column (including its disks) is a destination.
    if (selected !== null && disk !== selected) {
      place(peg);
      return;
    }
    const reselected = selected === disk;
    if (disk < 0 || !selectDisk(disk)) return;
    const [cx, cy] = boardPoint(current, disk);
    drag = { id: event.pointerId, disk, reselected, offset: [cx - x, cy - y], start: [event.clientX, event.clientY], moved: false };
    board.setPointerCapture(event.pointerId);
    disks[disk].parentNode.append(disks[disk]);
    event.preventDefault();
  }, { signal });
  function dragPoint(event) {
    const { x, y } = boardLocal(event);
    return [
      Math.max(widthOf(drag.disk)/2, Math.min(480 - widthOf(drag.disk)/2, x + drag.offset[0])),
      Math.max(4, Math.min(211, y + drag.offset[1])),
    ];
  }
  board.addEventListener("pointermove", event => {
    if (drag?.id !== event.pointerId) return;
    if (Math.hypot(event.clientX - drag.start[0], event.clientY - drag.start[1]) > 4) drag.moved = true;
    if (drag.moved) placeDisk(drag.disk, dragPoint(event));
  }, { signal });
  board.addEventListener("pointerup", event => {
    if (drag?.id !== event.pointerId) return;
    const { moved, reselected } = drag;
    const origin = dragPoint(event), { x, y } = boardLocal(event);
    cancelDrag();
    const peg = Math.max(0, Math.min(2, Math.floor(x / 160)));
    if (moved) place(y < -12 || y > 258 || x < -12 || x > 492 ? -1 : peg, origin);
    else if (reselected) place(current[selected]);
  }, { signal });
  function dismissDrag() {
    if (!drag) return;
    cancelDrag();
    selected = null;
    drawState();
  }
  board.addEventListener("pointercancel", dismissDrag, { signal });
  board.addEventListener("lostpointercapture", dismissDrag, { signal });
  board.addEventListener("click", event => {
    // A tap can also emit a zero-detail click after pointerup. Only handle
    // non-pointer activation here so the first tap keeps its selection.
    if (event.pointerType || event.detail !== 0) return;
    const peg = event.target.closest("[data-peg]");
    if (peg && !drag) place(+peg.dataset.peg);
  }, { signal });
  board.addEventListener("keydown", event => {
    if (!["Enter", " "].includes(event.key)) return;
    const disk = event.target.dataset.disk, peg = event.target.dataset.peg;
    if (disk !== undefined) selectDisk(+disk);
    else if (peg !== undefined) place(+peg);
    else return;
    event.preventDefault();
  }, { signal });

  function pause() {
    run.paused = true;
    cancelFrame();
    updateControls();
  }
  play.addEventListener("click", () => {
    if (run && !run.paused) { pause(); return; }
    if (run) {
      run.paused = false;
      updateControls();
      schedule();
      return;
    }
    if (step || drag || key(current) === key(goal)) return;
    statusText("");
    selected = null;
    trail = [points.get(key(current))];
    run = { route: shortestRoute(current, goal).route, index: 0, wait: 0, paused: false };
    startStep(run.route[1]);
    schedule();
  }, { signal });
  const picker = find("[data-count]");
  const field = find(".hanoi-field");
  let zoomFrame, destination = count, restoreFocus = false;
  const phase = t => ease(Math.max(0, Math.min(1, t)));
  function resize(target) {
    destination = target;
    if (target === count || zoomFrame) return;
    cancelFrame();
    cancelDrag();
    step = run = selected = inspected = null;
    statusText("");
    const up = target > count, n = up ? count : count - 1;
    const small = current.slice(0, n), large = up ? [...small, 0] : current;
    const peg = large[n];
    const smallGoal = goal.slice(0, n), largeGoal = up ? [...smallGoal, 2] : goal;
    // position([...s, i]) = ratio * position(s) + (1 - ratio) * corners[i].
    const ratio = (2 ** n - 1) / (2 ** (n + 1) - 1);
    const model = subgraph(n);
    const svg = document.createElementNS(graph.namespaceURI, "g");
    const lines = model.arcs.map(({start,end,disk}) =>
      `<path d="M${position(start)} L${position(end)}" stroke="${palette[disk]}"/>`);
    const dots = model.states.map(s => `<circle cx="${position(s)[0]}" cy="${position(s)[1]}" />`);
    const bridges = subgraph(n+1).arcs.filter(a=>a.disk===n).map(({start,end})=>
      `<path d="M${position(start)} L${position(end)}" stroke="${palette[n]}" stroke-width="4.2" pathLength="1" stroke-dasharray="1 1"/>`);
    svg.innerHTML = `<defs><g id="hanoi-copy">
      <g class="copy-edges">${lines.join("")}</g>
      <g fill="var(--hanoi-paper)" stroke="var(--hanoi-ink)" class="seeds">${dots.join("")}</g>
      </g></defs><g class="links">${bridges.join("")}</g>
      <use href="#hanoi-copy"/><use href="#hanoi-copy"/><use href="#hanoi-copy"/>`;
    const layers = graph.querySelectorAll("[data-edges],[data-node],[data-miniatures],[data-trail]");
    layers.forEach(el=>el.style.visibility="hidden");
    graph.insertBefore(svg,goalMark);
    const copies = svg.querySelectorAll("use"), links = svg.querySelector(".links");
    const seeds = svg.querySelector(".seeds"), dotsList = seeds.children;
    current = large;
    buildBoard();
    if (document.activeElement === picker) restoreFocus = true;
    field.inert = true;
    const startTime = performance.now();
    function zoom(now) {
      const t = reduced.matches ? 1 : Math.min(1,(now-startTime)*Number(speed.value)/1850);
      const u = up ? t : 1-t;
      const spread = phase((u-.03)/.66), bridge = phase((u-.72)/.28);
      const k = mix(1,ratio,spread);
      const offset = i => corners[i].map(v=>v*(1-k));
      const mapped = (s,i) => position(s).map((v,j)=>v*k+offset(i)[j]);
      copies.forEach((copy,i)=>{
        copy.setAttribute("transform",`translate(${offset(i)}) scale(${k})`);
        copy.setAttribute("opacity", i===peg ? 1 : phase(spread*5));
      });
      seeds.previousElementSibling.setAttribute("stroke-width",4.2/k);
      seeds.setAttribute("stroke-width",1.4/k);
      const r = mix(nodeRadii[n-1],nodeRadii[n],spread)/k;
      for(const dot of dotsList) dot.setAttribute("r",r);
      links.setAttribute("stroke-dashoffset",1-bridge);
      links.setAttribute("opacity",bridge>0 ? 1 : 0);
      const [x,y] = mapped(small,peg);
      marker.setAttribute("cx",x);
      marker.setAttribute("cy",y);
      goalMark.setAttribute("transform",`translate(${mapped(smallGoal,largeGoal[n])})`);
      const lift = phase(u/.56);
      small.forEach((_,i)=>placeDisk(i,boardPoint(small,i).map((v,j)=>mix(v,boardPoint(large,i)[j],lift))));
      disks[n].setAttribute("transform",`translate(${pegs[peg]} 211) scale(${phase(u/.58)} ${lift}) translate(0 -30)`);
      if(t<1) { zoomFrame=requestAnimationFrame(zoom); return; }
      svg.remove();
      layers.forEach(el=>el.style.removeProperty("visibility"));
      count = up ? n+1 : n;
      current = up ? large : small;
      goal = up ? largeGoal : smallGoal;
      focused = key(current);
      trail = [];
      movesMade = 0;
      buildGraph(); buildBoard(); drawState();
      field.inert = false;
      zoomFrame = null;
      if(count!==destination) resize(destination);
      else {
        picker.value = String(count);
        if (restoreFocus && document.activeElement === document.body) picker.focus({ preventScroll: true });
        restoreFocus = false;
      }
    }
    zoom(startTime);
  }
  picker.addEventListener("change",()=>resize(+picker.value),{signal});
  find("[data-reset]").addEventListener("click", () => reset(), { signal });
  miniToggle.addEventListener("change", drawMiniatures, { signal });
  reduced.addEventListener("change", () => { if (reduced.matches && step && !run) { cancelFrame(); finishStep(); } }, { signal });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) return;
    if (run && !run.paused) pause();
    else if (!run && step) { cancelFrame(); finishStep(); }
    dismissDrag();
  }, { signal });

  reset(true);
  await math.render(root);
  root.dataset.ready = "true";
  return { destroy() {
    cancelAnimationFrame(zoomFrame);
    events.abort();
    cancelFrame();
    cancelDrag();
    root.replaceChildren();
    root.classList.remove("hanoi-example");
    delete root.dataset.ready;
  }};
}
