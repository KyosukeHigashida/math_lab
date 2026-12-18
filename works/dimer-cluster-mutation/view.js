import { experiment, presets } from './model.js';

const corners = [[60, 59], [184, 59], [184, 183], [60, 183]];
const exterior = [[28, 27], [216, 27], [216, 215], [28, 215]];
const letters = ['A', 'B', 'C', 'D'];
const inks = ['terracotta', 'teal', 'terracotta', 'teal'];
const strokeClasses = inks.map(ink => `dc-${ink}`);
const duration = 740;
const plain = value => value.d === 1n ? String(value.n) : `${value.n}/${value.d}`;
const tex = value => value.d === 1n ? String(value.n) : `\\dfrac{${value.n}}{${value.d}}`;
const path = (a, b) => `M${a[0]} ${a[1]}L${b[0]} ${b[1]}`;
const lerp = (a, b, t) => a.map((n, i) => n + t * (b[i] - n));
const ease = t => t * t * (3 - 2 * t);
const clamp = n => Math.max(0, Math.min(n, 1));
const labelShifts = [[0, -12], [17, 4], [0, 18], [-17, 4]];
const opposite = i => (i + 2) % 4;
const center = [122, 121];

function labelPoint(ring, i) {
  const a = ring[i], b = ring[(i + 1) % 4];
  return labelShifts[i].map((offset, axis) => offset + (a[axis] + b[axis]) / 2);
}

// Move the numerator to the opposite edge without swapping the fixed terminals.
function orbit(start, end, fraction) {
  const from = start.map((n, axis) => n - center[axis]);
  const to = end.map((n, axis) => n - center[axis]);
  const initialAngle = Math.atan2(from[1], from[0]);
  const finalAngle = Math.atan2(to[1], to[0]);
  const arc = (2 * Math.PI + finalAngle - initialAngle) % (2 * Math.PI);
  const theta = initialAngle + arc * fraction;
  const radius = Math.hypot(...from) * (1 - fraction) + Math.hypot(...to) * fraction;
  return [center[0] + radius * Math.cos(theta), center[1] + radius * Math.sin(theta)];
}

function panel(side) {
  const old = side === 'before';
  const label = old ? '置換前' : '置換後';
  const rails = corners.map((corner, i) =>
    `<line data-ring="${i}" class="${strokeClasses[i]}"/>
    <text data-weight="${i}" class="dc-weight ${strokeClasses[i]}"></text>`,
  ).join('');
  const spokes = old ? '' : corners.map((corner, i) =>
    `<path data-spoke="${i}"/><circle data-joint="${i}" r="3.1"/>`,
  ).join('');
  const terminals = corners.map(([x, y], i) =>
    `<g data-terminal="${i}" role="button" tabindex="0" aria-pressed="false" aria-label="${letters[i]} を外側につなぐ"
      transform="translate(${x} ${y})">
      <circle class="dc-hit" r="27"/><path class="dc-end" d="M0 -12.5L12.5 0 0 12.5 -12.5 0Z"/>
      <text class="dc-letter" y="4">${letters[i]}</text>
    </g>`,
  ).join('');
  const connectors = corners.map((corner, i) =>
    `<path data-external="${i}" d="${path(exterior[i], corner)}" pathLength="1"/>`,
  ).join('');
  return `<section class="dc-panel" data-panel="${side}" aria-label="${label}">
    <h2>${label}${old ? '' : '<small>内側の斜線は重み 1</small>'}</h2>
    <svg viewBox="0 0 244 241" role="group" aria-label="${label}の四角形。角を選んで外側につなぐ。">
      <g class="dc-graph" aria-hidden="true">${rails}${spokes}</g>
      <g class="dc-boundary" aria-hidden="true">${connectors}</g>
      <g>${terminals}</g>
    </svg>
    <div class="dc-match">
      <button data-control type="button" data-next="${side}" aria-disabled="true">組み方</button>
      <output data-choice="${side}" aria-label="${label}の組み方"></output>
    </div>
  </section>`;
}

