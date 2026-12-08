import test from 'node:test';
import assert from 'node:assert/strict';
import { RULES, key, normalize, transform, specimens, classify, canonical, alignment } from './model.js';

test('fixed, one-sided and free enumerations agree with known orders 1–6', () => {
  const expected = [[1,1,1],[2,1,1],[6,2,2],[19,7,5],[63,18,12],[216,60,35]];
  for (let n = 1; n <= expected.length; n++) {
    const shapes = specimens(n);
    assert.deepEqual(RULES.map(rule => classify(shapes, rule).length), expected[n - 1]);
    for (const { cells, id } of shapes) {
      assert.equal(cells.length, n);
      assert.equal(new Set(cells.map(cell => cell.join(','))).size, n);
      assert.equal(key(cells), id);
      const seen = new Set([cells[0].join(',')]);
      for (let round=0; round<n; round++) {
        for (const [x,y] of cells) {
          if ([[x-1,y],[x+1,y],[x,y-1],[x,y+1]].some(cell => seen.has(cell.join(',')))) seen.add([x,y].join(','));
        }
      }
      assert.equal(seen.size, n);
    }
  }
});

test('translation normalization and exact distinction between a chiral piece and its reflection', () => {
  const shape = [[0,0],[0,1],[0,2],[1,2]];
  assert.deepEqual(normalize([[12,6],[12,5],[11,6]]), [[1,0],[0,1],[1,1]]);
  assert.equal(key(shape.map(([x,y])=>[x-10,y+6])), key(shape));
  const rotated = transform(shape,1);
  const mirrored = transform(shape,0,true);
  assert.notEqual(canonical(shape,'fixed'), canonical(rotated,'fixed'));
  assert.equal(canonical(shape,'rotation'), canonical(rotated,'rotation'));
  assert.equal(alignment(mirrored,shape,'rotation'), null);
  assert.deepEqual(alignment(mirrored,shape,'free'), { turns:0, mirrored:true });
});

test('every merging group has an actual alignment and finer partitions split back intact', () => {
  for (const rule of RULES) {
    const shapes = specimens(5);
    for (const { id, members } of classify(shapes, rule)) {
      const representative = members.find(shape => shape.id === id);
      assert(representative);
      for (const member of members) {
        const move = alignment(member.cells, representative.cells, rule);
        assert(move);
        assert.equal(key(transform(member.cells, move.turns, move.mirrored)), representative.id);
        assert.equal(canonical(member.cells, 'free'), canonical(representative.cells, 'free'));
      }
    }
    assert.equal(classify(shapes, rule).flatMap(group => group.members).length, shapes.length);
  }
});
