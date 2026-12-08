// Coefficients of unit vectors at 60 degrees. The index of a vertex is
// its type, and the edge opposite to type i is labelled s_i.
export const origin = Object.freeze([[0, 0], [1, 0], [0, 1]].map(Object.freeze));

export function reflect(tile, side) {
  if (![0, 1, 2].includes(side)) throw new RangeError('Unknown mirror');
  const [b, c] = tile.filter((_, index) => index !== side);
  return tile.map((a, i) => i === side
    ? b.map((value, axis) => value + c[axis] - a[axis])
    : [...a]);
}

// The key represents an alcove independent of vertex order.
export const key = tile => tile.map(point => point.join(',')).sort().join(';');
export const center = tile => [0, 1].map(axis => tile.reduce((sum, point) => sum + point[axis], 0) / 3);
export const walk = (word, start = origin) => word.reduce(reflect, start);

// The walls of this lattice are u=k, v=k, and u+v=k for integer k.
// A straight segment between generic interior points crosses precisely the
// separating walls, so their number equals the shortest gallery length.
export function wallCounts(tile) {
  const [u, v] = [0, 1].map(axis => tile.reduce((sum, point) => sum + point[axis], 0));
  return [u, v, u + v].map(value => Math.abs(Math.floor(value / 3)));
}

export const galleryLength = tile => wallCounts(tile).reduce((sum, count) => sum + count, 0);
export const orientation = tile => {
  const [[a, b], [c, d], [u, v]] = tile;
  return Math.sign((c-a)*(v-b)-(d-b)*(u-a));
};

// Reverse a gallery by stepping toward the fundamental alcove. Exactly one
// separating wall is removed at each step, so the reversed gallery is shortest.
export function shortestWord(tile) {
  const backwards = [];
  let distance = galleryLength(tile);
  while (distance > 0) {
    const nearer = [0, 1, 2].map(mirror => ({ mirror, neighbor: reflect(tile, mirror) }))
      .find(({ neighbor }) => galleryLength(neighbor) === distance - 1);
    if (!nearer) throw new RangeError('Expected a tile in the A2 gallery');
    backwards.push(nearer.mirror);
    tile = nearer.neighbor;
    distance--;
  }
  return backwards.reverse();
}

export function trace(word, start = origin) {
  const path = [start];
  for (const mirror of word) path.push(reflect(path.at(-1), mirror));
  return path;
}
