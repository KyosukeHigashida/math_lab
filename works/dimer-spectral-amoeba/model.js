export const logPlotLimit = 3;
export const weightPresets = Object.freeze([
  { id: "equal", logs: Object.freeze([0, 0, 0]) },
  { id: "horizontal", logs: Object.freeze([0, Math.log(2.4), 0]) },
  { id: "vertical", logs: Object.freeze([0, 0, Math.log(2.4)]) },
]);

// The chart is in (log |z|, log |w|). Let u,v be the logarithms of
// b|z|/a and c|w|/a. Each boundary is where one length equals both others.
export function heightBoundaries(x, [logA, logB, logC]) {
  const u = x + logB - logA;
  const offset = logA - logC;
  return [
    u < 0 ? Math.log(-Math.expm1(u)) + offset : -Infinity,
    u > 0 ? Math.log(Math.expm1(u)) + offset : -Infinity,
    Math.log1p(Math.exp(u)) + offset,
  ];
}

export function analyzePoint([x, y], [logA, logB, logC]) {
  const relativeLogs = [logA, logB + x, logC + y];
  const scale = Math.max(...relativeLogs);
  const lengths = relativeLogs.map(value => Math.exp(value - scale));
  const dominant = lengths.indexOf(1);
  const [a, b, c] = lengths;
  const gap = 1 - lengths.reduce((sum, length, i) => i === dominant ? sum : sum + length, 0);
  let vectors;
  let region;
  const boundaryTolerance = 1e-12;

  if (gap > boundaryTolerance) {
    region = "frozen";
    // Keep the constant positive. The two shorter vectors oppose the longest
    // and attain the reverse-triangle-inequality bound on the residual.
    vectors = lengths.map((length, i) => {
      const negative = dominant === 0 ? i !== 0 : i === dominant;
      return [negative ? -length : length, 0];
    });
  } else {
    region = gap < -boundaryTolerance ? "liquid" : "boundary";
    const cos = Math.max(-1, Math.min(1, (c * c - a * a - b * b) / (2 * a * b)));
    const bVector = [b * cos, b * Math.sqrt(Math.max(0, 1 - cos * cos))];
    vectors = [[a, 0], bVector, [-a - bVector[0], -bVector[1]]];
  }

  const vertices = [[0, 0]];
  for (const [dx, dy] of vectors) {
    const [px, py] = vertices.at(-1);
    vertices.push([px + dx, py + dy]);
  }
  const angles = vectors.map(([real, imaginary]) => Math.atan2(imaginary, real));
  const complexPair = angles.slice(1).map((angle, i) => {
    const magnitude = Math.exp(i === 0 ? x : y);
    return [magnitude * Math.cos(angle), magnitude * Math.sin(angle)];
  });

  return {
    lengths, scale, dominant, region, vectors, vertices, angles, complexPair,
    residual: Math.max(0, gap),
  };
}
