import { box, specimen, surface, pathsFromHeights, project, canEdit, edit, nudgePath } from './model.js';

const width = 550;
const height = 378;
const viewDuration = 780;
const overlay = .57;
const editDuration = 315;
const svgNS = 'http://www.w3.org/2000/svg';
const clamp = x => Math.min(1, Math.max(0, x));
const ease = x => x * x * (3 - 2 * x);
const interpolate = (a, b, t) => a + (b - a) * t;

function raw([east, north]) {
  return [east + north * .5, -north * Math.sqrt(3) / 2];
}

const extents = [0, box.columns].flatMap(x => [0, box.rows].flatMap(y =>
  [0, box.ceiling].map(z => raw(project([x, y, z])))));
const axes = [0, 1].map(axis => [
  Math.min(...extents.map(p => p[axis])), Math.max(...extents.map(p => p[axis])),
]);
const scale = Math.min((width - 48) / (axes[0][1] - axes[0][0]), (height - 42) / (axes[1][1] - axes[1][0]));

function chart(point) {
  const [x, y] = raw(point).map((v, i) => (v - (axes[i][0] + axes[i][1]) / 2) * scale);
  return [x + width / 2, y + height / 2];
}

function format(points, closed = false) {
  return `M${points.map(point => point.map(v => v.toFixed(2)).join(',')).join('L')}${closed ? 'Z' : ''}`;
}

function chartPath(point) {
  return chart([point[0] + .5, point[1] - .5]);
}

function shape(layer, name, dataName, id) {
  const node = document.createElementNS(svgNS, name);
  node.dataset[dataName] = id;
  layer.append(node);
  return node;
}

const tileGeometry = heights => surface(heights).map(face => ({
  ...face, points: face.corners.map(point => chart(project(point))),
}));
const pathGeometry = paths => paths.map(path => path.points.map(chartPath));
const blendGeometry = (before, after, t) => after.map((point, i) =>
  point.map((v, axis) => interpolate(before[i][axis], v, t)));

const tileMiddle = geometry => [0, 1].map(axis => (geometry.points[0][axis] + geometry.points[2][axis]) / 2);

