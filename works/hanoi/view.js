import { states, key, edges, moves, shortestRoute } from "./model.js";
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
const colors = ['#bc5c3d', '#318174', '#626ea2'];
const diskWidth = disk => 56 + disk * 24;
function boardPosition(state, disk) {
  return [pegs[state[disk]], 143 - 25 * state.filter((peg, i) => i > disk && peg === state[disk]).length];
}
const changed = (start, end) => start.findIndex((peg, disk) => peg !== end[disk]);

export async function mount(root, { math = window.SiteMath } = {}) {
  await math.ready;
  const events = new AbortController(), signal = events.signal;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let n = 3, current = [0, 0, 0], origin = current, selected = null, goal = null;
  let walked = [current], drag = null, animation = null, frame = null, playing = false, speed = 1;
  root.classList.add('hanoi-example');
  root.innerHTML = `<div class="hanoi-field">
    <svg class="hanoi-board" viewBox="0 0 500 190" aria-label="円盤を移動する盤">
      <rect width="500" height="190" rx="16" class="hanoi-ground"/>
      ${pegs.map((x, i) => `<g class="hanoi-peg" data-peg="${i}" tabindex="0" role="button" aria-label="${['左','中央','右'][i]}の棒"><rect x="${x - 64}" y="23" width="128" height="148" rx="14"/><path d="M${x - 55} 166h110M${x} 55v111"/></g>`).join('')}
      <g data-disks-layer></g><rect data-ghost height="20" rx="9" pointer-events="none"/>
    </svg>
    <svg class="hanoi-graph" viewBox="0 0 500 340" aria-label="配置の点と合法手の辺"></svg>
  </div>
  <p data-status role="status">円盤を動かすと、下のグラフに足跡が残ります。</p>
  <div class="hanoi-settings">
    <label>円盤 <select data-count aria-label="円盤の枚数"><option>1</option><option>2</option><option selected>3</option></select></label>
    <button type="button" data-play aria-pressed="false" disabled>経路を再生</button>
    <label>速さ <select data-speed aria-label="再生速度"><option value="0.65">ゆっくり</option><option value="1" selected>標準</option><option value="1.6">速く</option></select></label>
    <button type="button" data-reset>最初に戻す</button>
  </div>
  <details><summary>配置がグラフになる理由</summary>
    <p>一つの点は円盤すべての置き場所です。一番上の円盤を空いた棒か、自分より大きな円盤の上へ動かせるとき、その点どうしを線で結びます。</p>
    <p>緑の線は実際に通った道。金色の点線は出発配置から選んだ目標までの最短経路の一例です。どの配置からでも目標を選び直せます。</p>
    <p>最大の円盤を固定すると、残りは小さなハノイの塔です。最大の円盤を動かせる配置だけが、三つの小グラフをつなぎます。</p>
    <div data-display="true" data-tex="|H_n|=3^n,\\quad d((0,\\ldots,0),(2,\\ldots,2))=2^n-1"></div>
  </details>`;
  const board = root.querySelector('.hanoi-board'), graph = root.querySelector('.hanoi-graph');
  const layers = root.querySelector('[data-disks-layer]'), ghost = root.querySelector('[data-ghost]');
  const status = root.querySelector('[data-status]'), play = root.querySelector('[data-play]');
  let reference = [], route = [], routeIndex = 0;
  const coord = id => position([...id].map(Number));
  const line = (a, b) => {
    const [x1,y1] = coord(a), [x2,y2] = coord(b);
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
  };
  const trace = list => list.map(peg => coord(key(peg)).join(',')).join(' ');
  function drawGraph() {
    graph.innerHTML = `<g class="hanoi-links">${edges(n).map(([a,b]) => line(a,b)).join('')}</g>
      <polyline class="hanoi-route" points="${trace(reference)}"/>
      <polyline class="hanoi-walked" points="${trace(walked)}"/>
      ${states(n).map(s => {
        const id = key(s), active = id === key(current), destination = goal && id === key(goal);
        const [x,y] = coord(id);
        return `<g data-node="${id}" data-current="${active}" data-goal="${Boolean(destination)}" role="button" tabindex="0" aria-label="目標配置 ${id}" transform="translate(${x} ${y})"><circle r="14" fill="transparent"/><circle class="hanoi-dot" r="${active || destination ? 8 : 5}"/></g>`;
      }).join('')}`;
  }

  function drawDisks() {
    layers.innerHTML = current.map((peg, disk) => {
      const [x,y] = boardPosition(current,disk), top = current.indexOf(peg) === disk;
      return `<rect data-disk="${disk}" data-top="${top}" x="${x-diskWidth(disk)/2}" y="${y}" width="${diskWidth(disk)}" height="20" rx="9" fill="${colors[disk]}" ${top ? `tabindex="0" role="button" aria-label="${['小','中','大'][disk]}の円盤。Enterで選択"` : ''}/>`;
    }).reverse().join('');
    drawSelection();
  }

  function drawSelection() {
    const destinations = selected === null ? [] : moves(current)
      .filter(next => changed(current,next) === selected).map(next => next[selected]);
    for (const peg of board.querySelectorAll('[data-peg]')) {
      peg.dataset.legal = String(destinations.includes(Number(peg.dataset.peg)));
    }
    for (const disk of layers.children) disk.dataset.selected = String(Number(disk.dataset.disk) === selected);
  }

  function draw() {
    root.dataset.state = key(current);
    root.dataset.moves = String(walked.length - 1);
    root.dataset.goal = goal ? key(goal) : '';
    play.disabled = !(route.length > 1 && routeIndex < route.length - 1);
    play.setAttribute('aria-pressed', String(playing));
    play.textContent = playing ? '一時停止' : '経路を再生';
    drawDisks();
    drawGraph();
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
    current = next;
    walked.push(next);
    selected = null;
    animation = null;
    hideGhost();
    draw();
    const best = shortestRoute(origin,current).route.length - 1;
    status.textContent = `足跡は ${walked.length - 1} 手 · 出発点から今の配置までの最短は ${best} 手`;
  }

  function animate(next) {
    const disk = changed(current,next);
    const [startX,startY] = boardPosition(current,disk);
    const [endX,endY] = boardPosition(next,disk);
    animation = { next, disk, startX, startY, endX, endY, elapsed:0, last:null };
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
    const t = Math.min(1, move.elapsed / 490);
    const lerp = (a,b,p) => a + (b-a)*Math.max(0,Math.min(1,p));
    const x = lerp(move.startX,move.endX,(t-.28)/.44);
    const y = t < .5 ? lerp(move.startY,26,t/.28) : lerp(26,move.endY,(t-.72)/.28);
    layers.querySelector(`[data-disk="${move.disk}"]`).style.opacity = '.2';
    placeGhost(move.disk,x,y);
    if (t === 1) {
      applyMove(move.next);
      if (playing) frame = requestAnimationFrame(routeStep);
    } else frame = requestAnimationFrame(moveFrame);
  }

  function routeStep() {
    if (!playing) return;
    if (routeIndex >= route.length - 1) {
      pause();
      draw();
      return;
    }
    routeIndex++;
    animate(route[routeIndex]);
  }

  function setGoal(state) {
    if (animation) return;
    pause();
    selected = null;
    goal = state;
    origin = current;
    walked = [current];
    const result = shortestRoute(current,goal);
    reference = route = result.route;
    routeIndex = 0;
    status.textContent = route.length === 1
      ? 'ここが現在の配置です。別の点を目標に選べます。'
      : `金色は目標までの最短 ${route.length - 1} 手。${result.ways > 1 ? `同じ長さの経路が ${result.ways} 本あります。` : '円盤で別の道を試せます。'}`;
    draw();
  }

  function chooseDisk(disk) {
    if (animation || current.indexOf(current[disk]) !== disk) return false;
    pause();
    selected = disk;
    drawSelection();
    status.textContent = '輪郭のついた棒へ置けます。';
    return true;
  }

  function place(peg) {
    if (selected === null || animation) return;
    const next = moves(current).find(s => changed(current,s) === selected && s[selected] === peg);
    if (!next) {
      status.textContent = peg === current[selected] ? '元の棒に戻りました。' : '小さい円盤の上には置けません。';
      selected = null;
      drawSelection();
      return;
    }
    if (goal) {
      route = shortestRoute(next,goal).route;
      routeIndex = 0;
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
  },{signal});

  function activate(event) {
    if (event.type === 'keydown' && !['Enter',' '].includes(event.key)) return;
    const node = event.target.closest('[data-node]');
    const peg = event.target.closest('[data-peg]');
    const disk = event.target.closest('[data-disk]');
    if (!node && !peg && !disk) return;
    if (event.type === 'keydown') event.preventDefault();
    if (node) {
      setGoal([...node.dataset.node].map(Number));
      graph.querySelector(`[data-node="${node.dataset.node}"]`)?.focus();
    } else if (peg) place(Number(peg.dataset.peg));
    else if (event.type === 'keydown') chooseDisk(Number(disk.dataset.disk));
  }
  root.addEventListener('click', activate,{signal});
  root.addEventListener('keydown', activate,{signal});

  play.addEventListener('click', () => {
    if (playing) { pause(); return; }
    if (!goal) return;
    playing = true;
    play.setAttribute('aria-pressed','true');
    play.textContent = '一時停止';
    if (animation) frame = requestAnimationFrame(moveFrame);
    else routeStep();
  },{signal});
  const reset = count => {
    pause(); animation = null; drag = null; hideGhost();
    n = count;
    current = Array(n).fill(0);
    origin = current; walked = [current]; selected = null; goal = null; reference = []; route = []; routeIndex = 0;
    status.textContent = '円盤を動かすと、グラフに足跡が残ります。';
    draw();
  };
  root.querySelector('[data-reset]').addEventListener('click', () => reset(n),{signal});
  root.querySelector('[data-count]').addEventListener('change', event => reset(Number(event.target.value)),{signal});
  root.querySelector('[data-speed]').addEventListener('change', event => {speed=Number(event.target.value);},{signal});
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && (playing || animation)) {
      pause();
      animation = null;
      hideGhost();
      draw();
    }
  },{signal});
  motion.addEventListener('change', () => {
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
    events.abort();
    root.replaceChildren();
    delete root.dataset.ready;
  } };
}
