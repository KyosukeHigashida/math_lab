import test from 'node:test';
import assert from 'node:assert/strict';
import { alphaKey, examples, identify, redexes, reduce, sameType, typeOf, walk } from './model.js';

test('全収録例のすべての簡約順序で型を保存し、正規形が一致する', () => {
  for (const { term, context } of examples) {
    const type = typeOf(term, context);
    const results = [];
    function visit(current) {
      const choices = redexes(current);
      assert(sameType(type, typeOf(current, context)));
      assert.equal(new Set(walk(current).map(({ node }) => node.id)).size, walk(current).length);
      if (!choices.length) results.push(alphaKey(current));
      for (const path of choices) visit(reduce(current, path).term);
    }
    visit(identify(term));
    for (const result of results) assert.deepEqual(result, results[0]);
  }
});

test('由来を持つ複製、未使用仮定、自由変数を残すα変換', () => {
  const [duplicate, unused, capture] = examples.slice(2, 5).map(example => reduce(identify(example.term), ''));
  assert.equal(duplicate.uses.length, 2);
  assert(duplicate.term.children.every(child => child.origin === duplicate.kept.origin));
  assert.equal(unused.uses.length, 0);
  assert.deepEqual(capture.renames.map(({ oldName, name }) => [oldName, name]), [['y', 'y1']]);
  assert.deepEqual(alphaKey(capture.term), ['lambda', 'B', ['free', 'y']]);
});
