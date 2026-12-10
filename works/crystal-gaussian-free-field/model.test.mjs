import assert from 'node:assert/strict';
import test from 'node:test';
import { conditioned, dirichletField, influence } from './model.js';

function near(actual, expected, tolerance = 1e-10) {
  assert(Math.abs(actual - expected) <= tolerance, `${actual} ≉ ${expected}`);
}

test('one interior site sees four zero neighbors and has variance 1/4', () => {
  const single = dirichletField(1);
  near(single.greenColumn(0)[0], 1 / 4);
  assert.deepEqual(conditioned(single.sample(12), Float64Array.of(1), 0, 1.7), Float64Array.of(1.7));
});

test('two-by-two inverse entries agree with exact diagonalization', () => {
  const small = dirichletField(2);
  const values = [7 / 24, 1 / 12, 1 / 12, 1 / 24];
  small.greenColumn(0).forEach((v, i) => near(v, values[i]));
});

test('Green column solves a point source at any probe without wraparound', () => {
  const side = 9;
  const grid = dirichletField(side);
  for (const probe of [0, 8, 18, 28, 40, 70, 80]) {
    const green = grid.greenColumn(probe);
    const response = influence(green, probe);
    for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
      const u = y * side + x;
      const sample = (a, b) => a < 0 || b < 0 || a >= side || b >= side ? 0 : green[b * side + a];
      near(4 * green[u] - sample(x - 1, y) - sample(x + 1, y) -
        sample(x, y - 1) - sample(x, y + 1), u === probe ? 1 : 0);
      assert(response[u] > 0 && response[u] <= 1);
    }
  }
});

test('pinning is a reproducible rank-one change, not an independently added field', () => {
  const grid = dirichletField(4);
  const sample = grid.sample(412);
  const probe = 5;
  const profile = influence(grid.greenColumn(probe), probe);
  assert.deepEqual(grid.sample(412), sample);
  assert.notDeepEqual(grid.sample(413), sample);
  const pin = conditioned(sample, profile, probe, 2);
  const other = conditioned(sample, profile, probe, -1);
  pin.forEach((value, i) => near(value - other[i], 3 * profile[i]));
  assert.equal(pin[probe], 2);
  assert.equal(other[probe], -1);
});

test('small-box conditional moments match the Schur complement', () => {
  const grid = dirichletField(2);
  const greenAtProbe = grid.greenColumn(0);
  const profile = influence(greenAtProbe, 0);
  const variance = grid.greenColumn(1)[1] - greenAtProbe[1] ** 2 / greenAtProbe[0];
  const target = 0.8;
  const count = 12000;
  let sum = 0;
  let squares = 0;
  for (let seed = 0; seed < count; seed++) {
    const value = conditioned(grid.sample(seed), profile, 0, target)[1];
    sum += value;
    squares += value ** 2;
  }
  near(sum / count, target * profile[1], 0.025);
  near(squares / count - (sum / count) ** 2, variance, 0.025);
});
