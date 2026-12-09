import test from 'node:test';
import assert from 'node:assert/strict';
import { booleanLattice, chain, covers, elements, fork, implication, includes, join, meet, size, subset } from './model.js';

test('自由ブール代数の元数と被覆', () => {
  for (const [n, expected] of [[1, 4], [2, 16], [3, 256], [4, 65536]]) {
    const lattice = booleanLattice(n);
    const vertices = elements(lattice);
    assert.equal(vertices.length, expected);
    for (const a of vertices) {
      assert.equal(covers(lattice, a).length, 2 ** n - size(a));
      for (const b of covers(lattice, a)) assert(subset(a, b) && size(b) - size(a) === 1);
      const complement = implication(lattice, a, 0);
      assert.equal(meet(a, complement), 0);
      assert.equal(join(a, complement), lattice.universe);
    }
  }
});

test('有限例の束演算・擬補元・随伴', () => {
  for (const lattice of [booleanLattice(1), booleanLattice(2), booleanLattice(3), chain, fork]) {
    const vertices = elements(lattice);
    for (const a of vertices) for (const b of vertices) {
      const arrow = implication(lattice, a, b);
      assert(includes(lattice, arrow));
      for (const c of vertices) {
        assert.equal(subset(meet(c, a), b), subset(c, arrow));
        assert.equal(subset(c, meet(a, b)), subset(c, a) && subset(c, b));
        assert.equal(subset(join(a, b), c), subset(a, c) && subset(b, c));
      }
    }
  }
  assert.equal(implication(chain, 2, 0), 0);
  assert.equal(implication(chain, implication(chain, 2, 0), 0), 3);
  assert.equal(join(2, implication(chain, 2, 0)), 2);
});
