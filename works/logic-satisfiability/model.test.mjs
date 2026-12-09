import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,levels,worlds,solutions,analyze} from './model.js';
test('each of 21 questions has the intended solution status on the whole domain',()=>{
  const space=[...worlds()];
  assert.equal(new Set(space.map(board=>board.join(''))).size,729);
  assert.equal(levels.length,21);
  levels.forEach(({kind,clues},level)=>{
    const found=solutions(level);
    assert.equal(found.length>0,kind!=='conflict',String(level));
    if(kind==='build')assert(!clues.every(clue=>clue.check(initial).value), `Puzzle ${level+1} must start unsolved`);
    for(const world of space)assert.equal(found.some(board=>board.every((v,i)=>v===world[i])),
      clues.every(clue=>clue.check(world).value));
  });
  assert.equal(analyze(18,[0,1]),true);
  assert.equal(analyze(18,[0,1,2]),false);
  assert.equal(analyze(19,[0,1]),true);
  assert.equal(analyze(20,[1]),true);
  assert.equal(analyze(20,[0]),false);
});
test('color counts for the illustrated puzzle and immediate-right boundary',()=>{
  const values=solutions(9);
  assert.equal(values.length,6);
  for(const world of values){
    assert.deepEqual([...world.slice(0,3)].sort(),[0,1,2]);
    assert.deepEqual(world.slice(3),[1,1,1]);
  }
  assert.equal(levels[15].clues[0].check([0,1,2,0,1,2]).value,true);
  assert.equal(levels[15].clues[0].check([2,1,0,1,1,2]).value,false);
});
