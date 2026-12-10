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

import {
  candidateIds, decodeWorld, domain, judgeWorld, positionStart, puzzles, swapSlots, worldId,
} from './model.js';

test('independent direct predicates agree with every one of the 729 legacy assignments', () => {
  for (const w of worlds()) {
    const [a,b,c,d,e,f] = w;
    const top = [a,b,c], bottom = [d,e,f], count = (row, color) => row.filter(x => x === color).length;
    const redRight = [[a,b],[b,c],[c,null],[d,e],[e,f],[f,null]];
    const columns = [[a,d],[b,e],[c,f]];
    const expected = [
      a===0 && e===1,
      b===2 && d===1 && f===0,
      a===2 && c===1 && e===0,
      a===0 && e===1 && (c===2 || f===2),
      b===1 && e===0 && (c===2 || d===2),
      (a===2 || c===2) && b===0 && f===1,
      top.includes(0) && bottom.every(x=>x===1) && top.includes(2),
      top.every(x=>x===2) && bottom.includes(0) && bottom.includes(1),
      w.includes(2) && top.includes(1) && count(bottom,2)===2 && top.includes(0),
      count(top,0)===1 && bottom.every(x=>x===1) && w.includes(2) && top.includes(1),
      count(bottom,0)===2 && count(w,2)===1 && top.includes(1),
      count(w,0)===1 && count(w,1)===2 && bottom.includes(2),
      b===0 && f===2 && a===1,
      e===0 && f===1 && b===2,
      e===2 && d===1 && top.every(x=>x===0),
      redRight.every(([from,to])=>from!==0 || to===1) && count(w,0)===2,
      columns.some(pair=>pair.includes(2) && pair.includes(0)) && count(w,0)===1,
      columns.every(pair=>!pair.includes(1) || pair.includes(0)) && top.includes(1) && bottom.includes(1) && count(w,0)===3,
      false,
      false,
      bottom.every(x=>x===1) && top.includes(0),
    ];
    assert.deepEqual(levels.map((_, i) => judgeWorld(i,w)),expected);
  }
});

test('part inspections for implication and fixed relation use their own assignments', () => {
  const [implication] = levels[4].clues;
  assert.equal(implication.check(initial).value,true);
  assert.deepEqual(implication.parts[0].inspect(initial),{ value:false,marks:[1] });
  const falseWorld = [0,1,0,0,2,0];
  assert.equal(implication.check(falseWorld).value,false);
  assert.deepEqual(implication.parts[0].inspect(falseWorld),{ value:true,marks:[1] });
  const [relation] = levels[12].clues;
  assert.equal(relation.check(initial).value,false);
  assert.deepEqual(relation.parts[0].inspect(initial),{ value:true,marks:[0,1] });
  const [quantified] = levels[6].clues;
  assert.deepEqual(quantified.parts[0].inspect([1,0,1,0,0,0]), {marks:[1],label:'円 3個中 1個'});
  const yellow = levels[1].clues[0];
  assert.match(yellow.words,/黄色い/);
});

test('atlas IDs are exact, stable and reversible; conflict and redundancy classify sets', () => {
  const boards = [...worlds()];
  const ids = board => board.reduceRight((sum, c) => 3 * sum + c, 0);
  assert.deepEqual(boards.map(ids),candidateIds(18,[]));
  assert.deepEqual(boards.map(worldId),candidateIds(18,[]));
  assert.deepEqual(boards,boards.map((_, id) => decodeWorld(id)));
  const redCircles = boards.filter(b => b.slice(0,3).every(v=>v===0)).map(ids);
  assert.deepEqual(candidateIds(18,[0]),redCircles);
  assert.equal(candidateIds(18,[1]).length,243);
  assert.deepEqual(candidateIds(18,[0,1]),[]);
  assert.equal(analyze(18,[0,1]),true);
  assert.equal(analyze(18,[0,1,2]),false);
  const blueSquaresAndRed = boards.filter(b => b.slice(3).every(v=>v===1) && b.slice(0,3).includes(0)).map(ids);
  assert.deepEqual(candidateIds(20,[0,2]),blueSquaresAndRed);
  assert.deepEqual(candidateIds(20,[0,1,2]),blueSquaresAndRed);
  assert.notDeepEqual(candidateIds(20,[1,2]),blueSquaresAndRed);
});

