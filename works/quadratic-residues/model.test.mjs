import assert from 'node:assert/strict';
import test from 'node:test';
import { cover, exponentTable, fields, gcd, key, liftDisplacement, makeField, mod, unwrapTurn } from './model.js';

test('all fields have additive inverses, multiplicative inverses and distributivity', () => {
  for (const q of fields) {
    const f = makeField(q);
    assert.equal(new Set(f.elements.map(key)).size, q);
    for (const x of f.elements) {
      assert.equal(f.add(x, f.negate(x)), f.zero);
      assert.equal(f.multiply(x, f.zero), f.zero);
      assert.equal(f.multiply(x, f.one), x);
      if (x !== f.zero) assert.equal(f.multiply(x, f.inverse(x)), f.one);
      for (const y of f.elements) for (const z of f.elements) {
        assert.equal(f.multiply(x, f.multiply(y, z)), f.multiply(f.multiply(x, y), z));
        assert.equal(f.multiply(x, f.add(y, z)), f.add(f.multiply(x, y), f.multiply(x, z)));
      }
    }
  }
  assert.throws(() => makeField(15), RangeError);
  assert.throws(() => makeField(2), RangeError);
});

test('extension characteristics and basis relations are not integer modular 9 or 25', () => {
  for (const [q, p, constant] of [[9, 3, 1], [25, 5, 2]]) {
    const f = makeField(q);
    const t = f.elements.find(([a, b]) => a === 0 && b === 1);
    assert.deepEqual(f.square(t), [p - constant, 0]);
    assert.equal(Array.from({ length: p }).reduce(a => f.add(a, f.one), f.zero), f.zero);
    assert.equal(Array.from({ length: p }, (_, a) => mod(a ** 2 + constant, p)).includes(0), false);
    assert.equal(f.order(f.defaultGenerator), q - 1);
  }
  const f = makeField(9);
  assert.deepEqual(f.defaultGenerator, [1, 1]);
  assert.deepEqual(f.square(f.defaultGenerator), [0, 2]);
  assert.throws(() => f.inverse(f.zero), RangeError);
});

test('orders, totients, all generator coordinates and multiplication agree', () => {
  for (const q of fields) {
    const f = makeField(q);
    const totient = Array.from({ length: f.n }, (_, k) => k).filter(k => gcd(k, f.n) === 1).length;
    assert.equal(f.generators.length, totient);
    for (const g of f.generators) {
      const table = exponentTable(f, g);
      assert.equal(new Set(table.sequence.map(key)).size, f.n);
      for (let i = 0; i < f.n; i++) {
        const x = table.at(i);
        assert.equal(table.index(x), i);
        assert.equal(f.order(x), f.n / gcd(i, f.n));
        assert.equal(f.orbit(x).at(-1) && f.multiply(f.orbit(x).at(-1), x), f.one);
        assert.equal(table.at(table.squareIndex(i)), f.square(x));
        for (let j = 0; j < f.n; j++) assert.equal(f.multiply(x, table.at(j)), table.at(i + j));
      }
    }
    assert.throws(() => exponentTable(f, f.one), RangeError);
  }
});

test('square fibers are a distinct classification from primitive roots', () => {
  for (const q of fields) {
    const f = makeField(q);
    const table = exponentTable(f);
    assert.deepEqual(f.roots(f.zero), [f.zero]);
    assert.equal(f.character(f.zero), 0);
    let squares = 0;
    for (const value of f.nonzero) {
      const roots = f.elements.filter(x => f.multiply(x, x) === value);
      assert.deepEqual(f.roots(value), roots);
      const even = table.index(value) % 2 === 0;
      assert.equal(roots.length, even ? 2 : 0);
      assert.equal(f.character(value), even ? 1 : -1);
      if (even) {
        squares++;
        assert.equal(f.negate(roots[0]), roots[1]);
      }
    }
    assert.equal(squares, f.n / 2);
  }
  const nine = makeField(9);
  assert.equal(nine.nonzero.filter(x => nine.character(x) === -1 && nine.order(x) === 8).length, 4);
  const thirteen = makeField(13);
  const table = exponentTable(thirteen);
  assert.deepEqual(thirteen.nonzero.filter(x => thirteen.character(x) === -1 && thirteen.order(x) !== 12)
    .map(table.index).sort((a, b) => a - b), [3, 9]);
});

test('unwrapped circle has degree two and lower-loop monodromy', () => {
  const start = .11;
  let lower = start * 2;
  let upper = start;
  for (let i = 1; i <= 32; i++) {
    const next = unwrapTurn(lower, mod(start * 2 + i / 16, 1));
    upper = liftDisplacement(upper, 'lower', next - lower);
    lower = next;
    if (i === 16) assert(Math.abs(upper - cover(start).second) < 1e-12);
  }
  assert(Math.abs(upper - (start + 1)) < 1e-12);
  assert.equal(cover(1.25).lower - cover(.25).lower, 2);
  assert(Math.abs(unwrapTurn(.01, .99) - (-.01)) < 1e-12);
  assert.equal(liftDisplacement(.25, 'upper', -1), -.75);
});
