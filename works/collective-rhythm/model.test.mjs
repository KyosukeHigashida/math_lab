import assert from 'node:assert/strict';
import test from 'node:test';
import { COUNT, STEP, TAU, angularSpeeds, clock, frequencies, initialState, order, speedSpread, step, wrap } from './model.js';

function near(a, b, limit = 1e-12) {
  assert(Math.abs(a - b) < limit, `${a} differs from ${b}`);
}

test('the seeded population has 48 phases and the specified empirical frequency distribution', () => {
  const initial = initialState();
  assert.deepEqual(initialState(), initial);
  assert.equal(initial.phases.length, COUNT);
  assert(initial.phases.every(phase => phase >= 0 && phase < TAU));
  const speeds = frequencies(initial.deviations);
  near(speeds.reduce((sum, speed) => sum + speed, 0) / COUNT, 1);
  near(speedSpread(speeds), 0.25);
});

test('the mean-field form gives the same simultaneous velocities as the pairwise sum', () => {
  const { phases, deviations } = initialState();
  const omega = frequencies(deviations);
  const coupling = 1.7;
  const actual = angularSpeeds(phases, omega, coupling);
  phases.forEach((phase, i) => {
    const sum = phases.reduce((value, other) => value + Math.sin(other - phase), 0);
    near(actual[i], omega[i] + coupling * sum / COUNT);
  });
});

test('without coupling each oscillator rotates independently across arbitrary phase boundaries', () => {
  const phases = [TAU - 0.01, 0.01, Math.PI];
  const omega = [2, -2, 13];
  const actual = step(phases, omega, 0);
  actual.forEach((phase, i) => near(phase, wrap(phases[i] + STEP * omega[i])));
});

test('identical frequencies and phases stay together and continue to rotate', () => {
  const initial = Array(COUNT).fill(0.2);
  const actual = step(initial, Array(COUNT).fill(1), 3);
  assert(actual.every(phase => phase === actual[0]));
  near(actual[0], 0.2 + STEP);
  near(order(actual).r, 1);
});

test('evenly distributed phases cancel and seeded trajectories remain finite and normalized', () => {
  near(order(Array.from({ length: COUNT }, (_, i) => i * TAU / COUNT)).r, 0);
  const { phases: initial, deviations } = initialState();
  let phases = initial;
  const omega = frequencies(deviations);
  for (let i = 0; i < 1200; i += 1) {
    phases = step(phases, omega, 3);
    assert(phases.every(phase => Number.isFinite(phase) && phase >= 0 && phase < TAU));
    const { r } = order(phases);
    assert(r >= 0 && r <= 1);
  }
  assert(order(phases).r > 0.98, 'the demonstration seed forms a concentrated group');
  assert(speedSpread(angularSpeeds(phases, omega, 3)) < 0.001, 'speed differences become small');
});

test('fixed integration time does not depend on the partition into rendered frames', () => {
  const initial = initialState();
  const omega = frequencies(initial.deviations);
  function simulate(frameCount) {
    let phases = initial.phases;
    let count = 0;
    const timer = clock();
    for (let i = 0; i < frameCount; i += 1) {
      timer.advance(2000 / frameCount, () => {
        phases = step(phases, omega, 1.6);
        count += 1;
      });
    }
    assert.equal(count, 240);
    return phases;
  }
  assert.deepEqual(simulate(60), simulate(288));
});

test("releasing strong coupling changes velocities immediately and phases disperse with time", () => {
  const { phases, deviations } = initialState();
  const w = frequencies(deviations);
  let current = phases;
  for (let i = 0; i < 8 / STEP; i++) current = step(current, w, 3);
  const before = current.slice();
  assert(order(current).r > .99 && order(current).r < 1);
  assert(speedSpread(angularSpeeds(current, w, 3)) < .002);
  assert(Math.abs(speedSpread(angularSpeeds(current, w, 0)) - .25) < 1e-12);
  assert.deepEqual(current, before);
  for (let i = 0; i < 4 / STEP; i++) current = step(current, w, 0);
  assert(order(current).r < .65);
});
