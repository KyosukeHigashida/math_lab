import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_TILES, fibonacci, initial, eligibleSides, attachSquare, candidateSizes } from './model.js';

test('every possible attachment history produces the exact rectangle without holes or overlaps', () => {
  const frontier = [initial()];
  for (const state of frontier) {
    const { rectangle, squares, area } = state;
    const n = squares.length, long = fibonacci(n + 1);
    assert.deepEqual(squares.map(s => s.size), Array.from({length:n}, (_,i) => fibonacci(i+1)));
    assert.deepEqual([rectangle.width, rectangle.height].sort((a,b) => a-b), [fibonacci(n), long]);
    assert.equal(area, rectangle.width * rectangle.height);
    const covered = new Set();
    for (const square of squares) for (let y = square.y; y < square.y + square.size; y++) {
      for (let x = square.x; x < square.x + square.size; x++) {
        assert(x >= rectangle.x && y >= rectangle.y && x < rectangle.x + rectangle.width && y < rectangle.y + rectangle.height);
        const key = `${x},${y}`;
        assert(!covered.has(key));
        covered.add(key);
      }
    }
    assert.equal(covered.size, area);
    const sides = eligibleSides(state);
    assert.equal(sides.length, n === 1 ? 4 : n === MAX_TILES ? 0 : 2);
    for (const side of sides) {
      const choices = candidateSizes(state);
      assert.equal(new Set(choices).size, 3);
      for (const size of choices) {
        assert.equal(Boolean(attachSquare(state,side,size)),size === long);
      }
      frontier.push(attachSquare(state, side, long));
    }
  }
  assert.equal(frontier.filter(state => state.area === 714).length,256);
});

test('opposite attachments grow in different directions and prior stages remain intact', () => {
  const start = initial();
  const rectangle = attachSquare(start,'right',1);
  assert.equal(attachSquare(rectangle,'right',1),null,'a short-edge extension is outside the rule');
  assert.deepEqual(attachSquare(rectangle,'top',2).rectangle,{x:0,y:-2,width:2,height:3});
  assert.deepEqual(attachSquare(rectangle,'bottom',2).rectangle,{x:0,y:0,width:2,height:3});
  assert.deepEqual(rectangle.squares,[{x:0,y:0,size:1},{x:1,y:0,size:1}]);
});
