export const maximum = 7;

export function enumerate(length) {
  if (length === 0) return [[]];
  if (length < 0) return [];
  return [1, 2].flatMap(size => enumerate(length - size).map(tail => [size, ...tail]));
}

export function fits(length, tiles, start, size) {
  return (size === 1 || size === 2) && Number.isInteger(start) && start >= 0 && start + size <= length
    && tiles.every(tile => start + size <= tile.start || tile.start + tile.size <= start);
}

export function occupied(tiles, cell) {
  return tiles.find(tile => tile.start <= cell && cell < tile.start + tile.size);
}

export function positions(tiling) {
  let start = 0;
  return tiling.map(size => {
    const tile = { start, size };
    start += size;
    return tile;
  });
}
