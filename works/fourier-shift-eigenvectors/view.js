import { gcd, wrap } from './model.js';
import { buildPlate } from './media/shift-b.js';

const icon = path => `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${path}"/></svg>`;
const icons = {
  reset: icon('M4 10a8 8 0 1 1 1 7M4 4v6h6'),
  back: icon('M15 5L8 12L15 19'),
  next: icon('M9 5L16 12L9 19'),
  play: icon('M7 4L20 12L7 20Z'),
  stop: icon('M8 5V19M16 5V19'),
};

export async function mount(root, { math = window.SiteMath } = {}) {
  await math.ready;
  root.classList.add('fs-b');
  root.innerHTML = `
    <div class="fs-top"><span>離散指数関数</span><div>
      <button type="button" data-minus aria-label="点数を一つ減らす">−</button><output data-n></output><button type="button" data-plus aria-label="点数を一つ増やす">＋</button>
    </div></div>
    <div class="fs-formula" data-tex=""></div>
    <canvas tabindex="0" aria-label="左右ドラッグで周波数を変更。左右キーで前後、上下キーで点数、空白で再生・停止。"></canvas>
    <div class="fs-identity" data-tex=""></div>
    <div class="fs-foot">
      <div class="fs-row"><div class="fs-modes" role="group" aria-label="運動の種類">
        <button type="button" data-mode="shift">シフト</button><button type="button" data-mode="rotate">各点で回転</button>
      </div><div class="fs-actions" role="group" aria-label="図の操作">
        <button type="button" data-face aria-label="面を表示" title="面">◩</button>
        <button type="button" data-reset aria-label="初期配置に戻す" title="初期配置">${icons.reset}</button>
        <button type="button" data-back aria-label="一手戻す" title="戻す">${icons.back}</button>
        <button type="button" data-play></button>
        <button type="button" data-next aria-label="一手進める" title="進める">${icons.next}</button>
      </div></div>
      <div class="fs-row fs-meta"><output data-k></output><small>左右にドラッグ</small><output data-m aria-live="off"></output></div>
      <div class="fs-keys" role="group" aria-label="周波数を選ぶ"></div>
    </div>`;

  const find = key => root.querySelector(key);
  const canvas = find('canvas');
  const plate = buildPlate(canvas);
  const keys = find('.fs-keys'), playButton = find('[data-play]');
  const events = new AbortController();
  const on = (node, type, cb) => node.addEventListener(type, cb, { signal: events.signal });
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const state = { n: 12, k: 3, steps: 0, mode: 'shift', faces: true, alpha: 1, focus: -1, motion: null, transition: null };
  let playing = false, wait = 0, drag, frame, last = 0;

  function paint() { plate.draw(state); }

  function updatePosition() {
    find('[data-m]').value = `m = ${state.steps}`;
    root.dataset.steps = state.steps;
  }

  function update() {
    const {n, k, mode} = state;
    root.dataset.n = n;
    root.dataset.k = k;
    root.dataset.mode = mode;
    find('[data-n]').value = `N = ${n}`;
    find('[data-k]').value = `k = ${k}`;
    find('[data-minus]').disabled = n === 2;
    find('[data-plus]').disabled = n === 64;
    for (const button of root.querySelectorAll('[data-mode]')) {
      button.setAttribute('aria-pressed', String(button.dataset.mode === mode));
    }
    for (const button of keys.querySelectorAll('button')) button.setAttribute('aria-pressed', String(Number(button.value) === k));
    const slider = keys.querySelector('input');
    if (slider) slider.value = k;
    const d = gcd(k, n);
    find('.fs-formula').dataset.tex = `f_{${k}}(n)=e^{2\\pi i\\,\\cdot\\,${k}n/${n}}`;
    find('.fs-identity').dataset.tex = mode === 'shift' ? 'Sf(n)=f(n-1)'
      : `Sf(n)=e^{${k ? `-2\\pi i\\,\\cdot\\,${k / d}/${n / d}` : '0'}}f(n)`;
    void math.render(root);
    updatePosition();
  }

  function play(next) {
    playing = next;
    wait = 0;
    const label = playing ? '停止' : '再生';
    playButton.innerHTML = playing ? icons.stop : icons.play;
    playButton.setAttribute('aria-label', label);
    playButton.title = label;
    playButton.setAttribute('aria-pressed', String(playing));
    root.dataset.playing = String(playing);
    requestPaint();
  }

  function reset() {
    play(false);
    state.steps = 0;
    state.motion = state.transition = null;
    state.focus = -1;
    delete root.dataset.motion;
    update();
    paint();
  }

  function frequency(value) {
    const next = wrap(value, state.n);
    if (state.k === next) return;
    const from = plate.scene(state).map(v => v.a);
    state.k = next;
    reset();
    if (!reduced.matches) state.transition = { from, progress: 0 };
    paint();
    requestPaint();
  }

  function count(value) {
    state.n = Math.max(2, Math.min(64, value));
    state.k = wrap(state.k, state.n);
    keys.replaceChildren();
    if (state.n <= 18) {
      for (let j = 0; j < state.n; j++) {
        const button = document.createElement('button');
        button.type = 'button';
        button.value = button.textContent = String(j);
        button.setAttribute('aria-label', `周波数 ${j}`);
        keys.append(button);
      }
    } else {
      const slider = document.createElement('input');
      slider.type = 'range';
      slider.min = 0;
      slider.max = state.n - 1;
      slider.setAttribute('aria-label', '周波数');
      keys.append(slider);
    }
    plate.resize(state.n);
    reset();
  }

  function start(direction) {
    state.focus = -1;
    state.transition = null;
    if (reduced.matches) {
      state.steps += direction;
      wait = .38;
      updatePosition();
      return;
    }
    root.dataset.motion = state.mode;
    state.motion = { direction, progress: 0 };
  }

  function single(direction) {
    if (state.motion) return;
    play(false);
    start(direction);
    paint();
  }

  function tick(now) {
    frame = undefined;
    const dt = Math.min(.045, Math.max(0, (now - last) / 1000));
    last = now;
    const wanted = Number(state.faces);
    if (reduced.matches || Math.abs(state.alpha - wanted) < .003) state.alpha = wanted;
    else state.alpha += (wanted - state.alpha) * (1 - Math.exp(-10 * dt));

    if (state.transition) {
      state.transition.progress += dt / .48;
      if (reduced.matches || state.transition.progress >= 1) state.transition = null;
    } else if (state.motion) {
      state.motion.progress += dt / (state.mode === 'rotate' ? 1.02 : .88);
      if (reduced.matches || state.motion.progress >= 1) {
        state.steps += state.motion.direction;
        state.motion = null;
        delete root.dataset.motion;
        wait = .38;
        updatePosition();
      }
    } else if (playing && (wait -= dt) <= 0) {
      start(1);
    }

    paint();
    if (state.motion || state.transition || playing || state.alpha !== wanted) frame = requestAnimationFrame(tick);
  }

  function requestPaint() {
    if (frame !== undefined) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }

  function resizePlate() {
    plate.resize(state.n);
    paint();
  }

  function resize() {
    root.style.setProperty('--fs-width', `${document.documentElement.clientWidth}px`);
    resizePlate();
  }

  for (const button of root.querySelectorAll('[data-mode]')) on(button, 'click', () => {
    if (state.mode === button.dataset.mode) return;
    state.motion = null;
    delete root.dataset.motion;
    state.mode = button.dataset.mode;
    wait = .38;
    update();
    paint();
  });
  on(keys, 'click', event => { if (event.target.matches('button')) frequency(Number(event.target.value)); });
  on(keys, 'input', event => { if (event.target.matches('input')) frequency(Number(event.target.value)); });
  on(find('[data-minus]'), 'click', () => count(state.n - 1));
  on(find('[data-plus]'), 'click', () => count(state.n + 1));
  on(find('[data-reset]'), 'click', reset);
  on(find('[data-back]'), 'click', () => single(-1));
  on(find('[data-next]'), 'click', () => single(1));
  on(playButton, 'click', () => play(!playing));
  const face = find('[data-face]');
  face.setAttribute('aria-pressed', 'true');
  on(face, 'click', () => {
    state.faces = !state.faces;
    face.setAttribute('aria-pressed', String(state.faces));
    requestPaint();
  });

  function hover(event) {
    const bounds = canvas.getBoundingClientRect();
    state.focus = plate.hit(state, event.clientX - bounds.left, event.clientY - bounds.top);
    paint();
  }
  on(canvas, 'pointerdown', event => {
    if (event.button !== 0 || drag) return;
    play(false);
    drag = { id: event.pointerId, x: event.clientX, k: state.k };
    canvas.setPointerCapture(event.pointerId);
    hover(event);
  });
  on(canvas, 'pointermove', event => {
    if (drag?.id === event.pointerId) {
      const threshold = Math.max(12, canvas.clientWidth / Math.min(state.n, 24));
      frequency(drag.k + Math.round((event.clientX - drag.x) / threshold));
    } else if (!drag) hover(event);
  });
  on(canvas, 'lostpointercapture', () => { drag = null; });
  on(canvas, 'pointerleave', () => { state.focus = -1; paint(); });
  on(canvas, 'keydown', event => {
    const action = {
      ArrowLeft: () => single(-1), ArrowRight: () => single(1), ArrowUp: () => count(state.n + 1),
      ArrowDown: () => count(state.n - 1), ' ': () => play(!playing),
    }[event.key];
    if (action) { event.preventDefault(); action(); }
  });
  const canvasSize = new ResizeObserver(resizePlate);
  canvasSize.observe(canvas);
  on(window, 'resize', resize);
  on(reduced, 'change', requestPaint);
  resize();
  count(12);
  root.dataset.ready = 'true';
  return { destroy() { events.abort(); canvasSize.disconnect(); cancelAnimationFrame(frame); root.replaceChildren(); delete root.dataset.ready; } };
}
