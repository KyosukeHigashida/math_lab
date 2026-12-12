export const fields = Object.freeze([5, 7, 9, 11, 13, 17, 19, 25, 31]);

export const mod = (value, n) => ((value % n) + n) % n;
export const key = ([a, b]) => a + ',' + b;

export function gcd(a, b) {
  while (b) [a, b] = [b, a % b];
  return a;
}

export function name([a, b]) {
  if (!b) return String(a);
  const t = b === 1 ? 't' : b + 't';
  return a ? a + '+' + t : t;
}

export function makeField(q) {
  if (!fields.includes(q)) throw new RangeError('Use a supported odd finite field');
  const p = q === 9 ? 3 : q === 25 ? 5 : q;
  const degree = q === p ? 1 : 2;
  const constant = q === 9 ? 1 : q === 25 ? 2 : 0;
  const elements = Array.from({ length: q }, (_, index) => Object.freeze(
    degree === 1 ? [index, 0] : [Math.floor(index / p), index % p],
  ));
  const element = (a, b) => degree === 1 ? elements[mod(a, p)] : elements[p * mod(a, p) + mod(b, p)];
  const zero = element(0, 0);
  const one = element(1, 0);
  const nonzero = elements.slice(1);
  function add([a, b], [c, d]) { return element(a + c, b + d); }
  function multiply([a, b], [c, d]) { return element(a * c - constant * b * d, a * d + b * c); }
  function negate([a, b]) { return element(-a, -b); }
  function inverse([a, b]) {
    if (!a && !b) throw new RangeError('Zero has no inverse');
    // The norm of a+bt is (a+bt)(a-bt)=a²+constant*b².
    const norm = mod(a * a + constant * b * b, p);
    let inv = 1;
    while (mod(inv * norm, p) !== 1) inv++;
    return element(a * inv, -b * inv);
  }
  function orbit(value) {
    if (!value[0] && !value[1]) throw new RangeError('The multiplicative group excludes zero');
    const points = [one];
    let next = multiply(one, value);
    while (next !== one) {
      points.push(next);
      next = multiply(next, value);
    }
    return points;
  }
  const orders = new Map(nonzero.map(value => [key(value), orbit(value).length]));
  const generators = nonzero.filter(value => orders.get(key(value)) === q - 1);
  const defaultGenerator = q === 9 ? element(1, 1) : generators[0];
  const square = value => multiply(value, value);
  const fibers = new Map(elements.map(value => [key(value), []]));
  for (const value of elements) fibers.get(key(square(value))).push(value);
  const roots = value => fibers.get(key(value));
  const character = value => roots(value).length - 1;
  return {
    q, p, degree, constant, n: q - 1, elements, nonzero, one, zero, defaultGenerator, generators,
    add, multiply, negate, inverse, square, orbit, roots, character, order: value => orders.get(key(value)),
  };
}

export function exponentTable(field, generator = field.defaultGenerator) {
  const sequence = field.orbit(generator);
  if (sequence.length !== field.n) throw new RangeError('Power coordinates require a generator');
  const indices = new Map(sequence.map((value, exponent) => [key(value), exponent]));
  return {
    sequence,
    index: value => indices.get(key(value)),
    at: exponent => sequence[mod(exponent, field.n)],
    squareIndex: exponent => mod(2 * exponent, field.n),
  };
}

export function cover(upper) {
  return { first: upper, second: upper + .5, lower: 2 * upper };
}

export function unwrapTurn(previous, wrapped) {
  return wrapped + Math.round(previous - wrapped);
}

export function liftDisplacement(upper, ring, delta) {
  return upper + delta / (ring === 'lower' ? 2 : 1);
}
