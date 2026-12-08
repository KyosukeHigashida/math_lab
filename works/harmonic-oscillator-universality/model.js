export const cycle = 2 * Math.PI;
export const recordSeconds = 8;
export const phases = ['実時間', '中心', '振幅', '周期', '位相'];
export const kinds = ['spring', 'pendulum', 'circle'];
export const bounds = {
  spring: { amplitude: [4, 21], period: [1.45, 4.2] },
  pendulum: { amplitude: [.05, .2], period: [1.45, 4.2] },
  circle: { amplitude: [4, 21], period: [1.45, 4.2] },
};
export const initial = {
  spring: { equilibrium: 5, amplitude: 15, period: 2.4, phase: 0 },
  pendulum: { equilibrium: -.055, amplitude: .14, period: 3.65, phase: .9 },
  circle: { equilibrium: -6, amplitude: 10, period: 1.8, phase: -.95 },
};

export const mix = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const wrapAngle = angle => ((angle + Math.PI) % cycle + cycle) % cycle - Math.PI;
export const phaseAt = (data, time) => cycle * time / data.period + data.phase;

export function measure(data, time) {
  const angle = phaseAt(data, time);
  return {
    position: data.equilibrium + data.amplitude * Math.cos(angle),
    velocity: -cycle / data.period * data.amplitude * Math.sin(angle),
  };
}

export function record(data) {
  return Array.from({ length: 481 }, (_, i) => {
    const t = recordSeconds * i / 480;
    return { t, ...measure(data,t) };
  });
}

export function coordinates(data, { t: time, position }, stage) {
  if (stage === 0) return { x: time, y: position };
  const centered = position - data.equilibrium;
  if (stage === 1) return { x: time, y: centered };
  const y = centered / data.amplitude;
  if (stage === 2) return { x: time, y };
  const x = cycle * time / data.period;
  return { x: stage === 3 ? x : x + data.phase, y };
}

export function specificEnergy(theta, omega) {
  return omega * omega / 2 + 1 - Math.cos(theta);
}

// Complete elliptic integral of the first kind, through the arithmetic-geometric mean.
export function relativePeriod(amplitude) {
  let a = 1;
  let b = Math.cos(amplitude / 2);
  while (Math.abs(a - b) > 1e-14) {
    const next = (a + b) / 2;
    b = Math.sqrt(a * b);
    a = next;
  }
  return 1 / a;
}

function pendulumStep(theta, omega, dt) {
  const k1 = -Math.sin(theta);
  const k2 = -Math.sin(theta + omega * dt / 2);
  const k3 = -Math.sin(theta + (omega + k1 * dt / 2) * dt / 2);
  const k4 = -Math.sin(theta + (omega + k2 * dt / 2) * dt);
  return [
    theta + dt / 6 * (6 * omega + dt * (k1 + k2 + k3)),
    omega + dt / 6 * (k1 + 2*k2 + 2*k3 + k4),
  ];
}

export function integratePendulum(amplitude) {
  const period = cycle * relativePeriod(amplitude);
  const count = 960;
  const step = period / count;
  let theta = amplitude;
  let omega = 0;
  const samples = [{ theta, omega }];
  for (let i = 0; i < count; i++) {
    [theta, omega] = pendulumStep(theta, omega, step);
    samples.push({ theta, omega });
  }
  return { period, samples, amplitude };
}

export function nonlinearAt(integration, smallAngleTime) {
  const { samples, period, amplitude } = integration;
  const u = ((smallAngleTime % period + period) % period) / period * (samples.length - 1);
  const i = Math.min(samples.length - 2, Math.floor(u));
  return {
    q: mix(samples[i].theta, samples[i + 1].theta, u - i) / amplitude,
    angularRate: mix(samples[i].omega, samples[i + 1].omega, u - i),
  };
}

export function sharedAt(amplitude, phase, time) {
  const angle = phase + time;
  return {
    q: amplitude * Math.cos(angle),
    v: -amplitude * Math.sin(angle),
    kinetic: .5 * (amplitude * Math.sin(angle)) ** 2,
    potential: .5 * (amplitude * Math.cos(angle)) ** 2,
  };
}
