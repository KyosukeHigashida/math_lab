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

// The atlas begins sorted by the number of long tiles, independent of the first tile.
export function atlas(length) {
  const countLong = tiling => tiling.filter(size => size === 2).length;
  const fromRight = tiling => [...tiling].reverse().join('');
  const original = enumerate(length).sort((a, b) => countLong(a) - countLong(b) || fromRight(a).localeCompare(fromRight(b)));
  if (length < 2) {
    return { original: original.map(tiles => ({ id: tiles.join(''), tiles })), groups: [] };
  }
  const groups = [1, 2].map(head => {
    const target = enumerate(length - head);
    const byTail = new Map(target.map(tiles => [tiles.join(''), tiles]));
    const members = original.filter(tiles => tiles[0] === head).map(tiles => {
      const id = tiles.join('');
      return { id, tiles, head, target: byTail.get(id.slice(1)) };
    });
    return { head, target, members };
  });
  const byId = new Map(groups.flatMap(group => group.members).map(member => [member.id, member]));
  return { original: original.map(tiles => byId.get(tiles.join(''))), groups };
}
