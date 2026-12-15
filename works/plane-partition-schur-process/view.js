import { conditional, indexStates, randomBits, selectWeighted, specimen, times } from './model.js';
import { drawPartition, drawSolid, layout, miniature, moveParticles, trace } from './media/artwork.js';

const seed = 20261211;
const initialIndex = times.indexOf(-1);
const palettes = {
  mineral: ['#b56a47', '#365f65', '#e3c999', '#282e30', '#f1ede4'],
  obsidian: ['#cf492d', '#243c4c', '#d2cdbe', '#161b20', '#f2efe7'],
  botanical: ['#c58d99', '#414e3c', '#a8ad79', '#343630', '#f1eddf'],
};
const inks = ['west', 'east', 'top', 'ink', 'paper'];
const pretty = time => time < 0 ? `−${-time}` : String(time);
const curve = value => value * value * (3 - 2 * value);

export async function mount(root, { math = window.SiteMath } = {}) {
  await math.ready;
  const states = indexStates();
  const initial = states.find(state => state.heights.join() === specimen.join());
  root.classList.add('schur-studio');
  root.innerHTML = `<svg data-stage viewBox="0 0 720 276" aria-label="箱の山と選んだ分割の対応図">
    <g data-solid></g><g data-partition></g><polygon data-trace hidden/>
  </svg>
  <div class="schur-timeline" role="group" aria-label="断面の位置">
    ${times.map((time, index) => `<button type="button" data-time-button="${index}" aria-label="断面 ${pretty(time)}">
      <svg viewBox="0 0 15 15" aria-hidden="true"></svg><span>${pretty(time)}</span>
    </button>`).join('')}
  </div>
  <div class="schur-probability">
    <div class="schur-readout" aria-live="polite" aria-atomic="true">
      <span data-inspection></span><span data-result></span>
    </div>
    <div data-chances role="img"></div>
    <div data-choices role="group" aria-label="次の断面の確率を調べる"></div>
  </div>
  <div class="schur-controls">
    <button type="button" data-draw>次を引く</button>
    <button type="button" data-reset>標本に戻す</button>
    <label>重み q <select data-weight><option value=".5">½</option><option value="1" selected>1</option><option value="2">2</option></select></label>
    <label>配色 <select data-palette><option value="mineral">Mineral</option><option value="obsidian">Obsidian</option><option value="botanical">Botanical</option></select></label>
  </div>`;
  const q = selector => root.querySelector(selector);
  const stage = q('[data-stage]');
  const solid = q('[data-solid]');
  const partition = q('[data-partition]');
  const traceLayer = q('[data-trace]');
  const chances = q('[data-chances]');
  const choices = q('[data-choices]');
  const result = q('[data-result]');
  const inspection = q('[data-inspection]');
  const drawButton = q('[data-draw]');
  const timeButtons = [...root.querySelectorAll('[data-time-button]')];
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const controller = new AbortController();
  let current = initial;
  let index = initialIndex;
  let random = randomBits(seed);
  let draws = 0;
  let weight = 1;
  let selected = '0,0';
  let shape = current.shapes[index];
  let geometry = layout(root.clientWidth < 520);
  let groups = [];
  let frame = 0;
  let traceFrame = 0;

  function icon(shape) {
    return `<svg viewBox="0 0 15 15" aria-hidden="true">${miniature(shape) ||
      '<rect x=".5" y=".5" width="14" height="14" fill="none" stroke="currentColor" stroke-dasharray="2 2"/>'}</svg>`;
  }

  function inspect(i) {
    for (const [n, button] of [...choices.children].entries()) {
      button.setAttribute('aria-pressed', String(i === n));
      chances.children[n].toggleAttribute('data-highlight', i === n);
    }
    const group = groups[i];
    inspection.innerHTML = group ? `次の断面 ${icon(group.shape)} ${group.percent}` : '最後の断面です';
  }

  function showProbabilities() {
    groups = conditional(states, current.shapes, index, weight);
    const total = groups.reduce((sum, entry) => sum + entry.mass, 0);
    const labels = groups.map(group => {
      const share = 100 * group.mass / total;
      group.percent = share < .1 ? share.toPrecision(2) + '%' : share.toFixed(1) + '%';
      return `(${group.shape.join(', ')}) ${group.percent}`;
    });
    chances.innerHTML = groups.map(({ mass }, i) =>
      `<span style="flex-grow:${mass / total * 100}" data-segment="${i}"></span>`).join('');
    chances.setAttribute('aria-label', labels.join('、') || '最後の断面です');
    // Equal touch targets keep even subpixel intervals inspectable without changing their measure.
    choices.innerHTML = groups.map(({ shape }, i) =>
      `<button type="button" data-choice="${i}" aria-label="${labels[i]}">${icon(shape)}</button>`).join('');
    inspect(0);
    drawButton.setAttribute('aria-disabled', String(!groups.length));
    root.dataset.outcomes = String(groups.length);
  }

  function paint(before = shape) {
    cancelAnimationFrame(frame);
    cancelAnimationFrame(traceFrame);
    traceLayer.setAttribute('hidden', '');
    const time = times[index];
    shape = current.shapes[index];
    const [row, column] = selected.split(',').map(Number);
    if (!selected || shape[row] <= column) selected = shape[0] ? '0,0' : '';
    solid.innerHTML = drawSolid(current, time, geometry);
    partition.innerHTML = drawPartition(geometry, before, shape, selected);
    const dots = [...partition.querySelectorAll('[data-particle]')];
    for (const face of solid.querySelectorAll('[data-cube]')) face.toggleAttribute('data-picked', face.dataset.cube === selected);

    const render = progress => {
      const phase = curve(progress);
      partition.style.setProperty('--schur-phase', phase);
      moveParticles(dots, geometry, before, shape, phase);
      root.dataset.phase = progress.toFixed(3);
    };

    if (motion.matches || before === shape) render(1);
    else {
      render(0);
      const start = performance.now();
      const tick = now => {
        const progress = Math.min(1, (now - start) / 470);
        render(progress);
        if (progress < 1) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    }
    root.dataset.selection = selected;
  }

  function update() {
    for (const [buttonIndex, button] of timeButtons.entries()) {
      if (buttonIndex === index) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
      button.firstElementChild.innerHTML = miniature(current.shapes[buttonIndex]);
    }
    root.dataset.time = String(times[index]);
    root.dataset.heights = current.heights.join(',');
    root.dataset.shape = current.shapes[index].join(',');
    root.dataset.draws = String(draws);
    showProbabilities();
  }

  function go(next, drawn) {
    if (index === next) return;
    result.innerHTML = drawn ? `引いた形 ${icon(drawn.shape)} ${drawn.percent}` : '';
    result.setAttribute('aria-label', drawn ? `引いた形 (${drawn.shape.join(', ')}) ${drawn.percent}` : '');
    index = next;
    paint(shape);
    update();
  }

  function select(key) {
    selected = key;
    root.dataset.selection = key;
    for (const cell of partition.querySelectorAll('[data-cell]')) {
      cell.querySelector('[data-selected]').dataset.selected = String(cell.dataset.cell === key);
    }
    for (const face of solid.querySelectorAll('[data-cube]')) face.toggleAttribute('data-picked', face.dataset.cube === key);
    cancelAnimationFrame(traceFrame);
    traceLayer.setAttribute('hidden', '');
    if (motion.matches) return;
    const [row, column] = key.split(',').map(Number);
    const start = performance.now();
    const tick = now => {
      const progress = Math.min(1, (now - start) / 460);
      traceLayer.setAttribute('points', trace(geometry, times[index], row, column, curve(progress)));
      traceLayer.style.opacity = String(Math.sin(Math.PI * progress) * .88);
      traceLayer.toggleAttribute('hidden', progress === 1);
      if (progress < 1) traceFrame = requestAnimationFrame(tick);
    };
    traceFrame = requestAnimationFrame(tick);
  }

  function redraw() {
    const active = stage.contains(document.activeElement) ? document.activeElement.dataset.cell : null;
    stage.setAttribute('viewBox', `0 0 ${geometry.width} ${geometry.height}`);
    paint(current.shapes[index]);
    if (active) stage.querySelector(`[data-cell="${active}"]`)?.focus({ preventScroll: true });
  }

  const options = { signal: controller.signal };
  chances.addEventListener('pointerover', event => {
    if (event.target.dataset.segment !== undefined && event.pointerType === 'mouse') inspect(Number(event.target.dataset.segment));
  }, options);
  root.addEventListener('click', event => {
    const item = event.target.closest('[data-segment],[data-choice]');
    if (item) return inspect(Number(item.dataset.segment ?? item.dataset.choice));
    const target = event.target.closest('button,[data-cell],[data-cube]');
    if (!target) return;
    if (target.hasAttribute('data-draw')) {
      const group = selectWeighted(groups, random);
      if (!group) return;
      current = selectWeighted(group.states, random).state;
      draws++;
      go(index + 1, group);
    } else if (target.hasAttribute('data-reset')) {
      result.replaceChildren();
      result.removeAttribute('aria-label');
      current = initial;
      index = initialIndex;
      draws = 0;
      random = randomBits(seed);
      selected = '0,0';
      weight = 1;
      q('[data-weight]').value = '1';
      paint(current.shapes[index]);
      update();
    } else if (target.dataset.timeButton !== undefined) go(Number(target.dataset.timeButton));
    else if (target.dataset.cell) select(target.dataset.cell);
    else if (target.dataset.cube) select(target.dataset.cube);
  }, options);

  root.addEventListener('keydown', event => {
    const choice = event.target.dataset.choice;
    if (choice !== undefined && ['ArrowRight', 'ArrowLeft'].includes(event.key)) {
      event.preventDefault();
      const next = (Number(choice) + (event.key === 'ArrowRight' ? 1 : -1) + groups.length) % groups.length;
      inspect(next);
      choices.children[next].focus({ preventScroll: true });
      return;
    }
    const buttonIndex = event.target.dataset.timeButton;
    if (buttonIndex !== undefined && (event.key === 'ArrowRight' || event.key === 'ArrowLeft')) {
      const next = Math.min(times.length - 1, Math.max(0, Number(buttonIndex) + (event.key === 'ArrowRight' ? 1 : -1)));
      event.preventDefault();
      go(next);
      timeButtons[next].focus({ preventScroll: true });
    } else if (event.target.dataset.cell && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      select(event.target.dataset.cell);
    }
  }, options);

  root.addEventListener('change', event => {
    if (event.target.matches('[data-weight]')) {
      weight = Number(event.target.value);
      showProbabilities();
    } else if (event.target.matches('[data-palette]')) {
      const palette = palettes[event.target.value];
      for (const [index, ink] of inks.entries()) root.style.setProperty(`--schur-${ink}`, palette[index]);
    }
  }, options);

  motion.addEventListener('change', redraw, options);
  const resize = new ResizeObserver(() => {
    const next = layout(root.clientWidth < 520);
    if (next.width === geometry.width) return;
    geometry = next;
    redraw();
  });
  resize.observe(root);
  redraw();
  update();
  root.dataset.ready = 'true';
  return { destroy() {
    controller.abort();
    resize.disconnect();
    cancelAnimationFrame(frame);
    cancelAnimationFrame(traceFrame);
    delete root.dataset.ready;
    root.replaceChildren();
  } };
}
