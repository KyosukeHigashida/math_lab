export const SIDE = 8;
export const AREA = SIDE * SIDE;

export function colour(cell, side = SIDE) {
  return (Math.floor(cell / side) + cell % side) % 2;
}

export function createBoard(example = 'corners', side = SIDE) {
  if (![4, SIDE].includes(side)) throw new RangeError('Expected a 4×4 or 8×8 board');
  const cuts = {
    corners: [0, side * side - 1],
    whole: [],
    pocket: side === 4 ? [1, 4, 5, 10] : [1, 8, 18, 36],
  };
  return { side, holes: new Set(cuts[example] ?? cuts.corners), pieces: [] };
}

export function createStudyBoard(example, side) {
  const board = createBoard(example, side);
  if (side !== 4 || example === 'pocket') return board;
  return place(place(board, 2, 3), 8, 12);
}

function checkedCell(cell, side) {
  return Number.isInteger(cell) && cell >= 0 && cell < side * side;
}

export function adjacent(a, b, side = SIDE) {
  return checkedCell(a, side) && checkedCell(b, side) &&
    Math.abs(a % side - b % side) + Math.abs(Math.floor(a / side) - Math.floor(b / side)) === 1;
}

export function isIsolated(board, cell) {
  const side = board.side;
  return checkedCell(cell, side) && !board.holes.has(cell)
    && ![cell - side, cell + side, cell - 1, cell + 1].some(neighbour =>
      adjacent(cell, neighbour, side) && !board.holes.has(neighbour));
}

export function pieceAt(board, cell) {
  return board.pieces.find(piece => piece.includes(cell));
}

export function place(board, a, b) {
  if (!adjacent(a, b, board.side) || [a, b].some(cell => board.holes.has(cell) || pieceAt(board, cell))) return null;
  return { ...board, pieces: [...board.pieces, [a, b]] };
}

export function rotate(board, pivot, target) {
  const piece = pieceAt(board, pivot);
  if (!piece || !adjacent(pivot, target, board.side) || board.holes.has(target) || pieceAt(board, target)) return null;
  const oldEnd = piece[0] === pivot ? piece[1] : piece[0];
  const sameAxis = (Math.abs(pivot - oldEnd) === 1) === (Math.abs(pivot - target) === 1);
  if (sameAxis) return null;
  return { ...board, pieces: board.pieces.map(current => current === piece ? [pivot, target] : current) };
}

export function remove(board, cell) {
  const piece = pieceAt(board, cell);
  return piece ? { ...board, pieces: board.pieces.filter(current => current !== piece) } : null;
}

export function cut(board, cell) {
  if (!checkedCell(cell, board.side) || pieceAt(board, cell)) return null;
  const holes = new Set(board.holes);
  if (holes.has(cell)) holes.delete(cell);
  else holes.add(cell);
  return { ...board, holes };
}

export function remaining(board) {
  const counts = [0, 0];
  const covered = new Set(board.pieces.flat());
  for (let cell = 0; cell < board.side * board.side; cell++) {
    if (!board.holes.has(cell) && !covered.has(cell)) counts[colour(cell, board.side)]++;
  }
  return counts;
}

// No two open cells share an edge, so another domino cannot be placed.
export function isStuck(board) {
  const { side } = board;
  const covered = new Set(board.pieces.flat());
  const open = cell => !board.holes.has(cell) && !covered.has(cell);
  for (let cell = 0; cell < side * side; cell++) {
    if (!open(cell)) continue;
    if (cell % side < side - 1 && open(cell + 1)) return false;
    if (cell + side < side * side && open(cell + side)) return false;
  }
  return true;
}
