import test from 'node:test';
import assert from 'node:assert/strict';
import { cycle, initial, measure, record, coordinates, specificEnergy, relativePeriod, integratePendulum, nonlinearAt, sharedAt } from './model.js';
const sample = (data, t) => ({t, ...measure(data,t)});
const near = (actual, expected, tolerance = 1e-8) =>
  assert(Math.abs(actual - expected) < tolerance, `${actual} differs from ${expected}`);

test('records retain distinct units, periods, initial phases and equilibria', () => {
  for (const data of Object.values(initial)) {
    const trace = record(data);
    assert.equal(trace.length, 481);
    assert.equal(trace[0].t, 0);
    assert.equal(trace.at(-1).t, 8);
    for (const t of [0, .21, 1.93, 7.2]) {
      const value = measure(data,t);
      near(measure(data,t + data.period).position, value.position);
      near((measure(data,t + 1e-5).position - measure(data,t - 1e-5).position)/2e-5, value.velocity);
    }
    near(coordinates(data,sample(data,0),0).y - coordinates(data,sample(data,0),1).y, data.equilibrium);
    near(coordinates(data,sample(data,0),1).y / data.amplitude, coordinates(data,sample(data,0),2).y);
  }
  assert(new Set(Object.values(initial).map(d => d.period)).size === 3);
  assert(new Set(Object.values(initial).map(d => coordinates(d,sample(d,0),3).y)).size === 3);
});

test('center, amplitude, time and phase are separate maps; same phase overlays', () => {
  for (const data of Object.values(initial)) {
    for (const x of [0, .2, Math.PI, cycle, 1.7*cycle]) {
      const t = (x - data.phase) * data.period / cycle;
      near(coordinates(data,sample(data,t),3).x + data.phase,x);
      near(coordinates(data,sample(data,t),4).x,x);
      near(coordinates(data,sample(data,t),4).y,Math.cos(x));
    }
  }
});

test('nonlinear oscillator conserves energy, returns after actual period and keeps a shape residual', () => {
  const amplitude = 2.55;
  assert(relativePeriod(.02) < 1.0001);
  assert(relativePeriod(amplitude) > 1.5);
  for (const a of [.18, .8, amplitude]) {
    const trajectory = integratePendulum(a);
    const energy = specificEnergy(a,0);
    for (const { theta, omega } of trajectory.samples) near(specificEnergy(theta,omega),energy,3e-8);
    const end = trajectory.samples.at(-1);
    near(end.theta,a,4e-8);
    near(end.omega,0,4e-8);
    near(nonlinearAt(trajectory,trajectory.period / 4).q,0,4e-8);
    near(nonlinearAt(trajectory,-trajectory.period).q,1);
  }
  const nonlinear = integratePendulum(amplitude);
  const quarterEighth = nonlinearAt(nonlinear,nonlinear.period/8).q;
  assert(Math.abs(quarterEighth - Math.cos(Math.PI / 4)) > .065);
  assert(Math.abs(nonlinearAt(nonlinear,Math.PI).q - Math.cos(Math.PI)) > .4);
});

test('synchronized phase motion preserves dimensionless energy and radial amplitude', () => {
  for (const angle of [-4,0,.4, 13]) {
    const s = sharedAt(.8,.3,angle);
    near(Math.hypot(s.q,s.v),.8);
    near(s.kinetic+s.potential,.32);
  }
});
