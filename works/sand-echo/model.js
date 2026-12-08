// A 3x3 square grid, four outgoing directions per vertex; missing neighbors are sinks.
export const SIZE = 3;
export const initial = () => [3, 3, 3, 3, 8, 3, 3, 3, 3];
export const unstable = (board) => board.flatMap((v, i) => v >= 4 ? [i] : []);
export function neighbors(i) {
  const r = Math.floor(i / SIZE), c = i % SIZE;
  return [[r-1,c],[r+1,c],[r,c-1],[r,c+1]].filter(([y,x]) => y>=0 && y<SIZE && x>=0 && x<SIZE).map(([y,x]) => y*SIZE+x);
}
export function topple(board, i) {
  if (!Number.isInteger(i) || i < 0 || i >= 9 || board[i] < 4) throw new Error('Choose an unstable cell');
  const next = [...board], adjacent = neighbors(i);
  next[i] -= 4;
  for (const j of adjacent) next[j]++;
  return { board: next, lost: 4 - adjacent.length };
}
export function stabilize(board, reverse = false) {
  let current = [...board], lost = 0;
  const counts = Array(9).fill(0), history = [];
  for (;;) {
    const choices = unstable(current);
    if (!choices.length) return { board: current, lost, counts, history };
    const i = reverse ? choices.at(-1) : choices[0];
    const result = topple(current, i);
    current = result.board; lost += result.lost; counts[i]++; history.push(i);
  }
}

// A snapshot wave is a valid firing order: firing one unstable cell can
// only add grains to other unstable cells in the snapshot.
export function firingWave(board, side) {
  const next = board.slice();
  const fired = unstable(board);
  let lost = 0;
  for (const index of fired) {
    const row = Math.floor(index / side);
    const column = index % side;
    next[index] -= 4;
    if (row > 0) next[index - side]++;
    else lost++;
    if (row < side - 1) next[index + side]++;
    else lost++;
    if (column > 0) next[index - 1]++;
    else lost++;
    if (column < side - 1) next[index + 1]++;
    else lost++;
  }
  return { board: next, fired, lost };
}

const gridNeighbors = (cell, side) => {
  const row = Math.floor(cell / side), column = cell % side;
  return [
    ...(row > 0 ? [cell - side] : []),
    ...(column > 0 ? [cell - 1] : []),
    ...(column < side - 1 ? [cell + 1] : []),
    ...(row < side - 1 ? [cell + side] : []),
  ];
};

export function fireOne(board, side, reverse = false) {
  const fired = reverse ? board.findLastIndex(value => value >= 4) : board.findIndex(value => value >= 4);
  if (fired < 0) return { board, fired, lost: 0 };
  const next = board.slice();
  const neighbors = gridNeighbors(fired, side);
  next[fired] -= 4;
  for (const cell of neighbors) next[cell]++;
  return { board: next, fired, lost: 4 - neighbors.length };
}

export function stabilizeGrid(input, side, reverse = false) {
  const counts = input.map(() => 0);
  let board = input, lost = 0;
  for (;;) {
    const step = fireOne(board, side, reverse);
    if (step.fired < 0) return { board, counts, lost };
    board = step.board;
    counts[step.fired]++;
    lost += step.lost;
  }
}

export function burningAddition(side) {
  return Array.from({ length: side * side }, (_, cell) => 4 - gridNeighbors(cell, side).length);
}

export function composeSand(a, b, side) {
  return stabilizeGrid(a.map((value, index) => value + b[index]), side).board;
}

export function burningTest(board, side) {
  // The sink is removed first. Add one grain along each incident edge,
  // then check whether legal waves fire each nonsink vertex exactly once.
  if (board.some(value => value >= 4 || value < 0)) return { recurrent: false, layers: [], board };
  const grainsFromSink = burningAddition(side);
  let current = board.map((value, index) => value + grainsFromSink[index]);
  const layers = [], counts = board.map(() => 0);
  for (;;) {
    const wave = firingWave(current, side);
    if (!wave.fired.length) break;
    current = wave.board;
    layers.push(wave.fired);
    for (const cell of wave.fired) counts[cell]++;
  }
  return { recurrent: counts.every(count => count === 1), layers, board: current };
}

export function sandIdentity(side) {
  // For this finite undirected sink grid, E = stabilize(2M - stabilize(2M))
  // with M the maximal stable configuration.
  const doubledMaximum = Array(side * side).fill(6);
  const reduced = stabilizeGrid(doubledMaximum, side).board;
  return stabilizeGrid(reduced.map(value => 6 - value), side).board;
}

