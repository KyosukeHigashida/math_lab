import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,evaluate,edit} from './model.js';
test('fixed statements match finite semantics for all colorings',()=>{
  for(let code=0;code<3**initial.length;code++){
    const world=initial.map((obj,i)=>({...obj,color:Math.floor(code/3**i)%3}));
    assert.deepEqual([0,1,2,3,4,5].map(index=>evaluate(world,index).value),[
      world[0].color===0,true,world[0].color===0||world[1].color===0,
      world[0].color===0&&world[1].color===0,world[2].color!==0&&world[4].color!==0,true,
    ]);
  }
});
test('counterexample and witnesses remain tied to named objects',()=>{
  assert.equal(evaluate(initial,3).marks.b,'against');
  assert.equal(evaluate(initial,4).marks.c,'against');
  const empty=initial.map(obj=>({...obj,shape:2}));
  assert.equal(evaluate(empty,3).value,true);
  const swapped=edit(initial,'a','position',{x:2,y:0});
  assert.deepEqual(swapped.slice(0,2).map(({id,x})=>[id,x]),[['a',2],['b',0]]);
  assert.deepEqual(Object.keys(evaluate(edit(initial,'a','shape'),1).marks),['a']);
});
