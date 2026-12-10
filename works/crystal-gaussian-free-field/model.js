const range32 = 2 ** 32;

export function normalStream(seed) {
  let state = seed >>> 0;
  let spare;

  function uniform() {
    state = (state + 0x6d2b79f5) >>> 0;
    let bits = Math.imul(state ^ (state >>> 15), state | 1);
    bits ^= bits + Math.imul(bits ^ (bits >>> 7), bits | 61);
    return (((bits ^ (bits >>> 14)) >>> 0) + 0.5) / range32;
  }

  return () => {
    if (spare !== undefined) {
      const value = spare;
      spare = undefined;
      return value;
    }
    const radius = Math.sqrt(-2 * Math.log(uniform()));
    const angle = 2 * Math.PI * uniform();
    spare = radius * Math.sin(angle);
    return radius * Math.cos(angle);
  };
}

function entry(x, y, side) {
  if (x === y) return 4;
  if (x - y === side) return -1;
  return x - y === 1 && Math.floor(x / side) === Math.floor(y / side) ? -1 : 0;
}

function laplaceFactor(side) {
  const count = side ** 2;
  const stride = side + 1;
  const factor = new Float64Array(count * stride);
  const get = (row, column) => factor[row * stride + row - column];

  for (let row = 0; row < count; row++) {
    const left = Math.max(0, row - side);
    for (let column = left; column <= row; column++) {
      let rest = entry(row, column, side);
      for (let k = left; k < column; k++) rest -= get(row, k) * get(column, k);
      factor[row * stride + row - column] = row === column ? Math.sqrt(rest) : rest / get(column, column);
    }
  }

  function lower(rhs) {
    const answer = new Float64Array(count);
    for (let row = 0; row < count; row++) {
      let rest = rhs[row];
      for (let column = Math.max(0, row - side); column < row; column++) {
        rest -= get(row, column) * answer[column];
      }
      answer[row] = rest / get(row, row);
    }
    return answer;
  }

  function upper(rhs) {
    const answer = new Float64Array(count);
    for (let row = count - 1; row >= 0; row--) {
      let rest = rhs[row];
      for (let column = row + 1; column <= Math.min(count - 1, row + side); column++) {
        rest -= get(column, row) * answer[column];
      }
      answer[row] = rest / get(row, row);
    }
    return answer;
  }

  return { lower, upper };
}

export function dirichletField(side) {
  if (!Number.isInteger(side) || side < 1) throw new RangeError('Interior side must be a positive integer');
  const { lower, upper } = laplaceFactor(side);
  const count = side ** 2;

  return {
    sample(seed) {
      return upper(Float64Array.from({ length: count }, normalStream(seed)));
    },
    greenColumn(probe) {
      if (!Number.isInteger(probe) || probe < 0 || probe >= count) throw new RangeError('Probe is outside the interior');
      const source = new Float64Array(count);
      source[probe] = 1;
      return upper(lower(source));
    },
  };
}

export function influence(green, probe) {
  return green.map(value => value / green[probe]);
}

export function conditioned(sample, response, probe, height) {
  const correction = height - sample[probe];
  return sample.map((value, i) => i === probe ? height : value + correction * response[i]);
}
