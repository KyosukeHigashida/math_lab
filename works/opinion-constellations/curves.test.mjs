import { test } from "node:test";
import assert from "node:assert/strict";
import { initialOpinions, updateOpinions, collectOpinions } from "./model.js";
import { partialCurve, smoothCurve } from "./media/curves.js";

function evolve(initial, epsilon) {
  const states = [initial];
  for (let i = 0; i < 120; i++) {
    const result = updateOpinions(states.at(-1), epsilon);
    states.push(result.next);
    if (result.settled) return states;
  }
  return states;
}

test("the default photograph is a complete model run with a single final focus", () => {
  const states = evolve(initialOpinions("uniform", 40721), .30);
  assert.equal(states.length - 1, 5);
  assert.deepEqual(collectOpinions(states.at(-1)).map(group => group.count), [60]);
  const split = evolve(states[0], .15);
  assert.deepEqual(collectOpinions(split.at(-1)).map(group => group.count), [36, 24]);
});

test("both compositions interpolate every update without reversal, overshoot or crossings", () => {
  for (const useTangents of [true, false]) {
    for (const preset of ["uniform", "polar", "skew"]) {
      for (const epsilon of [.02, .04, .10, .15, .21, .50]) {
        const initial = initialOpinions(preset, 513);
        // Drag person 3 past several others and into the same initial value.
        initial[3] = initial[42];
        const order = initial.map((_, i) => i).sort((a, b) => initial[a] - initial[b]);
        const history = evolve(initial, epsilon);
        const curve = smoothCurve(history, null, useTangents);
        for (let t = 0; t < history.length - 1; t++) {
          let previous;
          for (const person of order) {
            const values = curve(t, person);
            const [a,b,c,d] = values;
            assert.equal(a, history[t][person]);
            assert.equal(d, history[t + 1][person]);
            for (let i = 1; i < values.length; i++) {
              assert((values[i] - values[i - 1]) * (d - a) >= -1e-14);
              assert(values[i] >= -1e-14 && values[i] <= 1 + 1e-14);
            }
            if (previous) assert(values.every((value, i) => value >= previous[i] - 1e-14));
            if (t > 0) {
              const [, , priorControl] = curve(t - 1, person);
              assert(Math.abs((a - priorControl) - (b - a)) < 1e-14);
            }
            if (t === history.length - 2) assert.equal(c, d);
            previous = values;
          }
        }
      }
    }
  }
});

test("growing a partial curve preserves the full curve position and the forecast keeps history steady", () => {
  const history = evolve(initialOpinions("uniform"), .21);
  const old = smoothCurve(history.slice(0, 5), history[5]);
  const live = smoothCurve(history.slice(0, 6), history[6]);
  for (let p = 0; p < 60; p++) {
    assert.deepEqual(old(3,p), live(3,p));
    const controls = live(4,p);
    const prefix = partialCurve(controls, .7);
    assert(Math.abs(partialCurve(prefix, .4)[3] - partialCurve(controls, .28)[3]) < 1e-14);
  }
});
