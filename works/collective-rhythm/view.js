import {
  COUNT, DEFAULT_SPREAD, STEP, TAU, angularSpeeds, clock, frequencies, initialState,
  order, speedSpread, step, wrap,
} from './model.js';

const CENTER = 300;
const oldArt = new Set(['negative', 'soft-silver']);
const apertures = { 'narrow-exposure': 20, 'wide-exposure': 28 };
const opticalProfiles = {
  'radial-engraving': { spacingBias: .4, lineWidth: 3.1 },
  'open-engraving': { spacingBias: 0, lineWidth: 1.7 },
  'dense-engraving': { spacingBias: .6, lineWidth: 3.65 },
};
const defaultArtwork = 'radial-engraving';
const OLD_FIRST_RING = 66;
const FIRST_RING = 23;
const LAST_RING = 244;
const ORDER_RADIUS = 46;
const HISTORY_DURATION = 30;
const SAMPLE_EVERY = 12;
const SUSPENSION_GAP = 1000;
const KEY_TURN = Math.PI / 36;
const viewingScore = [
  { tick: 2 / STEP, coupling: .7 },
  { tick: 7 / STEP, coupling: 3 },
  { tick: 16 / STEP, coupling: 0 },
];
const viewingEnd = 21 / STEP;
const NUMBER = new Intl.NumberFormat('ja-JP', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function point(radius, phase) {
  return [CENTER + radius * Math.cos(phase), CENTER - radius * Math.sin(phase)];
}

function phaseOf(x, y) {
  return Math.atan2(CENTER - y, x - CENTER);
}

function arcPath(radius, phase, aperture) {
  const start = point(radius, phase - aperture);
  const end = point(radius, phase + aperture);
  return `M${start}A${radius} ${radius} 0 0 0 ${end}`;
}

function ticksMarkup() {
  return Array.from({ length: 144 }, (_, i) => {
    const angle = TAU * i / 144;
    const major = i % 12 === 0;
    const [x1, y1] = point(major ? 253 : 258, angle);
    const [x2, y2] = point(265, angle);
    return `<path class="${major ? 'cr-fiducial' : ''}" d="M${x1} ${y1}L${x2} ${y2}"/>`;
  }).join('');
}

const icon = {
  play: '<path d="M5 3.5v13l11-6.5z" fill="currentColor" stroke="none"/>',
  pause: '<path d="M7 4v12m6-12v12"/>',
  step: '<path d="m4 4 10 6-10 6zm12 0v12"/>',
  reset: '<path d="M3.8 9.5A6.5 6.5 0 1 1 5 14m-1.2-4.5V4m0 5.5H9"/>',
};
function buttonIcon(name) {
  return `<svg viewBox="0 0 20 20" width="17" height="17" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5">${icon[name]}</svg>`;
}

export async function mount(root, { math = window.SiteMath } = {}) {
  await math?.ready;
  root.classList.add('cr');
  let halfAngle;
  const radii = Array(COUNT);
  const radiusOf = index => radii[index];
  root.innerHTML = `
    <div class="cr-display">
      <figure class="cr-disc">
        <svg class="cr-plate" data-plate viewBox="0 0 600 600" tabindex="0"
          role="group" aria-label="48本の位相の弧。上下キーで弧を選び、左右キーで回す">
          <circle class="cr-film" data-work-surface="弧と余白の明度を揃える感光面" cx="300" cy="300" r="275"/>
          <circle class="cr-rim" cx="300" cy="300" r="269"/>
          <g class="cr-ticks" aria-hidden="true"></g>
          <g class="cr-tracks" aria-hidden="true"></g>
          <g class="cr-order" aria-hidden="true">
            <circle cx="300" cy="300" r="${ORDER_RADIUS}"/>
            <path class="cr-cross" d="M247 300h106m-53-53v106"/>
            <path data-order-line class="cr-order-line"/>
            <rect data-order-head x="297.5" y="297.5" width="5" height="5"/>
          </g>
          <g class="cr-arcs" aria-hidden="true">${Array.from({ length: COUNT }, () => '<path class="cr-arc"/>').join('')}</g>
          <g class="cr-selected" aria-hidden="true" data-selected-trace>
            <circle data-selection-orbit cx="300" cy="300"/>
            <path data-selection-line/>
            <path data-selection-rail/>
            <path data-selection-arc/>
            <circle data-selection-dot r="4"/>
          </g>
        </svg>
        <figcaption><span>48本の弧</span><span class="cr-old-caption">中央の針 · 向きのまとまり</span></figcaption>
      </figure>
      <div class="cr-console">
        <div class="cr-transport" aria-label="時間の操作" data-control-strip>
          <button type="button" data-play data-control="primary" aria-pressed="false">
            ${buttonIcon('play')}<span>再生</span>
          </button>
          <button type="button" data-step data-control="outline">${buttonIcon('step')}<span>一手</span></button>
          <button type="button" data-reset data-control="quiet">${buttonIcon('reset')}<span>最初に戻す</span></button>
        </div>
        <div class="cr-settings">
          <label><span>結合</span><output data-coupling-value>0.00</output>
            <input data-coupling aria-label="結合" type="range" min="0" max="3" step="0.05" value="0">
          </label>
          <label><span>固有の速さのばらつき</span><output data-spread-value>0.25</output>
            <input data-spread aria-label="固有の速さのばらつき" type="range" min="0" max="0.8" step="0.01" value="0.25">
          </label>
        </div>
        <div class="cr-readings">
          <div><span>位相のまとまり</span><output data-order aria-live="off">0.00</output>
            <svg class="cr-mean-mini" viewBox="250 250 100 100" role="img" aria-label="各位相を表す単位ベクトルの平均">
              <circle cx="300" cy="300" r="46"/><path data-mean-line/><circle data-mean-point r="4"/>
            </svg></div>
          <div><span>速さのばらつき</span><output data-speed-spread aria-live="off">0.25</output></div>
        </div>
        <figure class="cr-record">
          <figcaption><span>位相のまとまりの履歴</span></figcaption>
          <svg data-history viewBox="0 0 320 138" role="img" aria-label="位相のまとまりの履歴。横軸は秒、縦軸はゼロから一">
            <path class="cr-grid" d="M24 16H312M24 62H312M24 108H312"/>
            <path class="cr-axis" d="M24 16V108H312"/>
            <text x="18" y="20" text-anchor="end">1</text>
            <text x="18" y="111" text-anchor="end">0</text>
            <text data-window-start x="24" y="130">0.0</text>
            <text data-window-end x="312" y="130" text-anchor="end">10.0 秒</text>
            <path data-record-path class="cr-history-line"/>
            <circle data-record-point class="cr-history-point" r="3.2"/>
          </svg>
        </figure>
        <p class="cr-accessible" data-announcement aria-live="polite"></p>
      </div>
    </div>`;

  const scope = new AbortController();
  const listen = (target, type, callback, options) => target.addEventListener(type, callback, { ...options, signal: scope.signal });
  const find = name => root.querySelector(`[data-${name}]`);
  const plate = find('plate');
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const arcNodes = [...root.querySelectorAll('.cr-arc')];
  const playButton = find('play');
  const playLabel = playButton.querySelector('span');
  const playGlyph = playButton.querySelector('svg');
  const historyLine = find('record-path');
  const historyPoint = find('record-point');
  const startLabel = find('window-start');
  const endLabel = find('window-end');
  const orderLine = find('order-line');
  const orderHead = find('order-head');
  const selection = find('selected-trace');
  const selectionLine = find('selection-line');
  const selectionOrbit = find('selection-orbit');
  const meanLine = find('mean-line');
  const meanPoint = find('mean-point');
  const selectionRail = find('selection-rail');
  const selectionArc = find('selection-arc');
  const selectionDot = find('selection-dot');
  const couplingInput = find('coupling');
  const spreadInput = find('spread');
  const couplingValue = find('coupling-value');
  const spreadValue = find('spread-value');
  const announcement = find('announcement');
  const orderOutput = find('order');
  const speedSpreadOutput = find('speed-spread');

  let { phases, deviations } = initialState();
  let omega = frequencies(deviations);
  let coupling = 0;
  let ticks = 0;
  let history = [{ time: 0, r: order(phases).r }];
  let selected = -1;
  let drag = null;
  let running = false;
  let intro = false;
  let frameId = 0;
  let lastFrame;
  let timeline = clock();

  function setText(node, value) {
    if (node.textContent !== value) node.textContent = value;
  }

  function drawHistory(current) {
    const time = ticks * STEP;
    const end = Math.max(10, time);
    const start = Math.max(0, end - HISTORY_DURATION);
    const xy = (t, r) => [24 + 288 * (t - start) / (end - start), 108 - 92 * r];
    const points = history.filter(sample => sample.time >= start && sample.time < time).map(sample => xy(sample.time, sample.r));
    const [x, y] = xy(time, current);
    historyLine.setAttribute('d', 'M' + [...points, [x, y]].join('L'));
    historyPoint.setAttribute('cx', x);
    historyPoint.setAttribute('cy', y);
    setText(startLabel, start.toFixed(1));
    setText(endLabel, `${end.toFixed(1)} 秒`);
  }

  function draw() {
    const current = order(phases);
    for (let i = 0; i < COUNT; i += 1) arcNodes[i].setAttribute('d', arcPath(radiusOf(i), phases[i], halfAngle));
    const x = CENTER + current.x * ORDER_RADIUS;
    const y = CENTER - current.y * ORDER_RADIUS;
    orderLine.setAttribute('d', `M${CENTER} ${CENTER}L${x} ${y}`);
    meanLine.setAttribute('d', `M${CENTER} ${CENTER}L${x} ${y}`);
    meanPoint.setAttribute('cx', x);
    meanPoint.setAttribute('cy', y);
    orderHead.setAttribute('transform', `translate(${x - CENTER} ${y - CENTER}) rotate(45 300 300)`);
    selection.toggleAttribute('hidden', selected < 0);
    if (selected >= 0) {
      const phase = phases[selected];
      const radius = radiusOf(selected);
      const [sx, sy] = point(radius, phase);
      selectionLine.setAttribute('d', `M${point(radius - 10, phase)}L${point(radius + 10, phase)}`);
      selectionOrbit.setAttribute("r", radius);
      const selectedPath = arcPath(radius, phase, halfAngle);
      selectionRail.setAttribute('d', selectedPath);
      selectionArc.setAttribute('d', selectedPath);
      selectionDot.setAttribute('cx', sx);
      selectionDot.setAttribute('cy', sy);
    }
    drawHistory(current.r);
    setText(orderOutput, NUMBER.format(current.r));
    setText(speedSpreadOutput, NUMBER.format(speedSpread(angularSpeeds(phases, omega, coupling))));
    root.dataset.ticks = ticks;
    root.dataset.coupling = coupling;
    root.dataset.intro = intro;
    root.dataset.order = current.r.toFixed(6);
    root.dataset.selected = selected;
    if (selected >= 0) root.dataset.phase = phases[selected].toFixed(6);
    else delete root.dataset.phase;
  }

  function integrate() {
    phases = step(phases, omega, coupling);
    ticks += 1;
    if (intro) {
      const change = viewingScore.find(cue => cue.tick === ticks);
      if (change) {
        coupling = change.coupling;
        couplingInput.value = String(coupling);
        setText(couplingValue, NUMBER.format(coupling));
      }
      if (ticks === viewingEnd) {
        intro = false;
        setRunning(false);
      }
    }
    if (ticks % SAMPLE_EVERY === 0) {
      const time = ticks * STEP;
      history.push({ time, r: order(phases).r });
      if (history[0].time < time - HISTORY_DURATION) history.shift();
    }
  }

  function frame(timestamp) {
    if (!running) return;
    const elapsed = timestamp - (lastFrame ?? timestamp);
    if (!drag && elapsed <= SUSPENSION_GAP) timeline.advance(elapsed, () => {
      if (running) integrate();
    });
    lastFrame = timestamp;
    draw();
    if (running) frameId = requestAnimationFrame(frame);
  }

  function setRunning(next) {
    if (next === running) return;
    running = next;
    root.dataset.playing = next;
    playButton.setAttribute('aria-pressed', String(next));
    setText(playLabel, next ? '停止' : '再生');
    playGlyph.innerHTML = icon[next ? 'pause' : 'play'];
    if (next) {
      lastFrame = undefined;
      frameId = requestAnimationFrame(frame);
    } else cancelAnimationFrame(frameId);
  }

  function recordIntervention() {
    const time = ticks * STEP;
    if (history.at(-1)?.time === time) history.pop();
    history.push({ time, r: order(phases).r });
  }

  function select(index) {
    selected = (index + COUNT) % COUNT;
    draw();
    setText(announcement, `弧 ${selected + 1} を選択`);
  }

  function platePosition(event) {
    return new DOMPoint(event.clientX, event.clientY).matrixTransform(plate.getScreenCTM().inverse());
  }

  function hitRing(position) {
    const theta = phaseOf(position.x, position.y);
    const scale = Math.hypot(plate.getScreenCTM().a, plate.getScreenCTM().b);
    const pick = parseFloat(getComputedStyle(plate).getPropertyValue('--cr-pick-distance'));
    let best = -1;
    let bestDistance = pick;
    for (let i = 0; i < COUNT; i += 1) {
      const difference = wrap(theta - phases[i] + Math.PI) - Math.PI;
      const arcAngle = phases[i] + Math.max(-halfAngle, Math.min(halfAngle, difference));
      const [x, y] = point(radiusOf(i), arcAngle);
      const distance = Math.hypot(x - position.x, y - position.y) * scale;
      if (distance < bestDistance) {
        best = i;
        bestDistance = distance;
      }
    }
    return best;
  }

  listen(plate, 'pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    const position = platePosition(event);
    const index = hitRing(position);
    if (index < 0) return;
    event.preventDefault();
    plate.focus({ preventScroll: true });
    select(index);
    const phase = phaseOf(position.x, position.y);
    drag = { id: event.pointerId, offset: phases[index] - phase };
    plate.setPointerCapture(event.pointerId);
  });

  listen(plate, 'pointermove', event => {
    if (event.pointerId !== drag?.id) return;
    const position = platePosition(event);
    if (Math.hypot(position.x - CENTER, position.y - CENTER) < 20) return;
    phases[selected] = wrap(phaseOf(position.x, position.y) + drag.offset);
    draw();
  });

  function finishDrag(event) {
    if (event.pointerId !== drag?.id) return;
    drag = null;
    recordIntervention();
    draw();
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) listen(plate, type, finishDrag);

  listen(plate, 'keydown', event => {
    if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      select(selected < 0 ? 0 : selected + (event.key === 'ArrowUp' ? 1 : -1));
      return;
    }
    if (selected < 0) select(0);
    phases[selected] = wrap(phases[selected] + (event.key === 'ArrowRight' ? -KEY_TURN : KEY_TURN));
    recordIntervention();
    draw();
  });

  const firstView = new IntersectionObserver(([entry]) => {
    if (entry.intersectionRatio < .18 || document.hidden) return;
    firstView.disconnect();
    if (reduced.matches || location.pathname.endsWith('/compare/')) return;
    intro = true;
    setRunning(true);
  }, { threshold: .18 });
  const handOver = event => {
    if (event.type === 'keydown' && event.key === 'Tab') return;
    firstView.disconnect();
    intro = false;
    root.dataset.intro = 'false';
  };
  listen(root, 'pointerdown', handOver, { capture: true });
  listen(root, 'keydown', handOver, { capture: true });
  listen(playButton, 'click', event => { handOver(event); setRunning(!running); });
  listen(find('step'), 'click', event => {
    handOver(event);
    setRunning(false);
    for (let i = 0; i < SAMPLE_EVERY; i += 1) integrate();
    draw();
  });
  listen(find('reset'), 'click', event => {
    handOver(event);
    setRunning(false);
    ({ phases, deviations } = initialState());
    omega = frequencies(deviations);
    coupling = 0;
    couplingInput.value = '0';
    spreadInput.value = String(DEFAULT_SPREAD);
    setText(couplingValue, NUMBER.format(coupling));
    setText(spreadValue, NUMBER.format(DEFAULT_SPREAD));
    ticks = 0;
    timeline = clock();
    selected = -1;
    const pointerId = drag?.id;
    drag = null;
    if (pointerId !== undefined && plate.hasPointerCapture(pointerId)) plate.releasePointerCapture(pointerId);
    history = [{ time: 0, r: order(phases).r }];
    setText(announcement, '最初の配置に戻しました');
    draw();
  });
  function changeParameters(event) {
    handOver(event);
    coupling = Number(couplingInput.value);
    const spread = Number(spreadInput.value);
    omega = frequencies(deviations, spread);
    setText(couplingValue, NUMBER.format(coupling));
    setText(spreadValue, NUMBER.format(spread));
    draw();
  }
  listen(couplingInput, 'input', changeParameters);
  listen(spreadInput, 'input', changeParameters);
  listen(document, 'visibilitychange', () => {
    if (document.hidden) {
      intro = false;
      root.dataset.intro = 'false';
      setRunning(false);
    }
  });

  listen(reduced, "change", () => {
    if (!reduced.matches || !intro) return;
    intro = false;
    root.dataset.intro = 'false';
    setRunning(false);
  });

  function presentArtwork() {
    const artworkId = root.dataset.artwork || defaultArtwork;
    const profile = opticalProfiles[artworkId];
    const legacy = oldArt.has(artworkId);
    halfAngle = legacy ? .105 : (apertures[artworkId] ?? 24) * Math.PI / 360;
    const first = legacy ? OLD_FIRST_RING : FIRST_RING;
    const bias = profile?.spacingBias ?? 0;
    for (let i = 0; i < COUNT; i += 1) {
      const fraction = i / (COUNT - 1);
      // Radius identifies the oscillator. This mapping is fixed throughout playback.
      radii[i] = first + (LAST_RING - first) * fraction * (1 - bias * (1 - fraction));
    }
    root.classList.toggle('cr-engraving', Boolean(profile));
    if (profile) plate.style.setProperty('--cr-arc-line', profile.lineWidth);
    else plate.style.removeProperty('--cr-arc-line');
    plate.setAttribute('viewBox', legacy ? '0 0 600 600' : '28 28 544 544');
    plate.querySelector('.cr-film').setAttribute('r', legacy ? 275 : 259);
    plate.querySelector('.cr-ticks').innerHTML = legacy ? ticksMarkup() : '';
    plate.querySelector('.cr-tracks').innerHTML = legacy
      ? Array.from({ length: COUNT }, (_, i) => `<circle cx="300" cy="300" r="${radiusOf(i)}"/>`).join('') : '';
    draw();
  }
  const artwork = new MutationObserver(presentArtwork);
  artwork.observe(root, { attributes: true, attributeFilter: ['data-artwork'] });
  root.dataset.playing = 'false';
  presentArtwork();
  root.dataset.ready = 'true';
  firstView.observe(plate);
  return {
    destroy() {
      setRunning(false);
      scope.abort();
      artwork.disconnect();
      firstView.disconnect();
      root.replaceChildren();
      delete root.dataset.ready;
    },
  };
}
