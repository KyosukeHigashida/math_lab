import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,evaluate,deMorganRules} from './model.js';
test('complete connectives with independent truth table including inclusive OR and material implication',()=>{
  const truth={and:'0001',or:'0111',implies:'1101',iff:'1001'};
  for(const [operator,table] of Object.entries(truth))for(const red of [false,true])for(const circle of [false,true]){
    const index=2*Number(red)+Number(circle);
    assert.equal(evaluate({red,circle},{...initial,operator}),table[index]==='1');
    assert.equal(evaluate({red,circle},{...initial,operator,whole:true}),table[index]==='0');
    assert.equal(evaluate({red,circle},{...initial,left:true},'left'),!red);
    assert.equal(evaluate({red,circle},{...initial,right:true},'right'),!circle);
  }
});
test('de Morgan equivalence for every possible assignment',()=>{
  for(const red of [false,true])for(const circle of [false,true]){
    const [a,b]=deMorganRules.map(rule=>evaluate({red,circle},rule));
    assert.equal(a,b);
  }
});
