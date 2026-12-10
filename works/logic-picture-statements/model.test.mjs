import test from 'node:test';
import assert from 'node:assert/strict';
import { initial, evaluate, inspect, edit, editFree, newFreeWorld, visibleStatements } from './model.js';

test('fixed statements match finite semantics for all colorings',()=>{
  for(let code=0;code<3**initial.length;code++){
    const world=initial.map((obj,i)=>({...obj,color:Math.floor(code/3**i)%3}));
    assert.deepEqual([0,1,2,3,4,5,6].map(index=>evaluate(world,index).value),[
      world[0].color===0,true,world[0].color===0||world[1].color===0,
      world[0].color===0&&world[1].color===0,world[2].color!==0&&world[4].color!==0,true,false,
    ]);
  }
});

test('individual reference, scope and whole evaluation are independent',()=>{
  assert.equal(evaluate(initial,3).marks.b,'against');
  assert.equal(evaluate(initial,4).marks.c,'against');
  assert.equal(inspect(initial,4,'not','a').value,true);
  assert.equal(evaluate(initial,4).value,false);
  assert.equal(inspect(initial,3,'red','b').value,false);
  assert.equal(inspect(initial,3,'red','a').value,true);
  assert.equal(inspect(initial,3,'red','absent').value,null);
  assert.equal(evaluate(initial.map(obj=>({...obj,shape:2})),3).value,true);
  const shaped=edit(initial,'a','shape');
  assert.deepEqual(Object.keys(evaluate(shaped,1).marks),['a']);
  assert.equal(inspect(shaped,1,'a','b').object.id,'a');
  assert.equal(evaluate(shaped,0).value,true);
  assert.equal(evaluate(shaped,1).value,false);
});

test('committed positions determine the left-half predicate; an occupied cell swaps',()=>{
  const swapped=edit(initial,'a','position',{x:2,y:0});
  assert.deepEqual(swapped.slice(0,2).map(({id,x})=>[id,x]),[['a',2],['b',0]]);
  assert.equal(evaluate(swapped,6).value,true);
  assert.equal(inspect(swapped,6,'left','a').value,true);
  assert.equal(edit(swapped,'a','position',{x:-1,y:0}),swapped);
  assert.equal(edit(swapped,'a','position',{x:2,y:0}),swapped);
  assert.equal(evaluate(edit(initial,'b','position',{x:1,y:0}),6).value,true);
  assert.equal(evaluate(edit(initial,'b','position',{x:2,y:0}),6).value,false);
});

test('free experiments preserve a nonempty universe and have no named references',()=>{
  assert.deepEqual(visibleStatements('free'),[7,8]);
  assert.deepEqual(visibleStatements('color'),[0,1,2,3,4]);
  const fresh = newFreeWorld();
  const empty = fresh.reduce((world,object)=>editFree(world,'remove',object.id),fresh);
  assert.equal(empty.length,12);
  assert.equal(empty.some(o=>o.active),false);
  assert.deepEqual([7,8].map(index=>evaluate(empty,index).value),[true,false]);
  const red=editFree(empty,'add',0);
  assert.deepEqual([7,8].map(index=>evaluate(red,index).value),[true,true]);
  const blue=editFree(empty,'add',1);
  assert.deepEqual([7,8].map(index=>evaluate(blue,index).value),[false,false]);
  const mixed=editFree(blue,'add',0);
  assert.deepEqual([7,8].map(index=>evaluate(mixed,index).value),[false,true]);
  const filled=Array.from({ length:12 }).reduce(world=>editFree(world,'add',0),empty);
  assert.equal(editFree(filled,'add',0),filled);
  assert.equal(editFree(empty,'add',3),empty);
  assert.equal(editFree(empty,'remove','a'),empty);
});
