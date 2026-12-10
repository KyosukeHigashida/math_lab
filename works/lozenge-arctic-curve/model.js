// The order ideal is {(i,j,k): 0 <= k < height[i*n+j]}.
const WORD = 2 ** 32;
const WORD_BIG = 1n << 32n;

function mix(seed) {
  let z = seed >>> 0;
  z = Math.imul(z ^ (z >>> 16), 0x21f0aaad);
  z = Math.imul(z ^ (z >>> 15), 0x735a2d97);
  return (z ^ (z >>> 15)) >>> 0;
}

function stream(seed) {
  let state = seed;
  return () => mix(state = (state + 0x9e3779b9) >>> 0);
}

// Read a shared binary uniform. Only if a dyadic interval straddles a
// rounding threshold do we need more than its first 32 bits.
function ordinal(word, extra, length) {
  const index = Math.floor(word * length / WORD);
  if ((word + 1) * length <= (index + 1) * WORD) return index;
  let numerator = BigInt(word);
  let denominator = WORD_BIG;
  const next = stream(extra);
  const span = BigInt(length);
  while (true) {
    numerator = numerator * WORD_BIG + BigInt(next());
    denominator *= WORD_BIG;
    const value = numerator * span / denominator;
    if ((numerator + 1n) * span <= (value + 1n) * denominator) return Number(value);
  }
}

export function isIdeal(heights, n) {
  return heights.length === n * n && heights.every((h, at) =>
    Number.isInteger(h) && h >= 0 && h <= n &&
    (at < n || h <= heights[at - n]) &&
    (at % n === 0 || h <= heights[at - 1]));
}

export function interval(heights, n, at) {
  const row = Math.floor(at / n);
  const column = at % n;
  return [
    Math.max(row + 1 < n ? heights[at + n] : 0, column + 1 < n ? heights[at + 1] : 0),
    Math.min(row > 0 ? heights[at - n] : n, column > 0 ? heights[at - 1] : n),
  ];
}

// Conditional uniform update. Both endpoints of the allowed interval are
// monotone in the neighbouring heights. The same uniform update therefore
// orders the image of every initial ideal between the extremal images.
export function heatBath(heights, n, at, word, extra = 0) {
  const [lo, hi] = interval(heights, n, at);
  heights[at] = lo + ordinal(word, extra, hi - lo + 1);
}

function replayBlock(low, high, n, seed, block, length) {
  const next = stream(mix(seed ^ Math.imul(block + 1, 0x6c50b47c)));
  const sites = n * n;
  for (let step = 0; step < length; step++) {
    const site = ordinal(next(), next(), sites);
    const word = next();
    const extra = next();
    heatBath(low, n, site, word, extra);
    heatBath(high, n, site, word, extra);
  }
}

// Extend into the past without replacing previously used maps. Block 0 is
// the same final interval at every attempt. A failed horizon returns no sample.
export function sample(n, seed, maxHorizon = 2 ** 23, onAttempt = () => {}) {
  const blockSize = 1024;
  let horizon = blockSize;
  let attempts = 0;
  let updates = 0;
  while (horizon <= maxHorizon) {
    const low = new Uint16Array(n * n);
    const high = new Uint16Array(n * n).fill(n);
    for (let block = attempts; block >= 0; block--) {
      const length = block < 2 ? blockSize : blockSize * 2 ** (block - 1);
      replayBlock(low, high, n, seed, block, length);
    }
    updates += horizon;
    const gap = high.reduce((sum, value, index) => sum + value - low[index], 0);
    onAttempt({ horizon, gap });
    if (gap === 0) return { heights: low, horizon, updates };
    attempts++;
    horizon *= 2;
  }
  return { heights: null, horizon: horizon / 2, updates };
}

const U = [1, 0];
const V = [0, 1];
const W = [-1, -1];
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const project = (i, j, k) => [i-k, j-k];

export function surface(heights, n) {
  const tiles = [];
  function face(kind, p, a, b) {
    tiles.push({ kind, vertices: [p, add(p, a), add(add(p, a), b), add(p, b)] });
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    face(0, project(i,j,heights[i*n+j]), U,V);
  }
  // Each height level is a Young diagram, with a prefix on every row and column.
  // Include faces at prefix zero and n, even for empty and full boxes.
  for (let j = 0; j < n; j++) {
    let i = n;
    for (let k = 0; k < n; k++) {
      while (i && heights[(i-1)*n+j] <= k) i--;
      face(1, project(i,j,k), V,W);
    }
  }
  for (let i = 0; i < n; i++) {
    let j = n;
    for (let k = 0; k < n; k++) {
      while (j && heights[i*n+j-1] <= k) j--;
      face(2, project(i,j,k), U,W);
    }
  }
  return tiles;
}

export const HEXAGON = [[0,-1],[1,0],[1,1],[0,1],[-1,0],[-1,-1]];

// Two elementary triangles in each lattice square (the diagonal is (1,1)).
export function triIndex(p, q) {
  const x = Math.floor(p);
  const y = Math.floor(q);
  return [x,y,Number(p-x > q-y)];
}

export function indexTriangles(tiles) {
  const indices = new Map();
  for (let id = 0; id < tiles.length; id++) {
    const [a,b,c,d] = tiles[id].vertices;
    for (const third of [b,d]) {
      const [x,y,side] = triIndex((a[0]+c[0]+third[0])/3,(a[1]+c[1]+third[1])/3);
      indices.set(`${x}:${y}:${side}`, id);
    }
  }
  return indices;
}

export const cartesian = ([u,v]) => [u-v/2, Math.sqrt(3)*v/2];

export function textureAt(tiles, center, radius) {
  const [x,y] = cartesian(center);
  const totals = [0,0,0];
  for (const {kind,vertices:[a,,c]} of tiles) {
    const [u,v] = cartesian([(a[0]+c[0])/2,(a[1]+c[1])/2]);
    if ((u-x)**2+(v-y)**2 <= radius**2) totals[kind]++;
  }
  return totals;
}
