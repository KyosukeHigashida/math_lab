import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,evaluate} from './model.js';
test('all color and membership assignments on a 4-object restriction',()=>{
  for(let red=0;red<16;red++)for(let subset=0;subset<16;subset++){
    const objects=initial.slice(0,4).map((obj,i)=>({...obj,red:Boolean(red&(1<<i)),included:Boolean(subset&(1<<i))}));
    const redCount=objects.filter(item=>item.included&&item.red).length;
    const blueCount=objects.filter(item=>item.included&&!item.red).length;
    assert.deepEqual([0,1,2,3].map(i=>evaluate(objects,i,true).value),[blueCount===0,redCount>0,blueCount>0,blueCount>0]);
  }
});
test('one counterexample and a witness in a nonempty world, with a separate empty restriction',()=>{
  assert.equal(evaluate(initial,0,false).focus.id,14);
  assert.equal(evaluate(initial,1,false).focus.id,0);
  const outside=initial.map(item=>({...item,included:false}));
  assert.deepEqual([0,1,2,3].map(i=>evaluate(outside,i,true).value),[true,false,false,false]);
  assert.equal(evaluate(outside,0,false).value,false);
});
