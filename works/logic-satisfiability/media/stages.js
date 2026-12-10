import {
  adjectives, cells, decodeWorld, hasLink, positionNames, positionSlots,
  sourceNames, targetNames,
} from '../model.js';

const shape = (index, type, labels, attrs = '') => `<button type="button" class="sw-piece" data-piece="${index}" data-shape="${type}"
    ${attrs} aria-label="${labels}"><i aria-hidden="true"></i><span aria-hidden="true">${cells[index]}</span></button>`;

const positions = ['circle', 'triangle', 'square', 'diamond'];
const anchors = [[25, 25], [75, 25], [25, 75], [75, 75]];
const x = [17, 50, 83];
const networkEdges = () => x.map((from, i) => x.map((to, j) => {
  const control = (from + to) / 2;
  return `<path data-edge="${3 * i + j}" d="M ${from} 0 C ${control} 36, ${control} 64, ${to} 100"
    vector-effect="non-scaling-stroke"/>`;
}).join('')).join('');

function atlasTiles(size) {
  const total = 3 ** size;
  const columns = size === 6 ? 27 : 9, rows = total / columns;
  let tiles = '';
  for (let id = 0; id < total; id++) {
    const board = decodeWorld(id, size);
    // The left half of a six-color world is the horizontal coordinate;
    // its right half is the vertical coordinate. Read each as ternary.
    const column = board.slice(0, 3).reduce((value, color) => 3 * value + color, 0);
    const row = board.slice(3).reduce((value, color) => 3 * value + color, 0);
    if (size === 3) {
      // The first color is the row; the other two select the column.
      const col = column % columns, row = Math.floor(column / columns);
      tiles += tile(id, col, row, board);
    } else tiles += tile(id, column, row, [board[0], board[3]]);
  }
  return { tiles, columns, rows };
}

function tile(id, column, row, colors) {
  const pigments = colors.length === 3 ? colors.map((color, i) =>
    `<rect data-pigment="${color}" x="${1.2 + i * 2.55}" y="1.25" width="2.5" height="7.5"/>`).join('')
    : `<path data-pigment="${colors[0]}" d="M1 1H9L1 9Z"/><path data-pigment="${colors[1]}" d="M9 1V9H1Z"/>`;
  return `<g data-world="${id}" data-coordinate="${column},${row}" data-active="true" transform="translate(${column * 10},${row * 10})">
    <rect class="sw-world-hit" width="10" height="10"/>
    <rect class="sw-world-outline" x="1" y="1" width="8" height="8"/>
    <g class="sw-world-colors">${pigments}</g>
    <rect class="sw-world-focus" x=".45" y=".45" width="9.1" height="9.1"/>
  </g>`;
}

const swatches = board => board.map((color, i) =>
  `<i data-pigment="${color}" data-shape="${i < 3 ? 'circle' : 'square'}" aria-hidden="true"></i>`).join('');

