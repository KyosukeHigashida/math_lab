const width = 3;
export const goal = Object.freeze([1, 2, 3, 4, 5, 6, 7, 8, 0]);
export const examples = Object.freeze([
  Object.freeze([1, 2, 3, 4, 0, 6, 7, 5, 8]),
  Object.freeze([1, 2, 3, 4, 0, 6, 8, 5, 7]),
]);

export function neighbors(blank) {
  const result = [];
  if (blank >= width) result.push(blank - width);
  if (blank % width > 0) result.push(blank - 1);
  if (blank % width < width - 1) result.push(blank + 1);
  if (blank < width * (width - 1)) result.push(blank + width);
  return result;
}

export function slide(board, source) {
  const blank = board.indexOf(0);
  if (!neighbors(blank).includes(source)) return null;
  const next = [...board];
  [next[source], next[blank]] = [next[blank], next[source]];
  return next;
}

export function reading(board) {
  return board.filter(Boolean);
}

// Encoded by the pair of tile identities in decreasing numerical order.
export function inversions(board) {
  const order = reading(board);
  const pairs = [];
  for (const [i, left] of order.entries()) for (const right of order.slice(i + 1)) {
    if (left > right) pairs.push(10 * left + right);
  }
  return pairs;
}

export function inversionChanges(before, after) {
  const oldPairs = new Set(inversions(before));
  const newPairs = new Set(inversions(after));
  return {
    added: [...newPairs].filter(pair => !oldPairs.has(pair)),
    removed: [...oldPairs].filter(pair => !newPairs.has(pair)),
  };
}

export function arrowSource(blank, arrow) {
  const shift = {ArrowUp: -width, ArrowLeft: -1, ArrowRight: 1, ArrowDown: width};
  const source = blank + shift[arrow];
  return neighbors(blank).includes(source) ? source : null;
}
