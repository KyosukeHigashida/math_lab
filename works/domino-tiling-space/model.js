export const sizes = [[2, 4], [3, 4], [4, 4]];

function inside(cell, rows, columns) {
  return Number.isInteger(cell) && cell >= 0 && cell < rows * columns;
}

export function adjacent(a, b, rows, columns) {
  return inside(a, rows, columns) && inside(b, rows, columns) &&
    Math.abs(Math.floor(a / columns) - Math.floor(b / columns)) + Math.abs(a % columns - b % columns) === 1;
}

export const tileAt = (tiles, cell) => tiles.find(pair => pair.includes(cell));
const sortedPair = (a, b) => a < b ? [a, b] : [b, a];

export function place(tiles, a, b, rows, columns) {
  if (!adjacent(a, b, rows, columns) || tileAt(tiles, a) || tileAt(tiles, b)) return null;
  return [...tiles, sortedPair(a, b)];
}

export function key(tiles) {
  return tiles.map(pair => sortedPair(...pair).join('-')).sort().join('/');
}

export function flip(tiles, corner, rows, columns) {
  if (!inside(corner, rows, columns) || corner % columns === columns - 1 || corner >= (rows - 1) * columns) return null;
  const right = corner + 1, below = corner + columns, far = below + 1;
  const first = tileAt(tiles, corner);
  if (!first) return null;
  const across = first.includes(right), down = first.includes(below);
  if (!across && !down) return null;
  const other = tileAt(tiles, far);
  if (!other?.includes(across ? below : right)) return null;
  return [
    ...tiles.filter(piece => piece !== first && piece !== other),
    ...(across ? [[corner, below], [right, far]] : [[corner, right], [below, far]]),
  ];
}

function forwardNeighbors(cell, rows, columns) {
  const result = [];
  if (cell < (rows - 1) * columns) result.push(cell + columns);
  if (cell % columns < columns - 1) result.push(cell + 1);
  return result;
}

export function enumerate(rows, columns) {
  const current = [], tilings = [];
  const used = Array(rows * columns).fill(false);
  // The first empty square must partner rightward or downward because
  // an upward/leftward neighbor occurs earlier in row-major order.
  function visit() {
    const a = used.indexOf(false);
    if (a === -1) {
      tilings.push(current.slice());
      return;
    }
    for (const b of forwardNeighbors(a, rows, columns)) {
      if (used[b]) continue;
      used[a] = used[b] = true;
      current.push([a, b]);
      visit();
      current.pop();
      used[a] = used[b] = false;
    }
  }
  visit();
  return tilings;
}

export function edges(rows, columns) {
  const result = [];
  for (let a = 0; a < rows * columns; a++) {
    for (const b of forwardNeighbors(a, rows, columns)) result.push([a, b]);
  }
  return result;
}
