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
