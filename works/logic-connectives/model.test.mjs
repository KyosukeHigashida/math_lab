import test from 'node:test';
import assert from 'node:assert/strict';
import { initial, implication, evaluate, deMorganRules, field } from './model.js';

const truth = {and:'0001', or:'0111', implies:'1101', iff:'1001'};
const flags = [false, true];

test('all connectives and negation scopes match independent four-case truth tables', () => {
  for (const [operator, table] of Object.entries(truth)) {
    for (const red of flags) for (const circle of flags) {
      for (const left of flags) for (const right of flags) for (const whole of flags) {
        const expectedLeft = left ? !red : red;
        const expectedRight = right ? !circle : circle;
        const index = Number(expectedLeft) * 2 + Number(expectedRight);
        const rule = { ...initial, operator, left, right, whole };
        const expectedWhole = table[index] === (whole ? '0' : '1');
        assert.equal(evaluate({red,circle}, rule), expectedWhole);
        assert.equal(evaluate({red,circle}, rule, 'left'), expectedLeft);
        assert.equal(evaluate({red,circle}, rule, 'right'), expectedRight);
      }
    }
  }
});

test('material implication and inspection preserve different extensions over the specimen field', () => {
  const full = field.filter(object => evaluate(object, implication)).map(object => object.id);
  const antecedent = field.filter(object => evaluate(object, implication, 'left')).map(object => object.id);
  const failures = field.filter(object => !full.includes(object.id));
  assert.equal(full.length, 9);
  assert.equal(antecedent.length, 6);
  assert(failures.every(({red,circle}) => red && !circle));
  const blueSquare = field.find(object => !object.red && !object.circle);
  const redSquare = field.find(object => object.red && !object.circle);
  assert.equal(evaluate(blueSquare, implication), true);
  assert.equal(evaluate(blueSquare, implication, 'left'), false);
  assert.equal(evaluate(redSquare, implication), false);
  assert.equal(evaluate(redSquare, implication, 'left'), true);
});

test('De Morgan truth agrees for every assignment while its left subexpressions disagree', () => {
  for (const red of flags) for (const circle of flags) {
    const values = deMorganRules.map(rule => evaluate({red,circle}, rule));
    const parts = deMorganRules.map(rule => evaluate({red,circle}, rule, 'left'));
    assert.deepEqual(values, [!(red && circle), !(red && circle)]);
    assert.deepEqual(parts, [red, !red]);
  }
});
