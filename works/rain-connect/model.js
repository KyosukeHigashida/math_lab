export function thresholds(size = 24, seed = 71) {
  let state = seed >>> 0;
  return Array.from({ length: size * size }, () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 4294967296;
  });
}

export function flood(values, level, size = 24) {
  const open = values.map(value => value < level);
  const wet = Array(size * size).fill(false);
  const parent = Array(size * size).fill(-1);
  const distance = Array(size * size).fill(-1);
  const queue = [];
  for (let index = 0; index < size; index++) {
    if (!open[index]) continue;
    wet[index] = true;
    distance[index] = 0;
    queue.push(index);
  }
  // A FIFO queue visits cells in nondecreasing distance from the inlet.
  for (let head = 0; head < queue.length; head++) {
    const index = queue[head];
    const x = index % size;
    const y = Math.floor(index / size);
    for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
      if (nx < 0 || nx >= size || ny < 0 || ny >= size) continue;
      const next = ny * size + nx;
      if (!open[next] || wet[next]) continue;
      wet[next] = true;
      parent[next] = index;
      distance[next] = distance[index] + 1;
      queue.push(next);
    }
  }
  const end = queue.find(index => index >= size * (size - 1));
  const path = [];
  for (let index = end ?? -1; index >= 0; index = parent[index]) path.push(index);
  return {
    open, wet, path, distance,
    maxDistance: distance[queue.at(-1)] ?? 0,
    spans: end !== undefined,
  };
}

export function threshold(values, size = 24) {
  const sorted = [...new Set(values)].sort((a, b) => a - b);
  let low = 0;
  let high = sorted.length - 1;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (flood(values, sorted[middle] + Number.EPSILON, size).spans) high = middle;
    else low = middle + 1;
  }
  return sorted[low];
}
