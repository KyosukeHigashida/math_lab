export const SIZES = [6, 16, 32];
export const STEPS = 96;
export const TIME_SPAN = 6;

export function normalStream(seed) {
  let state = seed >>> 0;
  let spare;
  function uniform() {
    state = (state + 0x6d2b79f5) >>> 0;
    let word = Math.imul(state ^ (state >>> 15), 1 | state);
    word ^= word + Math.imul(word ^ (word >>> 7), 61 | word);
    return (((word ^ (word >>> 14)) >>> 0) + .5) / 2 ** 32;
  }
  return () => {
    if (spare !== undefined) {
      const normal = spare;
      spare = undefined;
      return normal;
    }
    const radius = Math.sqrt(-2 * Math.log(uniform()));
    const phase = 2 * Math.PI * uniform();
    spare = radius * Math.sin(phase);
    return radius * Math.cos(phase);
  };
}

export function hermitian(n) {
  return { n, real: new Float64Array(n * n), imaginary: new Float64Array(n * n) };
}

// OU covariance exp(-t/2). At equilibrium diagonal real entries have
// variance 1/n, and each off-diagonal real component has variance 1/(2n).
export function update({ n, real, imaginary }, time, normal) {
  const rho = Math.exp(-time / 2);
  const noise = Math.sqrt(-Math.expm1(-time) / n);
  const offNoise = noise / Math.SQRT2;
  for (let i = 0; i < n; i++) {
    const index = i * n + i;
    real[index] = rho * real[index] + noise * normal();
    for (let j = i + 1; j < n; j++) {
      const a = i * n + j;
      const b = j * n + i;
      real[a] = real[b] = rho * real[a] + offNoise * normal();
      imaginary[a] = rho * imaginary[a] + offNoise * normal();
      imaginary[b] = -imaginary[a];
    }
  }
}

function realification({ n, real, imaginary }) {
  const size = 2 * n;
  const symmetric = new Float64Array(size * size);
  for (let row = 0; row < n; row++) for (let column = 0; column < n; column++) {
    const index = row * n + column;
    symmetric[row * size + column] = real[index];
    symmetric[row * size + column + n] = -imaginary[index];
    symmetric[(row + n) * size + column] = imaginary[index];
    symmetric[(row + n) * size + column + n] = real[index];
  }
  return symmetric;
}

// Symmetric cyclic Jacobi rotations. Work in a real block representation of
// the Hermitian matrix, whose spectrum contains each eigenvalue twice.
export function eigenvalues(matrix) {
  const size = matrix.n * 2;
  const symmetric = realification(matrix);
  const tolerance = 1e-12;
  for (let sweep = 0; sweep < 40; sweep++) {
    let largest = 0;
    for (let p = 0; p < size - 1; p++) for (let q = p + 1; q < size; q++) {
      const pp = p * size;
      const qq = q * size;
      const entry = symmetric[pp + q];
      largest = Math.max(largest, Math.abs(entry));
      if (Math.abs(entry) <= tolerance) continue;
      const difference = (symmetric[qq + q] - symmetric[pp + p]) / (2 * entry);
      const rotation = Math.sign(difference || 1) / (Math.abs(difference) + Math.hypot(1, difference));
      const cosine = 1 / Math.hypot(1, rotation);
      const sine = cosine * rotation;
      symmetric[pp + p] -= rotation * entry;
      symmetric[qq + q] += rotation * entry;
      symmetric[pp + q] = symmetric[qq + p] = 0;
      for (let k = 0; k < size; k++) {
        if (k === p || k === q) continue;
        const up = symmetric[pp + k];
        const down = symmetric[qq + k];
        symmetric[pp + k] = symmetric[k * size + p] = cosine * up - sine * down;
        symmetric[qq + k] = symmetric[k * size + q] = sine * up + cosine * down;
      }
    }
    if (largest <= tolerance) {
      const values = Array.from({ length: size }, (_, i) => symmetric[i * size + i]).sort((a,b) => a - b);
      return Float64Array.from({ length: matrix.n }, (_, i) => (values[2*i] + values[2*i+1]) / 2);
    }
  }
  throw Error('Jacobi eigensolver did not converge');
}

export const scaleEdge = (lambda, n) => n ** (2/3) * (lambda - 2);
export const unscaleEdge = (height, n) => 2 + height * n ** (-2/3);
export const matrixTime = (tau, n) => 2 * tau * n ** (-1/3);

// Draw H(0) directly from the stationary law, then follow exact OU transitions
// between the discrete observation times. Lines in the view join the samples.
export function trace(n, seed, steps = STEPS) {
  const matrix = hermitian(n);
  const normal = normalStream(seed);
  const rows = new Float64Array((steps + 1) * n);
  const dt = matrixTime(TIME_SPAN / steps, n);
  for (let time = 0; time <= steps; time++) {
    update(matrix, time ? dt : Infinity, normal);
    rows.set(eigenvalues(matrix), time * n);
  }
  return rows;
}
