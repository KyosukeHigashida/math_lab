import { adjacent, edges, enumerate, flip, flipGraph, key, place, shortestFlipPath, sizes, tileAt, twoRowPattern } from './model.js';

const STEP = 100;
const position = (cell, columns) => [cell % columns * STEP, Math.floor(cell / columns) * STEP];
const center = (cell, columns) => position(cell, columns).map(value => value + STEP / 2);
const stamp = pair => pair.join('-');
const mapPositions = {
  VVVV: [15, 31],
  VHHV: [15, 79],
  HHVV: [51, 17],
  VVHH: [51, 73],
  HHHH: [85, 45],
};
const edgeKey = (from, to) => from < to ? `${from}-${to}` : `${to}-${from}`;

function pairShape([a, b], columns, index = 0, recent = false) {
  const [x, y] = position(a, columns), [x1, y1] = center(a, columns), [x2, y2] = center(b, columns);
  const horizontal = b - a === 1;
  const width = (horizontal ? 2 : 1) * STEP - 10, height = (horizontal ? 1 : 2) * STEP - 10;
  return `<g class="dt-pair" data-pair="${a}-${b}" ${recent ? "data-recent" : ""} data-direction="${horizontal ? 'horizontal' : 'vertical'}" style="--dt-delay:${index * 36}ms">
    <rect class="dt-casing" x="${x + 5}" y="${y + 5}" width="${width}" height="${height}" rx="11"/>
    <line class="dt-connection" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>
    <circle class="dt-end" cx="${x1}" cy="${y1}" r="10"/>
    <circle class="dt-end" cx="${x2}" cy="${y2}" r="10"/>
  </g>`;
}

function thumbnail(tiles, rows, columns) {
  return `<svg aria-hidden="true" viewBox="0 0 ${columns * STEP} ${rows * STEP}">${tiles.map(pair => pairShape(pair, columns)).join('')}</svg>`;
}

