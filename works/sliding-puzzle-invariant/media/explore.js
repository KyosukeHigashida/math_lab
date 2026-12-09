import { exchange, neighbors, slide, standardGoal, stateId, widthOf } from '../model.js';

export function edgeId(a, b) {
  return a < b ? a + ':' + b : b + ':' + a;
}

export function adjacent(board) {
  return neighbors(board.indexOf(0), widthOf(board)).map(source => ({ source, board: slide(board, source) }));
}

export function localGraph(board, radius = 2) {
  const id = stateId(board);
  const nodes = new Map([[id, { id, board, distance: 0 }]]);
  for (const node of nodes.values()) {
    if (node.distance >= radius) continue;
    for (const next of adjacent(node.board)) {
      const key = stateId(next.board);
      if (!nodes.has(key)) nodes.set(key, { ...next, id: key, distance: node.distance + 1, parent: node.id });
    }
  }
  const edges = new Map();
  for (const node of nodes.values()) for (const next of adjacent(node.board)) {
    const key = stateId(next.board);
    if (nodes.has(key)) edges.set(edgeId(node.id, key), [node.id, key]);
  }
  return { nodes, edges };
}

export function twoCycles() {
  const goal = standardGoal(2);
  return [goal, exchange(goal, 2, 3)].map(start => {
    const cycle = [];
    let board = start, previous = -1;
    do {
      cycle.push(board);
      const source = neighbors(board.indexOf(0), 2).find(cell => cell !== previous);
      previous = board.indexOf(0);
      board = slide(board, source);
    } while (stateId(board) !== stateId(start));
    const nodes = new Map(cycle.map(board => [stateId(board), { board, id: stateId(board) }]));
    const keys = [...nodes.keys()];
    const edges = new Map(keys.map((key, i) => {
      const next = keys[(i + 1) % keys.length];
      return [edgeId(key, next), [key, next]];
    }));
    return { nodes, edges };
  });
}

export function walkSource(board, previous, random = Math.random) {
  const legal = neighbors(board.indexOf(0), widthOf(board)).filter(cell => cell !== previous);
  return legal[Math.floor(random() * legal.length)];
}
