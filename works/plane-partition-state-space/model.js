// An order ideal is represented by a row-major array of column heights.
export const box = [2, 2, 2];
export const specimen = [2, 1, 1, 0];

export const volume = heights => heights.reduce((sum, height) => sum + height, 0);
export const contains = (outer, inner) => inner.every((height, column) => height <= outer[column]);
export const keyOf = heights => heights.join(',');

export function legal(heights, dimensions, column, delta) {
  const [rows, columns, ceiling] = dimensions;
  const height = heights[column];
  const row = Math.floor(column / columns);
  const col = column % columns;
  if (delta === 1) {
    return height < ceiling && (!row || height < heights[column - columns])
      && (!col || height < heights[column - 1]);
  }
  if (delta === -1) {
    return height > 0 && (row === rows - 1 || height > heights[column + columns])
      && (col === columns - 1 || height > heights[column + 1]);
  }
  return false;
}

export function move(heights, dimensions, column, delta) {
  if (!legal(heights, dimensions, column, delta)) return null;
  return heights.map((height, i) => i === column ? height + delta : height);
}

export function enumerate(dimensions) {
  const [rows, columns, ceiling] = dimensions;
  const states = [];
  const heights = [];
  function next() {
    const i = heights.length;
    if (i === rows * columns) {
      states.push([...heights]);
      return;
    }
    const north = i >= columns ? heights[i - columns] : ceiling;
    const west = i % columns ? heights[i - 1] : ceiling;
    for (let height = 0; height <= Math.min(north, west); height++) {
      heights.push(height);
      next();
      heights.pop();
    }
  }
  next();
  return states;
}

export function graphOf(dimensions) {
  const states = enumerate(dimensions).map(heights => ({
    heights, key: keyOf(heights), rank: volume(heights), up: [], down: [],
  }));
  const byKey = new Map(states.map(state => [state.key, state]));
  const covers = [];
  for (const low of states) {
    low.heights.forEach((height, column) => {
      const next = move(low.heights, dimensions, column, 1);
      if (!next) return;
      const high = byKey.get(keyOf(next));
      const edge = { low, high, column, height };
      low.up.push(edge);
      high.down.push(edge);
      covers.push(edge);
    });
  }
  return { states, byKey, covers };
}

export function macMahon([a, b, c]) {
  let numerator = 1n;
  let denominator = 1n;
  for (let i = 1; i <= a; i++) {
    for (let j = 1; j <= b; j++) {
      // Cancel the product over the third coordinate.
      numerator *= BigInt(i + j + c - 1);
      denominator *= BigInt(i + j - 1);
    }
  }
  return numerator / denominator;
}
