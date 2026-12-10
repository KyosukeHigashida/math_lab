import { matrixTime, scaleEdge, SIZES, STEPS, TIME_SPAN, unscaleEdge } from './model.js';
import { initial } from './media/initial.js';

const chart = { width: 740, height: 420, left: 55, top: 17, right: 720, bottom: 377 };
const graphWidth = chart.right - chart.left;
const graphHeight = chart.bottom - chart.top;
const zoomMilliseconds = 540;
const playbackMilliseconds = 7800;
const label = number => Number(number.toFixed(2)).toString();

function domain({ n, rows }) {
  let fullMin = -2.45;
  let fullMax = 2.45;
  let edgeMin = -7;
  let edgeMax = 3;
  for (let step = 0; step <= STEPS; step++) {
    const top = rows[(step + 1) * n - 1];
    fullMin = Math.min(fullMin, rows[step * n] - .15);
    fullMax = Math.max(fullMax, top + .15);
    edgeMin = Math.min(edgeMin, scaleEdge(top,n) - .5);
    edgeMax = Math.max(edgeMax, scaleEdge(top,n) + .5);
  }
  return {
    full: [fullMin, fullMax],
    zoom: [unscaleEdge(edgeMin,n), unscaleEdge(edgeMax,n)],
  };
}

const positionX = step => chart.left + graphWidth * step / STEPS;
const positionY = (value,[low,high]) => chart.top + graphHeight * (high - value) / (high - low);
const scale = (a,b,amount) => a + (b - a) * amount;

function timeAxes(n, zoomed) {
  return Array.from({ length: 5 }, (_, index) => {
    const tau = TIME_SPAN * index / 4;
    const x = positionX(index * STEPS / 4);
    return `<path d="M${x} ${chart.bottom}v5"/><text x="${x}" y="405" text-anchor="middle">${label(zoomed ? tau : matrixTime(tau,n))}</text>`;
  }).join('');
}

function numberAxis(n, interval, zoomed) {
  const [low,high] = interval;
  const step = zoomed ? 2 : 1;
  const from = zoomed ? scaleEdge(low,n) : low;
  const to = zoomed ? scaleEdge(high,n) : high;
  const result = [];
  for (let tick = Math.ceil(from / step) * step; tick <= to; tick += step) {
    const y = positionY(zoomed ? unscaleEdge(tick,n) : tick,interval);
    result.push(`<path d="M${chart.left - 5} ${y}h5"/><text x="${chart.left - 11}" y="${y + 5}" text-anchor="end">${tick}</text>`);
  }
  return result.join('');
}

