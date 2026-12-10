import { cubeAt, particles, size } from '../model.js';

const solidAxes = [[-1, .56], [1, .56], [0, -1.04]];
const unitFaces = [
  [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]],
  [[0, 1, 0], [1, 1, 0], [1, 1, 1], [0, 1, 1]],
  [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]],
];
const directions = ['west', 'east', 'top'];

export const layout = narrow => narrow
  ? { width: 336, height: 400, origin: [169, 101], unit: 25, chart: [113, 239], tile: 35 }
  : { width: 720, height: 276, origin: [203, 120], unit: 33, chart: [476, 74], tile: 40 };

const coords = points => points.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' ');
const inSolid = (heights, [i, j, z]) => i < size && j < size && z < heights[i * size + j];
const add = (a, b) => a.map((value, index) => value + b[index]);
const forRows = callback => Array.from({ length: size }, (_, row) => callback(row));

function projection({ origin, unit }, point) {
  return origin.map((middle, axis) => middle + unit *
    point.reduce((sum, length, dimension) => sum + length * solidAxes[dimension][axis], 0));
}

function face(cube, axis, geometry) {
  return unitFaces[axis].map(corner => projection(geometry, add(cube, corner)));
}

export function square(geometry, row, column) {
  const h = geometry.tile;
  const x = geometry.chart[0] + column * h;
  const y = geometry.chart[1] + row * h;
  return [[x, y], [x + h, y], [x + h, y + h], [x, y + h]];
}

function slicePlate(time, geometry) {
  const polygon = forRows(row => cubeAt(time, row, 0))
    .filter(([i, j]) => i < size && j < size)
    .map(cube => coords(unitFaces[2].map(offset => projection(geometry, add(cube, offset.with(2, -.025))))));
  return polygon.map(points => `<polygon class="schur-footprint" points="${points}"/>`).join('');
}

export function drawSolid(state, time, geometry) {
  const cubes = [];
  for (let i = 0; i < size; i++) {
    for (let j = 0; j < size; j++) {
      for (let z = 0; z < state.heights[i * size + j]; z++) cubes.push([i, j, z]);
    }
  }
  cubes.sort((a, b) => a.reduce((sum, value, axis) => sum + value - b[axis], 0));
  const order = cube => cube[1] - cube[0] === time;
  const surfaces = (selectedOnly) => cubes.flatMap(cube => {
    if (selectedOnly && !order(cube)) return [];
    return directions.flatMap((direction, axis) => {
      const neighbour = cube.with(axis, cube[axis] + 1);
      if (inSolid(state.heights, neighbour) && (!selectedOnly || order(neighbour))) return [];
      const attribute = selectedOnly ? `data-cube="${Math.min(cube[0], cube[1])},${cube[2]}"` : '';
      return `<polygon class="schur-solid-face schur-${direction}" ${attribute} points="${coords(face(cube, axis, geometry))}"/>`;
    });
  }).join('');
  const floor = [[0, 0, 0], [3, 0, 0], [3, 3, 0], [0, 3, 0]].map(cube => projection(geometry, cube));
  const [x, y] = projection(geometry, [1.5, 1.5, 0]);
  return `<polygon class="schur-floor" points="${coords(floor)}"/>${slicePlate(time, geometry)}
  <g class="schur-solid-context">${surfaces(false)}</g>
  <g class="schur-solid-slice">${surfaces(true)}</g>
  <text x="${x}" y="${y + geometry.unit * 2.12}" class="schur-caption" text-anchor="middle">箱の山</text>`;
}

export function drawPartition(geometry, oldShape, shape, selected) {
  const cells = forRows(row => forRows(column => {
    const before = oldShape[row] > column;
    const after = shape[row] > column;
    const [x, y] = square(geometry, row, column)[0];
    const h = geometry.tile;
    const key = [row, column].join(',');
    const valid = after ? `data-cell="${key}" role="button" tabindex="0" aria-label="${row + 1} 行 ${column + 1} 列の箱"` : '';
    const style = before && after ? 'same' : before ? 'exit' : after ? 'enter' : 'unused';
    return `<g class="schur-part-cell schur-${style}" ${valid}>
      <rect class="schur-cell-back" x="${x + 1}" y="${y + 1}" width="${h - 2}" height="${h - 2}" rx="1"/>
      <rect class="schur-cell-ink" data-selected="${key === selected}" x="${x + 2}" y="${y + 2}" width="${h - 4}" height="${h - 4}" rx="1"/>
    </g>`;
  }).join('')).join('');
  const [x, y] = geometry.chart;
  const width = geometry.tile * size;
  const trackY = y + width + 28;
  return `<text x="${x + width / 2}" y="${y - 13}" text-anchor="middle" class="schur-caption">選んだ断面</text>
  ${cells}
  <line class="schur-particle-line" x1="${x}" y1="${trackY}" x2="${x + width}" y2="${trackY}"/>
  ${Array.from({length: 6}, (_, i) => `<line class="schur-particle-tick" x1="${x + (i + .5) * width / 6}" x2="${x + (i + .5) * width / 6}" y1="${trackY - 4}" y2="${trackY + 4}"/>`).join('')}
  ${forRows(row => `<circle data-particle="${row}" cy="${trackY}" r="4.5"/>`).join('')}
  <text x="${x + width / 2}" y="${trackY + 21}" text-anchor="middle" class="schur-caption">粒子の位置</text>`;
}

export function moveParticles(nodes, geometry, before, after, phase) {
  const oldSites = particles(before);
  const newSites = particles(after);
  const unit = geometry.tile / 2;
  for (const [row, node] of nodes.entries()) {
    const site = oldSites[row] + (newSites[row] - oldSites[row]) * phase;
    node.setAttribute('cx', geometry.chart[0] + (site + 3.5) * unit);
  }
}

export function trace(geometry, time, row, column, phase) {
  const source = face(cubeAt(time, row, column), 2, geometry);
  const [topLeft, topRight, bottomRight, bottomLeft] = square(geometry, row, column);
  const target = [topLeft, bottomLeft, bottomRight, topRight];
  return coords(source.map((corner, vertex) => corner.map((value, axis) =>
    value + (target[vertex][axis] - value) * phase)));
}

export function miniature(shape) {
  return forRows(row => forRows(column => shape[row] > column
    ? `<rect x="${column * 5}" y="${row * 5}" width="4.5" height="4.5"/>` : '').join('')).join('');
}