test('the four studio questions define checked solution spaces and accept every valid answer', () => {
  assert.equal(puzzles.length,25);
  assert.equal(judgeWorld(21,initial),false);
  assert.deepEqual(solutions(21),[...worlds()].filter(b => b[0] === b[4] &&
    b.slice(0,3).filter(v=>v===2).length===1 && b.slice(3).includes(1)));
  const layouts = [...domain('position')];
  assert.equal(layouts.length,24);
  assert.equal(new Set(layouts.map(b=>b.join(''))).size,24);
  assert.deepEqual(solutions(22),[[0,2,3,1],[3,2,0,1]]);
  assert.equal(judgeWorld(22,positionStart),false);
  for (const state of layouts) {
    const [topLeft, topRight, bottomLeft, bottomRight] = state;
    assert.equal(judgeWorld(22,state),topRight===2 && bottomRight===1 && [topLeft,bottomLeft].includes(0));
  }
  assert.deepEqual(swapSlots(swapSlots(positionStart,1,2),1,2),positionStart);

  const matchingMasks = [[0,1,2],[0,2,1],[1,0,2],[1,2,0]]
    .map(layout => layout.reduce((mask, to, from) => mask + 2 ** (from * 3 + to),0)).sort((a,b)=>a-b);
  assert.equal([...domain('connection')].length,512);
  const accepted = [...domain('connection')].filter(mask => judgeWorld(23,mask));
  assert.deepEqual(accepted,matchingMasks);
  assert.deepEqual(solutions(23),matchingMasks);

  const atlas = [...worlds(3)];
  const filtered = filters => atlas.map((board,id)=>[board,id]).filter(([[a,b,c]])=>
    (!filters.includes(0)||a===0) && (!filters.includes(1)||b===c) &&
    (!filters.includes(2)||b===1) && (!filters.includes(3)||[a,b,c].includes(1))).map(([,id])=>id);
  for(let mask=0;mask<16;mask++) {
    const filters = [0,1,2,3].filter(id=>mask&(1<<id));
    const expected = filtered(filters);
    assert.deepEqual(candidateIds(24,filters),expected);
    assert.equal(analyze(24,filters),expected.length===1 && expected[0]===12);
  }
  assert.deepEqual(solutions(24),[[0,1,1]]);
});

test('nested quantifiers retain each bound assignment, including failed and empty ranges', () => {
  for (const board of worlds()) {
    for (const level of [15, 16, 17]) {
      const clue = levels[level].clues[0];
      const { binding } = clue.parts[0].inspect(board);
      const from = board.flatMap((color, id) => color === (level === 17 ? 1 : 0) ? [id] : []);
      const to = board.flatMap((color, id) => color === (level === 16 ? 2 : level === 17 ? 0 : 1) ? [id] : []);
      const relates = (x, y) => level === 15 ? x !== 2 && x !== 5 && y === x + 1 : x % 3 === y % 3;
      assert.deepEqual(binding.from, from);
      assert.deepEqual(binding.to, to);
      if (level === 16) {
        assert.deepEqual(binding.branches, to.map(y => ({
          id: y, matches: from.filter(x => relates(x, y)), passes: from.every(x => relates(x, y)),
        })));
        assert.equal(clue.check(board).value, binding.branches.some(branch => branch.passes));
      } else {
        assert.deepEqual(binding.branches, from.map(x => ({
          id: x, matches: to.filter(y => relates(x, y)), passes: to.some(y => relates(x, y)),
        })));
        assert.equal(clue.check(board).value, binding.branches.every(branch => branch.passes));
      }
    }
  }
});
