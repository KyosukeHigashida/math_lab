export const presets = [[3, 2, 5, 4], [1, 1, 1, 1], [4, 1, 4, 1]];

function gcd(a, b) {
  while (b) [a, b] = [b, a % b];
  return a;
}

export function rational(numerator, denominator = 1n) {
  const divisor = gcd(numerator, denominator);
  return { n: numerator / divisor, d: denominator / divisor };
}

export const times = (a, b) => rational(a.n * b.n, a.d * b.d);
export const plus = (a, b) => rational(a.n * b.d + b.n * a.d, a.d * b.d);
export const one = rational(1n);
export const zero = rational(0n);

export function gadgets(weights) {
  if (weights.length !== 4 || !weights.every(n => Number.isSafeInteger(n) && n > 0)) {
    throw new RangeError('Four positive safe integer weights are required.');
  }
  const coefficients = weights.map(BigInt);
  const delta = coefficients[0] * coefficients[2] + coefficients[1] * coefficients[3];
  const cycle = Array.from({ length: 4 }, (_, i) => ({
    id: `ring-${i}`, u: i, v: (i + 1) % 4, weight: rational(coefficients[i]),
  }));
  const inner = cycle.map(({ id, u, v }, i) => ({
    id, u: u + 4, v: v + 4, weight: rational(coefficients[(i + 2) % 4], delta),
  }));
  const spokes = Array.from({ length: 4 }, (_, i) => ({
    id: `spoke-${i}`, u: i, v: i + 4, weight: one,
  }));
  return { before: { size: 4, edges: cycle }, after: { size: 8, edges: [...inner, ...spokes] }, delta };
}

// Mask marks only boundary terminals covered by external edges. No internal vertex is removed.
export function matchings(graph, outside) {
  const results = [];
  const incident = Array.from({ length: graph.size }, () => []);
  for (const edge of graph.edges) {
    incident[edge.u].push(edge);
    incident[edge.v].push(edge);
  }
  function find(remaining, chosen, product) {
    if (!remaining) {
      results.push({ edges: chosen, weight: product });
      return;
    }
    const vertex = 31 - Math.clz32(remaining & -remaining);
    const rest = remaining ^ (1 << vertex);
    for (const edge of incident[vertex]) {
      const neighbor = (1 << (edge.u === vertex ? edge.v : edge.u));
      if (!(rest & neighbor)) continue;
      find(rest ^ neighbor, [...chosen, edge.id], times(product, edge.weight));
    }
  }
  find(((1 << graph.size) - 1) & ~outside, [], one);
  return results;
}

export function experiment(weights) {
  const model = gadgets(weights);
  const signatures = Array.from({ length: 16 }, (_, mask) => {
    const before = matchings(model.before, mask);
    const after = matchings(model.after, mask);
    return {
      before, after,
      oldSum: before.reduce((sum, item) => plus(sum, item.weight), zero),
      newSum: after.reduce((sum, item) => plus(sum, item.weight), zero),
    };
  });
  return { ...model, signatures };
}
