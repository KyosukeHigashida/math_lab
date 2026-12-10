export const size = 3;
export const times = Object.freeze([-3, -2, -1, 0, 1, 2, 3]);
export const specimen = Object.freeze([
  3, 3, 2,
  3, 2, 1,
  2, 1, 1,
]);

export function enumerate(side = size, ceiling = side) {
  const heights = [];
  const states = [];
  function visit(position) {
    if (position === side * side) {
      states.push([...heights]);
      return;
    }
    const west = position % side ? heights[position - 1] : ceiling;
    const north = position >= side ? heights[position - side] : ceiling;
    for (let height = 0; height <= Math.min(west, north); height++) {
      heights[position] = height;
      visit(position + 1);
    }
  }
  visit(0);
  return states;
}

export const volume = shape => shape.reduce((sum, value) => sum + value, 0);

export function cubeAt(time, row, column) {
  return [row + Math.max(0, -time), row + Math.max(0, time), column];
}

export function slice(heights, time, side = size) {
  return Array.from({ length: side }, (_, row) => {
    const [i, j] = cubeAt(time, row, 0);
    return i < side && j < side ? heights[i * side + j] : 0;
  });
}

export function particles(shape) {
  return shape.map((rowLength, row) => rowLength - row - 1);
}

export function isHorizontalStrip(larger, smaller) {
  return larger.length === smaller.length && larger.every((part, row) =>
    part >= smaller[row] && smaller[row] >= (larger[row + 1] ?? 0));
}

// Return twice the exponent, so each square contributes an exact integer here.
export function schurPower(before, after, time) {
  const [larger, smaller] = time <= 0 ? [after, before] : [before, after];
  if (!isHorizontalStrip(larger, smaller)) return null;
  return (volume(larger) - volume(smaller)) * (time <= 0 ? 1 - 2 * time : 2 * time - 1);
}

export function indexStates(side = size) {
  const sliceTimes = Array.from({ length: 2 * side + 1 }, (_, index) => index - side);
  return enumerate(side).map(heights => {
    const shapes = sliceTimes.map(time => slice(heights, time, side));
    return { heights, shapes, volume: volume(heights) };
  });
}

// A common factor of 2^(side^3) makes q=1/2 weights integers.
export function weight(state, q, side = size) {
  if (q === .5) return 2 ** (side ** 3 - state.volume);
  if (q === 2) return 2 ** state.volume;
  if (q === 1) return 1;
  throw new RangeError('q must be 1/2, 1, or 2');
}

const sameShape = (a, b) => a.every((length, row) => length === b[row]);

export function conditional(states, shapes, index, q, side = size) {
  const groups = new Map();
  if (index >= shapes.length - 1) return [];
  const prefix = shapes.slice(0, index + 1);
  for (const state of states) {
    if (!prefix.every((shape, time) => sameShape(shape, state.shapes[time]))) continue;
    const shape = state.shapes[index + 1];
    const key = shape.join(',');
    const mass = weight(state, q, side);
    if (!groups.has(key)) groups.set(key, { shape, mass: 0, states: [] });
    const entry = groups.get(key);
    entry.mass += mass;
    entry.states.push({ state, mass });
  }
  return [...groups.values()];
}

export function randomBits(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6D2B79F5) >>> 0;
    let next = Math.imul(state ^ state >>> 15, state | 1);
    next ^= next + Math.imul(next ^ next >>> 7, next | 61);
    return (next ^ next >>> 14) >>> 0;
  };
}

export function selectWeighted(entries, nextBits) {
  const total = entries.reduce((sum, entry) => sum + entry.mass, 0);
  if (!total) return null;
  if (!Number.isSafeInteger(total)) throw new RangeError('Unsafe weight total');
  // Use unbiased rejection of the 53-bit grid for the integer weights.
  const population = 2 ** 53;
  const cap = population - population % total;
  let rank;
  do {
    rank = (nextBits() >>> 11) * 2 ** 32 + nextBits();
  } while (rank >= cap);
  rank %= total;
  for (const entry of entries) {
    if (rank < entry.mass) return entry;
    rank -= entry.mass;
  }
  return null;
}
