import assert from "node:assert/strict";
import { test } from "node:test";
import { analyzePoint, heightBoundaries, weightPresets } from "./model.js";

function close(a, b, tolerance = 1e-11) {
  assert.ok(Math.abs(a - b) < tolerance, a + " != " + b);
}

const equal = weightPresets[0].logs;

test("the isotropic point gives an equilateral vector closure and a spectral zero", () => {
  const result = analyzePoint([0, 0], equal);
  assert.equal(result.region, "liquid");
  assert.deepEqual(result.lengths, [1, 1, 1]);
  close(result.angles[1], 2 * Math.PI / 3);
  close(result.angles[2], -2 * Math.PI / 3);
  close(result.complexPair[0][0], -.5);
  close(result.complexPair[1][0], -.5);
  close(1 + result.complexPair[0][0] + result.complexPair[1][0], 0);
  close(result.complexPair[0][1] + result.complexPair[1][1], 0);
});

test("every colored frozen component attains the lower bound on the residual", () => {
  const examples = [[-2, -2], [2, 0], [0, 2]];
  examples.forEach(([x, y], dominant) => {
    const result = analyzePoint([x, y], equal);
    assert.equal(result.region, "frozen");
    assert.equal(result.dominant, dominant);
    const [A, B, C] = [1, Math.exp(x), Math.exp(y)];
    const absolute = Math.max(A - B - C, B - A - C, C - A - B);
    close(result.residual * Math.exp(result.scale), absolute);
    close(Math.hypot(...result.vertices[3]), result.residual);
    result.vectors.forEach((vector, i) => close(Math.hypot(...vector), result.lengths[i]));
  });
});

test("the analytic boundary charts and finite point classification agree on all three components", () => {
  const sets = [...weightPresets.map(preset => preset.logs), [.56, -1.3, .75]];
  for (const weights of sets) {
    for (let i = -16; i <= 16; i++) {
      const x = i / 6;
      const [one, two, three] = heightBoundaries(x, weights);
      [one, two, three].forEach((y, dominant) => {
        if (y === -Infinity) return;
        const result = analyzePoint([x, y], weights);
        assert.equal(result.region, "boundary");
        assert.equal(result.dominant, dominant);
        assert.ok(Math.abs(result.residual) < 1e-11);
        const inside = dominant === 2 ? y - .0001 : y + .0001;
        const outside = dominant === 2 ? y + .0001 : y - .0001;
        assert.equal(analyzePoint([x, outside], weights).region, "frozen");
        assert.equal(analyzePoint([x, inside], weights).region, "liquid");
      });
      for (let j = -16; j <= 16; j++) {
        const y = j / 6;
        const result = analyzePoint([x, y], weights);
        if (result.region === "boundary") continue;
        const field = y < one ? 0 : y < two ? 1 : y > three ? 2 : null;
        assert.equal(result.region, field === null ? "liquid" : "frozen");
        if (field !== null) assert.equal(result.dominant, field);
        const [[zr, zi], [wr, wi]] = result.complexPair;
        close(Math.hypot(zr, zi), Math.exp(x));
        close(Math.hypot(wr, wi), Math.exp(y));
        const [a, b, c] = weights.map(Math.exp);
        const magnitude = Math.hypot(a + b * zr + c * wr, b * zi + c * wi);
        close(magnitude / Math.exp(result.scale), result.residual);
      }
    }
  }
});

test("changing the weights translates the amoeba and preserves the chain at translated coordinates", () => {
  const point = [.6, -.12];
  const result = analyzePoint(point, equal);
  for (const { logs } of weightPresets) {
    const translated = [point[0] - logs[1], point[1] - logs[2]];
    const next = analyzePoint(translated, logs);
    next.lengths.forEach((length, i) => close(length, result.lengths[i]));
    assert.equal(next.region, result.region);
    close(next.residual, result.residual);
  }
  const scaled = analyzePoint(point, [2, 2, 2]);
  scaled.lengths.forEach((length, i) => close(length, result.lengths[i]));
  close(scaled.scale, result.scale + 2);
});
