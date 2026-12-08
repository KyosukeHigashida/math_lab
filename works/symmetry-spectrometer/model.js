export const group = Array.from({ length: 8 }, (_, i) => ({
  k: i % 4,
  s: i >= 4,
}));
export const types = ["A1", "A2", "B1", "B2", "E"];
function destination(i, n, { k, s }) {
  const center = (n - 1) / 2;
  let x = i % n - center, y = center - Math.floor(i / n);
  if (s) x = -x;
  for (let j = 0; j < k; j++) [x, y] = [-y, x];
  return (center - y) * n + x + center;
}

export function act(v, g) {
  const n = Math.sqrt(v.length), out = Array(v.length).fill(0);
  v.forEach((value, i) => { out[destination(i, n, g)] = value; });
  return out;
}

export function character(type, { k, s }) {
  if (type === "A1") return 1;
  if (type === "A2") return s ? -1 : 1;
  if (type === "B1") return (-1) ** k;
  if (type === "B2") return (-1) ** k * (s ? -1 : 1);
  if (type === "E") return s ? 0 : [2, 0, -2, 0][k];
  throw Error("Unknown type");
}
export function project(v, type) {
  const out = Array(v.length).fill(0),
    d = type === "E" ? 2 : 1;
  for (const g of group) {
    const w = act(v, g),
      c = (d * character(type, g)) / 8;
    w.forEach((x, i) => (out[i] += c * x));
  }
  return out;
}
export const sum = (vs, length = vs[0]?.length ?? 9) =>
  Array.from({ length }, (_, i) => vs.reduce((s, v) => s + v[i], 0));
export const decompose = (v) =>
  Object.fromEntries(types.map((t) => [t, project(v, t)]));
export function mirrorParts(v) {
  const w = act(v, { k: 0, s: true });
  return {
    even: v.map((x, i) => (x + w[i]) / 2),
    odd: v.map((x, i) => (x - w[i]) / 2),
  };
}
// An impulse travels only to its eight transformed positions. Coincident
// images are summed before being applied (including signs that cancel).
export function projectedBrush(length, type, index) {
  const n = Math.sqrt(length), factor = (type === 'E' ? 2 : 1) / 8;
  const weights = new Map();
  for (const g of group) {
    const to = destination(index, n, g);
    weights.set(to, (weights.get(to) ?? 0) + factor * character(type, g));
  }
  return weights;
}

export function editComponent(parts, type, index, delta) {
  const values = [...parts[type]];
  for (const [i, weight] of projectedBrush(values.length, type, index)) values[i] += delta * weight;
  return { ...parts, [type]: values };
}
export const dot = (v, w) => v.reduce((a, x, i) => a + x * w[i], 0);

// Gain changes the observed mixture while keeping every projected layer intact.
export function recompose(parts, gains) {
  const size = parts.A1.length;
  return Array.from({ length: size }, (_, i) =>
    types.reduce((value, type) => value + parts[type][i] * (gains[type] ?? 1), 0)
  );
}

// A hard geometric pen has a soft one-cell edge, sampled at each cell center.
export function brushCoverage(side, a, b, diameter) {
  const radius = diameter / 2;
  const dx = b[0] - a[0], dy = b[1] - a[1], squared = dx*dx + dy*dy;
  const entries = new Map();
  for (let y = Math.max(0, Math.floor(Math.min(a[1], b[1]) - radius - 1));
    y <= Math.min(side - 1, Math.ceil(Math.max(a[1], b[1]) + radius)); y++) {
    for (let x = Math.max(0, Math.floor(Math.min(a[0], b[0]) - radius - 1));
      x <= Math.min(side - 1, Math.ceil(Math.max(a[0], b[0]) + radius)); x++) {
      const q = squared ? Math.max(0, Math.min(1, ((x + .5 - a[0])*dx + (y + .5 - a[1])*dy) / squared)) : 0;
      const distance = Math.hypot(x + .5 - a[0] - q*dx, y + .5 - a[1] - q*dy);
      const weight = Math.max(0, Math.min(1, radius + .5 - distance));
      if (weight > 0) entries.set(y * side + x, weight);
    }
  }
  return entries;
}

export function projectDelta(length, type, edits) {
  const delta = new Map();
  for (const [i, value] of edits) for (const [j, weight] of projectedBrush(length, type, i)) {
    delta.set(j, (delta.get(j) ?? 0) + value * weight);
  }
  return delta;
}

export function addDelta(values, edits) {
  const next = [...values];
  for (const [i, value] of edits) next[i] += value;
  return next;
}
