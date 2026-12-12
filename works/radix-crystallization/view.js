import { crystallize, maxParticles } from './model.js';
import { dimensions } from './media/layout.js';
import { dispersed, planMotion } from './media/motion.js';

const svgNS = 'http://www.w3.org/2000/svg';
const icon = path => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;
const play = icon('M8 5l11 7-11 7z');
const pause = icon('M9 5v14m6-14v14');
const replay = icon('M5 10a7 7 0 1 1 1 7M5 4v6h6');
const next = icon('M6 6l9 6-9 6zM18 6v12');
const lens = icon('M16 16l5 5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0zM6 10h8');

function svg(tag, attributes = {}) {
  const node = document.createElementNS(svgNS, tag);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  return node;
}

export async function mount(root, { math = window.SiteMath } = {}) {
  await math.ready;
  const controller = new AbortController();
  const events = { signal: controller.signal };
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const narrow = matchMedia('(max-width: 600px)');
  let size = narrow.matches ? dimensions.narrow : dimensions.wide;
  let forest = crystallize(123, 10);
  let shown = dispersed(forest, size);
  let program, elapsed = 0, lastTime, request, paused = true;
  let inView = true;
  let zoom = false, origin = { x: 0, y: 0 }, gesture;
  const figures = new Map();
  let phaseKey = '';
  let lastPainted = new Map();
  let hasPlayed = false;
  let readoutKey = '';

  root.innerHTML = `
    <div class="radix-controls" data-control-strip>
      <div class="radix-parameters">
        <label class="radix-quantity"><input data-count type="number" min="0" max="${maxParticles}" value="123" inputmode="numeric" aria-label="粒の数"><span>粒</span></label>
        <details class="radix-base">
          <summary aria-label="底 10を選択">底 <b data-base-value>10</b></summary>
          <div class="radix-options" role="group" aria-label="まとめる数">
            ${Array.from({ length: 9 }, (_, i) => `<button type="button" data-base="${i + 2}" aria-pressed="${i === 8}">${i + 2}</button>`).join('')}
          </div>
        </details>
      </div>
      <div class="radix-transport">
        <button type="button" data-command="play" data-control="primary" aria-label="再生">${play}</button>
        <button type="button" data-command="step" data-control="quiet" aria-label="段階を送る">${next}</button>
        <button type="button" data-command="reset" data-control="quiet" aria-label="リプレイ">${replay}</button>
        <button type="button" data-command="zoom" data-control="quiet" aria-label="拡大して観察" aria-pressed="false">${lens}</button>
      </div>
    </div>
    <div class="radix-stage">
      <svg class="radix-board" role="img" aria-label="粒の集まりとその境界">
        <g data-lines></g><g data-particles></g><g data-shelf></g>
      </svg>
      <div class="radix-result" data-result hidden></div>
    </div>
    <span class="radix-announce" role="status"></span>`;

  const get = selector => root.querySelector(selector);
  const board = get('.radix-board');
  const lines = get('[data-lines]'), particles = get('[data-particles]'), shelf = get('[data-shelf]');
  const result = get('[data-result]'), announcement = get('[role=status]');
  const picker = get('.radix-base');
  const toggle = get('[data-command=play]');
  const magnifier = get('[data-command=zoom]');
  const count = get('[data-count]');

  function updateViewBox() {
    const factor = zoom ? 2.65 : 1;
    board.setAttribute('viewBox', `${origin.x} ${origin.y} ${size.width / factor} ${size.height / factor}`);
    board.style.setProperty('--radix-aspect', size.width + ' / ' + size.height);
    board.dataset.zoom = String(zoom);
    board.style.setProperty('--radix-zoom', String(factor));
    magnifier.setAttribute('aria-pressed', String(zoom));
    magnifier.setAttribute('aria-label', zoom ? '全体に戻す' : '拡大して観察');
  }

  function updatePlayback() {
    const playing = !paused && program && !program.onlyScatter && elapsed < program.end;
    let label = '再生';
    if (playing) label = '一時停止';
    else if (program && !program.onlyScatter && elapsed > 0 && elapsed < program.end) label = '再開';
    if (toggle.getAttribute('aria-label') !== label) {
      toggle.setAttribute('aria-label', label);
      toggle.innerHTML = playing ? pause : play;
    }
  }

  function drawShelf() {
    const key = forest.base + '/' + forest.digits;
    if (key === readoutKey) return;
    readoutKey = key;
    shelf.replaceChildren();
    for (const column of program.layout.columns) {
      const { x, y, level, width, digit, weight } = column;
      const group = svg('g', { 'data-column': level, 'data-digit': digit, 'data-weight': weight });
      const half = Math.min(29, width * .37);
      group.append(svg('path', { d: `M${x - half} ${y + 6}h${2 * half}`, class: 'radix-tick' }));
      const numeral = svg('text', { x, y: y + 34, class: 'radix-digit' });
      const power = svg('text', { x, y: y + 53, class: 'radix-weight' });
      numeral.textContent = digit;
      power.textContent = weight;
      group.append(numeral, power);
      shelf.append(group);
    }
    const notation = document.createElement('span');
    notation.dataset.tex = `(${forest.digits})_{${forest.base}}`;
    result.replaceChildren(notation);
    void math.render(result);
    announcement.textContent = `${forest.count}粒を${forest.base}個ずつまとめると ${forest.digits}。`;
  }

  function paint({ frame, kind, level = 0, remainder }) {
    shown = frame;
    const visible = new Set();
    const key = kind + '/' + level;
    for (const [id, item] of frame) {
      if (item.alpha <= .001) continue;
      visible.add(id);
      const { node, x, y, width, height, alpha, radius } = item;
      let figure = figures.get(id);
      if (!figure) {
        figure = node.level === 0 ? svg('circle', { 'data-particle': id, class: 'radix-grain' }) :
          svg('rect', { 'data-group': id, 'data-level': node.level, class: 'radix-boundary' });
        figures.set(id, figure);
        (node.level ? lines : particles).append(figure);
      }
      if (item === lastPainted.get(id) && (!node.level || key === phaseKey)) continue;
      if (node.level) {
        figure.style.setProperty('--radix-density', String(item.density));
        figure.setAttribute('x', x - width / 2);
        figure.setAttribute('y', y - height / 2);
        figure.setAttribute('width', width);
        figure.setAttribute('height', height);
        figure.setAttribute('rx', Math.max(1.1, Math.min(6, height * .085)));
        figure.setAttribute('opacity', alpha);
        figure.dataset.fresh = String(node.level === level && (kind === 'gather' || kind === 'settled'));
        figure.dataset.formed = String(alpha >= .999);
        // Drawing the path exposes the edge progressively after all children land.
        if (alpha < .999 && kind === 'gather') {
          figure.setAttribute('pathLength', '1');
          figure.style.strokeDasharray = alpha + ' 1';
        } else figure.style.removeProperty('stroke-dasharray');
      } else {
        figure.setAttribute('cx', x);
        figure.setAttribute('cy', y);
        figure.setAttribute('r', radius);
        figure.setAttribute('opacity', alpha);
      }
    }
    for (const [id, figure] of figures) if (!visible.has(id)) {
      figure.remove();
      figures.delete(id);
    }

    lastPainted = frame;
    if (key !== phaseKey) {
      phaseKey = key;
      root.dataset.phase = kind;
      root.dataset.level = String(level);
      root.dataset.remainder = String(remainder ?? '');
    }
    if (kind === 'read') drawShelf();
    else if (readoutKey) {
      readoutKey = '';
      shelf.replaceChildren();
      result.replaceChildren();
      announcement.textContent = '';
    }
    result.hidden = kind !== 'read' || zoom;
  }

  function paintTime() {
    paint(program.at(elapsed));
  }

  function tick(now) {
    request = undefined;
    if (lastTime !== undefined) elapsed = Math.min(program.end, elapsed + Math.min(42, now - lastTime));
    lastTime = now;
    paintTime();
    if (elapsed >= program.end) {
      paused = true;
      updatePlayback();
    }
    schedule();
  }

  function schedule() {
    if (!request && !paused && inView && !document.hidden && elapsed < program.end) {
      request = requestAnimationFrame(tick);
    }
  }

  function stop() {
    cancelAnimationFrame(request);
    request = undefined;
    lastTime = undefined;
  }

  function start({ restart = false, onlyScatter = false, autoplay = true } = {}) {
    stop();
    elapsed = 0;
    if (!onlyScatter) hasPlayed = true;
    program = planMotion(forest, size, shown, { restart, onlyScatter });
    paused = !autoplay;
    if (autoplay && motion.matches) {
      elapsed = program.end;
      paused = true;
    }
    paintTime();
    updatePlayback();
    schedule();
  }

  function setForest(next, group) {
    const restore = Boolean(program) || next.count !== forest.count || next.base !== forest.base;
    forest = next;
    root.dataset.base = String(next.base);
    root.dataset.count = String(next.count);
    get('[data-base-value]').textContent = next.base;
    get('summary').setAttribute('aria-label', `底 ${next.base}を選択`);
    for (const button of picker.querySelectorAll('[data-base]')) {
      button.setAttribute('aria-pressed', String(Number(button.dataset.base) === next.base));
    }
    start({ restart: restore, onlyScatter: !group });
  }

  root.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.dataset.base) {
      picker.open = false;
      get('summary').focus({ preventScroll: true });
      setForest(crystallize(forest.count, Number(button.dataset.base)), true);
      return;
    }
    switch (button.dataset.command) {
      case 'play':
        if (!program || elapsed >= program.end || program.onlyScatter) {
          start({ restart: Boolean(program && (elapsed < program.end || phaseKey === 'read/0')) });
        } else if (!paused) {
          paused = true;
          stop();
        } else {
          paused = false;
          schedule();
        }
        updatePlayback();
        break;
      case 'step': {
        if (!program || program.onlyScatter || elapsed >= program.end) {
          start({ autoplay: false, restart: Boolean(program && (!program.onlyScatter || elapsed < program.end)) });
        }
        stop();
        paused = true;
        elapsed = program.checkpoints.find(t => t > elapsed + .1) ?? program.end;
        paintTime();
        updatePlayback();
        break;
      }
      case 'reset':
        start({ restart: Boolean(program) });
        break;
      case 'zoom':
        zoom = !zoom;
        origin = zoom ? zoomOrigin() : { x: 0, y: 0 };
        updateViewBox();
        result.hidden = phaseKey !== 'read/0' || zoom;
        break;
    }
  }, events);

  function zoomOrigin() {
    const structures = [...shown.values()].filter(item => item.node.level && item.alpha > .9);
    const centre = structures.reduce((choice, item) => item.node.level > choice.node.level ? item : choice,
      { x: size.width / 2, y: size.height * .40, node: { level: 0 } });
    return clampOrigin(centre.x - size.width / 5.3, centre.y - size.height / 5.3);
  }

  function clampOrigin(x, y) {
    return { x: Math.max(0, Math.min(size.width * (1 - 1 / 2.65), x)),
      y: Math.max(0, Math.min(size.height * (1 - 1 / 2.65), y)) };
  }

  board.addEventListener('pointerdown', event => {
    if (!zoom || !event.isPrimary) return;
    board.setPointerCapture(event.pointerId);
    gesture = { x: event.clientX, y: event.clientY, origin };
  }, events);
  board.addEventListener('pointermove', event => {
    if (!gesture || !event.isPrimary) return;
    const scale = size.width / (board.getBoundingClientRect().width * 2.65);
    origin = clampOrigin(gesture.origin.x + (gesture.x - event.clientX) * scale,
      gesture.origin.y + (gesture.y - event.clientY) * scale);
    updateViewBox();
  }, events);
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    board.addEventListener(event, () => { gesture = undefined; }, events);
  }

  count.addEventListener('change', () => {
    const value = Number.isFinite(count.valueAsNumber) ?
      Math.min(maxParticles, Math.max(0, Math.round(count.valueAsNumber))) : forest.count;
    count.value = value;
    if (value === forest.count) return;
    setForest(crystallize(value, forest.base), hasPlayed);
  }, events);

  root.addEventListener('keydown', event => {
    if (event.key === 'Escape' && picker.open) {
      picker.open = false;
      get('summary').focus({ preventScroll: true });
    }
  }, events);

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
    else schedule();
  }, events);
  motion.addEventListener('change', () => {
    if (!motion.matches || paused || !program) return;
    stop();
    elapsed = program.end;
    paused = true;
    paintTime();
    updatePlayback();
  }, events);
  narrow.addEventListener('change', () => {
    const prior = size;
    size = narrow.matches ? dimensions.narrow : dimensions.wide;
    zoom = false;
    origin = { x: 0, y: 0 };
    shown = new Map([...shown].map(([id, item]) => [id, {
      ...item, x: item.x * size.width / prior.width, y: item.y * size.height / prior.height
    }]));
    updateViewBox();
    if (phaseKey === 'read/0') {
      stop();
      program = planMotion(forest, size, dispersed(forest, size));
      elapsed = program.end;
      readoutKey = '';
      paintTime();
      updatePlayback();
    } else if (program) start({ restart: true, autoplay: !paused || motion.matches, onlyScatter: !hasPlayed });
    else paint({ frame: dispersed(forest, size), kind: 'scattered' });
  }, events);

  const observer = new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    if (inView) schedule();
    else stop();
  });
  observer.observe(board);
  root.dataset.count = '123';
  root.dataset.base = '10';
  updateViewBox();
  paint({ frame: shown, kind: 'scattered' });
  root.dataset.ready = 'true';
  return { destroy() {
    stop();
    observer.disconnect();
    controller.abort();
    root.replaceChildren();
    delete root.dataset.ready;
  } };
}
