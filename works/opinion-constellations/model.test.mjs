import test from "node:test";
import assert from "node:assert/strict";
import {
  collectOpinions, CONVERGENCE, initialOpinions, neighborhood, opinionHistory, POPULATION, updateOpinions,
} from "./model.js";

test("fixed initial conditions and all updates keep opinions in range and sorted", () => {
  for (const preset of ["uniform", "polar", "skew"]) {
    assert.equal(initialOpinions(preset).length, POPULATION);
    assert.deepEqual(initialOpinions(preset), initialOpinions(preset));
    for (const epsilon of [0.02, 0.15, 0.5]) {
      let opinions = initialOpinions(preset);
      for (let t = 0; t < 30; t++) {
        opinions = updateOpinions(opinions, epsilon).next;
        assert(opinions.every((value, index) => value >= 0 && value <= 1
          && (index === 0 || value >= opinions[index - 1])));
      }
    }
  }
});

test("unanimous opinions stay fixed and epsilon one gives unanimity in one step", () => {
  assert.deepEqual(updateOpinions([0.5, 0.5, 0.5], 0.02), {
    next: [0.5, 0.5, 0.5], displacement: 0, settled: true,
  });
  assert.deepEqual(updateOpinions([0.25, 1, 0.25, 0.5], 1).next, [0.5, 0.5, 0.5, 0.5]);
});

test("references include the boundary and use the old snapshot for every person", () => {
  const start = [0, 0.25, 0.5, 1];
  assert.deepEqual(neighborhood(start, 1, 0.25), [0, 1, 2]);
  assert.deepEqual(updateOpinions(start, 0.25).next, [0.125, 0.25, 0.375, 1]);
  assert.deepEqual(start, [0, 0.25, 0.5, 1]);
  // The center has three references and the end points have two, so the mean can change.
  assert.notEqual(updateOpinions([0, 0.125, 0.375], 0.25).next.reduce((a, b) => a + b, 0), 0.5);
});

test("grouping counts close opinions without chaining past the tolerance", () => {
  assert.deepEqual(collectOpinions([CONVERGENCE / 2, 0, CONVERGENCE * 1.2, 0.9])
    .map(group => group.count), [2, 1, 1]);
});

test("the two fixed widths keep the seed and yield one or two terminal bundles", () => {
  const seed = initialOpinions("uniform");
  const original = seed.slice();
  const sizes = ({ history }) => collectOpinions(history.at(-1)).map(group => group.count);
  const broad = opinionHistory(seed, .30);
  const narrow = opinionHistory(seed, .15);
  assert(broad.settled && narrow.settled);
  assert.equal(broad.history.length, 6);
  assert.equal(narrow.history.length, 12);
  assert.deepEqual(sizes(broad), [60]);
  assert.deepEqual(sizes(narrow), [36, 24]);
  assert.deepEqual(opinionHistory(seed, .30), broad);
  assert.deepEqual(seed, original);
  seed[19] += .08;
  assert.deepEqual(opinionHistory(seed, .15).history[0], seed);
});
