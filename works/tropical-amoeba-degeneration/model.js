export const k = 1.15;
export const temperature = Object.freeze({ min: .04, max: 1.08, initial: .94 });
export const extent = Object.freeze({ xMin: -3.2, xMax: 2, yMin: -2.8, yMax: 1.65 });

const softplus = a => Math.max(a, 0) + Math.log1p(Math.exp(-Math.abs(a)));
const logDifference = a => Math.max(a, 0) + Math.log(-Math.expm1(-Math.abs(a)));

function logModulus(a, cosine) {
  if (cosine === -1) return logDifference(a);
  if (cosine === 1) return softplus(a);
  const r = Math.exp(-Math.abs(a));
  const difference = -Math.expm1(-Math.abs(a));
  return Math.max(a, 0) + .5 * Math.log(difference ** 2 + 2 * r * (1 + cosine));
}

// The unique w for a given z is -(1+z)/(1+exp(k/T)*z).
// -Infinity and +Infinity denote an excluded zero and pole respectively.
export function evaluate(x, cosine, T, shift = k) {
  if (!Number.isFinite(T) || T <= 0 || !Number.isFinite(x) || !Number.isFinite(shift)
    || !Number.isFinite(cosine) || Math.abs(cosine) > 1 || shift === 0) {
    throw new RangeError('Expected finite coordinates, positive temperature, and nonzero shift.');
  }
  return T * (logModulus(x / T, cosine) - logModulus((x + shift) / T, cosine));
}

// The squared modulus of w is a ratio of two positive affine functions
// of cos(theta). It is monotone (or constant) between its endpoint values.
export function section(x, T, shift = k) {
  const positive = evaluate(x, 1, T, shift);
  const negative = evaluate(x, -1, T, shift);
  return { positive, negative, low: Math.min(positive, negative), high: Math.max(positive, negative) };
}

export const terms = (x, y, shift = k) => [0, x, y, shift + x + y];

// Break at singular sections and where the endpoint order reverses. Use a
// linear mesh plus geometrically close samples near the zero and pole.
export function sampledAmoeba(T, bounds = extent, shift = k) {
  const { xMin, xMax, yMin, yMax } = bounds;
  const cuts = [-shift, -shift / 2, 0].sort((a, b) => a - b);
  const samples = new Set([xMin, xMax]);
  const step = (xMax - xMin) / 280;
  for (let i = 1; i < 280; i++) samples.add(xMin + i * step);
  for (const cut of cuts) {
    for (const offset of [0, -.4, -.1, -.025, -.00625, -.0015625, -.000390625,
      .4, .1, .025, .00625, .0015625, .000390625]) {
      const x = cut + offset * Math.min(1, T / .22);
      if (x >= xMin && x <= xMax) samples.add(x);
    }
  }
  const clip = y => Math.max(yMin, Math.min(yMax, y));
  return [...samples].sort((a, b) => a - b).map(x => {
    const sample = section(x, T, shift);
    return { x, low: clip(sample.low), high: clip(sample.high) };
  });
}

// Intersect each pairwise tie line with the viewport and the inequalities
// requiring both tied terms to dominate the two remaining terms.
export function tropicalSegments(bounds = extent, shift = k) {
  const { xMin, xMax, yMin, yMax } = bounds;
  const planes = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, shift]];
  const result = [];
  for (let i = 0; i < planes.length; i++) {
    for (let j = i + 1; j < planes.length; j++) {
      const [a, b, c] = planes[i].map((value, n) => value - planes[j][n]);
      const denominator = a * a + b * b;
      const [x, y] = [-c * a / denominator, -c * b / denominator];
      const [dx, dy] = [-b, a];
      let low = -Infinity;
      let high = Infinity;
      const constraints = [[-1, 0, xMin], [1, 0, -xMax], [0, -1, yMin], [0, 1, -yMax]];
      for (const [index, plane] of planes.entries()) {
        if (index !== i && index !== j) {
          constraints.push(plane.map((value, n) => value - planes[i][n]));
        }
      }
      for (const [u, v, w] of constraints) {
        const slope = u * dx + v * dy;
        const atOrigin = u * x + v * y + w;
        if (slope > 0) high = Math.min(high, -atOrigin / slope);
        else if (slope < 0) low = Math.max(low, -atOrigin / slope);
        else if (atOrigin > 0) high = -Infinity;
      }
      if (low < high) result.push({
        pair: [i, j],
        points: [low, high].map(t => [x + dx * t, y + dy * t]),
      });
    }
  }
  return result;
}
