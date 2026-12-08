// Array index is disk size minus one; entries are peg indices.
export function states(n) {
  if (!Number.isInteger(n) || n < 1 || n > 5)
    throw new RangeError("Use one to five disks");
  let result = [[]];
  for (let i = 0; i < n; i++)
    result = result.flatMap((s) => [0, 1, 2].map((p) => [...s, p]));
  return result;
}
export const key = (s) => s.join("");
export function moves(state) {
  const top = [0, 1, 2].map((p) => state.indexOf(p));
  const result = [];
  for (let from = 0; from < 3; from++)
    if (top[from] >= 0)
      for (let to = 0; to < 3; to++)
        if (to !== from && (top[to] === -1 || top[from] < top[to])) {
          const next = [...state];
          next[top[from]] = to;
          result.push(next);
        }
  return result;
}
export function edges(n) {
  return states(n)
    .flatMap((s) => moves(s).map((t) => [key(s), key(t)]))
    .filter(([a, b]) => a < b);
}
export function shortestDistance(start, goal) {
  const pending = [[start, 0]],
    seen = new Set([key(start)]);
  for (let i = 0; i < pending.length; i++) {
    const [s, d] = pending[i];
    if (key(s) === key(goal)) return d;
    for (const t of moves(s))
      if (!seen.has(key(t))) {
        seen.add(key(t));
        pending.push([t, d + 1]);
      }
  }
  return Infinity;
}

// Count paths in breadth-first layers while retaining one shortest route.
export function shortestRoute(start, goal) {
  const first = key(start), last = key(goal);
  const visited = new Map([[first, { previous: null, distance: 0, ways: 1 }]]);
  const frontier = [start];
  for (let index = 0; index < frontier.length; index++) {
    const state = frontier[index];
    const source = key(state);
    const {distance, ways} = visited.get(source);
    if (source === last) {
      const route = [];
      for (let id = last; id !== null; id = visited.get(id).previous) {
        route.push([...id].map(Number));
      }
      return { route: route.reverse(), ways };
    }
    for (const next of moves(state)) {
      const id = key(next);
      const known = visited.get(id);
      if (!known) {
        visited.set(id, { previous: source, distance: distance + 1, ways });
        frontier.push(next);
      } else if (known.distance === distance + 1) {
        known.ways += ways;
      }
    }
  }
  return { route: [], ways: 0 };
}

// Fix the positions of the largest disks in suffix (smallest fixed disk first).
export function subgraph(n, suffix = []) {
  if (suffix.length >= n || suffix.some(i => ![0, 1, 2].includes(i))) {
    throw new RangeError("Keep at least one disk free and use valid peg indices");
  }
  const free = n - suffix.length;
  const all = states(free).map(prefix => [...prefix, ...suffix]);
  const membership = new Set(all.map(key));
  const arcs = all.flatMap(start => moves(start)
    .filter(end => membership.has(key(end)) && key(start) < key(end))
    .map(end => ({ start, end, disk: start.findIndex((peg, i) => peg !== end[i]) })));
  return { free, states: all, arcs };
}
