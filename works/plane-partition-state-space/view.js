import { box, contains, graphOf, keyOf, specimen } from './model.js';

const SVG = 'http://www.w3.org/2000/svg';
const traceDuration = 340;
const [rows, columns, ceiling] = box;
const faces = [
  { axis: 2, name: 'top', points: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]] },
  { axis: 1, name: 'left', points: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]] },
  { axis: 0, name: 'right', points: [[1, 0, 1], [1, 1, 1], [1, 1, 0], [1, 0, 0]] },
];

function project(x, y, z) {
  return [x - y, (x + y) / Math.sqrt(3) - z * 2 / Math.sqrt(3)];
}

function polygon(points) {
  return points.map(point => project(...point).join(',')).join(' ');
}

function cubeFaces(heights) {
  const occupied = (x, y, z) => x < rows && y < columns && z < heights[x * columns + y];
  const cubes = heights.flatMap((height, column) => Array.from({ length: height }, (_, z) =>
    [Math.floor(column / columns), column % columns, z]));
  // From this positive-octant view, any occluding cube has larger coordinate sum.
  cubes.sort((a, b) => a.reduce((s, n) => s + n) - b.reduce((s, n) => s + n));
  return cubes.flatMap(cube => faces.filter(face =>
    !occupied(...cube.map((n, axis) => n + Number(axis === face.axis))),
  ).map(({ name, points }) =>
    `<polygon class="ps-${name}" points="${polygon(points.map(p => p.map((n, i) => n + cube[i])))}"/>`,
  )).join('');
}

function floor() {
  return Array.from({ length: rows * columns }, (_, index) => {
    const x = Math.floor(index / columns), y = index % columns;
    return `<polygon class="ps-floor" points="${polygon([[x, y, 0], [x + 1, y, 0], [x + 1, y + 1, 0], [x, y + 1, 0]])}"/>`;
  }).join('');
}

function setCoordinates(element, [x, y]) {
  element.setAttribute('cx', x);
  element.setAttribute('cy', y);
}