// A FIFO work list with batched firings. A cell with h grains can legally
// fire floor(h / 4) times before considering a different cell.
export function stabilizeBatched(input, side) {
  const size = side * side;
  const board = Float64Array.from(input);
  const counts = new Float64Array(size);
  const queued = new Uint8Array(size);
  const queue = new Int32Array(size + 1);
  let next = 0, end = 0;
  let lost = 0;
  function visit(cell) {
    if (board[cell] < 4 || queued[cell]) return;
    queued[cell] = 1;
    queue[end] = cell;
    if (++end === queue.length) end = 0;
  }
  for (let index = 0; index < size; index++) visit(index);
  while (next !== end) {
    const index = queue[next];
    if (++next === queue.length) next = 0;
    queued[index] = 0;
    const rounds = Math.floor(board[index] / 4);
    board[index] -= 4 * rounds;
    counts[index] += rounds;
    const column = index % side;
    if (index >= side) { board[index - side] += rounds; visit(index - side); } else lost += rounds;
    if (index < size - side) { board[index + side] += rounds; visit(index + side); } else lost += rounds;
    if (column > 0) { board[index - 1] += rounds; visit(index - 1); } else lost += rounds;
    if (column < side - 1) { board[index + 1] += rounds; visit(index + 1); } else lost += rounds;
  }
  return { board, counts, lost };
}

export function orbitIndex(x, y) {
  const a = Math.max(Math.abs(x), Math.abs(y));
  return a * (a + 1) / 2 + Math.min(Math.abs(x), Math.abs(y));
}

// Generate the identity on an odd, wired square by exact octant firings.
// All vertices in an orbit have the same height. Fire each such vertex once
// in a round, and sum the neighbor contributions to one representative.
// These are legal firings even when two vertices of the orbit are adjacent.
export function symmetricIdentity(side) {
  if (side < 1 || side % 2 === 0) throw new RangeError('An odd positive side is required');
  const radius = (side - 1) / 2;
  const length = orbitIndex(radius, radius) + 1;
  const incoming = [];
  const outside = -1;
  for (let x = 0; x <= radius; x++) for (let y = 0; y <= x; y++) {
    incoming.push([[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]].map(([a, b]) =>
      Math.abs(a) > radius || Math.abs(b) > radius ? outside : orbitIndex(a, b)));
  }
  // The incoming multiplicities are not symmetric on the quotient.
  const outgoing = Array.from({ length }, () => []);
  incoming.forEach((neighbors, target) => {
    const factors = new Map();
    for (const source of neighbors) if (source !== outside) factors.set(source, (factors.get(source) || 0) + 1);
    for (const [source, multiplier] of factors) outgoing[source].push([target, multiplier]);
  });
  function settle(board) {
    const queue = new Int32Array(length + 1);
    const queued = new Uint8Array(length);
    let first = 0, last = 0;
    function visit(cell) {
      if (board[cell] < 4 || queued[cell]) return;
      queued[cell] = 1;
      queue[last] = cell;
      if (++last === queue.length) last = 0;
    }
    for (let cell = 0; cell < length; cell++) visit(cell);
    while (first !== last) {
      const source = queue[first];
      if (++first === queue.length) first = 0;
      queued[source] = 0;
      const rounds = Math.floor(board[source] / 4);
      board[source] -= 4 * rounds;
      for (const [target, multiplier] of outgoing[source]) {
        board[target] += multiplier * rounds;
        visit(target);
      }
    }
    return board;
  }
  const doubled = settle(new Int32Array(length).fill(6));
  return settle(doubled.map(value => 6 - value));
}

export function expandOctant(octant, side) {
  const radius = Math.floor(side / 2);
  return Float64Array.from({ length: side * side }, (_, index) =>
    octant[orbitIndex(index % side - radius, Math.floor(index / side) - radius)]);
}

// Snapshot-wave update in place. The caller supplies the complete active
// set, and receives the next one by inspecting only changed cells.
export function advanceSparseWave(board, side, active, counts) {
  let lost = 0;
  const changed = new Set(active);
  for (const cell of active) {
    const neighbors = gridNeighbors(cell, side);
    board[cell] -= 4;
    counts[cell]++;
    lost += 4 - neighbors.length;
    for (const neighbor of neighbors) {
      board[neighbor]++;
      changed.add(neighbor);
    }
  }
  return { next: new Set([...changed].filter(cell => board[cell] >= 4)), lost };
}
