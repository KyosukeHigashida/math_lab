// Each Bézier segment has equally spaced time controls. The ordinate
// controls are ordered both in time (no overshoot) and across people
// (no crossings). A common limiter at each knot preserves both orders
// without imposing a horizontal tangent where the traces are still in flight.
export function tangentsAt(previous, current, next, rank) {
  if (!next) return current.map(() => 0);
  const slopes = current.map((value, person) => {
    const outgoing = next[person] - value;
    if (!previous) return outgoing;
    const incoming = value - previous[person];
    if (incoming * outgoing <= 0) return 0;
    const a = Math.abs(incoming);
    const b = Math.abs(outgoing);
    return Math.sign(outgoing) * Math.min(1.5 * Math.min(a, b), 2 * a * b / (a + b));
  });
  let scale = 1;
  for (let i = 1; i < rank.length; i++) {
    const before = rank[i - 1];
    const after = rank[i];
    const slopeDifference = Math.abs(slopes[after] - slopes[before]);
    if (slopeDifference > 0) {
      const gap = Math.max(0, current[after] - current[before]);
      scale = Math.min(scale, 3 * gap / slopeDifference);
    }
  }
  return slopes.map(slope => slope * scale);
}

export function smoothCurve(history, next = null, useTangents = true) {
  const rank = history[0].map((_, index) => index).sort((a, b) => history[0][a] - history[0][b]);
  const slopes = history.map((value, t) =>
    useTangents ? tangentsAt(history[t - 1], value, history[t + 1] ?? next, rank) : value.map(() => 0));
  return (time, person) => {
    const a = history[time][person];
    const b = history[time + 1][person];
    return [a, a + slopes[time][person] / 3, b - slopes[time + 1][person] / 3, b];
  };
}

const mix = (a, b, t) => a + (b - a) * t;

// The left sub-curve is exact. In particular the last control is the
// displayed position, and its time is time + t.
export function partialCurve([a, b, c, d], t) {
  const p = mix(a, b, t);
  const q = mix(b, c, t);
  const r = mix(c, d, t);
  const s = mix(p, q, t);
  return [a, p, s, mix(s, mix(q, r, t), t)];
}
