import assert from 'node:assert/strict';
import { test } from 'node:test';
import { extent, evaluate, k, sampledAmoeba, section, temperature, terms, tropicalSegments } from './model.js';

const near = (a, b, tolerance = 1e-10) => assert(Math.abs(a - b) < tolerance, `${a} ≈ ${b}`);
const complexProduct = ([a, b], [c, d]) => [a * c - b * d, a * d + b * c];

test('the logarithmic coordinate agrees with a complex root of the original polynomial', () => {
  for (const T of [.04, .18, .52, .94]) {
    for (const x of [-2.1, -k, -.78, -k / 2, 0, .1, 1.8]) {
      for (const angle of [0, .37, .84, 1.7, 2.94, Math.PI]) {
        if (angle === Math.PI && (x === 0 || x === -k)) continue;
        const r = Math.exp(x / T);
        const weight = Math.exp(k / T);
        const z = [r * Math.cos(angle), r * Math.sin(angle)];
        const denominator = [1 + weight * z[0], weight * z[1]];
        const den2 = denominator[0] ** 2 + denominator[1] ** 2;
        const w = complexProduct([-1 - z[0], -z[1]], [denominator[0] / den2, -denominator[1] / den2]);
        near(evaluate(x, Math.cos(angle), T), T * Math.log(Math.hypot(...w)));
        const zw = complexProduct(z, w);
        const residual = Math.hypot(1 + z[0] + w[0] + weight * zw[0], z[1] + w[1] + weight * zw[1]);
        assert(residual / (1 + r + Math.hypot(...w) + weight * Math.hypot(...zw)) < 3e-14);
      }
    }
  }
});

test('all phases fall between the exact extrema with honest zero and pole limits', () => {
  for (const T of [.04, .25, .94, 1.08]) {
    assert.equal(section(0, T).low, -Infinity);
    assert.equal(section(-k, T).high, Infinity);
    for (const x of [-3.2, -1.7, -k, -.98, -k / 2, -.06, 0, .28, 1.9]) {
      const band = section(x, T);
      assert.equal(band.positive, evaluate(x, 1, T));
      assert.equal(band.negative, evaluate(x, -1, T));
      for (let i = 0; i <= 64; i++) {
        const y = evaluate(x, Math.cos(i / 64 * Math.PI), T);
        assert(y >= band.low - 1e-13 && y <= band.high + 1e-13);
      }
    }
    near(section(-k / 2, T).low, -k / 2);
    near(section(-k / 2, T).high, -k / 2);
  }
  assert.throws(() => evaluate(0, 1, 0), RangeError);
  assert.throws(() => evaluate(0, 1.1, 1), RangeError);
});

test('five clipped tropical branches keep exactly two maximal terms except at the two vertices', () => {
  for (const shift of [-k, k]) {
    const branches = tropicalSegments(extent, shift);
    assert.equal(branches.length, 5);
    const ends = branches.flatMap(branch => branch.points);
    const joins = ends.filter(([x, y]) => x > extent.xMin && x < extent.xMax && y > extent.yMin && y < extent.yMax);
    assert.equal(joins.length, 6);
    for (const vertex of joins) {
      const values = terms(...vertex, shift);
      const largest = Math.max(...values);
      assert.equal(values.filter(value => Math.abs(largest - value) < 1e-12).length, 3);
    }
    for (const { pair, points: [a, b] } of branches) {
      const values = terms((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, shift);
      const largest = Math.max(...values);
      assert.deepEqual(values.flatMap((value, i) => Math.abs(largest - value) < 1e-12 ? [i] : []), pair);
    }
  }
  assert(tropicalSegments().some(branch => branch.pair.join(',') === '0,3'
    && branch.points.flat().join(',') === `-${k},0,0,-${k}`));
});

test('the finite-temperature boundary converges in scaled logarithmic coordinates', () => {
  const branches = tropicalSegments();
  function distance(x, y, [a, b]) {
    const u = b[0] - a[0];
    const v = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((x - a[0]) * u + (y - a[1]) * v) / (u * u + v * v)));
    return Math.hypot(x - a[0] - t * u, y - a[1] - t * v);
  }
  const deviation = T => Math.max(...sampledAmoeba(T).flatMap(sample => [sample.low, sample.high].map(y =>
    Math.min(...branches.map(branch => distance(sample.x, y, branch.points))))));
  assert(deviation(temperature.initial) > .25);
  assert(deviation(.2) < .15);
  assert(deviation(.04) < .04);
});

test('renderable domain contains sorted samples at both singularities without mapping infinity to a false endpoint', () => {
  const samples = sampledAmoeba(.42);
  assert(samples.length > 280 && samples.length < 350);
  assert(samples.every(({ low, high }, i) => low >= extent.yMin && high <= extent.yMax && low <= high
    && (!i || samples[i - 1].x < samples[i].x)));
  assert.equal(samples.find(sample => sample.x === 0).low, extent.yMin);
  assert.equal(samples.find(sample => sample.x === -k).high, extent.yMax);
  near(samples.find(sample => sample.x === -k / 2).high, -k / 2);
});