export async function mount(root, { math = window.SiteMath } = {}) {
  await math.ready;
  const events = new AbortController();
  const on = (element, type, callback) => element.addEventListener(type, callback, { signal: events.signal });
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let rows, columns, all, byKey, tiles, active = 0, selected = null, gesture = null;
  let match = false, transition;
  let graph, mapPoints, goal = null, walked = new Set(), lastStep = null;
  let playback = false, routeTimer = 0, edgeAnimation;
  root.classList.add('dt-lab');
  root.innerHTML = `
    <div class="dt-exhibit">
    <div class="dt-stage">
      <div class="dt-main">
        <svg class="dt-board" role="group" aria-label="ドミノの盤"><g data-grid></g>
          <g data-edges aria-hidden="true"></g><g data-tiles aria-hidden="true"></g>
          <g data-choice aria-hidden="true"></g><g data-drag aria-hidden="true"></g>
          <g data-motion aria-hidden="true"></g><g data-knots></g>
        </svg>
      </div>
      <div class="dt-note">
        <p data-state role="status"></p><p data-result></p>
        <button type="button" data-match aria-pressed="false">隣接辺を見る</button>
      </div>
    </div>
    <section class="dt-space" aria-label="配置の地図">
      <h2>配置の地図</h2>
      <div class="dt-map">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><g data-map-edges></g><line data-moving pathLength="1"/><circle data-traveler r="1.6"/></svg>
        <div data-vertices></div>
      </div>
      <div class="dt-route">
        <p data-route role="status"></p>
        <button type="button" data-follow hidden>最短で進む</button>
      </div>
    </section>
    </div>
    <div class="dt-tools">
      <label>盤の大きさ <select data-size><option value="0" selected>2 行 × 4 列</option><option value="1">3 行 × 4 列</option><option value="2">4 行 × 4 列</option></select></label>
      <button type="button" data-empty>空の盤にする</button>
      <button type="button" data-reset>初期配置に戻す</button>
    </div>
    <details class="dt-atlas">
      <summary data-total></summary>
      <div class="dt-samples"></div>
    </details>
    <details><summary>操作とキーボード</summary>
      <p>空の盤では、辺を共有する二マスをなぞるか順に押すとドミノを置けます。置いたドミノは同じマスを二度押すと外れます。矢印キーでマスを移動し、Enter または Space で選択、Delete でドミノを外します。全部を敷き詰めた盤では、同じ向きの二枚が作る正方形の中央に小さな丸が現れます。丸は Tab でも選んで Enter で組み替えられます。</p>
      <p>配置の地図では、太い枠が現在の盤です。線でつながる小図を押すと一手だけ進みます。離れた小図は目標になり、「最短で進む」を押すと一手ずつたどります。小図へは Tab で移動し、Enter または Space で選べます。</p>
    </details>
    <details><summary>敷き詰めと完全マッチング</summary>
      <p>各マスの中心を点にして、辺を共有するマス同士を細い線で結びます。ドミノ一枚は、その線のうちの一本です。敷き詰めでは各点から選ばれた線が一本ずつ出ます。このように重なりも取り残しもない辺の選び方を「完全マッチング」と呼びます。</p>
      <p data-tex="\\displaystyle \\deg_M(v)=1" data-display="true"></p>
      <p>一覧は、まだ覆っていない最初のマスと組める隣を順に試して作ります。同じ二枚を縦横で組み替えると、その四点に入る辺だけが変わります。</p>
      <p>配置の地図では、一つの敷き詰め全体が頂点で、線一本が正方形一つの組み替えです。地図の線と、盤のマスを結ぶ隣接辺は、それぞれ別のものを表します。</p>
    </details>`;
  const q = selector => root.querySelector(selector);
  const svg = q('.dt-board'), grid = q('[data-grid]');
  const size = q('[data-size]'), matchButton = q('[data-match]');
  const tilesLayer = q('[data-tiles]'), knots = q('[data-knots]');
  const samples = q('.dt-samples'), note = q('[data-state]');
  const map = q('.dt-space'), vertices = q('[data-vertices]');
  const moving = q('[data-moving]'), follow = q('[data-follow]');
  let cells = [];
  let recentPairs = new Set(), recentTimer = 0;

  function stopRoute() {
    clearTimeout(routeTimer);
    routeTimer = 0;
    playback = false;
  }

  function clearWalk() {
    clearTimeout(recentTimer);
    recentPairs.clear();
    stopRoute();
    goal = null;
    lastStep = null;
    walked.clear();
    edgeAnimation?.cancel();
  }

  function currentIndex() {
    return byKey.get(key(tiles));
  }

  function drawMap(index) {
    if (!graph) return;
    const distance = index !== undefined && goal !== null ? shortestFlipPath(graph, index, goal) : null;
    const planned = new Set((distance ?? []).slice(1).map((to, step) => edgeKey(distance[step], to)));
    for (const line of q('[data-map-edges]').children) {
      line.dataset.walked = walked.has(line.dataset.edge);
      line.dataset.planned = planned.has(line.dataset.edge);
      line.dataset.latest = lastStep !== null && line.dataset.edge === edgeKey(...lastStep);
    }
    for (const button of vertices.children) {
      const id = Number(button.dataset.vertex);
      const here = id === index;
      const neighbor = graph[index]?.some(move => move.to === id);
      button.dataset.neighbor = Boolean(neighbor);
      button.dataset.goal = id === goal;
      if (here) button.setAttribute('aria-current', 'true');
      else button.removeAttribute('aria-current');
      const description = here ? '、現在地' : neighbor ? '、一手で移動' : '';
      button.setAttribute('aria-label', `${id + 1} 番の敷き詰め${description}${id === goal ? '、目標' : ''}`);
    }
    map.dataset.current = index ?? '';
    map.dataset.goal = goal ?? '';
    map.dataset.playing = playback;
    q('[data-route]').textContent = distance ? distance.length === 1 ? `目標の ${goal + 1} 番に到着しました。`
      : `目標 ${goal + 1} 番まで最短 ${distance.length - 1} 手`
      : index === undefined ? '小図を選ぶと、その敷き詰めから始められます。'
      : '線でつながる小図へは一手。離れた小図は目標にできます。';
    follow.hidden = !playback && (!distance || distance.length <= 1);
    follow.textContent = playback ? '再生を止める' : '最短で進む';
  }

  function prepareMap() {
    graph = rows === 2 ? flipGraph(rows, columns, all) : null;
    map.hidden = !graph;
    if (!graph) return;
    mapPoints = all.map(tiles => mapPositions[twoRowPattern(tiles, columns)]);
    vertices.innerHTML = all.map((tiles, index) => {
      const [x, y] = mapPoints[index];
      return `<button type="button" data-vertex="${index}" style="--x:${x}%;--y:${y}%">${thumbnail(tiles, rows, columns)}<span>${index + 1}</span></button>`;
    }).join('');
    q('[data-map-edges]').innerHTML = graph.flatMap((moves, from) => moves.filter(move => move.to > from).map(({to}) => {
      const [[x1, y1], [x2, y2]] = [mapPoints[from], mapPoints[to]];
      return `<line data-edge="${edgeKey(from, to)}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
    })).join('');
  }

  function showStep(from, to) {
    edgeAnimation?.cancel();
    if (motion.matches) return;
    const [[x1, y1], [x2, y2]] = [mapPoints[from], mapPoints[to]];
    for (const [coordinate, value] of Object.entries({x1, y1, x2, y2})) moving.setAttribute(coordinate, value);
    const trace = moving.animate([
      { strokeDashoffset: 1, opacity: 1 },
      { strokeDashoffset: 0, opacity: 1, offset: .84 },
      { strokeDashoffset: 0, opacity: 0 },
    ], 355);
    const traveler = q('[data-traveler]').animate([
      { transform: `translate(${x1}px,${y1}px)`, opacity: 1 },
      { transform: `translate(${x2}px,${y2}px)`, opacity: 0.95 },
    ], 355);
    edgeAnimation = { cancel() { trace.cancel(); traveler.cancel(); } };
  }

  function setFocus(cell, focus = false) {
    cells[active]?.setAttribute('tabindex', '-1');
    active = cell;
    cells[cell].setAttribute('tabindex', '0');
    if (focus) cells[cell].focus({ preventScroll: true });
  }

  function render(message, excluded = new Set()) {
    const full = tiles.length * 2 === rows * columns;
    const index = full ? byKey.get(key(tiles)) : undefined;
    root.dataset.tiles = tiles.length;
    root.dataset.index = index === undefined ? '' : index + 1;
    root.dataset.complete = full;
    tilesLayer.innerHTML = tiles.map((pair, i) => excluded.has(stamp(pair)) ? '' : pairShape(pair, columns, i, recentPairs.has(stamp(pair)))).join('');
    const occupied = new Set(tiles.flat());
    cells.forEach((cell, i) => {
      cell.setAttribute('aria-label', `${Math.floor(i / columns) + 1} 行 ${i % columns + 1} 列、${occupied.has(i) ? 'ドミノあり' : '空き'}`);
      cell.dataset.occupied = occupied.has(i);
      cell.dataset.selected = selected === i;
    });
    const targets = selected !== null && !occupied.has(selected) ? cells.flatMap((_, cell) => {
      if (!adjacent(selected, cell, rows, columns) || occupied.has(cell)) return [];
      const [x, y] = center(cell, columns);
      return [`<circle class="dt-target" cx="${x}" cy="${y}" r="10"/>`];
    }) : [];
    q('[data-choice]').innerHTML = targets.join('');
    knots.innerHTML = !full ? '' : cells.map((_, cell) => {
      if (!flip(tiles, cell, rows, columns)) return '';
      const [x, y] = position(cell, columns);
      return `<g data-flip="${cell}" tabindex="0" role="button" aria-label="${Math.floor(cell / columns) + 1} 行 ${cell % columns + 1} 列からの二枚を組み替える" transform="translate(${x + STEP} ${y + STEP})">
        <rect class="dt-square" x="-94" y="-94" width="188" height="188" rx="13"/>
        <circle class="dt-hit" r="25"/><circle class="dt-knot" r="13"/>
        <path class="dt-turn-mark" d="M -5,1 A 5,5 0 0 1 4,-3 M 4,-7 L 4,-3 L 0,-3 M 5,-1 A 5,5 0 0 1 -4,3 M -4,7 L -4,3 L 0,3"/>
      </g>`;
    }).join('');
    q('[data-result]').textContent = full ? `全 ${all.length} 通りのうち ${index + 1} 番` : `未被覆 ${rows * columns - 2 * tiles.length} マス`;
    if (message) note.textContent = message;
    for (const button of samples.children) button.setAttribute('aria-pressed', String(Number(button.dataset.sample) === index));
    drawMap(index);
  }

  function cleanTransition() {
    if (!transition) return;
    transition.cancel();
    transition = null;
    q('[data-motion]').replaceChildren();
  }

  function changeTiles(next, message) {
    clearWalk();
    cleanTransition();
    selected = null;
    tiles = next;
    render(message);
  }

  function setup() {
    cleanTransition();
    gesture = null;
    [rows, columns] = sizes[Number(size.value)];
    all = enumerate(rows, columns);
    byKey = new Map(all.map((item, index) => [key(item), index]));
    prepareMap();
    q('[data-total]').textContent = `全 ${all.length} 通りの敷き詰めを見る`;
    samples.innerHTML = all.map((item, index) => `<button type="button" data-sample="${index}" aria-label="${index + 1} 番の敷き詰め">${thumbnail(item, rows, columns)}<span>${index + 1}</span></button>`).join('');
    svg.setAttribute('viewBox', `0 0 ${columns * STEP} ${rows * STEP}`);
    grid.innerHTML = Array.from({ length: rows * columns }, (_, cell) => {
      const [x, y] = position(cell, columns);
      return `<rect x="${x}" y="${y}" width="${STEP}" height="${STEP}" data-cell="${cell}" data-dark="${(Math.floor(cell / columns) + cell % columns) % 2 === 1}" tabindex="-1" role="button"/>`;
    }).join('');
    cells = [...grid.children];
    const allEdges = edges(rows, columns).map(([a, b]) => {
      const [x1, y1] = center(a, columns), [x2, y2] = center(b, columns);
      return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
    });
    const nodes = cells.map((_, cell) => {
      const [x, y] = center(cell, columns);
      return `<circle cx="${x}" cy="${y}" r="7"/>`;
    });
    q('[data-edges]').innerHTML = allEdges.join('') + nodes.join('');
    q('[data-drag]').replaceChildren();
    svg.dataset.matching = match = false;
    matchButton.textContent = '隣接辺を見る';
    matchButton.setAttribute('aria-pressed', 'false');
    setFocus(0);
    changeTiles(all[0], '縦二枚と横二枚で、同じ四マスを覆える？');
  }

  function setView() {
    if (transition) { cleanTransition(); render(); }
    svg.dataset.matching = match = !match;
    matchButton.textContent = match ? 'ドミノに戻す' : '隣接辺を見る';
    matchButton.setAttribute('aria-pressed', String(match));
    note.textContent = match ? '各マスの中心を点にすると、ドミノ一枚が一本の辺になります。' : '一枚ずつ、同じ二マスを覆う形へ戻ります。';
  }

  function switchPairing(corner, focus, replay = false) {
    const origin = currentIndex();
    const next = flip(tiles, corner, rows, columns);
    if (!next) return;
    if (!replay) stopRoute();
    cleanTransition();
    const square = new Set([corner, corner + 1, corner + columns, corner + columns + 1]);
    const within = pair => pair.every(cell => square.has(cell));
    const old = tiles.filter(within), replacement = next.filter(within);
    const message = '正方形を覆う二枚が組み替わった。まわりは同じ配置です。';
    tiles = next;
    if (graph && origin !== undefined) {
      const destination = currentIndex();
      lastStep = [origin, destination];
      walked.add(edgeKey(origin, destination));
      showStep(origin, destination);
    }
    selected = null;
    const changed = replacement.map(stamp);
    clearTimeout(recentTimer);
    recentPairs = new Set(changed);
    recentTimer = setTimeout(() => {
      recentPairs.clear();
      lastStep = null;
      tilesLayer.querySelectorAll('[data-recent]').forEach(item => item.removeAttribute('data-recent'));
      drawMap(currentIndex());
    }, 1250);
    const animate = !motion.matches;
    render(message, new Set(animate ? changed : []));
    if (focus) knots.querySelector(`[data-flip="${corner}"]`)?.focus({ preventScroll: true });
    if (!animate) return;
    const layer = q('[data-motion]');
    const [x, y] = position(corner, columns);
    layer.innerHTML = `<rect class="dt-shift-square" x="${x + 2}" y="${y + 2}" width="196" height="196" rx="12"/>
      <g>${old.map(pair => pairShape(pair, columns)).join('')}</g>
      <g>${replacement.map(pair => pairShape(pair, columns, 0, true)).join('')}</g>`;
    const [, retiring, appearing] = layer.children;
    const from = retiring.animate([{ opacity: 1 }, { opacity: 0, offset: .44 }, { opacity: 0 }], 355);
    const to = appearing.animate([{ opacity: 0 }, { opacity: 0, offset: .48 }, { opacity: 1 }], 355);
    const ongoing = { cancel() { from.cancel(); to.cancel(); } };
    transition = ongoing;
    to.onfinish = () => {
      if (transition !== ongoing) return;
      cleanTransition();
      tilesLayer.innerHTML = tiles.map((pair, i) => pairShape(pair, columns, i, recentPairs.has(stamp(pair)))).join('');
    };
  }

  function chooseVertex(target) {
    stopRoute();
    const origin = currentIndex();
    if (origin === undefined) {
      changeTiles(all[target], '小図の敷き詰めから始めます。');
    } else {
      const move = graph[origin].find(({ to }) => to === target);
      if (move) switchPairing(move.corner, false);
      else {
        goal = origin === target ? null : target;
        drawMap(origin);
      }
    }
  }

  function advance() {
    const origin = currentIndex();
    const path = shortestFlipPath(graph, origin, goal);
    if (!path || path.length < 2) {
      stopRoute();
      drawMap(origin);
      return;
    }
    const move = graph[origin].find(({ to }) => to === path[1]);
    if (path.length === 2) stopRoute();
    switchPairing(move.corner, false, true);
    if (playback) routeTimer = setTimeout(advance, 670);
    else vertices.querySelector(`[data-vertex="${goal}"]`)?.focus({ preventScroll: true });
  }

  function activate(cell, from = selected) {
    if (transition) { cleanTransition(); render(); }
    if (from === cell) {
      const piece = tileAt(tiles, cell);
      changeTiles(piece ? tiles.filter(item => item !== piece) : tiles, piece ? 'ドミノを一枚外した。' : '選択を解除した。');
      return;
    }
    if (from !== null && !tileAt(tiles, from) && !tileAt(tiles, cell)) {
      const next = place(tiles, from, cell, rows, columns);
      if (next) changeTiles(next, next.length * 2 === rows * columns ? '敷き詰めた。丸を押して二枚を組み替えられます。' : '隣り合う二マスを覆った。');
      else render('辺で接する空きマスを選びます。');
      return;
    }
    selected = cell;
    render(tileAt(tiles, cell) ? '同じマスをもう一度押すと、このドミノが外れます。' : '丸で示した空きマスへ広げます。');
  }

  function hit(event) {
    const box = svg.getBoundingClientRect();
    const x = Math.floor(columns * (event.clientX - box.left) / box.width);
    const y = Math.floor(rows * (event.clientY - box.top) / box.height);
    return x >= 0 && y >= 0 && x < columns && y < rows ? y * columns + x : null;
  }

  on(svg, 'pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || event.target.closest('[data-flip]')) return;
    const cell = hit(event);
    if (cell === null) return;
    event.preventDefault();
    gesture = { cell, id: event.pointerId };
    svg.setPointerCapture(event.pointerId);
  });
  on(svg, 'pointermove', event => {
    if (gesture?.id !== event.pointerId) return;
    const target = hit(event), from = gesture.cell;
    const valid = target !== null && place(tiles, from, target, rows, columns);
    q('[data-drag]').innerHTML = valid ? pairShape(valid.at(-1), columns) : '';
  });
  function clearPointer() {
    gesture = null;
    q('[data-drag]').replaceChildren();
  }
  on(svg, 'pointercancel', clearPointer);
  on(svg, 'pointerup', event => {
    if (gesture?.id !== event.pointerId) return;
    const from = gesture.cell, to = hit(event);
    clearPointer();
    if (to === null) return;
    setFocus(to);
    activate(to, from === to ? selected : from);
  });
  on(svg, 'click', event => {
    const target = event.target.closest('[data-flip]');
    if (target) switchPairing(Number(target.dataset.flip), target === document.activeElement);
    else if (event.detail === 0 && event.target.dataset.cell !== undefined) activate(Number(event.target.dataset.cell));
  });
  on(svg, 'keydown', event => {
    const knot = event.target.closest('[data-flip]');
    const isConfirm = event.key === 'Enter' || event.key === ' ';
    if (knot && isConfirm) {
      event.preventDefault();
      switchPairing(Number(knot.dataset.flip), true);
      return;
    }
    const cell = Number(event.target.dataset.cell);
    if (!Number.isInteger(cell)) return;
    const movement = {
      ArrowLeft: cell % columns ? -1 : 0,
      ArrowRight: cell % columns + 1 < columns ? 1 : 0,
      ArrowUp: cell >= columns ? -columns : 0,
      ArrowDown: cell + columns < rows * columns ? columns : 0,
    };
    if (event.key in movement) setFocus(cell + movement[event.key], true);
    else if (isConfirm) activate(cell);
    else if (event.key === 'Delete' && tileAt(tiles, cell)) changeTiles(tiles.filter(pair => !pair.includes(cell)), 'ドミノを一枚外した。');
    else if (event.key === 'Escape') { cleanTransition(); selected = null; render('選択を解除した。'); }
    else return;
    event.preventDefault();
  });
  on(motion, 'change', () => {
    if (motion.matches) { edgeAnimation?.cancel(); cleanTransition(); render(); }
  });
  on(document, 'visibilitychange', () => {
    if (document.hidden && playback) {
      stopRoute();
      drawMap(currentIndex());
    }
  });
  on(vertices, 'click', event => {
    const vertex = event.target.closest('[data-vertex]');
    if (vertex) chooseVertex(Number(vertex.dataset.vertex));
  });
  on(follow, 'click', () => {
    if (playback) { stopRoute(); drawMap(currentIndex()); }
    else { playback = true; advance(); }
  });
  on(matchButton, 'click', setView);
  on(size, 'change', setup);
  on(q('[data-reset]'), 'click', setup);
  on(q('[data-empty]'), 'click', () => changeTiles([], '隣り合う二マスをなぞるか、順に押して置きます。'));
  on(samples, 'click', event => {
    const item = event.target.closest('[data-sample]');
    if (item) changeTiles(all[Number(item.dataset.sample)], '同じ数のドミノで別の敷き詰めを選べます。');
  });
  setup();
  await math.render(root);
  root.dataset.ready = 'true';
  return { destroy() {
    events.abort();
    clearWalk();
    cleanTransition();
    root.replaceChildren();
    delete root.dataset.ready;
  } };
}
