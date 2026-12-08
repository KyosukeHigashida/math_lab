import { subgraph, key, moves, shortestRoute } from "./model.js";
// Recursive drawing coordinates; the model supplies every actual edge.
const corners = [
  [250, 20],
  [30, 310],
  [470, 310],
];
export function position(state) {
  if (state.length === 1) return corners[state[0]];
  const peg = state.at(-1),
    others = [0, 1, 2].filter((p) => p !== peg);
  // Reflect each smaller triangle and leave space for the legal bridge edges.
  const smaller = state
    .slice(0, -1)
    .map((p) => (p === peg ? p : others[1 - others.indexOf(p)]));
  return position(smaller).map((v, i) => 0.45 * v + 0.55 * corners[peg][i]);
}

const pegs = [92, 250, 408];
const colors = ['#bc5c3d', '#318174', '#626ea2', '#ad712f', '#6b476f'];
const names = ['左', '中央', '右'];
const diskWidth = disk => 50 + disk * 20;
function boardPosition(state, disk) {
  return [pegs[state[disk]], 143 - 25 * state.filter((peg, i) => i > disk && peg === state[disk]).length];
}
const changed = (start, end) => start.findIndex((peg, disk) => peg !== end[disk]);

const pegMarks = ['○', '△', '□'];

export async function mount(root, { math = window.SiteMath } = {}) {
  await math.ready;
  const events = new AbortController(), signal = events.signal;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let n = 3, current = [0, 0, 0], origin = current, selected = null, goal = null;
  let recent = null;
  let growth = null, growthFrame = null;
  let depth = 0, inspected = null, focusSuffix = null, walked = [current], drag = null, animation = null, frame = null, playing = false, speed = 1;
  root.classList.add('hanoi-example');
  root.innerHTML = `    <p class="hanoi-first">一番上の円盤をつかむと、置ける棒と地図の候補に同じ印が出ます。</p><div class="hanoi-field">
    <div class="hanoi-physical"><svg class="hanoi-board" viewBox="0 0 500 190" aria-label="円盤を移動する盤">
      <rect width="500" height="190" rx="16" class="hanoi-ground"/>
      ${pegs.map((x, i) => `<g class="hanoi-peg" data-peg="${i}" tabindex="0" role="button" aria-label="${names[i]}の棒"><rect x="${x - 64}" y="23" width="128" height="148" rx="14"/><path d="M${x - 55} 166h110M${x} 48v118"/><text x="${x}" y="184">${names[i]}</text><text class="hanoi-peg-symbol" x="${x - 45}" y="44">${pegMarks[i]}</text></g>`).join('')}
      <g data-disks-layer></g><g data-inspected-disks aria-hidden="true"></g><rect data-ghost height="20" rx="9" pointer-events="none"/>
    </svg><div class="hanoi-board-note"><p data-pivot-caption></p><p data-inspect-caption hidden></p></div></div>
    <div class="hanoi-atlas">
      <svg class="hanoi-graph" viewBox="0 0 500 340" aria-label="配置グラフ。淡い三角は、大きな円盤の位置が同じ配置のまとまり"></svg>
      <ul class="hanoi-legend" aria-label="グラフの凡例">
        <li class="key-start">初めの配置</li><li class="key-now">いまの配置</li><li class="key-goal" data-goal-key hidden>目標</li>
        <li class="key-walk">自分が通った道</li><li class="key-route" data-goal-key hidden>いまの配置から目標まで</li>
      </ul>
      <div class="hanoi-depth"><p data-depth-caption></p><button data-up type="button">一段戻る</button><button data-deepen type="button">今いる三角へ</button></div>
    </div>
  </div>
  <p data-status role="status">円盤を動かすと、下のグラフに足跡が残ります。</p>
  <div class="hanoi-settings">
    <label>円盤 <select data-count aria-label="円盤の枚数"><option>1</option><option>2</option><option selected>3</option><option>4</option><option>5</option></select></label>
    <button type="button" data-play aria-pressed="false" disabled>経路を再生</button>
    <button type="button" data-growth-control hidden></button>
    <label>速さ <select data-speed aria-label="再生速度"><option value="0.65">ゆっくり</option><option value="1" selected>標準</option><option value="1.6">速く</option></select></label>
    <button type="button" data-reset>最初に戻す</button>
  </div>
  <details><summary>配置がグラフになる理由</summary>
    <p>一つの点は円盤すべての置き場所です。一番上の円盤を空いた棒か、自分より大きな円盤の上へ動かせるとき、その点どうしを線で結びます。</p>
    <p>緑の線は実際に通った道。金色の点線はいまの配置から目標までの最短経路の一例です。円盤が移動するたびに、金色の道も現在地から引き直します。</p>
    <p>最大の自由な円盤を固定すると、残りは小さなハノイの塔です。淡い三角の色はその円盤を置いた棒。各組の三角をつなぐ橋は一本だけで、小さい円盤が全部もう一本の棒にあるときにだけ渡れます。</p>
    <p>三角形の余白を押すと、まだ着いていないまとまりにも入れます。点を指すと対応する円盤の配置が盤に点線で重なります。点を選ぶと、一手で着ける点へは円盤が動き、そのほかの点は目標になります。隣の点も Shift を押しながら選べば目標にできます。固定範囲の円盤をつかむと、その橋が見える階層まで一時的に引きます。</p>
    <p>円盤を一枚増やすと、今までのグラフは新しい大円盤の置き場所ごとに三つに現れます。続いて、大円盤を動かせる三本の橋がつながります。</p>
    <div data-display="true" data-tex="|H_n|=3^n,\\quad d((0,\\ldots,0),(2,\\ldots,2))=2^n-1"></div>
  </details>`;
  const board = root.querySelector('.hanoi-board'), graph = root.querySelector('.hanoi-graph');
  const layers = root.querySelector('[data-disks-layer]'), ghost = root.querySelector('[data-ghost]');
  const status = root.querySelector('[data-status]'), play = root.querySelector('[data-play]');
  const growthControl = root.querySelector("[data-growth-control]");
  let route = [];
  const pivotCaption = root.querySelector("[data-pivot-caption]");
  const inspectionCaption = root.querySelector("[data-inspect-caption]");
  const inspectionMarks = root.querySelector("[data-inspected-disks]");
  const caption = root.querySelector("[data-depth-caption]");
  const deepen = root.querySelector("[data-deepen]"), up = root.querySelector("[data-up]");
  const effectiveDepth = () => selected === null ? depth : Math.min(depth, n - 1 - selected);
  const suffixFor = level => selected === null && focusSuffix
    ? focusSuffix.slice(focusSuffix.length - level)
    : current.slice(n - level);
  function traceInspection() {
    const different = inspected && key(inspected) !== key(current) && selected === null && !animation;
    pivotCaption.hidden = Boolean(different);
    inspectionCaption.hidden = !different;
    inspectionCaption.textContent = different ? "点線は見ている点の配置。円盤はまだ移動していません。" : "";
    inspectionMarks.innerHTML = different ? inspected.map((_, disk) => {
      const [x,y] = boardPosition(inspected,disk);
      const [u,v] = boardPosition(current,disk);
      if (u===x && v===y) return "";
      return `<rect class="inspection-disk" x="${x-diskWidth(disk)/2}" y="${y}" width="${diskWidth(disk)}" height="20" rx="9" style="--disk-ink:${colors[disk]}"/>`;
    }).reverse().join("") : "";
    const target = different ? key(inspected) : "";
    root.dataset.inspected = target;
    for (const node of graph.querySelectorAll("[data-node]")) node.dataset.inspectedNode = String(node.dataset.node===target);
  }
  function drawGraph() {
    const layer = effectiveDepth(), suffix = suffixFor(layer);
    const scope = subgraph(n, suffix), pivot = scope.free - 1;
    const visible = new Set(scope.states.map(key));
    const active = document.activeElement?.dataset.node;
    root.dataset.depth = String(depth);
    root.dataset.viewDepth = String(layer);
    root.dataset.visible = String(visible.size);
    root.dataset.scope = key(suffix);
    const diskLabel = pivot === n - 1 ? "最大の円盤" : `小さい方から${pivot+1}枚目`;
    pivotCaption.textContent = !visible.has(key(current)) ? "実際の盤は別の三角にあります。" : scope.free > 1 ? `${diskLabel}が ${names[current[pivot]]}の棒 · 点線の三角` : "円盤一枚の配置";
    pivotCaption.style.setProperty("--pivot-ink", colors[pivot]);
    for (const disk of layers.children) disk.dataset.pivot = String(Number(disk.dataset.disk) === pivot);
    caption.textContent = layer
      ? `大きい順に ${[...suffix].reverse().map(peg => names[peg]).join(" → ")} に固定 · ${visible.size} 配置`
      : `全体の ${visible.size} 配置 · ${scope.free > 1 ? "三つの小三角" : "三本の棒"}`;
    deepen.textContent = focusSuffix ? "現在の三角へ戻る" : "今いる三角へ";
    deepen.disabled = (!focusSuffix && depth >= n - 1) || Boolean(animation || growth);
    up.disabled = depth === 0 || Boolean(animation || growth);
    const [xs, ys] = [0,1].map(k => scope.states.map(s => position(s)[k]));
    const [minX, minY] = [Math.min(...xs), Math.min(...ys)];
    const width = Math.max(...xs) - minX;
    const height = Math.max(...ys) - minY;
    const zoom = Math.min(414 / width, 280 / height);
    const graphPoint = s => {
      const [x,y] = position(s);
      return [(x-minX-width/2)*zoom+250, (y-minY-height/2)*zoom+169];
    };
    const path = (a,b) => `M${graphPoint(a)}L${graphPoint(b)}`;
    const trace = list => list.slice(1).map((end,i) =>
      visible.has(key(list[i])) && visible.has(key(end)) ? path(list[i],end) : "",
    ).join("");
    const bridge = arc => arc.disk === pivot;
    const nodeRadius = scope.free >= 5 ? 2.3 : scope.free === 4 ? 3.2 : 5;
    const hitRadius = scope.free >= 5 ? 2.7 : scope.free === 4 ? 6 : 13;
    const neighbors = moves(current);
    const adjacent = new Set(neighbors.map(key));
    const legal = selected === null ? [] : neighbors.filter(next => changed(current,next) === selected);
    const legalKeys = new Set(legal.map(key));
    graph.style.setProperty("--carried-ink", colors[selected ?? pivot]);
    const polygons = scope.free < 2 ? "" : [0,1,2].map(peg => {
      const points = [0,1,2].map(inner => graphPoint([...Array(pivot).fill(inner), peg, ...suffix]));
      const centre = points[0].map((_, i) => points.reduce((sum,p) => sum + p[i],0)/3);
      const padded = points.map(point => point.map((v,i) => centre[i] + 1.14*(v-centre[i])));
      return `<polygon class="copy copy-${peg}" data-copy="${peg}" tabindex="0" role="button" aria-label="${names[peg]}の小三角を拡大" data-active-copy="${visible.has(key(current)) && current[pivot]===peg}" points="${padded.map(p=>p.join(',')).join(' ')}"/>`;
    }).join("");
    graph.innerHTML = `
      ${polygons}
      <g class="hanoi-links">${scope.arcs.map(arc => `<path class="${bridge(arc) ? 'hanoi-bridge' : ''}" ${bridge(arc) ? 'data-bridge' : ''} d="${path(arc.start,arc.end)}"/>`).join('')}</g>
      <path class="hanoi-walked" d="${trace(walked)}"/>
      <path class="hanoi-route" d="${trace(route)}" data-from="${goal ? key(current) : ''}" data-to="${goal ? key(goal) : ''}"/>
      ${legal.filter(next=>visible.has(key(next))).map(next=>`<path class="hanoi-legal-edge" data-crossing="${changed(current,next)===pivot}" d="${path(current,next)}"/>`).join('')}
      ${scope.states.map(s => {
        const id = key(s), here = id === key(current), destination = goal && id === key(goal), initial = id === key(origin);
        const [x,y] = graphPoint(s);
        const label = legalKeys.has(id) ? "選んだ円盤を " + names[s[selected]] + " の棒へ置く"
          : (adjacent.has(id) && selected === null) ? "一手で移動できる配置 " + id
          : [here && 'いまの配置', destination && '選択した目標', initial && '初めの配置', id].filter(Boolean).join('、');
        return `<g data-node="${id}" data-current="${here}" data-goal="${Boolean(destination)}" data-start="${initial}" data-adjacent="${adjacent.has(id) && selected === null}" data-legal-state="${legalKeys.has(id)}" role="button" tabindex="0" aria-label="${label}" transform="translate(${x} ${y})">
          <circle r="${hitRadius}" fill="transparent"/><circle class="hanoi-dot" r="${nodeRadius}"/>
          ${initial ? '<rect class="hanoi-start-mark" x="-8" y="-8" width="16" height="16"/>' : ''}
          ${destination ? '<path class="hanoi-goal-mark" d="M0 -15 L15 0 L0 15 L-15 0 Z"/>' : ''}
          ${adjacent.has(id) && selected === null && !playing ? `<circle class="hanoi-adjacent-mark" r="${nodeRadius+3}"/>` : ""}
          ${legalKeys.has(id) ? `<text class="hanoi-peg-symbol hanoi-node-symbol" x="13" y="-9">${pegMarks[s[selected]]}</text>` : ''}
          ${recent && (id === key(recent.from) || id === key(recent.to))
            ? `<text class="hanoi-endpoint" x="0" y="23">${id === key(recent.from) ? '元' : '先'}</text>` : ''}
          ${here ? '<circle class="hanoi-now-mark" r="11"/>' : ''}
        </g>`;
      }).join('')}
      <path data-traversed d=""/><circle data-traveller r="7" visibility="hidden"/>`;
    if (active) graph.querySelector(`[data-node="${active}"]`)?.focus({preventScroll:true});
    traceInspection();
    if (animation) animation.graphPoint = graphPoint;
  }

  function drawDisks() {
    layers.innerHTML = current.map((peg, disk) => {
      const [x,y] = boardPosition(current,disk), top = current.indexOf(peg) === disk;
      return `<rect data-disk="${disk}" data-top="${top}" x="${x-diskWidth(disk)/2}" y="${y}" width="${diskWidth(disk)}" height="20" rx="9" fill="${colors[disk]}" ${top ? `tabindex="0" role="button" aria-label="${disk + 1 + '番目'}の円盤。Enterで選択"` : ''}/>`;
    }).reverse().join('');
    drawSelection();
  }

  function drawSelection() {
    const destinations = selected === null ? [] : moves(current)
      .filter(next => changed(current,next) === selected).map(next => next[selected]);
    for (const peg of board.querySelectorAll('[data-peg]')) {
      const index = Number(peg.dataset.peg);
      peg.dataset.legal = String(destinations.includes(index));
      peg.dataset.moveMark = recent && index === recent.from[recent.disk] ? '元'
        : recent && index === recent.to[recent.disk] ? '先' : '';
      peg.querySelector('.hanoi-peg-symbol').textContent = peg.dataset.moveMark || pegMarks[index];
    }
    for (const disk of layers.children) disk.dataset.selected = String(Number(disk.dataset.disk) === selected);
  }

  function draw() {
    root.dataset.state = key(current);
    root.dataset.moves = String(walked.length - 1);
    root.dataset.goal = goal ? key(goal) : '';
    play.disabled = Boolean(growth) || route.length < 2;
    root.querySelectorAll('[data-goal-key]').forEach(item => { item.hidden = !goal; });
    play.setAttribute('aria-pressed', String(playing));
    play.textContent = playing ? '一時停止' : '経路を再生';
    drawDisks();
    drawGraph();
    if (growth) drawGrowth();
  }

  function hideGhost() { ghost.style.visibility = 'hidden'; }
  function placeGhost(disk, x, y) {
    ghost.setAttribute('x', x - diskWidth(disk) / 2);
    ghost.setAttribute('y', y);
    ghost.setAttribute('width', diskWidth(disk));
    ghost.setAttribute('fill', colors[disk]);
    ghost.style.visibility = 'visible';
  }
  function pause() {
    playing = false;
    cancelAnimationFrame(frame);
    frame = null;
    if (animation) animation.last = null;
    play.setAttribute('aria-pressed', 'false');
    play.textContent = '経路を再生';
  }
  function applyMove(next) {
    const disk = changed(current,next);
    const crossed = disk > 0 && disk === n - 1 - effectiveDepth();
    current = next;
    walked.push(next);
    if (goal) route = shortestRoute(current, goal).route;
    selected = null;
    animation = null;
    hideGhost();
    draw();
    const remaining = goal && (route.length === 1 ? '目標に着きました。' : `いまの配置から目標まで最短 ${route.length - 1} 手。`);
    status.textContent = `${crossed ? names[next[disk]] + "の三角へ橋を渡りました。 " : ""}足跡は ${walked.length - 1} 手。${remaining || ''}`;
  }

  function animate(next) {
    const disk = changed(current,next);
    recent = {from:current, to:next, disk};
    selected = disk;
    drawSelection();
    focusSuffix = null;
    inspected = null;
    const [startX,startY] = boardPosition(current,disk);
    const [endX,endY] = boardPosition(next,disk);
    animation = { next, disk, startX, startY, endX, endY, elapsed:0, last:null };
    drawGraph();
    if (motion.matches) {
      applyMove(next);
      if (playing) frame = requestAnimationFrame(routeStep);
      return;
    }
    frame = requestAnimationFrame(moveFrame);
  }

  function moveFrame(now) {
    const move = animation;
    if (!move) return;
    if (move.last !== null) move.elapsed += Math.min(70,now - move.last) * speed;
    move.last = now;
    const t = Math.min(1, move.elapsed / 590);
    const lerp = (a,b,p) => a + (b-a)*Math.max(0,Math.min(1,p));
    const x = lerp(move.startX,move.endX,(t-.28)/.44);
    const y = t < .5 ? lerp(move.startY,26,t/.28) : lerp(26,move.endY,(t-.72)/.28);
    layers.querySelector(`[data-disk="${move.disk}"]`).style.opacity = '.2';
    placeGhost(move.disk,x,y);
    const graphDot = graph.querySelector("[data-traveller]");
    const start = move.graphPoint(current), end = move.graphPoint(move.next);
    const point = start.map((v,i) => lerp(v,end[i],(t-.28)/.44));
    graphDot.setAttribute("cx", point[0]);
    graphDot.setAttribute("cy", point[1]);
    graph.querySelector("[data-traversed]").setAttribute("d", `M${start}L${point}`);
    graphDot.setAttribute("visibility", "visible");
    if (t === 1) {
      applyMove(move.next);
      if (playing) frame = requestAnimationFrame(routeStep);
    } else frame = requestAnimationFrame(moveFrame);
  }

  function routeStep() {
    if (!playing) return;
    if (route.length < 2) {
      pause();
      draw();
      return;
    }
    animate(route[1]);
  }

  function setGoal(state) {
    if (animation) return;
    pause();
    selected = null;
    goal = state;
    inspected = state;
    const result = shortestRoute(current,goal);
    route = result.route;
    status.textContent = route.length === 1
      ? 'ここが現在の配置です。別の点を目標に選べます。'
      : `金色は目標までの最短 ${route.length - 1} 手。${result.ways > 1 ? `同じ長さの経路が ${result.ways} 本あります。` : '円盤で別の道を試せます。'}`;
    draw();
  }

  function chooseDisk(disk) {
    recent = null;
    if (animation || growth || current.indexOf(current[disk]) !== disk) return false;
    pause();
    selected = disk;
    focusSuffix = null;
    inspected = null;
    drawSelection();
    drawGraph();
    const options = moves(current).filter(next => changed(current,next) === disk);
    status.textContent = options.length === 0 ? "この円盤は今の配置では動かせません。"
      : disk === n - 1 - effectiveDepth() && n - effectiveDepth() > 1
        ? "この円盤を動かすと、グラフでは小三角をつなぐ橋を渡ります。"
        : "輪郭のついた棒へ置けます。対応する手をグラフで示しています。";
    return true;
  }

  function place(peg) {
    if (selected === null || animation) return;
    const next = moves(current).find(s => changed(current,s) === selected && s[selected] === peg);
    if (!next) {
      status.textContent = peg === current[selected] ? '元の棒に戻りました。' : '小さい円盤の上には置けません。';
      selected = null;
      drawSelection();
      drawGraph();
      return;
    }
    animate(next);
  }

  const toBoard = event => new DOMPoint(event.clientX,event.clientY).matrixTransform(board.getScreenCTM().inverse());
  const pegAt = x => pegs.findIndex(value => Math.abs(value - x) <= 64);
  board.addEventListener('pointerdown', event => {
    const disk = event.target.closest('[data-disk]');
    if (!disk || event.button !== 0 || drag || !chooseDisk(Number(disk.dataset.disk))) return;
    const point = toBoard(event);
    board.setPointerCapture(event.pointerId);
    drag = {id:event.pointerId, disk:selected, x:point.x, y:point.y, moved:false};
  },{signal});
  board.addEventListener('pointermove', event => {
    if (event.pointerId !== drag?.id) return;
    const {x,y} = toBoard(event);
    drag.moved ||= Math.hypot(x-drag.x,y-drag.y) > 7;
    if (drag.moved) placeGhost(drag.disk,x,Math.min(146,Math.max(12,y-10)));
  },{signal});
  board.addEventListener('pointerup', event => {
    if (event.pointerId !== drag?.id) return;
    const {moved} = drag;
    drag = null;
    hideGhost();
    if (!moved) return;
    const {x,y} = toBoard(event), peg = pegAt(x);
    if (y < 3 || y > 180 || peg < 0) {
      selected = null;
      drawSelection();
      drawGraph();
      status.textContent = '棒の上で手を離すと置けます。';
      return;
    }
    place(peg);
  },{signal});
  board.addEventListener('pointercancel', event => {
    if (event.pointerId !== drag?.id) return;
    drag = null;
    selected = null;
    hideGhost();
    drawSelection();
    drawGraph();
  },{signal});

  function activate(event) {
    if (event.type === 'keydown' && !['Enter',' '].includes(event.key)) return;
    if (growth) return;
    const node = event.target.closest('[data-node]');
    const peg = event.target.closest('[data-peg]');
    const disk = event.target.closest('[data-disk]');
    const copy = event.target.closest("[data-copy]");
    if (copy && selected === null && depth < n - 1 && !animation && !drag) {
      if (event.type === "keydown") event.preventDefault();
      const next = [Number(copy.dataset.copy), ...suffixFor(depth)];
      depth++;
      focusSuffix = key(next) === key(current.slice(n - depth)) ? null : next;
      inspected = null;
      drawGraph();
      if (event.type === "keydown") up.focus({preventScroll:true});
      status.textContent = focusSuffix
        ? "この三角の点を指すと、対応する配置を盤で見られます。"
        : "今いる三角を拡大しました。";
      return;
    }
    if (!node && !peg && !disk) return;
    if (event.type === 'keydown') event.preventDefault();
    if (node) {
      const id = node.dataset.node;
      const destination = [...id].map(Number);
      if (selected !== null && node.dataset.legalState === "true") place(Number(id[selected]));
      else if (selected === null && node.dataset.adjacent === "true" && !event.shiftKey && !animation) {
        pause();
        animate(destination);
      } else setGoal(destination);
      graph.querySelector(`[data-node="${id}"]`)?.focus({preventScroll:true});
    } else if (peg) place(Number(peg.dataset.peg));
    else if (event.type === 'keydown') chooseDisk(Number(disk.dataset.disk));
  }
  function lookAtNode(event) {
    const node = event.target.closest("[data-node]");
    if (!node || selected !== null || animation) return;
    inspected = [...node.dataset.node].map(Number);
    traceInspection();
  }
  graph.addEventListener("pointerover", lookAtNode, {signal});
  graph.addEventListener("focusin", lookAtNode, {signal});
  root.addEventListener('click', activate,{signal});
  root.addEventListener('keydown', activate,{signal});

  play.addEventListener('click', () => {
    if (growth) return;
    if (playing) { pause(); return; }
    if (!goal) return;
    playing = true;
    play.setAttribute('aria-pressed','true');
    play.textContent = '一時停止';
    if (animation) frame = requestAnimationFrame(moveFrame);
    else routeStep();
  },{signal});
  const reset = count => {
    stopGrowth();
    pause(); animation = null; drag = null; hideGhost();
    n = count; root.querySelector('[data-count]').value = String(n); depth = 0; focusSuffix = null; inspected = null;
    current = Array(n).fill(0);
    recent = null;
    origin = current; walked = [current]; selected = null; goal = null; route = [];
    status.textContent = '円盤を動かすと、グラフに足跡が残ります。';
    draw();
  };
  function changeDepth(delta) {
    if (animation || drag || growth) return;
    if (delta > 0 && focusSuffix) focusSuffix = null;
    else {
      depth = Math.max(0,Math.min(n-1,depth+delta));
      if (focusSuffix) focusSuffix = depth ? focusSuffix.slice(focusSuffix.length - depth) : null;
    }
    inspected = null;
    selected = null;
    drawSelection();
    drawGraph();
    status.textContent = depth ? '大きな円盤の位置で決まる、小さいグラフです。' : '全部の配置に戻りました。';
  }
  deepen.addEventListener('click', () => changeDepth(1),{signal});
  up.addEventListener('click', () => changeDepth(-1),{signal});
  root.querySelector('[data-reset]').addEventListener('click', () => reset(n),{signal});
  root.querySelector('[data-count]').addEventListener('change', event => {
    const amount = Number(event.target.value);
    if (amount > n) {
      stopGrowth();
      pause();
      animation = null;
      drag = null;
      selected = null;
      hideGhost();
      growOne(amount);
    } else reset(amount);
  },{signal});
  root.querySelector('[data-speed]').addEventListener('change', event => {speed=Number(event.target.value);},{signal});
  // All visible paths in this transition come from the two actual Hanoi graphs.
  const fitFullGraph = ([x,y]) => [(x-250)*414/440+250, (y-165)*414/440+169];
  function drawGrowth() {
    const step = growth;
    if (!step) return;
    const timing = motion.matches ? 1 : Math.min(1, step.elapsed / 850);
    const eased = timing * timing * (3 - 2 * timing);
    const stroke = motion.matches ? 1 : Math.max(0, Math.min(1, (step.elapsed - 1000) / 550));
    const interpolate = (before, after) => before.map((value, i) => value + (after[i] - value) * eased);
    function point(state) {
      const [before, after] = step.coordinates.get(key(state));
      return interpolate(before, after);
    }
    const track = (start, end) => `M${point(start)} L${point(end)}`;
    const vertices = Math.min(5, 19 / n);
    graph.innerHTML = `
      ${step.copies.map((copy, peg) => {
        const cornerPoints = [0,1,2].map(rod => point([...Array(n-1).fill(rod), peg]));
        return `<g data-growing-copy="${peg}" opacity="${peg ? .15 + .85 * eased : 1}">
          <polygon class="copy-${peg}" points="${cornerPoints.map(p=>p.join(",")).join(" ")}" opacity=".8"/>
          <g class="hanoi-links">${copy.arcs.map(({start,end}) => `<path d="${track(start,end)}"/>`).join("")}</g>
          ${copy.states.map(state => {
            const [x,y] = point(state);
            return `<circle class="hanoi-dot" cx="${x}" cy="${y}" r="${vertices}"/>`;
          }).join("")}
        </g>`;
      }).join("")}
      ${step.phase === "bridges" ? `<g class="hanoi-links">${step.bridges.map(({start,end}) =>
        `<path data-growing-bridge class="hanoi-bridge" d="${track(start,end)}" pathLength="1" stroke-dasharray="1" stroke-dashoffset="${1-stroke}"/>`).join("")}</g>` : ""}
      <circle class="hanoi-now-mark" cx="${point(current)[0]}" cy="${point(current)[1]}" r="11"/>`;
    if (root.dataset.growth === step.phase && step.displayedPaused === step.paused && step.displayedReduced === motion.matches) return;
    step.displayedPaused = step.paused;
    step.displayedReduced = motion.matches;
    root.dataset.growth = step.phase;
    caption.textContent = step.phase === "copies"
      ? `${n-1}枚の配置図が三つに分かれます`
      : `${n}枚の配置図を三本の橋がつなぎます`;
    status.textContent = step.phase === "copies"
      ? "新しい大円盤の置き場所ごとに、前と同じ配置図が一つずつあります。"
      : "小さい円盤が別の棒にそろうと、大円盤を動かせます。それを結ぶのが橋です。";
    growthControl.hidden = false;
    growthControl.textContent = motion.matches
      ? (step.phase === "copies" ? "橋をつなぐ" : n < step.target ? "次の円盤を加える" : "探索に戻る")
      : step.paused ? "構造の再生を再開" : "構造の再生を停止";
  }
  function stopGrowth() {
    cancelAnimationFrame(growthFrame);
    growthFrame = null;
    growth = null;
    root.dataset.growth = "ready";
    growthControl.hidden = true;
  }
  function growOne(target) {
    const embed = state => [...state, 0];
    n++;
    current = embed(current);
    origin = embed(origin);
    walked = walked.map(embed);
    goal = goal ? embed(goal) : null;
    route = goal ? shortestRoute(current,goal).route : [];
    depth = 0;
    focusSuffix = null;
    inspected = null;
    const copies = [0,1,2].map(peg => subgraph(n,[peg]));
    const coordinates = new Map(copies.flatMap(copy => copy.states.map(state =>
      [key(state), [fitFullGraph(position(state.slice(0,-1))), fitFullGraph(position(state))]],
    )));
    growth = {
      target, phase: "copies", elapsed: 0, last: null, paused: false,
      copies, coordinates,
      bridges: subgraph(n).arcs.filter(arc => arc.disk === n-1),
    };
    draw();
    if (!motion.matches) growthFrame = requestAnimationFrame(growthTick);
  }
  function finishGrowth() {
    const target = growth.target;
    stopGrowth();
    if (n < target) growOne(target);
    else {
      draw();
      status.textContent = "輪の隣で光る点を押すと、円盤が一手動きます。";
    }
  }
  function growthTick(now) {
    if (!growth || growth.paused) return;
    if (growth.last !== null) growth.elapsed += Math.min(40,now-growth.last) * speed;
    growth.last = now;
    if (growth.elapsed >= 1650) { finishGrowth(); return; }
    if (growth.elapsed >= 1000) growth.phase = "bridges";
    drawGrowth();
    growthFrame = requestAnimationFrame(growthTick);
  }
  growthControl.addEventListener("click", () => {
    if (!growth) return;
    if (motion.matches) {
      if (growth.phase === "copies") { growth.phase = "bridges"; drawGrowth(); }
      else finishGrowth();
      return;
    }
    growth.paused = !growth.paused;
    growth.last = null;
    cancelAnimationFrame(growthFrame);
    if (!growth.paused) growthFrame = requestAnimationFrame(growthTick);
    drawGrowth();
  }, {signal});
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) return;
    if (growth && !motion.matches) {
      growth.paused = true;
      growth.last = null;
      cancelAnimationFrame(growthFrame);
      drawGrowth();
    }
    if (playing) pause();
    else if (animation && !goal) {
      pause();
      applyMove(animation.next);
    }
  },{signal});
  motion.addEventListener('change', () => {
    if (growth) {
      cancelAnimationFrame(growthFrame);
      growth.last = null;
      growth.paused = false;
      if (!motion.matches) growthFrame = requestAnimationFrame(growthTick);
      drawGrowth();
    }
    if (motion.matches && animation) {
      pause();
      applyMove(animation.next);
    }
  },{signal});
  reset(n);
  await math.render(root);
  root.dataset.ready = 'true';
  return { destroy() {
    pause();
    stopGrowth();
    events.abort();
    root.replaceChildren();
    delete root.dataset.ready;
  } };
}