export async function mount(root,{ math = window.SiteMath } = {}) {
  await math?.ready;
  const controller = new AbortController();
  const { signal } = controller;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  root.classList.add('airy');
  const clipId = `airy-clip-${Math.random().toString(36).slice(2)}`;
  root.innerHTML = `
    <figure class="airy-plate">
      <svg class="airy-plot" viewBox="0 0 ${chart.width} ${chart.height}" aria-label="時間に沿って並べた固有値の軌跡">
        <defs><clipPath id="${clipId}"><rect x="${chart.left}" y="${chart.top}" width="${graphWidth}" height="${graphHeight}"/></clipPath></defs>
        <g class="airy-axis">
          <path d="M${chart.left} ${chart.top}V${chart.bottom}H${chart.right}"/>
          <g data-axes-full></g><g data-axes-edge></g>
        </g>
        <g clip-path="url(#${clipId})">
          <g data-transform><path class="airy-limit" data-limit /><g data-tracks></g></g>
          <path class="airy-time" data-time-line />
          <circle class="airy-dot" data-dot r="6.5"/>
        </g>
        <rect class="airy-touch" data-touch x="${chart.left - 12}" y="${chart.top}" width="${graphWidth + 24}" height="${graphHeight}" fill="transparent"/>
      </svg>
      <figcaption class="airy-caption">
        <span data-units>横&nbsp;時刻 t ／ 縦&nbsp;固有値 λ</span>
        <output class="airy-reading" data-reading aria-live="off"></output>
      </figcaption>
    </figure>
    <div class="airy-controls">
      <button type="button" data-zoom aria-pressed="false" data-control="outline">上端の拡大</button>
      <button type="button" data-play aria-pressed="false" data-control="primary">再生・停止</button>
      <label>粒子数 <select data-size aria-label="粒子数">${SIZES.map(n => `<option ${n === initial.n ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <button type="button" data-next data-control="quiet">別の軌跡</button>
      <button type="button" data-reset data-control="quiet">リセット</button>
    </div>
    <label class="airy-scrub">時刻 <input data-scrub type="range" min="0" max="${STEPS}" value="0" step="1" aria-label="観察する時刻"></label>
    <output class="airy-status" data-status role="status"></output>
  `;
  const find = selector => root.querySelector(selector);
  const svg = find('svg');
  const touch = find('[data-touch]');
  const unit = find('[data-units]');
  const reading = find('[data-reading]');
  const status = find('[data-status]');
  const size = find('[data-size]');
  const scrub = find('[data-scrub]');
  const zoomButton = find('[data-zoom]');
  const playButton = find('[data-play]');
  const timeLine = find('[data-time-line]');
  const dot = find('[data-dot]');
  const transform = find('[data-transform]');
  const fullAxis = find('[data-axes-full]');
  const edgeAxis = find('[data-axes-edge]');
  let state = initial;
  let domains = domain(state);
  let currentTime = 0;
  let zoom = 0;
  let zoomGoal = 0;
  let playing = false;
  let playbackFrame = 0;
  let zoomFrame = 0;
  let worker;
  let requestedSeed = initial.seed;
  let drag;

  function visibleRange() {
    return domains.full.map((edge, index) => scale(edge, domains.zoom[index], zoom));
  }

  function topAt(step) {
    const { n, rows } = state;
    const first = Math.floor(step);
    const next = Math.min(STEPS, first + 1);
    return scale(rows[(first + 1) * n - 1], rows[(next + 1) * n - 1], step - first);
  }

  function observe() {
    const x = positionX(currentTime);
    const highest = topAt(currentTime);
    dot.setAttribute('cx', x);
    dot.setAttribute('cy', positionY(highest,visibleRange()));
    timeLine.setAttribute('d', `M${x} ${chart.top}V${chart.bottom}`);
    const tick = Math.round(currentTime);
    scrub.value = tick;
    const tau = TIME_SPAN * currentTime / STEPS;
    const time = zoomGoal ? tau : matrixTime(tau,state.n);
    const value = zoomGoal ? scaleEdge(highest,state.n) : highest;
    const measurement = `${time.toFixed(2)} ／ ${value.toFixed(2)}`;
    if (reading.value !== measurement) reading.value = measurement;
    root.dataset.frame = String(tick);
  }

  function projection() {
    const range = visibleRange();
    const sizeY = (domains.full[1] - domains.full[0]) / (range[1] - range[0]);
    const shiftY = positionY(domains.full[1],range) - chart.top * sizeY;
    transform.setAttribute('transform', `matrix(1 0 0 ${sizeY} 0 ${shiftY})`);
    fullAxis.setAttribute('opacity', 1 - zoom);
    edgeAxis.setAttribute('opacity', zoom);
    observe();
  }

  function paint() {
    const start = performance.now();
    domains = domain(state);
    const { n, rows, seed } = state;
    let particles = '';
    let edge = '';
    for (let rank = 0; rank < n; rank++) {
      let track = '';
      for (let time = 0; time <= STEPS; time++) {
        const x = positionX(time).toFixed(2);
        const y = positionY(rows[time * n + rank],domains.full).toFixed(2);
        track += `${time === 0 ? 'M' : 'L'}${x} ${y}`;
      }
      if (rank === n - 1) edge = track;
      else particles += track;
    }
    find('[data-tracks]').innerHTML = `<path class="airy-strands" d="${particles}"/><path class="airy-edge" d="${edge}"/>`;
    const limitY = positionY(2,domains.full);
    find('[data-limit]').setAttribute('d',`M${chart.left} ${limitY}H${chart.right}`);
    fullAxis.innerHTML = timeAxes(n,false) + numberAxis(n,domains.full,false);
    edgeAxis.innerHTML = timeAxes(n,true) + numberAxis(n,domains.zoom,true);
    status.value = `${n} 粒子 · 種 ${seed}`;
    root.dataset.n = String(n);
    root.dataset.seed = String(seed);
    projection();
    root.dataset.paintMs = (performance.now() - start).toFixed(1);
  }

  function setZoom(target, animate = true) {
    zoomGoal = target;
    zoomButton.setAttribute('aria-pressed', Boolean(target));
    unit.textContent = target ? '横　端の時刻 τ ／ 縦　端からの高さ' : '横　時刻 t ／ 縦　固有値 λ';
    root.dataset.zoom = target ? 'edge' : 'full';
    cancelAnimationFrame(zoomFrame);
    if (!animate || reduced.matches || zoom === target) {
      zoom = target;
      projection();
      root.dataset.zooming = 'false';
      return;
    }
    const original = zoom;
    const start = performance.now();
    root.dataset.zooming = 'true';
    function draw(now) {
      const phase = Math.min(1, (now - start) / zoomMilliseconds);
      zoom = scale(original,target,phase * phase * (3 - 2 * phase));
      projection();
      if (phase < 1) zoomFrame = requestAnimationFrame(draw);
      else root.dataset.zooming = 'false';
    }
    zoomFrame = requestAnimationFrame(draw);
  }

  function play(wanted) {
    cancelAnimationFrame(playbackFrame);
    playing = wanted;
    playButton.setAttribute('aria-pressed', wanted);
    root.dataset.playing = String(wanted);
    if (!wanted) return;
    if (currentTime === STEPS) currentTime = 0;
    const original = currentTime;
    const start = performance.now();
    function draw(now) {
      const time = Math.min(STEPS, original + (now - start) * STEPS / playbackMilliseconds);
      currentTime = reduced.matches && time < STEPS ? Math.floor(time) : time;
      observe();
      if (currentTime < STEPS && playing) playbackFrame = requestAnimationFrame(draw);
      else play(false);
    }
    playbackFrame = requestAnimationFrame(draw);
  }

  function replace(n, seed) {
    requestedSeed = seed;
    worker?.terminate();
    play(false);
    root.setAttribute('aria-busy', 'true');
    status.value = `${n} 粒子の軌跡を計算中`;
    const pending = new Worker(new URL('./media/worker.js',import.meta.url),{ type: 'module' });
    worker = pending;
    function finish() {
      pending.terminate();
      worker = null;
      root.removeAttribute('aria-busy');
    }
    pending.onmessage = ({ data }) => {
      if (worker !== pending) return;
      finish();
      root.dataset.sampleMs = data.milliseconds.toFixed(1);
      state = data;
      paint();
    };
    pending.onerror = () => {
      if (worker !== pending) return;
      finish();
      size.value = state.n;
      status.value = '軌跡を計算できませんでした';
    };
    pending.postMessage({ n, seed });
  }

  function pointer(event) {
    const local = new DOMPoint(event.clientX,event.clientY).matrixTransform(svg.getScreenCTM().inverse());
    const step = Math.min(STEPS,Math.max(0, (local.x - chart.left) / graphWidth * STEPS));
    return { local, step };
  }

  function scrubTo(step) {
    if (playing) play(false);
    currentTime = Math.round(step);
    observe();
  }

  touch.addEventListener('pointerdown',event => {
    const { local, step } = pointer(event);
    const highest = positionY(topAt(step),visibleRange());
    const hit = Math.abs(highest - local.y) * svg.getScreenCTM().d < 16;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, hit, moved: false };
    touch.setPointerCapture(event.pointerId);
    if (!hit) scrubTo(step);
  },{signal});
  touch.addEventListener('pointermove',event => {
    if (!drag || drag.id !== event.pointerId) return;
    drag.moved ||= Math.hypot(event.clientX - drag.x,event.clientY - drag.y) > 6;
    if (drag.moved) scrubTo(pointer(event).step);
  },{signal});
  touch.addEventListener('pointerup',event => {
    if (!drag || drag.id !== event.pointerId) return;
    if (drag.hit && !drag.moved) {
      scrubTo(pointer(event).step);
      setZoom(1 - zoomGoal);
    }
    drag = undefined;
  },{signal});
  touch.addEventListener('lostpointercapture',() => { drag = undefined; },{signal});
  scrub.addEventListener('input',() => scrubTo(Number(scrub.value)),{signal});
  zoomButton.addEventListener('click',() => setZoom(1 - zoomGoal),{signal});
  playButton.addEventListener('click',() => play(!playing),{signal});
  size.addEventListener('change',() => replace(Number(size.value),requestedSeed),{signal});
  find('[data-next]').addEventListener('click',() => replace(Number(size.value),(requestedSeed + 1) >>> 0),{signal});
  find('[data-reset]').addEventListener('click',() => {
    worker?.terminate();
    worker = null;
    root.removeAttribute('aria-busy');
    play(false);
    state = initial;
    requestedSeed = initial.seed;
    size.value = initial.n;
    currentTime = 0;
    paint();
    setZoom(0,false);
  },{signal});

  paint();
  setZoom(0,false);
  play(false);
  root.dataset.ready = 'true';
  return { destroy() {
    worker?.terminate();
    cancelAnimationFrame(playbackFrame);
    cancelAnimationFrame(zoomFrame);
    controller.abort();
    root.replaceChildren();
    root.removeAttribute('aria-busy');
    delete root.dataset.ready;
  }};
}
