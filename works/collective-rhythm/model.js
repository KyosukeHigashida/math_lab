export const COUNT = 48;
export const TAU = 2 * Math.PI;
export const STEP = 1 / 120;
export const SEED = 0x528ade;
export const DEFAULT_SPREAD = 0.25;

export const wrap = value => ((value % TAU) + TAU) % TAU;

export function initialState(seed = SEED) {
  let state = seed >>> 0;
  function random() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return (state + 0.5) / 4294967296;
  }

  const phases = Array.from({ length: COUNT }, () => random() * TAU);
  const deviations = Array.from({ length: COUNT }, () =>
    Math.sqrt(-2 * Math.log(random())) * Math.cos(TAU * random()));
  const mean = deviations.reduce((sum, value) => sum + value, 0) / COUNT;
  const spread = Math.hypot(...deviations.map(value => value - mean)) / Math.sqrt(COUNT);
  return { phases, deviations: deviations.map(value => (value - mean) / spread) };
}

export function frequencies(deviations, spread = DEFAULT_SPREAD) {
  return deviations.map(value => 1 + spread * value);
}

export function order(phases) {
  let x = 0;
  let y = 0;
  for (const phase of phases) {
    x += Math.cos(phase);
    y += Math.sin(phase);
  }
  x /= phases.length;
  y /= phases.length;
  return { x, y, r: Math.min(1, Math.hypot(x, y)) };
}

export function angularSpeeds(phases, omega, coupling) {
  const { x, y } = order(phases);
  // Im(z exp(-iθ)) equals the population mean of sin(θ_j - θ).
  return phases.map((phase, i) => omega[i] + coupling * (y * Math.cos(phase) - x * Math.sin(phase)));
}

export function speedSpread(speeds) {
  const mean = speeds.reduce((sum, value) => sum + value, 0) / speeds.length;
  return Math.hypot(...speeds.map(value => value - mean)) / Math.sqrt(speeds.length);
}

export function step(phases, omega, coupling) {
  const k1 = angularSpeeds(phases, omega, coupling);
  const k2 = angularSpeeds(phases.map((phase, i) => phase + STEP * k1[i] / 2), omega, coupling);
  const k3 = angularSpeeds(phases.map((phase, i) => phase + STEP * k2[i] / 2), omega, coupling);
  const k4 = angularSpeeds(phases.map((phase, i) => phase + STEP * k3[i]), omega, coupling);
  return phases.map((phase, i) =>
    wrap(phase + STEP * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]) / 6));
}

export function clock() {
  let elapsed = 0;
  let ticks = 0;
  return {
    advance(milliseconds, onStep) {
      elapsed += milliseconds;
      const target = Math.floor(elapsed / (STEP * 1000) + 1e-9);
      while (ticks < target) {
        onStep();
        ticks += 1;
      }
    },
  };
}
