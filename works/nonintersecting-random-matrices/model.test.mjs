import test from 'node:test';
import assert from 'node:assert/strict';
import { bins, evolve, goe, normalSource, run, semicircle, spectrum } from './model.js';
const near = (actual, expected, tolerance = 1e-9) =>
  assert(Math.abs(actual - expected) < tolerance, `${actual} ≈ ${expected}`);

test('Jacobi on diagonal and coupled pairs, preserves trace and squared trace', () => {
  assert.deepEqual(spectrum(Float64Array.of(9, 0, 0, -1), 2), [-1, 9]);
  assert.deepEqual(spectrum(Float64Array.of(2, 1, 1, 2), 2), [1, 3]);
  const matrix = goe(24, normalSource(320));
  const values = spectrum(matrix, 24);
  near(values.reduce((sum, x) => sum + x, 0),
    matrix.filter((_, index) => index % 25 === 0).reduce((sum, x) => sum + x, 0));
  near(values.reduce((sum, x) => sum + x * x, 0), matrix.reduce((sum, x) => sum + x * x, 0));
  assert(values.every((value, index) => index === 0 || value > values[index - 1]));
});

test('GOE variance and exact OU stationarity with expected conditional memory', () => {
  const normal = normalSource(835);
  const dt = 0.7;
  const two = [0, 0, 0, 0];
  const reps = 12000;
  for (let i = 0; i < reps; i++) {
    const a = goe(4, normal);
    const b = evolve(a, 4, dt, normal);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) assert.equal(a[r * 4 + c], a[c * 4 + r]);
    two[0] += a[0] ** 2;
    two[1] += a[1] ** 2;
    two[2] += b[1] ** 2;
    two[3] += a[1] * b[1];
  }
  near(two[0] / reps, 2 / 4, .025);
  near(two[1] / reps, 1 / 4, .014);
  near(two[2] / reps, 1 / 4, .014);
  near(two[3] / reps, Math.exp(-dt / 2) / 4, .014);
  assert.deepEqual(evolve(Float64Array.of(2), 1, 0, normal), Float64Array.of(2));
});

test('time sequence reproducibility and density normalization', () => {
  const sample = seed => {
    const experiment = run(8, seed);
    return [experiment.initial, ...Array.from({ length: 20 }, () => experiment.next(.02))];
  };
  assert.deepEqual(sample(859), sample(859));
  assert.notDeepEqual(sample(1), sample(859));
  const density = bins(sample(859), -4, 4, 20);
  near(density.reduce((sum, value) => sum + .4 * value, 0), 1);
  near(Array.from({ length: 10000 }, (_, i) => semicircle(-2 + (i + .5) * .0004))
    .reduce((sum, value) => sum + value * .0004, 0), 1, .00001);
});
