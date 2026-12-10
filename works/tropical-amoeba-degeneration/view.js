import { extent, k, temperature, evaluate, section, sampledAmoeba, tropicalSegments } from './model.js';

const width = 526;
const height = 414;
const plot = { left: 42, right: 504, top: 13, bottom: 400 };
const tau = Math.PI * 2;
const coolingTime = 2850;
const ambient = { x: -.38, angle: 1.28 };
const clip = (x, min, max) => Math.max(min, Math.min(max, x));

function chart([x, y]) {
  const X = plot.left + (plot.right - plot.left) * (x - extent.xMin) / (extent.xMax - extent.xMin);
  const Y = plot.bottom - (plot.bottom - plot.top) * (y - extent.yMin) / (extent.yMax - extent.yMin);
  return [X, Y];
}

function line(points, closed = false) {
  return `M${points.map(point => chart(point).map(v => v.toFixed(2)).join(',')).join('L')}${closed ? 'Z' : ''}`;
}

function trace(samples, edge) {
  return samples.map(sample => [sample.x, sample[edge]]);
}

const guide = tropicalSegments().map(segment => line(segment.points)).join('');
const horizontal = value => line([[extent.xMin, value], [extent.xMax, value]]);
const vertical = value => line([[value, extent.yMin], [value, extent.yMax]]);
const axisMarkers = [-3, -2, -1, 1, 2].map(value => {
  const [x, y] = chart([value, 0]);
  return `<path d="M${x} ${y - 4}v8"/><text x="${x}" y="${y + 20}" text-anchor="middle">${value < 0 ? '−' + Math.abs(value) : value}</text>`;
}).join('') + [-2, -1, 1].map(value => {
  const [x, y] = chart([0, value]);
  return `<path d="M${x - 4} ${y}h8"/><text x="${x + 9}" y="${y + 4}">${value < 0 ? '−' + Math.abs(value) : value}</text>`;
}).join('');

function dialPoint(angle, radius = 34) {
  return [50 + radius * Math.cos(angle), 50 - radius * Math.sin(angle)];
}

