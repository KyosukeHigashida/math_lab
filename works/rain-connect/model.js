export function thresholds(size = 24, seed = 71) {
  let state = seed >>> 0;
  return Array.from({ length: size * size }, () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 4294967296;
  });
}

function neighbors(index, size) {
  const x = index % size;
  const y = Math.floor(index / size);
  return [
    x > 0 ? index - 1 : -1,
    x < size - 1 ? index + 1 : -1,
    y > 0 ? index - size : -1,
    y < size - 1 ? index + size : -1,
  ];
}

export function flood(values, level, size = 24, edits = new Map()) {
  const open = values.map((value, index) => edits.get(index) ?? value < level);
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
    for (const next of neighbors(index, size)) {
      if (next < 0 || !open[next] || wet[next]) continue;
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

export function components(open, size) {
  const labels = new Int32Array(open.length).fill(-1);
  const sizes = [];
  let largest = -1;
  for (let start = 0; start < open.length; start++) {
    if (!open[start] || labels[start] !== -1) continue;
    const id = sizes.length;
    const queue = [start];
    labels[start] = id;
    for (let head = 0; head < queue.length; head++) {
      for (const next of neighbors(queue[head], size)) {
        if (next < 0 || !open[next] || labels[next] !== -1) continue;
        labels[next] = id;
        queue.push(next);
      }
    }
    sizes.push(queue.length);
    if (largest < 0 || queue.length > sizes[largest]) largest = id;
  }
  return { labels, sizes, largest };
}

// Identify the largest resulting component containing at least two distinct
// old components. Old closed sites never count as sources of a merge.
export function largestMerge(before, after) {
  const sources = new Map();
  for (let cell = 0; cell < after.labels.length; cell++) {
    const oldId = before.labels[cell];
    const newId = after.labels[cell];
    if (oldId < 0 || newId < 0) continue;
    if (!sources.has(newId)) sources.set(newId, new Set());
    sources.get(newId).add(oldId);
  }
  let best = null;
  for (const [id, parents] of sources) {
    if (parents.size > 1 && (best === null || after.sizes[id] > after.sizes[best.id]))
      best = { id, parents };
  }
  return best;
}

// Preserve the color of the strongest overlap. Process larger new components
// first so the main fragment inherits the old color when a component splits.
export function componentColors(next, paletteSize, previous, previousColors) {
  const order = next.sizes.map((_, id) => id).sort((a, b) => next.sizes[b] - next.sizes[a]);
  const overlaps = next.sizes.map(() => new Map());
  if (previous) {
    for (let cell = 0; cell < next.labels.length; cell++) {
      const a = previous.labels[cell], b = next.labels[cell];
      if (a < 0 || b < 0) continue;
      const counts = overlaps[b];
      counts.set(a, (counts.get(a) ?? 0) + 1);
    }
  }
  const colors = Array(next.sizes.length).fill(-1);
  const claimed = new Set();
  const featured = order.filter(id => next.sizes[id] >= 18).slice(0, paletteSize);
  for (const id of featured) {
    const parents = [...overlaps[id]].sort((a, b) => b[1] - a[1]);
    for (const [oldId] of parents) {
      const color = previousColors[oldId];
      if (color < 0 || claimed.has(color)) continue;
      colors[id] = color;
      claimed.add(color);
      break;
    }
  }
  let color = 0;
  for (const id of featured) {
    if (colors[id] >= 0) continue;
    while (claimed.has(color)) color++;
    colors[id] = color;
    claimed.add(color);
  }
  return colors;
}

// The reverse of a merge is a split. Cell indices record the locations
// whose state changed inside the highlighted old/new component.
export function topologyChange(before, after) {
  const merged = largestMerge(before, after);
  const split = largestMerge(after, before);
  const useSplit = split && (!merged || before.sizes[split.id] > after.sizes[merged.id]);
  const kind = useSplit ? 'split' : merged ? 'merge' : null;
  if (!kind) return null;
  const oldIds = useSplit ? [split.id] : [...merged.parents];
  const newIds = useSplit ? [...split.parents] : [merged.id];
  const changes = [];
  for (let cell = 0; cell < after.labels.length; cell++) {
    const oldId = before.labels[cell], newId = after.labels[cell];
    if (useSplit ? oldId === split.id && newId < 0 : oldId < 0 && newId === merged.id)
      changes.push(cell);
  }
  return { kind, oldIds, newIds, changes };
}