export async function mount(root, { math = window.SiteMath } = {}) {
  await math.ready;
  root.classList.add('lnp-studio');
  root.innerHTML = `<div class="lnp-tools" role="group" aria-label="模様と線の表示">
    <button type="button" data-view="0" aria-pressed="true">菱形</button>
    <button type="button" data-view="1" aria-pressed="false">重ねる</button>
    <button type="button" data-view="2" aria-pressed="false">経路</button>
  </div>
  <div class="lnp-stage">
    <svg viewBox="0 0 ${width} ${height}" aria-label="四本の帯を含む菱形タイリングと格子経路">
      <g data-tiles></g><g data-bands></g><g data-paths></g><g data-ends></g>
    </svg>
    <div class="lnp-targets" role="group" aria-label="帯と箱を直接操作">${specimen.map((_, index) =>
      `<button type="button" data-target="${index}" tabindex="-1"><span aria-hidden="true"></span></button>`).join('')}</div>
  </div>
  <div class="lnp-foot">
    <div class="lnp-modes" role="group" aria-label="直接操作の種類">
      <button type="button" data-edit="0" aria-pressed="true">帯を選ぶ</button>
      <button type="button" data-edit="1" aria-pressed="false">積む</button>
      <button type="button" data-edit="-1" aria-pressed="false">外す</button>
    </div>
    <button type="button" data-reset>元に戻す</button>
    <label>配色 <select data-palette><option value="mineral">Mineral</option><option value="obsidian">Obsidian</option><option value="botanical">Botanical</option></select></label>
  </div>
  <p class="lnp-status" data-status aria-live="polite"></p>`;
  const q = selector => root.querySelector(selector);
  const all = selector => [...root.querySelectorAll(selector)];
  const tileGroup = q('[data-tiles]');
  const bandGroup = q('[data-bands]');
  const linesGroup = q('[data-paths]');
  const endsGroup = q('[data-ends]');
  const targets = all('[data-target]');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const controller = new AbortController();
  const { signal } = controller;

  let heights = specimen;
  let paths = pathsFromHeights(heights);
  let tiles = tileGeometry(heights);
  let traces = pathGeometry(paths);
  let selectedRow = 1;
  let roving = 7;
  let mode = 0;
  let view = 0;
  let reveal = 0;
  let frame = 0;
  let editFrame = 0;

  const drawnTiles = tiles.map(tile => {
    const node = shape(tileGroup, 'path', 'tile', tile.id);
    node.dataset.axis = tile.axis;
    return node;
  });
  const bands = tiles.map(tile => shape(bandGroup, 'path', 'band', tile.id));
  const lines = paths.map(path => {
    const halo = shape(linesGroup, 'path', 'halo', path.row);
    const line = shape(linesGroup, 'path', 'line', path.row);
    halo.setAttribute('pathLength', '1');
    line.setAttribute('pathLength', '1');
    const a = shape(endsGroup, 'circle', 'start', path.row);
    const b = shape(endsGroup, 'circle', 'end', path.row);
    for (const endpoint of [a, b]) endpoint.setAttribute('r', '3.2');
    const points = traces[path.row];
    [a, b].forEach((endpoint, i) => {
      const point = i ? points.at(-1) : points[0];
      endpoint.setAttribute('cx', point[0]);
      endpoint.setAttribute('cy', point[1]);
    });
    return { halo, line };
  });

  function paintView() {
    const phase = reveal;
    const rest = clamp(phase / overlay);
    const active = clamp(phase / .43);
    const dim = clamp((phase - overlay) / (1 - overlay));
    tileGroup.style.opacity = String(1 - dim * .92);
    bandGroup.style.opacity = String(1 - dim);
    endsGroup.style.opacity = String(clamp((phase - .42) / (overlay - .42)));
    lines.forEach(({ line, halo }, i) => {
      const portion = i === selectedRow ? active : rest;
      for (const node of [line, halo]) {
        node.style.visibility = portion > 0 ? 'visible' : 'hidden';
        node.style.strokeDasharray = `${portion} 1`;
      }
    });
    root.dataset.phase = phase.toFixed(3);
  }

  function paintGeometry() {
    tiles.forEach((tile, i) => {
      const d = format(tile.points, true);
      drawnTiles[i].setAttribute('d', d);
      bands[i].setAttribute('d', d);
    });
    traces.forEach((line, i) => {
      const d = format(line);
      lines[i].halo.setAttribute('d', d);
      lines[i].line.setAttribute('d', d);
    });
    targets.forEach((button, i) => {
      const [x, y] = tileMiddle(tiles[i]);
      button.style.left = `${x / width * 100}%`;
      button.style.top = `${y / height * 100}%`;
    });
  }

  function paintControls() {
    const section = new Set(paths[selectedRow].steps.map(step => step.face));
    bands.forEach((band, i) => band.toggleAttribute('data-selected', section.has(tiles[i].id)));
    lines.forEach(({ line, halo }, i) => {
      line.toggleAttribute('data-selected', i === selectedRow);
      halo.toggleAttribute('data-selected', i === selectedRow);
    });
    for (const button of all('[data-view]')) button.setAttribute('aria-pressed', String(Number(button.dataset.view) === view));
    for (const button of all('[data-edit]')) button.setAttribute('aria-pressed', String(Number(button.dataset.edit) === mode));
    for (const [index, button] of targets.entries()) {
      const row = Math.floor(index / box.columns);
      const column = index % box.columns;
      const legal = mode === 0 || canEdit(heights, index, mode);
      button.toggleAttribute('data-legal', mode !== 0 && legal);
      button.setAttribute('aria-disabled', String(!legal));
      button.setAttribute('aria-label', mode === 0
        ? `帯 ${row + 1}・列 ${column + 1} を選ぶ`
        : `帯 ${row + 1}・列 ${column + 1}、高さ ${heights[index]}。箱を一つ${mode === 1 ? '積む' : '外す'}`);
      button.firstElementChild.textContent = mode === 1 ? '+' : mode === -1 ? '−' : '';
      button.tabIndex = index === roving ? 0 : -1;
    }
    const label = `帯 ${selectedRow + 1} / ${box.rows}　·　箱 ${heights.reduce((sum, h) => sum + h, 0)}`;
    if (q('[data-status]').textContent !== label) q('[data-status]').textContent = label;
    root.dataset.row = String(selectedRow);
    root.dataset.heightMap = heights.join(',');
    root.dataset.mode = String(mode);
    root.dataset.view = String(view);
    paintView();
  }

  function moveView(next, immediate = false) {
    cancelAnimationFrame(frame);
    view = next;
    paintControls();
    const begin = reveal;
    const end = [0, overlay, 1][view];
    if (reduced.matches || immediate || begin === end) {
      reveal = end;
      paintView();
      return;
    }
    const start = performance.now();
    const tick = now => {
      const t = clamp((now - start) / viewDuration);
      reveal = interpolate(begin, end, ease(t));
      paintView();
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  }

  function changeHeights(next, immediate = false) {
    cancelAnimationFrame(editFrame);
    heights = next;
    paths = pathsFromHeights(heights);
    const sourceTiles = tiles;
    const sourcePaths = traces;
    const nextTiles = tileGeometry(heights);
    const nextPaths = pathGeometry(paths);
    paintControls();
    if (reduced.matches || immediate) {
      tiles = nextTiles;
      traces = nextPaths;
      paintGeometry();
      return;
    }
    const start = performance.now();
    const tick = now => {
      const t = clamp((now - start) / editDuration);
      const amount = ease(t);
      tiles = nextTiles.map((tile, i) => ({ ...tile, points: blendGeometry(sourceTiles[i].points, tile.points, amount) }));
      traces = nextPaths.map((path, i) => blendGeometry(sourcePaths[i], path, amount));
      paintGeometry();
      if (t < 1) editFrame = requestAnimationFrame(tick);
    };
    editFrame = requestAnimationFrame(tick);
  }

  function select(index) {
    roving = index;
    selectedRow = Math.floor(index / box.columns);
    paintControls();
  }

  function operate(index) {
    if (mode && !canEdit(heights, index, mode)) return;
    select(index);
    if (!mode) return;
    const next = view === 2 ? nudgePath(paths, index, mode) : edit(heights, index, mode);
    if (next) changeHeights(next);
  }

  function setMode(next) {
    mode = next;
    if (mode && !canEdit(heights, roving, mode)) {
      const first = heights.findIndex((_, index) => canEdit(heights, index, mode));
      if (first >= 0) roving = first;
    }
    paintControls();
  }

  function refreshMotion() {
    if (!reduced.matches) return;
    moveView(view, true);
    changeHeights(heights, true);
  }

  root.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (button?.hasAttribute('data-view')) moveView(Number(button.dataset.view));
    else if (button?.hasAttribute('data-edit')) setMode(Number(button.dataset.edit));
    else if (button?.hasAttribute('data-target')) operate(Number(button.dataset.target));
    else if (button?.hasAttribute('data-reset')) {
      selectedRow = 1;
      roving = 7;
      mode = 0;
      q('[data-palette]').value = 'mineral';
      root.dataset.palette = 'mineral';
      changeHeights(specimen, true);
      moveView(0, true);
    } else if (event.target.hasAttribute('data-tile') && mode === 0) {
      const [axis, first, second] = event.target.dataset.tile.split('-');
      if (axis === 'z') select(Number(second) * box.columns + Number(first));
      if (axis === 'x') select(Number(first) * box.columns + Math.floor(box.columns / 2));
    } else if (event.target.hasAttribute('data-line') && mode === 0) {
      select(Number(event.target.dataset.line) * box.columns + Math.floor(box.columns / 2));
    }
  }, { signal });

  root.addEventListener('keydown', event => {
    const index = Number(event.target.dataset.target);
    if (!Number.isInteger(index)) return;
    const delta = { ArrowLeft: 1, ArrowRight: -1, ArrowUp: -box.columns, ArrowDown: box.columns }[event.key];
    if (!delta) return;
    event.preventDefault();
    const next = index + delta;
    if (next < 0 || next >= targets.length) return;
    if (Math.abs(delta) === 1 && Math.floor(next / box.columns) !== Math.floor(index / box.columns)) return;
    roving = next;
    paintControls();
    targets[next].focus();
  }, { signal });

  q('[data-palette]').addEventListener('change', event => {
    root.dataset.palette = event.target.value;
  }, { signal });
  reduced.addEventListener('change', refreshMotion, { signal });

  root.dataset.palette = 'mineral';
  paintGeometry();
  paintControls();
  root.dataset.ready = 'true';
  return {
    destroy() {
      controller.abort();
      cancelAnimationFrame(frame);
      cancelAnimationFrame(editFrame);
      root.classList.remove('lnp-studio');
      root.replaceChildren();
      delete root.dataset.ready;
    },
  };
}