export async function mount(root, { math = window.SiteMath } = {}) {
  await math.ready;
  root.classList.add('tad-studio');
  root.innerHTML = `<div class="tad-stage">
    <div class="tad-chart">
      <svg viewBox="0 0 ${width} ${height}" aria-hidden="true">
        <path class="tad-axes" d="${horizontal(0)}${vertical(0)}"/>
        <g class="tad-ticks">${axisMarkers}</g>
        <path data-amoeba class="tad-band"></path>
        <path data-edge class="tad-edge"></path>
        <path data-limit class="tad-limit" d="${guide}"></path>
        <path data-section class="tad-section"></path>
        <path data-span class="tad-span"></path>
        <circle data-probe class="tad-probe" r="5"></circle>
        <path data-offscreen class="tad-offscreen"></path>
        <text x="512" y="${chart([0, 0])[1] - 9}" class="tad-axis-label">x</text>
        <text x="${chart([0, 0])[0] + 7}" y="18" class="tad-axis-label">y</text>
      </svg>
      <div data-x role="slider" tabindex="0" aria-label="断面の位置"
        aria-valuemin="${extent.xMin}" aria-valuemax="${extent.xMax}"></div>
    </div>
    <div class="tad-phase">
      <div class="tad-ring">
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <circle class="tad-orbit" cx="50" cy="50" r="34"/>
          <path class="tad-ring-axis" d="M9 50h82"/>
          <circle class="tad-real" cx="16" cy="50" r="3"/>
          <circle class="tad-real" cx="84" cy="50" r="3"/>
          <line class="tad-hand" data-hand x1="50" y1="50"/>
          <circle class="tad-dial-point" data-phase-pin r="5"/>
        </svg>
        <div data-angle role="slider" tabindex="0" aria-label="偏角" aria-valuemin="0" aria-valuemax="360"></div>
      </div>
      <span class="tad-ring-title">偏角</span>
    </div>
  </div>
  <div class="tad-tools">
    <label class="tad-temp">温度
      <input data-temperature type="range" min="${temperature.min}" max="${temperature.max}" step=".01" value="${temperature.initial}">
      <output data-temp-value aria-live="off"></output>
    </label>
    <div class="tad-buttons" role="group" aria-label="冷却と比較">
      <button type="button" data-cool>冷やす</button>
      <button type="button" data-compare aria-pressed="false">極限を重ねる</button>
      <button type="button" data-reset>元に戻す</button>
      <label class="tad-palette">配色 <select data-palette><option value="mineral">Mineral</option><option value="obsidian">Obsidian</option><option value="botanical">Botanical</option></select></label>
    </div>
  </div>`;
  const q = selector => root.querySelector(selector);
  const dial = q('[data-angle]');
  const screen = q('[data-x]');
  const range = q('[data-temperature]');
  const play = q('[data-cool]');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const controller = new AbortController();
  const { signal } = controller;
  const overlay = q('[data-limit]');
  const compare = q('[data-compare]');
  const tempOutput = q('[data-temp-value]');
  const amoeba = q('[data-amoeba]');
  const edge = q('[data-edge]');
  const sectionLine = q('[data-section]');
  const span = q('[data-span]');
  const probe = q('[data-probe]');
  const arrow = q('[data-offscreen]');
  const hand = q('[data-hand]');
  const dialPointMarker = q('[data-phase-pin]');

  let T = temperature.initial;
  let x = ambient.x;
  let angle = ambient.angle;
  let showing = false;
  let cooling = false;
  let frame = 0;

  function paintProbe() {
    const value = evaluate(x, Math.cos(angle), T);
    const { low, high } = section(x, T);
    const [px, py] = chart([x, clip(value, extent.yMin, extent.yMax)]);
    sectionLine.setAttribute('d', vertical(x));
    span.setAttribute('d', line([
      [x, clip(low, extent.yMin, extent.yMax)],
      [x, clip(high, extent.yMin, extent.yMax)],
    ]));
    probe.setAttribute('cx', px);
    probe.setAttribute('cy', py);
    const offscreen = value > extent.yMax ? -1 : value < extent.yMin ? 1 : 0;
    probe.toggleAttribute('data-hidden', Boolean(offscreen));
    arrow.setAttribute('d', offscreen ? `M${px - 5} ${py - offscreen * 8}L${px} ${py}L${px + 5} ${py - offscreen * 8}` : '');
    const [dx, dy] = dialPoint(angle);
    hand.setAttribute('x2', dx);
    hand.setAttribute('y2', dy);
    dialPointMarker.setAttribute('cx', dx);
    dialPointMarker.setAttribute('cy', dy);
    screen.setAttribute('aria-valuenow', x.toFixed(2));
    dial.setAttribute('aria-valuenow', String(Math.round(angle * 180 / Math.PI)));
    root.dataset.xValue = x.toFixed(5);
    root.dataset.angleValue = angle.toFixed(5);
    root.dataset.yValue = String(value);
  }

  function paintTemperature() {
    const samples = sampledAmoeba(T);
    const upper = trace(samples, 'high');
    const lower = trace(samples.toReversed(), 'low');
    amoeba.setAttribute('d', line([...upper, ...lower], true));
    edge.setAttribute('d', line(upper) + line(lower));
    const text = T.toFixed(2);
    if (tempOutput.value !== text) tempOutput.value = text;
    range.value = text;
    root.dataset.temp = T.toFixed(5);
    paintProbe();
  }

  function showLimit(on) {
    showing = on;
    compare.setAttribute('aria-pressed', String(on));
    overlay.toggleAttribute('data-shown', on);
  }

  function setCooling(on) {
    cooling = on;
    root.dataset.cooling = String(on);
    const label = on ? '止める' : '冷やす';
    if (play.textContent !== label) play.textContent = label;
  }

  function stop() {
    cancelAnimationFrame(frame);
    setCooling(false);
  }

  function cool() {
    if (cooling) {
      stop();
      return;
    }
    if (reduced.matches) {
      T = temperature.min;
      paintTemperature();
      return;
    }
    if (T === temperature.min) {
      T = temperature.initial;
      paintTemperature();
    }
    setCooling(true);
    const start = performance.now();
    const from = T;
    const spanTime = Math.max(420, coolingTime * Math.log(from / temperature.min) / Math.log(temperature.initial / temperature.min));
    const tick = now => {
      const f = clip((now - start) / spanTime, 0, 1);
      T = f === 1 ? temperature.min : from * (temperature.min / from) ** f;
      paintTemperature();
      if (f < 1) frame = requestAnimationFrame(tick);
      else stop();
    };
    frame = requestAnimationFrame(tick);
  }

  function watchDrag(target, read) {
    let pointer = null;
    target.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0) return;
      pointer = event.pointerId;
      target.setPointerCapture(event.pointerId);
      target.focus({ preventScroll: true });
      read(event, target.getBoundingClientRect());
    }, { signal });
    target.addEventListener('pointermove', event => {
      if (event.pointerId === pointer) read(event, target.getBoundingClientRect());
    }, { signal });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      target.addEventListener(type, event => {
        if (event.pointerId === pointer) pointer = null;
      }, { signal });
    }
  }

  watchDrag(screen, (event, rect) => {
    const raw = extent.xMin + (extent.xMax - extent.xMin) * clip((event.clientX - rect.left) / rect.width, 0, 1);
    const junction = [-k, 0].find(value => Math.abs(value - raw) < .045);
    x = junction ?? raw;
    paintProbe();
  });
  watchDrag(dial, (event, rect) => {
    const dx = event.clientX - rect.left - rect.width / 2;
    const dy = rect.top + rect.height / 2 - event.clientY;
    if (Math.abs(dy) < 2) angle = dx < 0 ? Math.PI : 0;
    else angle = (Math.atan2(dy, dx) + tau) % tau;
    paintProbe();
  });

  screen.addEventListener('keydown', event => {
    const direction = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[event.key];
    if (event.key === 'Home') x = extent.xMin;
    else if (event.key === 'End') x = extent.xMax;
    else if (direction) x = clip(x + direction * (event.shiftKey ? .36 : .06), extent.xMin, extent.xMax);
    else return;
    event.preventDefault();
    paintProbe();
  }, { signal });
  dial.addEventListener('keydown', event => {
    const direction = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[event.key];
    if (event.key === 'Home') angle = 0;
    else if (event.key === 'End') angle = Math.PI;
    else if (direction) angle = (angle + direction * Math.PI / (event.shiftKey ? 6 : 24) + tau) % tau;
    else return;
    event.preventDefault();
    paintProbe();
  }, { signal });
  range.addEventListener('input', () => {
    stop();
    T = Number(range.value);
    paintTemperature();
  }, { signal });
  play.addEventListener('click', cool, { signal });
  compare.addEventListener('click', () => showLimit(!showing), { signal });
  q('select[data-palette]').addEventListener('change', event => {
    root.dataset.palette = event.target.value;
  }, { signal });
  q('[data-reset]').addEventListener('click', () => {
    stop();
    T = temperature.initial;
    x = ambient.x;
    angle = ambient.angle;
    root.dataset.palette = 'mineral';
    q('select[data-palette]').value = 'mineral';
    showLimit(false);
    paintTemperature();
  }, { signal });
  reduced.addEventListener('change', () => {
    if (reduced.matches && cooling) {
      stop();
      T = temperature.min;
      paintTemperature();
    }
  }, { signal });

  root.dataset.palette = 'mineral';
  showLimit(false);
  setCooling(false);
  paintTemperature();
  root.dataset.ready = 'true';
  return {
    destroy() {
      controller.abort();
      cancelAnimationFrame(frame);
      root.classList.remove('tad-studio');
      root.replaceChildren();
      delete root.dataset.ready;
    },
  };
}
