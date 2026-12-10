export const box = Object.freeze({ rows: 4, columns: 5, ceiling: 4 });
export const specimen = Object.freeze([
  4, 4, 3, 2, 1,
  4, 3, 2, 1, 1,
  3, 2, 2, 1, 0,
  2, 2, 1, 0, 0,
]);

export function isIdeal(heights, { rows, columns, ceiling } = box) {
  return heights.length === rows * columns && heights.every((height, index) =>
    Number.isInteger(height) && height >= 0 && height <= ceiling
    && (index % columns === 0 || height <= heights[index - 1])
    && (index < columns || height <= heights[index - columns]));
}

export function canEdit(heights, index, delta, { rows, columns, ceiling } = box) {
  if (!Number.isInteger(index) || index < 0 || index >= rows * columns) return false;
  const column = index % columns;
  const row = Math.floor(index / columns);
  const height = heights[index];
  if (delta === 1) return height < ceiling
    && (column === 0 || heights[index - 1] > height)
    && (row === 0 || heights[index - columns] > height);
  if (delta === -1) return height > 0
    && (column === columns - 1 || heights[index + 1] < height)
    && (row === rows - 1 || heights[index + columns] < height);
  return false;
}

export function edit(heights, index, delta, size = box) {
  if (!canEdit(heights, index, delta, size)) return heights;
  return heights.map((height, k) => k === index ? height + delta : height);
}

function face(axis, first, second, plane) {
  const corners = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([du, dv]) => {
    if (axis === 'x') return [plane, first + du, second + dv];
    if (axis === 'y') return [first + du, plane, second + dv];
    return [first + du, second + dv, plane];
  });
  return { id: `${axis}-${first}-${second}`, axis, corners };
}

export function surface(heights, { rows, columns, ceiling } = box) {
  const faces = heights.map((height, index) => face('z', index % columns, Math.floor(index / columns), height));
  for (let z = 0; z < ceiling; z++) {
    for (let y = 0; y < rows; y++) {
      let x = 0;
      while (x < columns && heights[y * columns + x] > z) x++;
      faces.push(face('x', y, z, x));
    }
    for (let x = 0; x < columns; x++) {
      let y = 0;
      while (y < rows && heights[y * columns + x] > z) y++;
      faces.push(face('y', x, z, y));
    }
  }
  return faces;
}

// In plane coordinates, the point (x, i + 1/2, z) becomes
// (columns - x + i + 1/2, z - i - 1/2). It is the common midline
// of the x and z faces in row i. Removing the common offset gives
// integer path vertices without changing incidence or order.
export function project([x, y, z], { columns } = box) {
  return [columns - x + y, z - y];
}

export function pathsFromHeights(heights, size = box) {
  const { rows, columns, ceiling } = size;
  if (!isIdeal(heights, size)) throw new RangeError('Expected a plane partition in the given box.');
  return Array.from({ length: rows }, (_, row) => {
    let x = columns;
    let z = 0;
    const points = [[row, -row]];
    const steps = [];
    function northTo(target) {
      while (z < target) {
        steps.push({ direction: 'N', face: `x-${row}-${z}` });
        z++;
        points.push([columns - x + row, z - row]);
      }
    }
    while (x > 0) {
      const index = row * columns + x - 1;
      northTo(heights[index]);
      x--;
      steps.push({ direction: 'E', face: `z-${x}-${row}`, index });
      points.push([columns - x + row, z - row]);
    }
    northTo(ceiling);
    return { row, points, steps };
  });
}

export function heightsFromPaths(paths, size = box) {
  const { rows, columns, ceiling } = size;
  if (paths.length !== rows) throw new RangeError('Incorrect path count.');
  const claimed = new Set();
  const heights = new Array(rows * columns);
  for (const [row, points] of paths.entries()) {
    if (points.length !== columns + ceiling + 1 || points[0][0] !== row || points[0][1] !== -row
      || points.at(-1)[0] !== columns + row || points.at(-1)[1] !== ceiling - row) {
      throw new RangeError('Incorrect path endpoints or length.');
    }
    let column = columns - 1;
    for (const [step, [x, y]] of points.entries()) {
      const vertex = `${x},${y}`;
      if (claimed.has(vertex)) throw new RangeError('Paths intersect at a vertex.');
      claimed.add(vertex);
      if (!step) continue;
      const dx = x - points[step - 1][0];
      const dy = y - points[step - 1][1];
      if (dx === 1 && dy === 0) {
        heights[row * columns + column] = y + row;
        column--;
      } else if (dx !== 0 || dy !== 1) {
        throw new RangeError('Expected unit north or east steps.');
      }
    }
  }
  if (!isIdeal(heights, size)) throw new RangeError('Paths are not in the specified order.');
  return heights;
}

function binomial(n, k) {
  if (k < 0 || k > n) return 0n;
  let count = 1n;
  for (let i = 1; i <= Math.min(k, n - k); i++) {
    count = count * BigInt(n - i + 1) / BigInt(i);
  }
  return count;
}

export function pathMatrix({ rows, columns, ceiling } = box) {
  return Array.from({ length: rows }, (_, i) =>
    Array.from({ length: rows }, (_, j) => binomial(columns + ceiling, columns + j - i)));
}

export function determinant(matrix) {
  const values = matrix.map(row => [...row]);
  let previous = 1n;
  let sign = 1n;
  for (let k = 0; k < values.length - 1; k++) {
    if (values[k][k] === 0n) {
      const replacement = values.findIndex((row, index) => index > k && row[k] !== 0n);
      if (replacement < 0) return 0n;
      [values[k], values[replacement]] = [values[replacement], values[k]];
      sign = -sign;
    }
    const pivot = values[k][k];
    for (let i = k + 1; i < values.length; i++) {
      for (let j = k + 1; j < values.length; j++) {
        values[i][j] = (values[i][j] * pivot - values[i][k] * values[k][j]) / previous;
      }
      values[i][k] = 0n;
    }
    previous = pivot;
  }
  return sign * (values.at(-1)?.at(-1) ?? 1n);
}

export function macMahon({ rows, columns, ceiling }) {
  let numerator = 1n;
  let denominator = 1n;
  for (let i = 1; i <= rows; i++) {
    for (let j = 1; j <= columns; j++) {
      numerator *= BigInt(i + j + ceiling - 1);
      denominator *= BigInt(i + j - 1);
    }
  }
  return numerator / denominator;
}

// Raising an east step exchanges EN with NE; lowering exchanges NE with EN.
// The inverse rejects a swap if it collides with a neighboring path.
export function nudgePath(paths, index, delta, size = box) {
  const row = Math.floor(index / size.columns);
  if (!paths[row] || !Number.isInteger(index) || ![1, -1].includes(delta)) return null;
  const path = paths[row];
  const k = path.steps.findIndex(step => step.index === index);
  const neighbor = path.steps[k + delta];
  if (k < 0 || neighbor?.direction !== 'N') return null;
  const turn = delta === 1 ? k + 1 : k;
  const points = path.points.map((point, i) => i === turn
    ? [point[0] - delta, point[1] + delta]
    : point);
  try {
    return heightsFromPaths(paths.map(item => item.row === row ? points : item.points), size);
  } catch (error) {
    if (error instanceof RangeError) return null;
    throw error;
  }
}
