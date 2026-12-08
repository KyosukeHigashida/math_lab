export const mod = (x) => ((x % 3) + 3) % 3;
export const presets = {
  tree: {
    n: 4,
    edges: [
      [0, 1, 1],
      [1, 2, 1],
      [2, 3, 1],
    ],
  },
  triangle: {
    n: 3,
    edges: [
      [0, 1, 1],
      [1, 2, 1],
      [2, 0, 1],
    ],
  },
  double: {
    n: 4,
    edges: [
      [0, 1, 1],
      [1, 2, 1],
      [2, 0, 1],
      [2, 3, 1],
      [3, 0, 0],
    ],
  },
  disconnected: {
    n: 4,
    edges: [
      [0, 1, 1],
      [2, 3, 2],
    ],
  },
};
export function initial(name = "tree") {
  const p = presets[name];
  return { n: p.n, x: Array(p.n).fill(0), edges: p.edges.map((e) => [...e]) };
}
export const defects = (s) =>
  s.edges.map(([u, v, t]) => mod(s.x[v] - s.x[u] - t) !== 0);
export function turn(s, v, gauge = false) {
  const x = [...s.x];
  x[v] = mod(x[v] + 1);
  return {
    ...s,
    x,
    edges: s.edges.map(([u, w, t]) => [
      u,
      w,
      gauge ? mod(t + Number(w === v) - Number(u === v)) : t,
    ]),
  };
}
export function analyze(n, edges) {
  const values = Array(n).fill(null),
    tree = [],
    chords = [],
    assignments = [];
  let components = 0,
    valid = true;
  const adj = Array.from({ length: n }, () => []);
  edges.forEach(([u, v, t], i) => {
    adj[u].push([v, t, i]);
    adj[v].push([u, -t, i]);
  });
  const used = new Set();
  for (let root = 0; root < n; root++)
    if (values[root] === null) {
      components++;
      values[root] = 0;
      assignments.push({ vertex: root, value: 0, edge: null });
      const queue = [root];
      for (const u of queue)
        for (const [v, t, i] of adj[u]) {
          if (used.has(i)) continue;
          used.add(i);
          if (values[v] === null) {
            values[v] = mod(values[u] + t);
            tree.push(i);
            assignments.push({ vertex: v, value: values[v], edge: i });
            queue.push(v);
          } else {
            chords.push(i);
            if (mod(values[v] - values[u] - t) !== 0) valid = false;
          }
        }
    }
  const cycles = chords.map((i) => {
    const [u, v] = edges[i];
    const path = (a, target, seen) => {
      if (a === target) return [];
      for (const [b, , j] of adj[a])
        if (tree.includes(j) && !seen.has(b)) {
          const rest = path(b, target, new Set([...seen, b]));
          if (rest)
            return [{ edge: j, sign: edges[j][0] === a ? 1 : -1 }, ...rest];
        }
      return null;
    };
    const steps = [...path(u, v, new Set([u])), { edge: i, sign: -1 }];
    return {
      steps,
      chord: i,
      sum: mod(steps.reduce((a, s) => a + s.sign * edges[s.edge][2], 0)),
    };
  });
  return {
    components,
    valid,
    solutions: valid ? 3 ** components : 0,
    values,
    assignments,
    cycles,
  };
}
export function enumerate(n, edges) {
  let count = 0;
  for (let mask = 0; mask < 3 ** n; mask++) {
    let k = mask;
    const x = Array.from({ length: n }, () => {
      const v = k % 3;
      k = Math.floor(k / 3);
      return v;
    });
    if (!defects({ x, edges }).some(Boolean)) count++;
  }
  return count;
}

// Compose the oriented transitions along a traced route. A disconnected
// jump is rejected, and traversing an edge backwards subtracts its value.
export function trace(edges, vertices) {
  const steps = [];
  let total = 0;
  for (let i = 1; i < vertices.length; i++) {
    const from = vertices[i - 1];
    const to = vertices[i];
    const edge = edges.find(([u, v]) => (u === from && v === to) || (u === to && v === from));
    if (!edge) return null;
    total = mod(total + (edge[0] === from ? edge[2] : -edge[2]));
    steps.push({ from, to, total });
  }
  return { steps, total, closed: steps.length >= 3 && vertices[0] === vertices.at(-1) };
}
