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
    const filled = new Set([key(origin)]), frontier = new Map();
    function expose(parent) {
      for (const next of neighbors(parent)) {
        const id = key(next.tile);
        if (filled.has(id)) continue;
        const edge = { ...next, parent };
        if (frontier.has(id)) frontier.get(id).edges.push(edge);
        else frontier.set(id, { distance: distance(next.tile), edges: [edge] });
      }
    }
    expose(origin);
    return {
      next(radius, accepts = () => true) {
        let entries = [...frontier].filter(([, item]) => item.distance <= radius)
          .map(([id, item]) => [id, { ...item, edges: item.edges.filter(accepts) }])
          .filter(([, item]) => item.edges.length);
        if (!entries.length) return null;
        if (method === 'ripple') {
          const shell = Math.min(...entries.map(([, item]) => item.distance));
          entries = entries.filter(([, item]) => item.distance === shell);
        }
        // Bias toward newer fronts. Every cell remains eligible, and on a
        // finite ball the process must exhaust all entries, including holes.
        const fraction = method === 'branch' ? (1 - Number.EPSILON) * (1 - random() ** 3) : random();
        const [id, item] = entries[Math.floor(fraction * entries.length)];
        const next = item.edges[Math.floor(random() * item.edges.length)];
        frontier.delete(id);
        filled.add(id);
        expose(next.tile);
        return next;
      },
    };
  }
  const coxeter = sides.map(i => sides.map(j => i === j ? 1 : angles[3 - i - j]));
  return { id, label: type.label, origin, span, angles, coxeter, families, plane, lattice, reflect,
    neighbors, walk, distance, separatingWalls, shortestStep, shortestRoute, shells, chooseTarget, growth };
}