export async function mount(root, { math = window.SiteMath } = {}) {
  root.classList.add('dc-studio');
  root.dataset.palette = 'mineral';
  root.dataset.phase = '1';
  let mask = 0, choice = { before: 0, after: 0 }, model = experiment(presets[0]);
  let frame = 0, progress = 1;
  const events = new AbortController();
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  root.innerHTML = `
    <div class="dc-diagrams">${panel('before')}${panel('after')}</div>
    <div class="dc-result">
      <span>重みの和を比べる</span><div data-equation data-tex></div>
      <p data-reading aria-live="polite"></p>
    </div>
    <div data-control-strip class="dc-options">
      <button type="button" data-control="outline" data-play>置換を再生</button>
      <button type="button" data-control data-reset>初めに戻す</button>
      <label>辺の重み <select data-preset aria-label="辺の重み">
        <option value="0">3・2・5・4</option><option value="1">1・1・1・1</option><option value="2">4・1・4・1</option>
      </select></label>
      <label>配色 <select data-palette aria-label="配色"><option value="mineral">Mineral</option>
        <option value="obsidian">Obsidian</option><option value="botanical">Botanical</option></select></label>
    </div>`;

  const q = selector => root.querySelector(selector);
  const all = (parent, selector) => [...parent.querySelectorAll(selector)];
  const panels = Object.fromEntries(all(root, '[data-panel]').map(p => [p.dataset.panel, {
    rails: all(p, '[data-ring]'), weights: all(p, '[data-weight]'), terminals: all(p, '[data-terminal]'),
    external: all(p, '[data-external]'), spokes: all(p, '[data-spoke]'), joints: all(p, '[data-joint]'),
  }]));
  const equation = q('[data-equation]');
  const reading = q('[data-reading]');
  const weightSelect = q('select[data-preset]');
  const paletteSelect = q('select[data-palette]');

  function draw(side, t) {
    const { rails, weights, spokes, joints } = panels[side];
    const old = side === 'before';
    const shrink = old ? 0 : ease(clamp(t / .75));
    const ring = corners.map(pt => lerp(pt, center, .54 * shrink));
    const labelProgress = ease(clamp((t - .09) / .72));
    const matching = model.signatures[mask][side][choice[side]];
    const lifted = !old && t < 1;
    for (let i = 0; i < 4; i++) {
      const a = ring[i], b = ring[(i + 1) % 4];
      const rail = rails[i];
      rail.setAttribute('x1', a[0]);
      rail.setAttribute('y1', a[1]);
      rail.setAttribute('x2', b[0]);
      rail.setAttribute('y2', b[1]);
      rail.toggleAttribute('data-selected', !lifted && (matching?.edges.includes(`ring-${i}`) ?? false));
      const label = weights[i];
      const start = labelPoint(corners, i);
      const [x, y] = old ? start : orbit(start, labelPoint(ring, opposite(i)), labelProgress);
      label.setAttribute('x', x);
      label.setAttribute('y', y);
      const weight = plain(old || labelProgress < 1 ? model.before.edges[i].weight : model.after.edges[opposite(i)].weight);
      if (label.textContent !== weight) label.textContent = weight;
      if (old) continue;
      const end = lerp(corners[i], ring[i], ease(clamp((t - .22) / .6)));
      spokes[i].setAttribute('d', path(corners[i], end));
      spokes[i].toggleAttribute('data-selected', !lifted && (matching?.edges.includes(`spoke-${i}`) ?? false));
      joints[i].setAttribute('cx', ring[i][0]);
      joints[i].setAttribute('cy', ring[i][1]);
      joints[i].toggleAttribute('data-hide', t === 0);
    }
  }

  function render() {
    root.dataset.mask = mask;
    const signature = model.signatures[mask];
    for (const [side, panel] of Object.entries(panels)) {
      for (let i = 0; i < 4; i++) {
        const connected = Boolean(mask & (1 << i));
        panel.terminals[i].setAttribute('aria-pressed', String(connected));
        panel.external[i].toggleAttribute('data-connected', connected);
      }
      const solutions = signature[side].length;
      q(`[data-next="${side}"]`).setAttribute('aria-disabled', String(solutions < 2));
      const output = q(`[data-choice="${side}"]`);
      const count = solutions ? `${choice[side] + 1} / ${solutions}` : '0 通り';
      if (output.value !== count) output.value = count;
      draw(side, side === 'before' ? 1 : progress);
    }
    const sum = options => options.map(item => tex(item.weight)).join('+') || '0';
    const newSum = sum(signature.after);
    const next = `${sum(signature.before)}=${model.delta}\\,\\times\\,${signature.after.length > 1 ? `\\left(${newSum}\\right)` : newSum}`;
    if (equation.dataset.tex !== next) {
      equation.dataset.tex = next;
      equation.setAttribute('aria-label', `置換前 ${plain(signature.oldSum)}、置換後 ${plain(signature.newSum)}、倍率 ${model.delta}`);
      void math.render(equation);
    }
    const status = signature.before.length ? '置換前 ＝ 倍率 × 置換後' : 'どちらにも組める配置がない';
    if (reading.textContent !== status) reading.textContent = status;
  }

  function play() {
    cancelAnimationFrame(frame);
    if (motion.matches) {
      progress = 1;
      root.dataset.phase = '1';
      draw('after', progress);
      return;
    }
    const started = performance.now();
    function tick(time) {
      progress = clamp((time - started) / duration);
      root.dataset.phase = progress < 1 ? progress.toFixed(3) : '1';
      draw('after', progress);
      if (progress < 1) frame = requestAnimationFrame(tick);
    }
    tick(started);
  }

  function toggle(terminal) {
    mask ^= 1 << Number(terminal.dataset.terminal);
    choice = { before: 0, after: 0 };
    render();
  }

  function reset() {
    cancelAnimationFrame(frame);
    progress = 1;
    root.dataset.phase = '1';
    root.dataset.palette = 'mineral';
    paletteSelect.value = 'mineral';
    weightSelect.value = '0';
    model = experiment(presets[0]);
    mask = 0;
    choice = { before: 0, after: 0 };
    render();
  }

  root.addEventListener('click', event => {
    const target = event.target;
    const terminal = target.closest('[data-terminal]');
    const next = target.closest('[data-next]');
    if (terminal) toggle(terminal);
    if (target.closest('[data-play]')) play();
    if (target.closest('[data-reset]')) reset();
    if (next && next.getAttribute('aria-disabled') === 'false') {
      const side = next.dataset.next;
      choice[side] = (choice[side] + 1) % model.signatures[mask][side].length;
      render();
    }
  }, { signal: events.signal });
  root.addEventListener('keydown', event => {
    const terminal = event.target.closest('[data-terminal]');
    if (!terminal || !['Enter', ' '].includes(event.key)) return;
    event.preventDefault();
    toggle(terminal);
  }, { signal: events.signal });
  weightSelect.addEventListener('change', () => {
    model = experiment(presets[Number(weightSelect.value)]);
    render();
  }, { signal: events.signal });
  paletteSelect.addEventListener('change', () => { root.dataset.palette = paletteSelect.value; }, { signal: events.signal });
  motion.addEventListener('change', event => { if (event.matches) play(); }, { signal: events.signal });
  render();
  await math.render(equation);
  root.dataset.ready = 'true';
  function destroy() {
    if (events.signal.aborted) return;
    events.abort();
    cancelAnimationFrame(frame);
    delete root.dataset.ready;
    root.replaceChildren();
  }
  // Keep the original unmount() call compatible with the shared destroy() API.
  return Object.assign(destroy, { destroy });
}
