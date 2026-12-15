import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parse} from './model.js';
import {artwork,provenance,captions,pieceSize} from './media/abstract-machine.js';
import {rules} from './media/connection.js';

test('both visual alphabets cover the rule catalog and separate all stock atoms',()=>{
  assert.deepEqual(Object.keys(captions).sort(),Object.keys(rules).sort());
  for(const orbit of [false,true]){
    const art=artwork(orbit);
    const images=Object.keys(rules).map(id=>art.rule(id));
    assert.equal(new Set(images).size,11);
    assert.doesNotMatch(images.join(''),/undefined|NaN/);
    assert.equal(new Set([...'ABCDPQR⊤⊥'].map(x=>art.type(parse(x)))).size,9);
    const sum=parse('A∨A');
    const cases=[undefined,{side:0},{side:1}].map(tag=>art.type(sum,tag));
    assert.equal(new Set(cases).size,3);
    assert.equal((cases[0].match(/fill="none"/g)??[]).length,3);
  }
});
test('projection recovers the injection through a pair without guessing the other input',()=>{
  const blocks={x:{rule:'orR'},p:{rule:'andI'},y:{rule:'andL'}};
  const available=new Map(Object.keys(blocks).map(node=>[node+'>',{node,direction:'out'}]));
  const board={blocks,edges:{'p:0':'x>','y:0':'p>',goal:'y>'}};
  assert.equal(provenance({board,available},'goal').side,1);
  blocks.y.rule='andR';
  assert.equal(provenance({board,available},'goal'),undefined);
});

test('nested puzzle marks use the same bounds for layout and both alphabets',()=>{
  for(const source of ['A∧B','A∨B','A→B','(A∧(B∨C))→((A∧B)∨(A∧C))','(A→B)→((B→C)→(A→C))']){
    const t=parse(source);
    const {w,h}=pieceSize(t);
    for(const orbit of [false,true]){
      const svg=artwork(orbit).type(t);
      assert.ok(svg.includes(`viewBox="${-w/2} ${-h/2} ${w} ${h}"`));
      assert.doesNotMatch(svg,/NaN|undefined/);
    }
    if(t.left.left)assert.ok(h>80);
  }
});

test('nested arrows reserve extra space on both axes without inflating pairs or sums',()=>{
  const simple=pieceSize(parse('A→B'));
  const nested=pieceSize(parse('(A→B)→(B→C)'));
  assert.ok(nested.w-simple.w>=24);
  assert.ok(nested.h-2*simple.h>=8);
  for(const op of ['∧','∨']){
    const child=pieceSize(parse('A'+op+'B'));
    const outer=pieceSize(parse('(A'+op+'B)→(B'+op+'A)'));
    assert.ok(outer.w-child.w<16);
  }
});