export async function mount(root) {
  root.classList.add('ps-studio');
  root.dataset.palette = 'mineral';
  const graph = graphOf(box);
  const extent = rows * columns * ceiling;
  const ranks = Array.from({ length: extent + 1 }, (_, rank) =>
    graph.states.filter(state => state.rank === rank));
  const points = new Map(ranks.flatMap((rank, level) => rank.map((state, i) =>
    [state, [178 + (i - (rank.length - 1) / 2) * 68, 33 + (extent - level) * 47]],
  )));
  const initial = graph.byKey.get(keyOf(specimen));
  let active = initial, focused = initial, reference = null, departure = null;
  let mode = 1, frame = 0, destroyed = false;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const listeners = new AbortController();
  const ariaState = state => `${state.rank} 箱、高さ ${state.heights.join('・')}`;
  const guide = ranks.map((_, rank) => {
    const y = 33 + (extent - rank) * 47;
    return `<path class="ps-guide" d="M44 ${y}H325"/><text class="ps-rank" x="24" y="${y + 4}">${rank}</text>`;
  }).join('');
  const edges = graph.covers.map((edge, i) => {
    const [x1, y1] = points.get(edge.low), [x2, y2] = points.get(edge.high);
    return `<path data-cover="${i}" d="M${x1} ${y1}L${x2} ${y2}"/>`;
  }).join('');
  const nodes = graph.states.map(state => {
    const [x, y] = points.get(state);
    return `<g data-node="${state.key}" transform="translate(${x} ${y})" role="button" aria-label="${ariaState(state)}" tabindex="-1" aria-pressed="false">
      <rect class="ps-node-hit" x="-25" y="-21" width="50" height="42" rx="4"/>
      <g class="ps-mini" transform="translate(0 2) scale(8.6)" pointer-events="none">${floor()}${cubeFaces(state.heights)}</g>
      <circle class="ps-mark" cx="0" cy="19" r="2.1" pointer-events="none"/>
    </g>`;
  }).join('');
  const pins = initial.heights.map((_, column) =>
    `<g data-pin="${column}" role="button" tabindex="-1" class="ps-pin">
      <circle class="ps-pin-hit" r="23"/><circle class="ps-pin-ring" r="10"/>
      <path class="ps-minus" d="M-4,0H4"/><path class="ps-plus" d="M0,-4V4"/>
    </g>`,
  ).join('');

  root.innerHTML = `
    <div class="ps-layout">
      <section class="ps-object">
        <h2 class="ps-caption">手元の箱 <span class="ps-count"><output data-count aria-live="polite"></output> 箱</span></h2>
        <svg class="ps-sculpture" viewBox="0 24 278 196" role="group" aria-label="箱を積み下ろしする模型">
          <g class="ps-cubes" transform="translate(139 134) scale(37)"><g>${floor()}</g><g data-cubes></g><g data-difference></g></g>
          <g data-pins>${pins}</g>
        </svg>
        <div data-control-strip class="ps-modes" aria-label="箱の操作">
          <button type="button" data-control="outline" data-mode="1" aria-pressed="true">積む ＋</button>
          <button type="button" data-control="outline" data-mode="-1" aria-pressed="false">外す −</button>
          <button type="button" data-control="outline" data-reset>初めに戻す</button>
        </div>
      </section>
      <section class="ps-map">
        <h2 class="ps-caption">箱の数で並べる</h2>
        <svg class="ps-atlas" viewBox="0 0 356 440" role="group" aria-label="箱の全配置。矢印キーで印を移し、Enterで選択。">
          <g aria-hidden="true">${guide}</g><g class="ps-edges" aria-hidden="true">${edges}</g>
          <g aria-hidden="true"><path data-trail pathLength="1"/></g>
          <g>${nodes}</g><circle data-traveller r="3.4" aria-hidden="true"/>
        </svg>
        <div data-control-strip class="ps-options">
          <button type="button" data-control="outline" data-reference aria-pressed="false">基準を固定</button>
          <label>配色 <select data-palette><option value="mineral">Mineral</option><option value="obsidian">Obsidian</option><option value="botanical">Botanical</option></select></label>
        </div>
        <p class="ps-comparison" data-comparison aria-live="polite"></p>
      </section>
    </div>`;

  const find = selector => root.querySelector(selector);
  const cubeLayer = find('[data-cubes]');
  const difference = find('[data-difference]');
  const traveller = find('[data-traveller]');
  const trail = find('[data-trail]');
  const count = find('[data-count]');
  const comparison = find('[data-comparison]');
  const pinNodes = [...root.querySelectorAll('[data-pin]')];
  const modeButtons = [...root.querySelectorAll('[data-mode]')];
  const nodeElements = new Map(graph.states.map(state => [state, find(`[data-node="${state.key}"]`)]));
  const edgeElements = [...root.querySelectorAll('[data-cover]')];
  const titles = ['奥', '左', '右', '手前'];

  function renderPins() {
    const legalMoves = mode === 1 ? active.up : active.down;
    for (const [column, pin] of pinNodes.entries()) {
      const edge = legalMoves.find(candidate => candidate.column === column);
      const available = Boolean(edge);
      pin.toggleAttribute('data-hidden', !available);
      pin.setAttribute('aria-hidden', String(!available));
      pin.setAttribute('tabindex', available ? '0' : '-1');
      if (!available) continue;
      const x = Math.floor(column / columns) + .5;
      const y = column % columns + .5;
      const [dx, dy] = project(x, y, active.heights[column]);
      pin.setAttribute('transform', `translate(${139 + dx * 37} ${134 + dy * 37})`);
      pin.setAttribute('aria-label', `${titles[column]}の列に${mode === 1 ? '積む' : 'ある上の箱を外す'}`);
    }
  }

  function render() {
    root.dataset.current = active.key;
    root.dataset.volume = active.rank;
    root.dataset.direction = mode;
    root.dataset.reference = reference ? reference.key : '';
    cubeLayer.innerHTML = cubeFaces(active.heights);
    if (count.value !== String(active.rank)) count.value = active.rank;
    modeButtons.forEach(button => button.setAttribute('aria-pressed', String(Number(button.dataset.mode) === mode)));
    for (const state of graph.states) {
      const node = nodeElements.get(state);
      node.setAttribute('aria-pressed', String(state === active));
      node.setAttribute('tabindex', state === focused ? '0' : '-1');
      const relation = !reference ? '' : state === reference ? 'same'
        : contains(state.heights, reference.heights) ? 'above'
        : contains(reference.heights, state.heights) ? 'below' : 'apart';
      node.dataset.relation = relation;
    }
    graph.covers.forEach((edge, i) => edgeElements[i].toggleAttribute('data-near',
      edge.low === active || edge.high === active));
    find('button[data-reference]').setAttribute('aria-pressed', String(Boolean(reference)));
    const messages = {
      same: '基準の配置',
      above: '基準の箱をすべて含む',
      below: 'すべての箱が基準にある',
      apart: '互いにない箱がある',
    };
    const label = reference ? messages[nodeElements.get(active).dataset.relation] : '線一本が箱一つの出し入れ';
    if (comparison.textContent !== label) comparison.textContent = label;
    renderPins();
  }

  function transitionTo(target, edge, replay = false) {
    const source = active;
    active = target;
    focused = target;
    cancelAnimationFrame(frame);
    root.dataset.phase = '1';
    difference.replaceChildren();
    departure?.removeAttribute('data-departure');
    departure = null;
    trail.removeAttribute('d');
    setCoordinates(traveller, points.get(target));
    render();
    if (!edge || motion.matches || replay) return;

    departure = nodeElements.get(source);
    departure.setAttribute('data-departure', '');
    const [startX, startY] = points.get(source);
    const [endX, endY] = points.get(target);
    trail.setAttribute('d', `M${startX} ${startY}L${endX} ${endY}`);
    const changed = [Math.floor(edge.column / columns), edge.column % columns, edge.height];
    difference.innerHTML = faces.map(({ points }) =>
      `<polygon points="${polygon(points.map(point => point.map((num, axis) => num + changed[axis])))}"/>`,
    ).join('');
    difference.dataset.delta = target === edge.high ? 'plus' : 'minus';
    const startTime = performance.now();

    function draw(time) {
      const progress = Math.min(1, Math.max(0, (time - startTime) / traceDuration));
      root.dataset.phase = progress.toFixed(3);
      setCoordinates(traveller, [startX + (endX - startX) * progress, startY + (endY - startY) * progress]);
      trail.setAttribute('stroke-dasharray', `${progress} 1`);
      difference.setAttribute('opacity', 1 - progress);
      if (progress < 1 && !destroyed) frame = requestAnimationFrame(draw);
      else {
        root.dataset.phase = '1';
        difference.replaceChildren();
        departure?.removeAttribute('data-departure');
        departure = null;
      }
    }
    draw(startTime);
  }

  function edit(pin) {
    const edges = mode === 1 ? active.up : active.down;
    const edge = edges.find(candidate => candidate.column === Number(pin.dataset.pin));
    if (!edge) return;
    const oldFocus = document.activeElement === pin;
    transitionTo(mode === 1 ? edge.high : edge.low, edge);
    if (oldFocus && pin.hasAttribute('data-hidden')) {
      (pinNodes.find(item => !item.hasAttribute('data-hidden')) ?? modeButtons.find(button =>
        Number(button.dataset.mode) === mode)).focus({ preventScroll: true });
    }
  }

  function choose(target) {
    if (target === active) return;
    const edge = active.up.find(item => item.high === target) ?? active.down.find(item => item.low === target);
    transitionTo(target, edge);
  }

  function click(event) {
    const target = event.target;
    const pin = target.closest('[data-pin]');
    const node = target.closest('[data-node]');
    const modeButton = target.closest('[data-mode]');
    if (pin) edit(pin);
    if (node) choose(graph.byKey.get(node.dataset.node));
    if (modeButton) {
      mode = Number(modeButton.dataset.mode);
      render();
    }
    if (target.closest('button[data-reference]')) {
      reference = reference ? null : active;
      render();
    }
    if (target.closest('[data-reset]')) {
      reference = null;
      mode = 1;
      root.dataset.palette = 'mineral';
      find('select[data-palette]').value = 'mineral';
      transitionTo(initial, null, true);
    }
  }

  function keydown(event) {
    const pin = event.target.closest('[data-pin]');
    const node = event.target.closest('[data-node]');
    if (['Enter', ' '].includes(event.key) && (pin || node)) {
      event.preventDefault();
      if (pin) edit(pin);
      if (node) choose(graph.byKey.get(node.dataset.node));
    }
    if (!node || !['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    const from = graph.byKey.get(node.dataset.node);
    const row = ranks[from.rank];
    const byDistance = (a, b) => Math.abs(points.get(a)[0] - points.get(from)[0])
      - Math.abs(points.get(b)[0] - points.get(from)[0]);
    const targets = {
      ArrowUp: () => from.up.map(edge => edge.high).sort(byDistance)[0],
      ArrowDown: () => from.down.map(edge => edge.low).sort(byDistance)[0],
      ArrowLeft: () => row[row.indexOf(from) - 1],
      ArrowRight: () => row[row.indexOf(from) + 1],
    };
    const next = targets[event.key]();
    if (!next) return;
    focused = next;
    node.setAttribute('tabindex', '-1');
    nodeElements.get(next).setAttribute('tabindex', '0');
    nodeElements.get(next).focus();
  }

  root.addEventListener('click', click, { signal: listeners.signal });
  root.addEventListener('keydown', keydown, { signal: listeners.signal });
  find('select[data-palette]').addEventListener('change', event => { root.dataset.palette = event.target.value; },
    { signal: listeners.signal });
  transitionTo(initial, null, true);
  root.dataset.ready = 'true';

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    cancelAnimationFrame(frame);
    listeners.abort();
    delete root.dataset.ready;
    root.replaceChildren();
  }
  // Keep the original unmount() call compatible with the shared destroy() API.
  return Object.assign(destroy, { destroy });
}
