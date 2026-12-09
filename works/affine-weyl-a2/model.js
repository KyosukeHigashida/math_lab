// Integer coordinates in a square (B2) or triangular (A2, G2) lattice.
// Vertex i retains its type under the action. Mirror i is opposite vertex i.
const triangular = [[2, 1], [1, 2]];
const square = [[1, 0], [0, 1]];
const sqrt3 = Math.sqrt(3);
const diagonal = [[1, 0], [0, 1]];
const triShort = [...diagonal, [1, 1]];
const triLong = [[2, 1], [1, 2], [1, -1]];

export const types = Object.freeze({
  A2: { label: 'Ã₂', vertices: [[0, 0], [1, 0], [0, 1]], metric: triangular,
    angles: [3, 3, 3], families: triShort.map(n => [...n, 1]), span: 1 },
  // The finite B2 vertex is the 45-degree corner [0,0]. Use the B2 root
  // convention: x and y have integer levels, x±y have even levels.
  B2: { label: 'B̃₂', vertices: [[-1, 0], [0, 0], [-1, 1]], metric: square,
    angles: [2, 4, 4], families: [...diagonal.map(n => [...n, 1]), [1, 1, 2], [1, -1, 2]], span: Math.SQRT2 },
  // The 30-degree corner is the finite G2 vertex. The opposite affine
  // reflection has normal 2u+v and level -6. The translations generated
  // by parallel reflections are 6 times the triangular lattice.
  G2: { label: 'G̃₂', vertices: [[-3, 0], [0, 0], [-4, 2]], metric: triangular,
    angles: [2, 6, 3], families: [...triShort, ...triLong].map(n => [...n, 6]), span: 2 * sqrt3 },
});

export const sides = [0, 1, 2];
export const key = tile => tile.map(p => p.join(',')).sort().join(';');
export const center = tile => [0, 1].map(axis => tile.reduce((sum, p) => sum + p[axis], 0) / 3);
export const edge = (tile, side) => tile.filter((_, i) => i !== side);
export const orientation = ([[a, b], [c, d], [u, v]]) => Math.sign((c - a) * (v - b) - (d - b) * (u - a));

