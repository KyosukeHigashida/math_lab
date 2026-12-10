/** A standard normal source with reproducible finite-session seeds. */
export function normalSource(seed) {
  let state = seed >>> 0;
  let held = null;
  function uniform() {
    state = (state + 0x6d2b79f5) >>> 0;
    let m = Math.imul(state ^ (state >>> 15), state | 1);
    m ^= m + Math.imul(m ^ (m >>> 7), m | 61);
    return ((m ^ (m >>> 14)) >>> 0) / 4294967296;
  }
  return () => {
    if (held !== null) {
      const value = held;
      held = null;
      return value;
    }
    const radius = Math.sqrt(-2 * Math.log(1 - uniform()));
    const angle = 2 * Math.PI * uniform();
    held = radius * Math.sin(angle);
    return radius * Math.cos(angle);
  };
}

export function goe(size, normal) {
  const matrix = new Float64Array(size * size);
  const offScale = 1 / Math.sqrt(size);
  for (let row = 0; row < size; row++) {
    for (let column = row; column < size; column++) {
      const value = normal() * offScale * (row === column ? Math.SQRT2 : 1);
      matrix[row * size + column] = value;
      matrix[column * size + row] = value;
    }
  }
  return matrix;
}

/** Exact matrix OU transition. Eigenvalues are reconstructed from the matrix. */
export function evolve(matrix, size, dt, normal) {
  if (!Number.isFinite(dt) || dt < 0) throw new RangeError('Time step must be nonnegative');
  if (!dt) return matrix.slice();
  const noise = goe(size, normal);
  const memory = Math.exp(-dt / 2);
  const innovation = Math.sqrt(-Math.expm1(-dt));
  return matrix.map((value, index) => memory * value + innovation * noise[index]);
}

/** Symmetric Jacobi eigensolver with cyclic sweeps. */
export function spectrum(matrix, size) {
  const a = matrix.slice();
  const norm = Math.hypot(...a);
  const threshold = Math.max(1, norm) * 1e-12;
  for (let sweep = 0; sweep < 60; sweep++) {
    let rotated = false;
    for (let p = 0; p < size - 1; p++) {
      for (let q = p + 1; q < size; q++) {
        const pp = p * size + p;
        const qq = q * size + q;
        const pq = p * size + q;
        const off = a[pq];
        if (Math.abs(off) <= threshold) continue;
        const tau = (a[qq] - a[pp]) / (2 * off);
        const tangent = (tau >= 0 ? 1 : -1) / (Math.abs(tau) + Math.hypot(1, tau));
        const cosine = 1 / Math.hypot(1, tangent);
        const sine = tangent * cosine;
        for (let r = 0; r < size; r++) {
          if (r === p || r === q) continue;
          const rp = a[r * size + p];
          const rq = a[r * size + q];
          a[r * size + p] = a[p * size + r] = cosine * rp - sine * rq;
          a[r * size + q] = a[q * size + r] = sine * rp + cosine * rq;
        }
        a[pp] -= tangent * off;
        a[qq] += tangent * off;
        a[pq] = a[q * size + p] = 0;
        rotated = true;
      }
    }
    if (!rotated) return Array.from({ length: size }, (_, index) => a[index * size + index]).sort((a, b) => a - b);
  }
  throw new Error('Jacobi solver did not converge');
}

export function run(size, seed) {
  const normal = normalSource(seed);
  let matrix = goe(size, normal);
  return {
    initial: spectrum(matrix, size),
    next(dt) {
      matrix = evolve(matrix, size, dt, normal);
      return spectrum(matrix, size);
    },
  };
}

export function semicircle(x) {
  return Math.abs(x) > 2 ? 0 : Math.sqrt(4 - x * x) / (2 * Math.PI);
}

export function bins(columns, low, high, count) {
  const width = (high - low) / count;
  const values = Array(count).fill(0);
  let total = 0;
  for (const sample of columns) {
    for (const value of sample) {
      const index = Math.floor((value - low) / width);
      if (index >= 0 && index < count) values[index]++;
      total++;
    }
  }
  return values.map(value => value / (Math.max(1, total) * width));
}