export function createStage(host, puzzle, orders) {
  const { scene, kind } = puzzle;
  if (scene === 'color') {
    host.innerHTML = `<div class="sw-colorway" aria-label="色を置く場所">
      <div class="sw-column-marks" aria-hidden="true"><i></i><i></i><i></i></div>
      <svg class="sw-binding-trace" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"></svg>
      ${cells.map((id, i) => shape(i, i < 3 ? 'circle' : 'square', id, `data-cell="${i}"`)).join('')}
    </div>`;
  } else if (scene === 'position') {
    host.innerHTML = `<div class="sw-position" aria-label="四つの場所に図形を置く">
      ${positionSlots.map((label, slot) => `<i class="sw-slot" data-slot="${slot}" aria-label="${label}"></i>`).join('')}
      ${positionNames.map((name, i) => shape(i, positions[i], name, `data-token="${i}" data-pigment="${[0, 1, 2, 3][i]}"`)).join('')}
    </div>`;
  } else if (scene === 'connection') {
    host.innerHTML = `<div class="sw-network" aria-label="上の円と下の四角を結ぶ">
      <svg class="sw-edges" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${networkEdges()}</svg>
      <div class="sw-network-row">${sourceNames.map((name, i) => shape(i, 'circle', name, `data-source="${i}"`)).join('')}</div>
      <div class="sw-network-row">${targetNames.map((name, i) => shape(i + 3, 'square', name, `data-destination="${i}"`)).join('')}</div>
    </div>`;
  } else {
    const size = kind === 'sieve' ? 3 : 6;
    const { tiles, columns, rows } = atlasTiles(size);
    host.innerHTML = `<div class="sw-atlas" data-atlas-size="${size}">
      <div class="sw-atlas-head"><span>残る配色</span><output data-remaining></output><span>通り</span></div>
      ${size === 6 ? '<div class="sw-axis"><span>四角の配色 ↓</span><span>円の配色 →</span></div>'
        : '<div class="sw-axis"><span>各マスは左から a・b・c</span></div>'}
      <svg data-atlas viewBox="0 0 ${10 * columns} ${10 * rows}" tabindex="0" role="group" aria-label="配色の地図。マスを押すか、矢印キーで全体の配色を見比べる"
        aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown"><g aria-hidden="true">${tiles}</g></svg>
      <div class="sw-atlas-samples">
        ${orders ? `<div class="sw-sample"><span>残したい見本</span><div class="sw-sample-shapes" aria-label="${orders.map(value => adjectives[value]).join('、')}">${swatches(orders)}</div></div>` : ''}
        <div class="sw-sample"><span data-sample-number>調べる配色</span><div class="sw-sample-shapes" data-sample></div></div>
      </div>
      <output data-sample-readable class="sw-sample-readable" aria-live="polite"></output>
    </div>`;
  }

  const select = selector => host.querySelector(selector);
  const pieces = [...host.querySelectorAll('[data-piece]')];
  const tiles = [...host.querySelectorAll('[data-world]')];
  const edges = [...host.querySelectorAll('[data-edge]')];
  const tileByCoordinate = new Map(tiles.map(el => [el.dataset.coordinate, el]));
  let lastCandidates, lastSample;
  const board = select('.sw-position');
  const bindingTrace = select('.sw-binding-trace');

  function paint({ state, sampleId, candidates, last, evidence, picked, source, trace }) {
    if (scene === 'atlas') {
      if (lastCandidates !== candidates) {
        select('[data-remaining]').value = candidates.length;
        const remaining = new Set(candidates);
        for (const tile of tiles) tile.dataset.active = String(remaining.has(Number(tile.dataset.world)));
        lastCandidates = candidates;
      }
      if (lastSample !== sampleId) {
        if (lastSample !== undefined) delete tiles[lastSample].dataset.cursor;
        tiles[sampleId].dataset.cursor = 'true';
        select('[data-sample]').innerHTML = swatches(state);
        select('[data-sample]').setAttribute('aria-label', state.map(value => adjectives[value]).join('、'));
        select('[data-sample-number]').textContent = `配色 ${sampleId + 1}`;
        const colorNames = board => board.map(value => adjectives[value].slice(0, -1)).join('・');
        select('[data-sample-readable]').value = state.length === 6
          ? `円 ${colorNames(state.slice(0, 3))}　四角 ${colorNames(state.slice(3))}` : colorNames(state);
        lastSample = sampleId;
      }
      for (const [id, node] of [...select('[data-sample]').children].entries()) {
        node.dataset.mark = String(evidence?.marks.includes(id) ?? false);
      }
      return;
    }
    for (const [id, node] of pieces.entries()) {
      node.dataset.last = String(last === id);
      node.dataset.evidence = evidence?.marks.includes(id) ? evidence.value === false ? 'against' : 'for' : '';
      if (scene === 'color') {
        node.dataset.pigment = state[id];
        node.setAttribute('aria-label', `${cells[id]}、${adjectives[state[id]]}${id < 3 ? '円' : '四角'}`);
      } else if (scene === 'position') {
        const slot = state.indexOf(id);
        node.style.setProperty('--at-x', `${anchors[slot][0]}%`);
        node.style.setProperty('--at-y', `${anchors[slot][1]}%`);
        node.setAttribute('aria-label', `${positionNames[id]}、${positionSlots[slot]}`);
        node.setAttribute('aria-pressed', String(picked === id));
      } else if (id < 3) {
        node.setAttribute('aria-pressed', String(source === id));
      } else {
        node.dataset.linked = String(source !== null && hasLink(state, source, id - 3));
        node.setAttribute('aria-label', source === null ? targetNames[id - 3]
          : `${targetNames[id - 3]}、${sourceNames[source]}と${hasLink(state, source, id - 3) ? 'つながっている' : 'つなぐ'}`);
      }
    }
    if (bindingTrace) {
      const link = ([from, to]) => {
        const x = id => 15 + 35 * (id % 3), y = id => id < 3 ? 24 : 74;
        return `<line x1="${x(from)}" x2="${x(to)}" y1="${y(from)}" y2="${y(to)}" vector-effect="non-scaling-stroke"/>`;
      };
      const links = trace.map(link).join('');
      if (bindingTrace.innerHTML !== links) bindingTrace.innerHTML = links;
    }
    for (const [index, edge] of edges.entries()) {
      edge.dataset.connected = String(hasLink(state, Math.floor(index / 3), index % 3));
      edge.dataset.sourceActive = String(Math.floor(index / 3) === source);
    }
  }

  function shiftSample(id, dx, dy) {
    const [x, y] = tiles[id].dataset.coordinate.split(',').map(Number);
    return Number(tileByCoordinate.get(`${x + dx},${y + dy}`)?.dataset.world ?? id);
  }

  function slotAt(clientX, clientY) {
    const rect = board.getBoundingClientRect();
    if (clientX < rect.left || clientX >= rect.right || clientY < rect.top || clientY >= rect.bottom) return null;
    return (clientX - rect.left >= rect.width / 2 ? 1 : 0) +
      (clientY - rect.top >= rect.height / 2 ? 2 : 0);
  }

  function ghost(slot) {
    for (const marker of host.querySelectorAll('[data-slot]')) marker.dataset.drop = String(Number(marker.dataset.slot) === slot);
  }

  return { paint, shiftSample, slotAt, ghost };
}
