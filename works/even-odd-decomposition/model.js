export const points = [-3, -2, -1, 0, 1, 2, 3];
export const initial = [1.1, 1.7, 0.25, -1.15, -0.38, 1.05, 0.32];

// Cubic Hermite interpolation with centred slopes and one-sided end slopes.
// This interpolant is linear in the samples and equivariant under reflection.
export function interpolate(values, x) {
  if (x <= points[0]) return values[0];
  if (x >= points.at(-1)) return values.at(-1);
  const i = Math.floor(x - points[0]);
  const t = x - points[i];
  const slope = j => j === 0 ? values[1] - values[0]
    : j === values.length - 1 ? values[j] - values[j - 1]
    : (values[j + 1] - values[j - 1]) / 2;
  const left = values[i], right = values[i + 1];
  return (2*t**3 - 3*t**2 + 1)*left + (t**3 - 2*t**2 + t)*slope(i)
    + (-2*t**3 + 3*t**2)*right + (t**3 - t**2)*slope(i + 1);
}

export function parts(values, x) {
  const original = interpolate(values, x), mirror = interpolate(values, -x);
  return { original, mirror, inverted: -mirror, even: (original + mirror)/2, odd: (original - mirror)/2 };
}

export function construction(values, stage, t, x) {
  const { original, even, odd } = parts(values, x);
  if (stage === 1 || stage === 3) {
    // Follow a material point labelled x across the reflection, even at the
    // midpoint of the animation where there is no single-valued graph.
    return [x*(1 - 2*t), stage === 3 ? original*(1 - 2*t) : original];
  }
  if (stage === 2 || stage === 4) return [x, original + t*((stage === 2 ? even : odd) - original)];
  if (stage === 5) return [x, odd + t*even];
  return [x, original];
}
