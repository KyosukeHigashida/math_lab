export const MAX_TILES = 8;
export const SIDES = ['right', 'bottom', 'left', 'top'];

export function fibonacci(index) {
  if (!Number.isInteger(index) || index < 0 || index > MAX_TILES + 1) throw new RangeError('Index out of exhibit range');
  let a = 0, b = 1;
  for (let step = 0; step < index; step++) [a, b] = [b, a + b];
  return a;
}

export function sideLength({ width, height }, side) {
  return side === 'top' || side === 'bottom' ? width : height;
}

// The projected position can also be used to compare a square of the wrong size.
export function squareAlong({ x, y, width, height }, side, size) {
  return {
    x: side === 'left' ? x - size : side === 'right' ? x + width : x,
    y: side === 'top' ? y - size : side === 'bottom' ? y + height : y,
    size,
  };
}

export function surround(rectangle, square) {
  const x = Math.min(rectangle.x, square.x);
  const y = Math.min(rectangle.y, square.y);
  const right = Math.max(rectangle.x + rectangle.width, square.x + square.size);
  const bottom = Math.max(rectangle.y + rectangle.height, square.y + square.size);
  return { x, y, width: right - x, height: bottom - y };
}

export function initial() {
  const rectangle = { x: 0, y: 0, width: 1, height: 1 };
  return { rectangle, squares: [{ x: 0, y: 0, size: 1 }], area: 1, side: null };
}

export function eligibleSides(state) {
  if (state.squares.length === MAX_TILES) return [];
  const longer = Math.max(state.rectangle.width, state.rectangle.height);
  return SIDES.filter(side => sideLength(state.rectangle, side) === longer);
}

export function attachSquare(state, side, size) {
  if (!eligibleSides(state).includes(side) || size !== sideLength(state.rectangle, side)) return null;
  const square = squareAlong(state.rectangle, side, size);
  return {
    rectangle: surround(state.rectangle, square),
    squares: [...state.squares, square],
    area: state.area + size ** 2,
    side,
  };
}

export function candidateSizes({ rectangle, squares }) {
  const long = Math.max(rectangle.width, rectangle.height);
  const short = Math.min(rectangle.width, rectangle.height);
  const nearShorter = Array.from({ length: long - 1 }, (_, i) => long - 1 - i)
    .find(length => length !== short);
  const sizes = [nearShorter ?? long + 2, long, long + 1];
  const shift = squares.length % sizes.length;
  return [...sizes.slice(shift), ...sizes.slice(0, shift)];
}
