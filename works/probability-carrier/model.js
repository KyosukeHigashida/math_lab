export const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const examples = {
  greedy: {
    points: [
      [0, 2],
      [4, 2],
      [3, 2],
      [5, 2],
    ],
    supply: [1, 1, 0, 0],
    demand: [0, 0, 1, 1],
  },
  garden: {
    points: [
      [0.5, 1],
      [2, 3],
      [5, 1],
      [1, 3.6],
      [4, 2],
      [5.5, 3.5],
    ],
    supply: [2, 1, 1, 0, 0, 0],
    demand: [0, 0, 0, 1, 2, 1],
  },
};
export const tokens = (m) => m.flatMap((n, i) => Array(n).fill(i));
export function planInfo(state, assignment) {
  const src = tokens(state.supply),
    used = Array(state.points.length).fill(0);
  let cost = 0,
    valid = assignment.length === src.length;
  assignment.forEach((j, i) => {
    if (j === null) return;
    if (!Number.isInteger(j) || !state.demand[j]) {
      valid = false;
      return;
    }
    used[j]++;
    cost += distance(state.points[src[i]], state.points[j]);
  });
  valid = valid && used.every((n, i) => n <= state.demand[i]);
  return {
    valid,
    complete:
      valid &&
      assignment.every((j) => j !== null) &&
      used.every((n, i) => n === state.demand[i]),
    used,
    cost,
    normalized: cost / src.length,
  };
}
export function optimum(state) {
  const src = tokens(state.supply),
    dst = tokens(state.demand),
    n = src.length;
  if (n !== dst.length || n === 0 || n > 8)
    throw Error("Equal mass of one to eight tokens required");
  const memo = new Map();
  function solve(i, mask) {
    if (i === n) return { cost: 0, assignment: [] };
    if (memo.has(mask)) return memo.get(mask);
    let best = { cost: Infinity };
    for (let j = 0; j < n; j++)
      if (!((mask >> j) & 1)) {
        const rest = solve(i + 1, mask | (1 << j)),
          cost =
            distance(state.points[src[i]], state.points[dst[j]]) + rest.cost;
        if (cost < best.cost - 1e-12)
          best = { cost, assignment: [dst[j], ...rest.assignment] };
      }
    memo.set(mask, best);
    return best;
  }
  const best = solve(0, 0);
  return { ...best, normalized: best.cost / n };
}
export function dual(state, f) {
  let violation = 0;
  for (let i = 0; i < f.length; i++)
    for (let j = 0; j < i; j++)
      violation = Math.max(
        violation,
        Math.abs(f[i] - f[j]) - distance(state.points[i], state.points[j]),
      );
  return {
    feasible: violation < 1e-8,
    violation,
    value:
      f.reduce((s, x, i) => s + x * (state.supply[i] - state.demand[i]), 0) /
      tokens(state.supply).length,
  };
}

export function transportFrame(state, assignment, fraction) {
  const plan = planInfo(state, assignment);
  if (!plan.complete) throw new Error("Transport requires complete marginals");
  const time = Math.max(0, Math.min(1, fraction));
  const source = tokens(state.supply);
  return {
    points: assignment.map((destination, index) => {
      const start = state.points[source[index]], end = state.points[destination];
      return start.map((coordinate, axis) => (1 - time) * coordinate + time * end[axis]);
    }),
    cost: time * plan.normalized,
  };
}

// A probability atom may contain several of the equal-mass parcels.
export function massAtPositions(points) {
  const atoms = [];
  for (const [index, point] of points.entries()) {
    const atom = atoms.find(item => distance(item.point, point) <= 1e-9);
    if (atom) atom.indices.push(index);
    else atoms.push({ point, indices: [index] });
  }
  return atoms;
}

export function certificate(state, assignment = optimum(state).assignment) {
  const n = state.points.length,
    src = tokens(state.supply),
    edges = [];
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++)
      edges.push([i, j, distance(state.points[i], state.points[j])]);
  assignment.forEach((j, i) =>
    edges.push([src[i], j, -distance(state.points[src[i]], state.points[j])]),
  );
  const f = Array(n).fill(0);
  for (let k = 0; k < n; k++)
    for (const [i, j, c] of edges) if (f[j] > f[i] + c) f[j] = f[i] + c;
  return f.map((x) => x - f[0]);
}
