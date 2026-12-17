import { conditioned, dirichletField, influence } from './model.js';
import { paintBasin, palettes } from './media/art.js';

const side = 17;
const defaultSeed = 8013;
const maxSeed = 2 ** 32 - 1;
const center = (side ** 2 - 1) / 2;
const extent = 3;
const margin = 2.4;
const time = 240;
const coordinates = site => [site % side, Math.floor(site / side)];
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const rounded = value => clamp(Math.round(value * 20) / 20, -extent, extent);

export async function mount(root) {
  root.innerHTML = `
    <div class="cf-work" data-palette="mineral">
      <div class="cf-layout">
        <div class="cf-frame" data-frame>
          <canvas data-basin data-work-surface="高さ場の定義域を等高線で塗る正方形" tabindex="0" role="img"
            aria-label="揺らぎの盤。矢印で印を移し、プラスまたはマイナスで高さを変えます。"></canvas>
          <button data-probe type="button" class="cf-probe"
            aria-label="固定点。上下にドラッグするか、プラスまたはマイナスで高さを変えます。"></button>
        </div>
        <div class="cf-observe">
          <div class="cf-toggle" role="group" aria-label="表示">
            <button type="button" data-view="field" aria-pressed="true">高さの模様</button>
            <button type="button" data-view="response" aria-pressed="false">伝わり方</button>
          </div>
          <figure class="cf-profile">
            <figcaption>横一列への伝わり方</figcaption>
            <svg viewBox="0 0 160 65" role="img" aria-label="選んだ点の高さを1変えたとき、同じ横一列で起きる変化">
              <path class="cf-axis" d="M2 59 H158"></path>
              <path data-section class="cf-section"></path>
              <line data-guide class="cf-guide" y1="7" y2="59"></line>
              <circle data-section-point cx="80" cy="10" r="3.2"></circle>
            </svg>
          </figure>
          <label class="cf-height">
            <span>固定する高さ</span><output data-out></output>
            <input data-height aria-label="固定する高さ" type="range" min="-${extent}" max="${extent}" step="0.05" value="0">
          </label>
        </div>
      </div>
      <div class="cf-hint">
        <span class="cf-field-scale">低い <i aria-hidden="true"></i> 高い</span>
        <span class="cf-response-scale">伝わる割合　0 <i aria-hidden="true"></i> 1</span>
      </div>
      <div class="cf-tools">
        <button type="button" data-new>別の標本</button>
        <button type="button" data-reset>初期化</button>
        <details>
          <summary>標本と配色</summary>
          <div>
            <label>配色 <select data-palette-choice>
              <option value="mineral">Mineral</option>
              <option value="obsidian">Obsidian</option>
              <option value="botanical">Botanical</option>
            </select></label>
            <label>乱数種 <input data-seed type="number" value="${defaultSeed}" min="0" max="${maxSeed}" step="1"></label>
          </div>
        </details>
      </div>
    </div>`;

  const events = new AbortController();
  const listener = { signal: events.signal };
  const media = window.matchMedia('(prefers-reduced-motion: reduce)');
  const part = key => root.querySelector(`[data-${key}]`);
  const section = root.firstElementChild;
  const frame = part('frame');
  const canvas = part('basin');
  const probe = part('probe');
  const heightInput = part('height');
  const seedInput = part('seed');
  const paletteInput = part('palette-choice');
  const toggles = [...root.querySelectorAll('[data-view]')];
  const grid = dirichletField(side);
  let target = center;
  let field;
  let response;
  let pinned;
  let shown;
  let seed = defaultSeed;
  let mode = 'field';
  let palette = 'mineral';
  let height;
  let motion = 0;
  let drag;

  function render() {
    paintBasin(canvas, side, mode === 'response' ? response : shown, palette, mode === 'response');
  }

  const resize = new ResizeObserver(() => {
    const resolution = Math.min(920, Math.max(240, Math.round(canvas.clientWidth * devicePixelRatio)));
    if (canvas.width !== resolution || canvas.height !== resolution) {
      canvas.width = canvas.height = resolution;
      render();
    }
  });

  function presentation() {
    const [x, y] = coordinates(target);
    const position = index => margin + (100 - margin * 2) * (index + 1) / (side + 1);
    probe.style.setProperty('--pin-left', `${position(x)}%`);
    probe.style.setProperty('--pin-top', `${position(y)}%`);

    const dx = i => 2 + 156 * i / (side + 1);
    const profile = Array.from({ length: side }, (_, i) => `${dx(i + 1)},${59 - 49 * response[y * side + i]}`);
    part('section').setAttribute('d', `M2,59 L${profile.join(' ')} 158,59`);
    part('section-point').setAttribute('cx', dx(x + 1));
    part('guide').setAttribute('x1', dx(x + 1));
    part('guide').setAttribute('x2', dx(x + 1));
    root.dataset.probeIndex = target;
  }

  function syncHeight() {
    heightInput.value = rounded(height);
    part('out').value = Math.abs(height) < 0.005 ? '0.00' : height.toFixed(2);
    root.dataset.height = height.toFixed(6);
    root.dataset.baseHeight = field[target].toFixed(6);
    root.dataset.neighborGain = response[target % side === side - 1 ? target - 1 : target + 1].toFixed(6);
  }

  function transition(animate) {
    cancelAnimationFrame(motion);
    if (!animate || media.matches || mode === 'response' || !shown) {
      root.dataset.phase = 'settled';
      shown = pinned;
      render();
      return;
    }
    const origin = shown;
    const start = performance.now();
    root.dataset.phase = 'moving';
    const advance = now => {
      const t = Math.min(1, (now - start) / time);
      const easing = t * (2 - t);
      shown = t === 1 ? pinned : origin.map((v, i) => v + (pinned[i] - v) * easing);
      render();
      if (t < 1) motion = requestAnimationFrame(advance);
      else root.dataset.phase = 'settled';
    };
    motion = requestAnimationFrame(advance);
  }

  function changeHeight(value, animate = false) {
    height = value;
    pinned = conditioned(field, response, target, height);
    syncHeight();
    transition(animate);
  }

  function pick(index, animate = false) {
    target = index;
    response = influence(grid.greenColumn(target), target);
    presentation();
    changeHeight(field[target], animate);
  }

  function changeSeed(value, animate = true) {
    seed = value;
    root.dataset.seedValue = seed;
    seedInput.value = seed;
    field = grid.sample(seed);
    pick(target, animate);
  }

  function changeMode(next) {
    mode = next;
    root.dataset.mode = mode;
    toggles.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.view === mode)));
    transition(false);
  }

  function changePalette(next) {
    palette = next;
    section.dataset.palette = palette;
    for (const [key, value] of Object.entries(palettes[palette])) {
      section.style.setProperty(`--cf-${key}`, value);
    }
    render();
  }

  function keyControl(event) {
    const [x, y] = coordinates(target);
    const offsets = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    if (offsets[event.key]) {
      event.preventDefault();
      const [dx, dy] = offsets[event.key];
      pick(clamp(y + dy, 0, side - 1) * side + clamp(x + dx, 0, side - 1), true);
    } else if (event.key === '+' || event.key === '=' || event.key === '-') {
      event.preventDefault();
      changeHeight(rounded(height + (event.key === '-' ? -.15 : .15)), true);
    }
  }

  function pickAt(clientX, clientY) {
    const { x, y, width, height: length } = frame.getBoundingClientRect();
    const index = fraction => clamp(Math.round((fraction * 100 - margin) / (100 - margin * 2) * (side + 1) - 1), 0, side - 1);
    const horizontal = (clientX - x) / width;
    const vertical = (clientY - y) / length;
    const boundary = margin / 100;
    if (horizontal < boundary || horizontal > 1 - boundary || vertical < boundary || vertical > 1 - boundary) return;
    const row = index(vertical);
    const column = index(horizontal);
    const point = row * side + column;
    if (point !== target) pick(point, true);
  }

  canvas.addEventListener('click', event => pickAt(event.clientX, event.clientY), listener);
  canvas.addEventListener('keydown', keyControl, listener);
  probe.addEventListener('keydown', keyControl, listener);
  probe.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    drag = { y: event.clientY, height, pointer: event.pointerId, moved: false };
    probe.setPointerCapture(event.pointerId);
    probe.dataset.drag = 'true';
  }, listener);
  probe.addEventListener('pointermove', event => {
    if (event.pointerId !== drag?.pointer) return;
    const dy = drag.y - event.clientY;
    if (Math.abs(dy) < 3 && !drag.moved) return;
    drag.moved = true;
    changeHeight(rounded(drag.height + dy / 58));
  }, listener);
  probe.addEventListener('pointerup', event => {
    if (drag?.pointer === event.pointerId && !drag.moved) pickAt(event.clientX, event.clientY);
  }, listener);
  probe.addEventListener('lostpointercapture', () => {
    drag = undefined;
    delete probe.dataset.drag;
  }, listener);

  heightInput.addEventListener('input', () => changeHeight(Number(heightInput.value)), listener);
  toggles.forEach(button => button.addEventListener('click', () => changeMode(button.dataset.view), listener));
  part('new').addEventListener('click', () => changeSeed((seed + 1) >>> 0), listener);
  seedInput.addEventListener('change', () => changeSeed(clamp(Math.trunc(Number(seedInput.value) || 0), 0, maxSeed)), listener);
  paletteInput.addEventListener('change', () => changePalette(paletteInput.value), listener);
  part('reset').addEventListener('click', () => {
    target = center;
    paletteInput.value = 'mineral';
    changeSeed(defaultSeed, false);
    changeMode('field');
    changePalette('mineral');
  }, listener);
  media.addEventListener('change', () => { if (media.matches) transition(false); }, listener);

  changeSeed(defaultSeed, false);
  changeMode('field');
  changePalette('mineral');
  resize.observe(canvas);
  root.dataset.ready = 'true';
  return {
    destroy() {
      events.abort();
      resize.disconnect();
      cancelAnimationFrame(motion);
      delete root.dataset.ready;
      root.replaceChildren();
    },
  };
}
