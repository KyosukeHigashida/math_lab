import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,evaluate,columns,rows,fullBounds,moveCorner,searchOrder} from './model.js';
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

test('a rectangular boundary agrees with the visible cells, including zero area',()=>{
  for(let left=0;left<=columns;left++)for(let right=left;right<=columns;right++)
    for(let top=0;top<=rows;top++)for(let bottom=top;bottom<=rows;bottom++){
      const bounds={left,right,top,bottom};
      const expected=[];
      for(let row=top;row<bottom;row++)for(let col=left;col<right;col++)expected.push(row*columns+col);
      const evidence=evaluate(initial,0,true,bounds);
      assert.deepEqual(evidence.domain.map(({id})=>id),expected);
      assert.equal(evidence.value,!expected.includes(14));
      assert.equal(evaluate(initial,1,true,bounds).value,expected.some(id=>id!==14));
    }
  const start=moveCorner(fullBounds,'start',1.7,2.1);
  const blueOnly=moveCorner(start,'end',2.9,3);
  assert.deepEqual(blueOnly,{left:2,top:2,right:3,bottom:3});
  assert.deepEqual([0,1,2,3].map(i=>evaluate(initial,i,true,blueOnly).value),[false,false,true,true]);
  const empty=moveCorner(blueOnly,'end',-2,-9);
  assert.deepEqual([0,1,2,3].map(i=>evaluate(initial,i,true,empty).value),[true,false,false,false]);
  const redOnly=moveCorner(fullBounds,'end',1,1);
  assert.deepEqual([0,1].map(i=>evaluate(initial,i,true,redOnly).value),[true,true]);
});

test('search stops at decisive evidence or exhausts the domain; negated universality has a witness',()=>{
  const uniform=initial.map(object=>({...object,red:true}));
  const reverse=initial.map(object=>({...object,red:!object.red}));
  assert.equal(searchOrder(evaluate(initial,0,false)).length,15);
  assert.deepEqual(searchOrder(evaluate(initial,1,false)).map(({id})=>id),[0]);
  assert.equal(evaluate(initial,3,false).mark,'証人');
  assert.equal(searchOrder(evaluate(uniform,0,false)).length,24);
  assert.equal(searchOrder(evaluate(uniform,2,false)).length,24);
  assert.deepEqual([0,1].map(i=>evaluate(reverse,i,false).value),[false,true]);
  reverse[14].red=false;
  assert.deepEqual([0,1].map(i=>evaluate(reverse,i,false).value),[false,false]);
  assert.equal(searchOrder(evaluate(reverse,1,false)).length,24);
});
