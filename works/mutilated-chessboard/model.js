export const SIDE = 8;
export const AREA = SIDE * SIDE;

export function colour(cell) {
  return (Math.floor(cell / SIDE) + cell % SIDE) % 2;
}

export function createBoard(example = 'corners') {
  const cuts = {
    corners: [0, 63],
    whole: [],
    pocket: [1, 8, 18, 36],
  };
  return { holes: new Set(cuts[example] ?? cuts.corners), pieces: [] };
}

function checkedCell(cell) {
  return Number.isInteger(cell) && cell >= 0 && cell < AREA;
}

export function adjacent(a, b) {
  return checkedCell(a) && checkedCell(b) &&
    Math.abs(a % SIDE - b % SIDE) + Math.abs(Math.floor(a / SIDE) - Math.floor(b / SIDE)) === 1;
}

export function pieceAt(board, cell) {
  return board.pieces.find(piece => piece.includes(cell));
}

export function place(board, a, b) {
  if (!adjacent(a, b) || [a, b].some(cell => board.holes.has(cell) || pieceAt(board, cell))) return null;
  return { ...board, pieces: [...board.pieces, [a, b]] };
}

export function rotate(board, pivot, target) {
  const piece = pieceAt(board, pivot);
  if (!piece || !adjacent(pivot, target) || board.holes.has(target) || pieceAt(board, target)) return null;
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
  if (!checkedCell(cell) || pieceAt(board, cell)) return null;
  const holes = new Set(board.holes);
  if (holes.has(cell)) holes.delete(cell);
  else holes.add(cell);
  return { ...board, holes };
}

export function remaining(board) {
  const counts = [0, 0];
  const covered = new Set(board.pieces.flat());
  for (let cell = 0; cell < AREA; cell++) {
    if (!board.holes.has(cell) && !covered.has(cell)) counts[colour(cell)]++;
  }
  return counts;
}
