export const goal = Object.freeze([1, 2, 3, 4, 5, 6, 7, 8, 0]);
export const examples = Object.freeze([
  Object.freeze([1, 2, 3, 4, 0, 6, 7, 5, 8]),
  Object.freeze([1, 2, 3, 4, 0, 6, 8, 5, 7]),
]);

export function neighbors(blank, width = 3) {
  const result = [];
  if (blank >= width) result.push(blank - width);
  if (blank % width > 0) result.push(blank - 1);
  if (blank % width < width - 1) result.push(blank + 1);
  if (blank < width * (width - 1)) result.push(blank + width);
  return result;
}

export function slide(board, source) {
  const blank = board.indexOf(0);
  if (!neighbors(blank, widthOf(board)).includes(source)) return null;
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
  const radix = order.length <= 8 ? 10 : 100;
  for (const [i, left] of order.entries()) for (const right of order.slice(i + 1)) {
    if (left > right) pairs.push(radix * left + right);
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

// Read one legal move as adjacent exchanges in the row-major sequence.
export function readingTrace(board, source) {
  const next = slide(board, source);
  if (!next) return null;
  const tile = board[source];
  const start = reading(board);
  const target = reading(next).indexOf(tile);
  let order = start;
  const exchanges = [];
  for (let index = start.indexOf(tile); index !== target;) {
    const neighbor = index + Math.sign(target - index);
    const withTile = order[neighbor];
    const after = [...order];
    [after[index], after[neighbor]] = [after[neighbor], after[index]];
    exchanges.push({ withTile, order: after, changes: inversionChanges(order, after) });
    order = after;
    index = neighbor;
  }
  return { next, tile, start, exchanges };
}

export function arrowSource(blank, arrow, width = 3) {
  const shift = {ArrowUp: -width, ArrowLeft: -1, ArrowRight: 1, ArrowDown: width};
  const source = blank + shift[arrow];
  return neighbors(blank, width).includes(source) ? source : null;
}

export const widthOf = board => Math.sqrt(board.length);
export const stateId = board => board.join(".");
export const standardGoal = width => Array.from({ length: width ** 2 }, (_, i) => (i + 1) % width ** 2);
export const blankRow = board => widthOf(board) - Math.floor(board.indexOf(0) / widthOf(board));
export const pairTiles = (code, width) => {
  const radix = width <= 3 ? 10 : 100;
  return [Math.floor(code / radix), code % radix];
};
export function invariant(board) {
  const width = widthOf(board);
  return (inversions(board).length + (width % 2 ? 0 : blankRow(board))) % 2;
}
export const world = board => invariant(board) === (widthOf(board) % 2 ? 0 : 1) ? 'A' : 'B';
export function stateCount(width) {
  let total = 1n;
  for (let k = 2n; k <= BigInt(width ** 2); k++) total *= k;
  return total;
}
export function exchange(board, a, b) {
  const i = board.indexOf(a), j = board.indexOf(b);
  if (!a || !b || i === j || i < 0 || j < 0) return null;
  const next = board.slice();
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}
export function opening(width, shuffle, random = Math.random) {
  if (shuffle === undefined && width === 3) return examples.map(board => board.slice());
  let board = standardGoal(width);
  let previous = -1;
  for (let i = 0; i < (shuffle ?? 2); i++) {
    const blank = board.indexOf(0);
    const sources = neighbors(blank, width).filter(cell => cell !== previous);
    const source = sources[shuffle === undefined ? 0 : Math.floor(random() * sources.length)];
    board = slide(board, source);
    previous = blank;
  }
  const a = shuffle === undefined ? width ** 2 - 2 : 1 + Math.floor(random() * (width ** 2 - 1));
  const b = shuffle === undefined ? width ** 2 - 1 : (a % (width ** 2 - 1)) + 1;
  return [board, exchange(board, a, b)];
}
