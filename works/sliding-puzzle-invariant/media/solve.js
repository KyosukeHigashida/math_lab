import { neighbors, slide, standardGoal, stateId, widthOf, world } from '../model.js';

export function distances(width) {
  const goal = standardGoal(width);
  const root = stateId(goal);
  const nextSource = new Map([[root, -1]]);
  let frontier = [goal];
  const layers = [];
  while (frontier.length) {
    layers.push(frontier.length);
    const nextLayer = [];
    for (const board of frontier) {
      const blank = board.indexOf(0);
      for (const source of neighbors(blank, width)) {
        const next = slide(board, source), id = stateId(next);
        if (nextSource.has(id)) continue;
        nextSource.set(id, blank);
        nextLayer.push(next);
      }
    }
    frontier = nextLayer;
  }
  return { nextSource, layers };
}

function follow(board, table) {
  const path = [];
  for (let source = table.get(stateId(board)); source >= 0; source = table.get(stateId(board))) {
    path.push(source);
    board = slide(board, source);
  }
  return path;
}

// Quotient search: other free tiles are indistinguishable. Every transition
// of this graph lifts to the same real blank move, whatever those tiles are.
export function placement(width, locked, blank, tiles, targets) {
  const side = width ** 2;
  const single = tiles.length === 1;
  const encode = (z, a, b) => single ? z * side + a : (z * side + a) * side + b;
  const start = encode(blank, tiles[0], tiles[1]);
  const queue = [start], from = new Map([[start, null]]);
  for (let head = 0; head < queue.length; head++) {
    const key = queue[head];
    const b = single ? -1 : key % side;
    const rest = single ? key : Math.floor(key / side);
    const a = rest % side, z = Math.floor(rest / side);
    if (a === targets[0] && (single || b === targets[1])) {
      const path = [];
      for (let step = from.get(key); step; step = from.get(step.key)) path.push(step.source);
      return path.reverse();
    }
    for (const source of neighbors(z, width)) {
      if (locked.has(source)) continue;
      const next = encode(source, a === source ? z : a, b === source ? z : b);
      if (from.has(next)) continue;
      from.set(next, { key, source });
      queue.push(next);
    }
  }
  throw new Error('Target positions are disconnected');
}

export function lockSteps(width) {
  const steps = [];
  for (let k = 0; k < width - 2; k++) {
    for (let j = k; j < width - 2; j++) steps.push([k * width + j]);
    steps.push([k * width + width - 2, k * width + width - 1]);
    for (let i = k + 1; i < width - 2; i++) steps.push([i * width + k]);
    steps.push([(width - 2) * width + k, (width - 1) * width + k]);
  }
  return steps;
}

export function solve(start) {
  if (world(start) !== 'A') return null;
  const width = widthOf(start);
  if (width <= 3) return follow(start, distances(width).nextSource);
  let board = start;
  const locked = new Set(), result = [];
  const apply = source => {
    result.push(source);
    board = slide(board, source);
  };
  for (const positions of lockSteps(width)) {
    const tiles = positions.map(cell => board.indexOf(cell + 1));
    placement(width, locked, board.indexOf(0), tiles, positions).forEach(apply);
    positions.forEach(cell => locked.add(cell));
  }
  const last = Array.from({ length: width ** 2 }, (_, i) => i).filter(cell => !locked.has(cell));
  const target = last.map(cell => standardGoal(width)[cell]);
  const small = last.map(cell => board[cell] ? target.indexOf(board[cell]) + 1 : 0);
  follow(small, distances(2).nextSource).forEach(source => apply(last[source]));
  if (stateId(board) !== stateId(standardGoal(width))) throw new Error('Unexpected final component');
  return result;
}
