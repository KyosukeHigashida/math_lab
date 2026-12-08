import test from 'node:test';
import assert from 'node:assert/strict';
import { primes, squareMap } from './model.js';

test('each odd-prime fiber is empty, {0}, or a pair of opposite residues', () => {
  for (const p of primes) {
    const {images, fibers} = squareMap(p);
    assert.deepEqual(fibers[0], [0]);
    for (const fiber of fibers.slice(1)) {
      assert(fiber.length === 0 || fiber.length === 2);
      if (fiber.length === 2) assert.equal(fiber[0] + fiber[1], p);
    }
    assert.equal(fibers.filter(fiber => fiber.length === 2).length, (p - 1) / 2);
    assert.equal(fibers.flat().length, p);
    assert(images.every((y,x) => fibers[y].includes(x)));
  }
});

test('fiber count minus one agrees with Euler’s criterion', () => {
  for (const p of primes) {
    const {fibers} = squareMap(p);
    fibers.forEach((fiber, y) => {
      const residue = Number(BigInt(y) ** BigInt((p - 1) / 2) % BigInt(p));
      assert.equal(fiber.length - 1, residue === p - 1 ? -1 : residue);
    });
  }
  assert.throws(() => squareMap(9), RangeError);
});
