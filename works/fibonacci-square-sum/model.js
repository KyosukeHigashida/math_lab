export const MAX_TILES = 8;

export function fibonacci(index) {
  if (!Number.isInteger(index) || index < 0 || index > MAX_TILES + 1) throw new RangeError('Index out of exhibit range');
  let a = 0, b = 1;
  for (let step = 0; step < index; step++) [a, b] = [b, a + b];
  return a;
}

export function appendTo(rectangle, side, length) {
  const { x, y, width, height } = rectangle;
  if (side === 'right' && height === length) return { x: x + width, y, size: length };
  if (side === 'bottom' && width === length) return { x, y: y + height, size: length };
  if (side === 'left' && height === length) return { x: x - length, y, size: length };
  if (side === 'top' && width === length) return { x, y: y - length, size: length };
  throw new RangeError('The square must attach along a full side');
}

export function surround(rectangle, square) {
  const x = Math.min(rectangle.x, square.x);
  const y = Math.min(rectangle.y, square.y);
  const right = Math.max(rectangle.x + rectangle.width, square.x + square.size);
  const bottom = Math.max(rectangle.y + rectangle.height, square.y + square.size);
  return { x, y, width: right - x, height: bottom - y };
}

export function stages() {
  let rectangle = { x: 0, y: 0, width: 1, height: 1 };
  const squares = [{ x: 0, y: 0, size: 1 }];
  const result = [];
  for (let n = 1; n <= MAX_TILES; n++) {
    const direction = ['right', 'bottom', 'left', 'top'][(n - 1) % 4];
    const next = n === MAX_TILES ? null : appendTo(rectangle, direction, fibonacci(n + 1));
    result.push({ n, rectangle, squares: squares.slice(), direction, next,
      area: squares.reduce((sum, cell) => sum + cell.size ** 2, 0) });
    if (next) {
      rectangle = surround(rectangle, next);
      squares.push(next);
    }
  }
  return result;
}
