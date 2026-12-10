export const box = Object.freeze([5, 5, 5]);

export const specimen = Object.freeze([
  5, 5, 4, 3, 1,
  5, 4, 3, 2, 0,
  4, 3, 2, 1, 0,
  3, 2, 1, 0, 0,
  2, 1, 0, 0, 0,
]);

export function isIdeal(heights, [width, depth, ceiling] = box) {
  if (heights.length !== width * depth) return false;
  return heights.every((height, index) =>
    Number.isInteger(height) && height >= 0 && height <= ceiling
    && (index % width === 0 || height <= heights[index - 1])
    && (index < width || height <= heights[index - width]));
}

export function legal(heights, index, change, [width, depth, ceiling] = box) {
  if (!Number.isInteger(index) || index < 0 || index >= heights.length) return false;
  const x = index % width;
  const y = Math.floor(index / width);
  const height = heights[index];
  if (change === 1) {
    return height < ceiling
      && (x === 0 || heights[index - 1] > height)
      && (y === 0 || heights[index - width] > height);
  }
  if (change === -1) {
    return height > 0
      && (x === width - 1 || heights[index + 1] < height)
      && (y === depth - 1 || heights[index + width] < height);
  }
  return false;
}

export function edit(heights, index, change, size = box) {
  if (!legal(heights, index, change, size)) return heights;
  return heights.map((height, position) => height + (position === index ? change : 0));
}

export const volume = heights => heights.reduce((sum, height) => sum + height, 0);

function unitFace(axis, a, b, height) {
  const corners = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([du, dv]) => {
    if (axis === 'x') return [height, a + du, b + dv];
    if (axis === 'y') return [a + du, height, b + dv];
    return [a + du, b + dv, height];
  });
  return { id: `${axis}-${a}-${b}`, axis, corners, height };
}

// One separating face for each line parallel to a coordinate axis. The empty
// prefix and the full prefix belong to the separating surface as well.
export function surface(heights, [width, depth, ceiling] = box) {
  const faces = heights.map((height, index) => unitFace('z', index % width, Math.floor(index / width), height));
  for (let z = 0; z < ceiling; z++) {
    for (let y = 0; y < depth; y++) {
      let x = 0;
      while (x < width && heights[y * width + x] > z) x++;
      faces.push(unitFace('x', y, z, x));
    }
    for (let x = 0; x < width; x++) {
      let y = 0;
      while (y < depth && heights[y * width + x] > z) y++;
      faces.push(unitFace('y', x, z, y));
    }
  }
  return faces;
}

export function movedFaceIds(heights, index, change, [width, depth, ceiling] = box) {
  if (!legal(heights, index, change, [width, depth, ceiling])) return [];
  const x = index % width;
  const y = Math.floor(index / width);
  const z = heights[index] - Number(change < 0);
  return [`x-${y}-${z}`, `y-${x}-${z}`, `z-${x}-${y}`];
}

export function diagonal([x, y, z]) {
  return [x - z, y - z];
}
