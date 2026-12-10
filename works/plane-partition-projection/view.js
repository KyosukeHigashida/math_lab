import { box, specimen, legal, edit, surface, volume, movedFaceIds } from './model.js';

const W = 520;
const H = 440;
const root3 = Math.sqrt(3);
const palettes = {
  mineral: { x: '#365f65', y: '#b56a47', z: '#e3c999', ink: '#282e30', paper: '#f1ede4' },
  obsidian: { x: '#243c4c', y: '#cf492d', z: '#d2cdbe', ink: '#161b20', paper: '#f2efe7' },
  botanical: { x: '#414e3c', y: '#c58d99', z: '#a8ad79', ink: '#343630', paper: '#f1eddf' },
};
const stableCorners = [0, 1].flatMap(x => [0, 1].flatMap(y => [0, 1].map(z => [x * box[0], y * box[1], z * box[2]])));
const mix = (a, b, t) => a + (b - a) * t;

function projector(t) {
  const from = [[.91, .56], [-.57, .28], [.025, -1.24]];
  const to = [[root3 / 2, .5], [-root3 / 2, .5], [0, -1]];
  const directions = from.map((vector, i) => vector.map((coordinate, j) => mix(coordinate, to[i][j], t)));
  const raw = point => [0, 1].map(i => point.reduce((sum, value, axis) => sum + value * directions[axis][i], 0));
  const points = stableCorners.map(raw);
  const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const zoom = Math.min((W - 54) / (maxX - minX), (H - 34) / (maxY - minY));
  return point => {
    const [x, y] = raw(point);
    return [W / 2 + (x - (minX + maxX) / 2) * zoom, H / 2 + (y - (minY + maxY) / 2) * zoom];
  };
}

function path(points) {
  return `M${points.map(point => point.map(value => value.toFixed(2)).join(',')).join('L')}Z`;
}

function faceMiddle(face) {
  return [0, 1, 2].map(axis => (face.corners[0][axis] + face.corners[2][axis]) / 2);
}

function facePath(dataName, value) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  node.setAttribute(dataName, value);
  return node;
}

