import { bins, run, semicircle } from './model.js';

const frames = 128;
const prelude = 44;
const dt = 0.025;
const interval = 64;
const min = -3.4;
const max = 3.4;
const plane = { x: 52, y: 27, w: 570, h: 353 };
const marginal = { x: 643, w: 115 };
const svg = 'http://www.w3.org/2000/svg';
const x = index => plane.x + index * plane.w / frames;
const y = eigenvalue => plane.y + (max - eigenvalue) * plane.h / (max - min);
const coord = (a, b) => `${a.toFixed(2)},${b.toFixed(2)}`;
const polyline = points => 'M' + points.map(point => coord(...point)).join('L');

function make(tag, attributes, parent) {
  const node = document.createElementNS(svg, tag);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  parent.append(node);
  return node;
}

export async function mount(root, { math = window.SiteMath } = {}) {
  await math.ready;
  root.classList.add('dyson');
  root.innerHTML = `<div class="dyson-tools" aria-label="行列の実験">
    <button type="button" data-play aria-pressed="false">再生</button>
    <button type="button" data-step>一歩進む</button>
    <button type="button" data-reset>初めに戻す</button>
    <label>粒子数 <select data-size><option>6</option><option selected>12</option><option>24</option></select></label>
  </div>
  <svg data-plane viewBox="0 0 785 439" role="img" aria-label="左に固有値の軌跡、右に経験密度と半円則">
    <defs><clipPath id="dyson-window"><rect x="52" y="27" width="570" height="353"></rect></clipPath></defs>
    <path class="dyson-grid" d="M52,27V380H622M52,${y(2)}H758M52,${y(0)}H758M52,${y(-2)}H758"></path>
    <g data-band clip-path="url(#dyson-window)"></g>
    <g data-mark clip-path="url(#dyson-window)"></g>
    <path data-distribution class="dyson-density"></path>
    <path data-theory class="dyson-limit"></path>
    <g class="dyson-labels">
      <text x="52" y="23">固有値</text>
      <text x="43" y="${y(2) + 5}" text-anchor="end">2</text>
      <text x="43" y="${y(0) + 5}" text-anchor="end">0</text>
      <text x="43" y="${y(-2) + 5}" text-anchor="end">−2</text>
      <text x="622" y="412" text-anchor="end">時間</text>
      <text x="643" y="23">密度</text>
    </g>
  </svg>
  <div class="dyson-reading"><label>時刻 <input data-cursor type="range" min="0" max="${frames}" value="0"></label><output data-time>0.00</output></div>
  <div class="dyson-key" aria-label="密度の凡例"><span>実測</span><span>半円則</span></div>
  <details class="dyson-detail"><summary>標本と配色</summary><div>
    <label>乱数種 <input data-seed type="number" value="24" min="0" max="4294967295"></label>
    <button data-seed-use type="button">種を適用</button>
    <label>配色 <select data-palette><option value="mineral">Mineral</option><option value="obsidian">Obsidian</option><option value="botanical">Botanical</option></select></label>
  </div></details>`;

  const q = name => root.querySelector(`[data-${name}]`);
  const graph = q('plane');
  const band = q('band');
  const marker = q('mark');
  const cursor = q('cursor');
  const time = q('time');
  const play = q('play');
  const step = q('step');
  const distribution = q('distribution');
  const theory = q('theory');
  const prefersReduced = matchMedia('(prefers-reduced-motion: reduce)');
  const events = new AbortController();
  const listener = { signal: events.signal };
  let experiment;
  let size = Number(q('size').value);
  let seed = Number(q('seed').value);
  let columns;
  let selected = 0;
  let track = null;
  let lines;
  let beads;
  let rule;
  let timer = 0;
  let active = false;
  let heldPointer = null;

  function density() {
    const categories = bins(columns, min, max, 28);
    const cell = (max - min) / categories.length;
    const dx = value => marginal.x + marginal.w * (.86 * value / Math.max(.48, ...categories));
    distribution.setAttribute('d', polyline([
      [marginal.x, y(min)],
      ...categories.flatMap((value, index) => [[dx(value), y(min + index * cell)], [dx(value), y(min + (index + 1) * cell)]]),
      [marginal.x, y(max)],
    ]) + 'Z');
    theory.setAttribute('d', polyline(Array.from({ length: 65 }, (_, index) => {
      const value = -2 + index / 16;
      return [dx(semicircle(value)), y(value)];
    })));
  }

  function paint() {
    for (let rank = 0; rank < size; rank++) {
      const line = lines[rank];
      line.setAttribute('d', polyline(columns.map((column, index) => [x(index), y(column[rank])])));
      line.dataset.high = String(rank === track);
      const bead = beads[rank];
      bead.setAttribute('cx', x(selected));
      bead.setAttribute('cy', y(columns[selected][rank]));
      bead.dataset.high = String(rank === track);
    }
    rule.setAttribute('d', `M${x(selected)},${plane.y}v${plane.h}`);
    cursor.max = columns.length - 1;
    cursor.value = selected;
    const t = (selected * dt).toFixed(2);
    time.value = t;
    cursor.setAttribute('aria-valuetext', `時刻 ${t}`);
    root.dataset.step = String(columns.length - 1);
    root.dataset.selected = String(selected);
    root.dataset.track = track === null ? '' : String(track);
    step.setAttribute('aria-disabled', String(columns.length > frames));
  }

  function running(next) {
    clearTimeout(timer);
    active = next;
    root.dataset.running = String(next);
    const label = next ? '一時停止' : '再生';
    if (play.textContent !== label) play.textContent = label;
    play.setAttribute('aria-pressed', String(next));
  }

  function tick() {
    if (columns.length > frames) {
      running(false);
      return;
    }
    columns.push(experiment.next(dt));
    selected = columns.length - 1;
    density();
    paint();
    if (columns.length > frames) running(false);
  }

  function loop() {
    if (!active) return;
    tick();
    if (active) timer = setTimeout(loop, prefersReduced.matches ? 180 : interval);
  }

  function reset() {
    running(false);
    experiment = run(size, seed);
    columns = [experiment.initial, ...Array.from({ length: prelude }, () => experiment.next(dt))];
    selected = prelude;
    track = null;
    band.replaceChildren();
    marker.replaceChildren();
    rule = make('path', { class: 'dyson-cross' }, marker);
    lines = Array.from({ length: size }, (_, index) => make('path', {
      class: 'dyson-filament',
      'data-line': index,
      'data-pen': index % 3,
    }, band));
    beads = Array.from({ length: size }, (_, index) => make('circle', {
      class: 'dyson-bead',
      'data-pen': index % 3,
      r: '3.7',
    }, marker));
    density();
    paint();
  }

  function inspect(index) {
    running(false);
    selected = Math.max(0, Math.min(columns.length - 1, index));
    paint();
  }

  function inspectPointer(event, pick) {
    const inverse = graph.getScreenCTM().inverse();
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(inverse);
    if (pick && (point.x < plane.x - 12 || point.x > plane.x + plane.w + 12 || point.y < plane.y || point.y > plane.y + plane.h)) return false;
    inspect(Math.round((point.x - plane.x) * frames / plane.w));
    if (pick) {
      let closest = 0;
      for (let rank = 1; rank < size; rank++) {
        if (Math.abs(y(columns[selected][rank]) - point.y) < Math.abs(y(columns[selected][closest]) - point.y)) {
          closest = rank;
        }
      }
      track = closest;
      paint();
    }
    return true;
  }

  play.addEventListener('click', () => {
    if (active) running(false);
    else {
      if (columns.length > frames) reset();
      running(true);
      timer = setTimeout(loop, prefersReduced.matches ? 180 : interval);
    }
  }, listener);
  step.addEventListener('click', () => {
    running(false);
    tick();
  }, listener);
  q('reset').addEventListener('click', reset, listener);
  q('size').addEventListener('change', event => {
    size = Number(event.target.value);
    reset();
  }, listener);
  q('seed-use').addEventListener('click', () => {
    const next = q('seed').valueAsNumber;
    if (!q('seed').reportValidity() || !Number.isInteger(next)) return;
    seed = next;
    reset();
  }, listener);
  q('palette').addEventListener('change', event => {
    root.dataset.palette = event.target.value;
  }, listener);
  cursor.addEventListener('input', event => inspect(Number(event.target.value)), listener);
  cursor.addEventListener('keydown', event => {
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
    event.preventDefault();
    const move = event.key === 'ArrowUp' ? 1 : -1;
    track = ((track ?? (move > 0 ? -1 : 0)) + size + move) % size;
    paint();
  }, listener);
  graph.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !inspectPointer(event, true)) return;
    heldPointer = event.pointerId;
    graph.setPointerCapture(heldPointer);
  }, listener);
  graph.addEventListener('pointermove', event => {
    if (heldPointer === event.pointerId) inspectPointer(event, false);
  }, listener);
  graph.addEventListener('lostpointercapture', () => {
    heldPointer = null;
  }, listener);
  reset();
  root.dataset.ready = "true";
  function destroy() {
    if (events.signal.aborted) return;
    running(false);
    events.abort();
    delete root.dataset.ready;
    delete root.dataset.palette;
    root.replaceChildren();
  }
  // Keep the original unmount() call compatible with the shared destroy() API.
  return Object.assign(destroy, { destroy });
}
