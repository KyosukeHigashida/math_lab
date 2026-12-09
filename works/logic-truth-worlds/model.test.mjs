import assert from 'node:assert/strict';
import test from 'node:test';
import { parse, evaluate, dnf, entailment, worlds } from './model.js';

test('標準形は全ての二変数真理集合を再現し、一〜四変数にも適用できる', () => {
  for (const count of [1, 2, 3, 4]) {
    const universe = worlds(count);
    const limit = count < 4 ? 2 ** universe.length : 256;
    for (let mask = 0; mask < limit; mask++) {
      const selected = universe.filter(id => (mask >> id) & 1);
      const expression = parse(dnf(new Set(selected), count), count);
      assert.deepEqual(universe.filter(id => evaluate(expression, id, count)), selected);
    }
  }
});

test('結合子、優先順位、含意の右結合', () => {
  for (const [source, truth] of [
    ['P', [2, 3]], ['¬P', [0, 1]], ['P∧Q', [3]], ['P∨Q', [1, 2, 3]],
    ['P→Q', [0, 1, 3]], ['P↔Q', [0, 3]], ['⊤', [0, 1, 2, 3]], ['⊥', []],
    ['P∨Q∧¬P', [1, 2, 3]], ['P→Q→⊥', [0, 1, 2]]
  ]) {
    assert.deepEqual(worlds(2).filter(id => evaluate(parse(source), id, 2)), truth);
  }
  for (const source of ['(', 'P Q', 'P→', 'R', '()', 'P)']) assert.throws(() => parse(source, 2));
});

test('反例と空虚な真', () => {
  assert.deepEqual(entailment([], parse('P→Q'), 2).counterexamples, [2]);
  assert.deepEqual(entailment([parse('P')], parse('Q'), 2), {
    allowed: [2, 3], counterexamples: [2], valid: false
  });
  assert.deepEqual(entailment([parse('P'), parse('¬P')], parse('⊥'), 2), {
    allowed: [], counterexamples: [], valid: true
  });
});