export function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6D2B79F5) >>> 0;
    let t = Math.imul(state ^ state >>> 15, state | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

export function createModel(id) {
  const type = types[id];
  if (!type) throw new RangeError('Unknown Coxeter type');
  const { vertices, metric, angles, families, span } = type;
  const origin = Object.freeze(vertices.map(p => Object.freeze([...p])));
  const isSquare = metric === square;
  const plane = ([u, v]) => isSquare ? [u, v] : [u + v / 2, sqrt3 * v / 2];
  const lattice = ([x, y]) => isSquare ? [x, y] : [x - y / sqrt3, 2 * y / sqrt3];
  const dot = ([x, y], [u, v]) => x * (metric[0][0] * u + metric[0][1] * v)
    + y * (metric[1][0] * u + metric[1][1] * v);

  function reflect(tile, side) {
    if (!sides.includes(side)) throw new RangeError('Unknown mirror');
    const [b, c] = edge(tile, side), a = tile[side];
    const along = c.map((n, i) => n - b[i]);
    const height = a.map((n, i) => n - b[i]);
    const denominator = dot(along, along);
    const numerator = 2 * dot(along, height);
    const opposite = along.map((n, i) => (n * numerator) / denominator + b[i] - height[i]);
    return tile.map((p, i) => i === side ? opposite : p);
  }
  const neighbors = tile => sides.map(side => ({ tile: reflect(tile, side), side }));
  const walk = (word, start = origin) => word.reduce(reflect, start);

  function band(tile, [a, b, step]) {
    const sum = tile.reduce((n, [u, v]) => n + a * u + b * v, 0);
    return Math.floor(sum / (3 * step));
  }
  function distance(start, end = origin) {
    return families.reduce((n, f) => n + Math.abs(band(end, f) - band(start, f)), 0);
  }
  function separatingWalls(start, end) {
    return families.flatMap(family => {
      const [a, b, step] = family;
      const bands = [band(start, family), band(end, family)].sort((a, b) => a - b);
      return Array.from({ length: bands[1] - bands[0] }, (_, index) => [a, b, step * (bands[0] + index + 1)]);
    });
  }
  function shortestStep(start, end, random = Math.random) {
    const remaining = distance(start, end);
    if (remaining === 0) return null;
    const nearer = neighbors(start).filter(({ tile }) => distance(tile, end) === remaining - 1);
    if (!nearer.length) throw new RangeError('Alcove is outside the model');
    return nearer[Math.floor(random() * nearer.length)];
  }
  function shortestRoute(start, end, random) {
    const path = [start], word = [];
    for (let step; (step = shortestStep(path.at(-1), end, random));) {
      path.push(step.tile);
      word.push(step.side);
    }
    return { path, word };
  }
  function shells(start, radius) {
    const levels = [[start]], known = new Set([key(start)]);
    for (let depth = 1; depth <= radius; depth++) {
      const next = [];
      for (const alcove of levels.at(-1)) {
        for (const { tile } of neighbors(alcove)) {
          const id = key(tile);
          if (known.has(id)) continue;
          known.add(id);
          next.push(tile);
        }
      }
      levels.push(next);
    }
    return levels;
  }
  function chooseTarget(start, [min, max], random) {
    const candidates = shells(start, max).slice(min).flat();
    return candidates[Math.floor(random() * candidates.length)];
  }

  function growth(random, method) {
    const filled = new Set([key(origin)]), frontier = new Map(), shells = [];
    function expose(parent) {
      for (const next of neighbors(parent)) {
        const id = key(next.tile);
        if (filled.has(id)) continue;
        const edge = { ...next, parent };
        const existing = frontier.get(id);
        if (existing) { existing.edges.push(edge); continue; }
        const layer = distance(next.tile);
        const bucket = shells[layer] ??= [];
        const item = { id, layer, bucket, index: bucket.length, edges: [edge] };
        bucket.push(item);
        frontier.set(id, item);
      }
    }
    function select(radius) {
      let size = 0;
      for (let i = 1; i <= radius; i++) {
        const bucket = shells[i];
        if (!bucket?.length) continue;
        if (method === 'ripple') return bucket[Math.floor(random() * bucket.length)];
        size += bucket.length;
      }
      if (!size) return null;
      // Branching gives the outer frontier more weight without stranding holes.
      const fraction = method === 'branch' ? (1 - Number.EPSILON) * (1 - random() ** 3) : random();
      let index = Math.floor(fraction * size);
      for (let i = 1; i <= radius; i++) {
        const bucket = shells[i];
        if (!bucket?.length) continue;
        if (index < bucket.length) return bucket[index];
        index -= bucket.length;
      }
    }
    expose(origin);
    return {
      next(radius, accepts) {
        let item, edges;
        if (accepts) {
          // Close-up folds share no vertices. The short-range path retains
          // the insertion order and seeded selection used for these folds.
          let eligible = [], nearest = Infinity;
          for (const entry of frontier.values()) {
            const { layer } = entry;
            if (layer > radius || method === 'ripple' && layer > nearest) continue;
            const edges = entry.edges.filter(accepts);
            if (!edges.length) continue;
            if (method === 'ripple' && layer < nearest) {
              eligible = [];
              nearest = layer;
            }
            eligible.push({ item: entry, edges });
          }
          if (!eligible.length) return null;
          const fraction = method === 'branch' ? (1 - Number.EPSILON) * (1 - random() ** 3) : random();
          ({ item, edges } = eligible[Math.floor(fraction * eligible.length)]);
        } else {
          item = select(radius);
          if (!item) return null;
          edges = item.edges;
        }
        const next = edges[Math.floor(random() * edges.length)];
        const last = item.bucket.pop();
        if (item !== last) {
          last.index = item.index;
          item.bucket[item.index] = last;
        }
        frontier.delete(item.id);
        filled.add(item.id);
        expose(next.tile);
        return next;
      },
    };
  }
  const coxeter = sides.map(i => sides.map(j => i === j ? 1 : angles[3 - i - j]));
  return { id, label: type.label, origin, span, angles, coxeter, families, plane, lattice, reflect,
    neighbors, walk, distance, separatingWalls, shortestStep, shortestRoute, shells, chooseTarget, growth };
}