export async function mount(root, { math = window.SiteMath } = {}) {
  await math.ready;
  root.classList.add('pp-studio');
  root.innerHTML = `<div class="pp-tools" aria-label="箱と視点の操作">
    <div class="pp-segment" aria-label="箱の操作"><button data-mode="1" type="button" aria-pressed="true">積む</button><button data-mode="-1" type="button" aria-pressed="false">外す</button></div>
    <button data-project type="button" aria-pressed="false">平面に映す</button>
    <button data-undo type="button" aria-disabled="true">一手戻す</button>
    <button data-reset type="button">初めの標本</button>
  </div>
  <div class="pp-stage">
    <svg viewBox="0 0 ${W} ${H}" data-field aria-label="箱の境界面を同じ色の菱形へ映す図">
      <g data-faces></g><g data-outlines pointer-events="none"></g>
    </svg>
    <div data-markers class="pp-markers">${specimen.map((_, index) =>
      `<button class="pp-pin" data-pin="${index}" type="button" hidden><span aria-hidden="true"></span></button>`).join('')}</div>
  </div>
  <div class="pp-reading">
    <output data-volume aria-live="polite"></output>
    <ul aria-label="面の色"><li data-axis="z">上</li><li data-axis="x">左下がり</li><li data-axis="y">右下がり</li></ul>
    <label>配色 <select data-palette><option value="mineral">Mineral</option><option value="obsidian">Obsidian</option><option value="botanical">Botanical</option></select></label>
  </div>`;
  const q = selector => root.querySelector(selector);
  const stage = q('.pp-stage');
  const facesLayer = q('[data-faces]');
  const outlines = q('[data-outlines]');
  const volumeOutput = q('[data-volume]');
  const projectButton = q('[data-project]');
  const undoButton = q('[data-undo]');
  const pins = [...root.querySelectorAll('[data-pin]')];
  const settings = { motion: matchMedia('(prefers-reduced-motion: reduce)') };
  const controller = new AbortController();
  const { signal } = controller;
  const past = [];
  let heights = specimen;
  let displayedFaces = surface(heights);
  const geometry = displayedFaces.map(face => {
    const tile = facePath('data-face', face.id);
    tile.setAttribute('data-axis', face.axis);
    facesLayer.append(tile);
    return tile;
  });
  const outlineNodes = new Map();
  let projection = 0;
  let flat = false;
  let mode = 1;
  let selected = new Set(['z-2-1']);
  let frame = 0;
  let revision = 0;

  function paint() {
    const p = projector(projection);
    const projected = displayedFaces.map((face, index) => {
      const drawing = path(face.corners.map(p));
      geometry[index].setAttribute('d', drawing);
      return drawing;
    });
    for (const [id, outline] of outlineNodes) {
      if (selected.has(id)) continue;
      outline.remove();
      outlineNodes.delete(id);
    }
    for (const [index, face] of displayedFaces.entries()) {
      if (!selected.has(face.id)) continue;
      if (!outlineNodes.has(face.id)) {
        const outline = facePath('data-outline', face.id);
        outlineNodes.set(face.id, outline);
        outlines.append(outline);
      }
      outlineNodes.get(face.id).setAttribute('d', projected[index]);
    }
    let cue = true;
    for (const [index, button] of pins.entries()) {
      const x = index % box[0], y = Math.floor(index / box[0]);
      const visible = legal(heights, index, mode);
      if (button.hidden === visible) button.hidden = !visible;
      if (!visible) continue;
      if (button.hasAttribute('data-cue') !== cue) button.toggleAttribute('data-cue', cue);
      cue = false;
      const z = heights[index];
      const position = p(faceMiddle(displayedFaces[index]));
      button.style.left = `${position[0] / W * 100}%`;
      button.style.top = `${position[1] / H * 100}%`;
      const label = `列 ${x + 1}・行 ${y + 1}、高さ ${z}。箱を${mode > 0 ? '一つ積む' : '一つ外す'}`;
      if (button.getAttribute('aria-label') !== label) button.setAttribute('aria-label', label);
      const symbol = mode > 0 ? '+' : '−';
      if (button.firstElementChild.textContent !== symbol) button.firstElementChild.textContent = symbol;
    }
    root.dataset.phase = projection.toFixed(3);
    stage.style.setProperty('--pp-flat', root.dataset.phase);
  }

  function output() {
    const total = String(volume(heights));
    if (volumeOutput.textContent !== total) volumeOutput.textContent = total;
    undoButton.setAttribute('aria-disabled', String(!past.length));
    projectButton.setAttribute('aria-pressed', String(flat));
    const projectLabel = flat ? '立体に戻す' : '平面に映す';
    if (projectButton.textContent !== projectLabel) projectButton.textContent = projectLabel;
    root.dataset.volume = total;
    root.dataset.view = flat ? 'plane' : 'solid';
    root.dataset.selection = [...selected].join(' ');
    root.dataset.revision = String(revision);
  }

  function transition(duration) {
    cancelAnimationFrame(frame);
    const source = displayedFaces;
    const target = surface(heights);
    const current = projection;
    const goal = Number(flat);
    if (settings.motion.matches || duration === 0) {
      frame = 0;
      projection = goal;
      displayedFaces = target;
      paint();
      return;
    }
    paint();
    const start = performance.now();
    const glide = now => {
      const linear = Math.min(1, (now - start) / duration);
      const eased = linear * linear * (3 - 2 * linear);
      projection = mix(current, goal, eased);
      displayedFaces = target.map((face, index) => ({...face, corners: face.corners.map((point, corner) =>
        point.map((value, axis) => mix(source[index].corners[corner][axis], value, eased))) }));
      paint();
      frame = linear === 1 ? 0 : requestAnimationFrame(glide);
    };
    frame = requestAnimationFrame(glide);
  }

  function changePin(pin) {
    const index = Number(pin.dataset.pin);
    const next = edit(heights, index, mode);
    if (next === heights) return;
    past.push(heights);
    selected = new Set(movedFaceIds(heights, index, mode));
    heights = next;
    revision++;
    output();
    if (document.activeElement === pin && !legal(heights, index, mode)) {
      const fallback = pins.find((_, slot) => legal(heights, slot, mode));
      if (fallback) {
        fallback.hidden = false;
        fallback.focus({ preventScroll: true });
      } else q(`[data-mode="${-mode}"]`).focus({ preventScroll: true });
    }
    transition(250);
  }

  root.addEventListener('click', event => {
    const action = event.target.closest('button');
    if (action?.dataset.pin !== undefined) {
      changePin(action);
      return;
    }
    if (action?.hasAttribute('data-project')) {
      flat = !flat;
      output();
      transition(680);
      return;
    }
    if (action?.dataset.mode !== undefined) {
      mode = Number(action.dataset.mode);
      for (const button of root.querySelectorAll('[data-mode]')) button.setAttribute('aria-pressed', String(button === action));
      paint();
      return;
    }
    if (action?.hasAttribute('data-reset')) {
      heights = specimen;
      flat = false;
      mode = 1;
      past.length = 0;
      selected = new Set(['z-2-1']);
      for (const button of root.querySelectorAll('[data-mode]')) button.setAttribute('aria-pressed', String(button.dataset.mode === '1'));
      revision++;
      output();
      transition(0);
      return;
    }
    if (action?.hasAttribute('data-undo') && past.length) {
      heights = past.pop();
      selected.clear();
      revision++;
      output();
      transition(250);
      return;
    }
    const face = event.target.closest('[data-face]');
    if (face) {
      selected = new Set([face.dataset.face]);
      output();
      paint();
    }
  }, { signal });
  root.addEventListener('change', event => {
    if (!event.target.matches('[data-palette]')) return;
    const palette = palettes[event.target.value];
    for (const [role, color] of Object.entries(palette)) root.style.setProperty(`--pp-${role}`, color);
  }, { signal });
  settings.motion.addEventListener('change', () => transition(0), { signal });
  paint();
  output();
  root.dataset.ready = 'true';
  return { destroy() {
    controller.abort();
    cancelAnimationFrame(frame);
    root.replaceChildren();
    delete root.dataset.ready;
  } };
}
