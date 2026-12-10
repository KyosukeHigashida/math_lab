// The view owns geometry. A moved glyph cannot alter the network or its dynamics.
export const DEFAULT_THRESHOLD = 0.30;
export const SIZE = 64;

export function makeGraph(kind, { bridges = true, seed = 71237 } = {}) {
  const edges = [];
  const add = (a, b) => edges.push([a, b]);
  if (kind === "communities") {
    for (let group = 0; group < 4; group++) {
      for (let a = 0; a < 16; a++) {
        for (let b = a + 1; b < 16; b++) {
          const dx = Math.abs(a % 4 - b % 4);
          const dy = Math.abs(Math.floor(a / 4) - Math.floor(b / 4));
          if (dx + dy === 1) add(group * 16 + a, group * 16 + b);
        }
      }
    }
    if (bridges) [[7, 16], [13, 32], [29, 48], [43, 60]]
      .forEach(([a, b]) => add(a, b));
  } else if (kind === "grid") {
    for (let i = 0; i < SIZE; i++) {
      if (i % 8 !== 7) add(i, i + 1);
      if (i < 56) add(i, i + 8);
    }
  } else if (kind === "random") {
    let state = seed >>> 0;
    for (let a = 0; a < SIZE; a++) {
      for (let b = a + 1; b < SIZE; b++) {
        state = (Math.imul(1664525, state) + 1013904223) >>> 0;
        if (state / 2 ** 32 < 0.066) add(a, b);
      }
    }
  } else {
    throw RangeError("Unknown graph");
  }
  return edges;
}

export function adjacency(size, edges) {
  const neighbors = Array.from({ length: size }, () => []);
  for (const [a, b] of edges) {
    neighbors[a].push(b);
    neighbors[b].push(a);
  }
  return neighbors;
}

export function edgeToggle(edges, a, b) {
  if (a === b) return edges;
  const pair = a < b ? [a, b] : [b, a];
  return edges.some(([p, q]) => p === pair[0] && q === pair[1])
    ? edges.filter(([p, q]) => p !== pair[0] || q !== pair[1])
    : [...edges, pair];
}

export function planStep(neighbors, active, threshold) {
  const samples = neighbors.map(list => ({
    lit: list.reduce((count, id) => count + Number(active.has(id)), 0),
    degree: list.length,
  }));
  const newlyActive = [];
  for (let id = 0; id < samples.length; id++) {
    const { lit, degree } = samples[id];
    // The threshold slider represents hundredths exactly. A small tolerance also
    // preserves equality for non-terminating fractions used directly by callers.
    if (!active.has(id) && degree && lit >= threshold * degree - 1e-12) newlyActive.push(id);
  }
  return { samples, newlyActive, next: new Set([...active, ...newlyActive]) };
}

export function cascade(neighbors, initial, threshold) {
  const frames = [new Set(initial)];
  while (true) {
    const plan = planStep(neighbors, frames.at(-1), threshold);
    if (plan.newlyActive.length === 0) return frames;
    frames.push(plan.next);
  }
}

export const examples = {
  communities: { spread: [0, 1, 2, 5, 6, 10], small: [48, 49, 50, 53, 54, 58] },
  grid: { spread: [0, 1, 2, 3, 4, 5], small: [19, 21, 26, 27, 36, 37] },
  random: { spread: [1, 2, 4, 6, 11, 24], small: [9, 29, 39, 47, 49, 61] },
};
