import assert from "node:assert/strict";
import { test } from "node:test";
import { EXAMPLES, commonUnit, cutRod, makeRods, makeWalk, walkStep } from "./model.js";

const gcd = (left, right) => right ? gcd(right, left % right) : left;
const valueOf = (lengths, coefficients) => coefficients.reduce((sum, c, index) => sum + c * lengths[index], 0);
const total = rods => rods.reduce((sum, rod) => sum + rod.length, 0);

test("each possible subtraction preserves gcd, nonnegativity and the signed witness", () => {
  for (let a = 1; a <= 8; a++) {
    for (let b = 1; b <= 8; b++) {
      for (let c = 1; c <= 8; c++) {
        const initial = [a, b, c];
        const rods = makeRods(initial);
        for (let source = 0; source < 3; source++) {
          for (let target = 0; target < 3; target++) {
            const next = cutRod(rods, source, target);
            if (source === target || rods[source].length > rods[target].length) {
              assert.equal(next, null);
            } else {
              assert.equal(total(rods) - total(next), rods[source].length);
              assert.strictEqual(next[source], rods[source]);
              assert.equal(next.map(rod => rod.length).reduce(gcd), initial.reduce(gcd));
              for (const rod of next) {
                assert(rod.length >= 0);
                assert.equal(valueOf(initial, rod.coefficients), rod.length);
              }
            }
          }
        }
      }
    }
  }
});

test("every example terminates at its exact unit, with a realizable signed walk", () => {
  for (const initial of [...EXAMPLES, [9, 9, 9]]) {
    let rods = makeRods(initial);
    let guard = total(rods);
    while (!commonUnit(rods)) {
      const target = rods.indexOf(rods.reduce((longest, rod) => longest.length >= rod.length ? longest : rod));
      const source = rods.findIndex(rod => rod.length > 0 && rod.length < rods[target].length);
      rods = cutRod(rods, source, target);
      assert(guard-- > 0);
    }
    const unit = commonUnit(rods);
    assert.equal(unit.length, initial.reduce(gcd));
    assert.equal(valueOf(initial, unit.coefficients), unit.length);
    let walk = makeWalk();
    for (const [index, coefficient] of unit.coefficients.entries()) {
      for (let i = 0; i < Math.abs(coefficient); i++) {
        walk = walkStep(walk, Math.sign(coefficient) * initial[index]);
      }
    }
    assert.equal(walk.position, unit.length);
    for (const position of walk.visited) assert.equal(Math.abs(position % unit.length), 0);
  }
});

test("zero remains a labelled slot, and never cuts another rod", () => {
  assert.throws(() => makeRods([1, 1, 0]), RangeError);
  const rods = cutRod(makeRods([7, 7, 7]), 0, 1);
  assert.equal(rods[1].length, 0);
  assert.equal(cutRod(rods, 1, 2), null);
  assert.equal(cutRod(rods, 0, 1), null);
  assert.equal(commonUnit(rods).length, 7);
});

test("a finite exploration records distinct landings, not crossed integers", () => {
  const initial = makeWalk();
  const outbound = walkStep(initial, 42);
  const home = walkStep(outbound, -42);
  assert.deepEqual([...initial.visited], [0]);
  assert.deepEqual([...home.visited], [0, 42]);
  assert.deepEqual(home.last, { start: 42, end: 0, change: -42 });
});
