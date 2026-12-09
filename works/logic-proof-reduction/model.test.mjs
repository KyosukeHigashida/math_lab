import test from 'node:test';
import assert from 'node:assert/strict';
import { derivation, proofNodes, validDerivation } from './media/derivation.js';
import { nextRedex, pathRange, proofKey, reductionSpace, spaceLayers } from './media/reduction-space.js';
import { alphaKey, examples, identify, redexes, reduce, sameType, typeOf, walk } from './model.js';

test('全収録例のすべての簡約順序で型を保存し、正規形が一致する', () => {
  for (const { term, context } of examples) {
    const type = typeOf(term, context);
    const results = [];
    function visit(current) {
      const choices = redexes(current);
      assert(sameType(type, typeOf(current, context)));
      assert.equal(new Set(walk(current).map(({ node }) => node.id)).size, walk(current).length);
      if (!choices.length) results.push(alphaKey(current));
      for (const path of choices) visit(reduce(current, path).term);
    }
    visit(identify(term));
    for (const result of results) assert.deepEqual(result, results[0]);
  }
});

test('由来を持つ複製、未使用仮定、自由変数を残すα変換', () => {
  const [duplicate, unused, capture] = examples.slice(2, 5).map(example => reduce(identify(example.term), ''));
  assert.equal(duplicate.uses.length, 2);
  assert(duplicate.term.children.every(child => child.origin === duplicate.kept.origin));
  assert.equal(unused.uses.length, 0);
  assert.deepEqual(capture.renames.map(({ oldName, name }) => [oldName, name]), [['y', 'y1']]);
  assert.deepEqual(alphaKey(capture.term), ['lambda', 'B', ['free', 'y']]);
});

test('全頂点の導出を照合し、すべての辺を合法な一手として検証する', () => {
  for (const { term, context } of examples) {
    const initial = identify(term);
    const original = derivation(initial,context);
    const graph = reductionSpace(initial);
    assert(graph.complete);
    const layers=spaceLayers(graph);
    assert.equal(graph.vertices.filter(vertex=>vertex.normal).length,1);
    for (const vertex of graph.vertices) {
      const candidate=derivation(vertex.term,context);
      assert(validDerivation(candidate));
      assert.deepEqual(candidate.given,original.given);
      assert(sameType(candidate.proof.type,original.proof.type));
      assert.equal(proofNodes(candidate.proof).length,vertex.size);
      assert.equal(vertex.normal,!redexes(vertex.term).length);
    }
    for (const edge of graph.edges) {
      const next=reduce(graph.vertices[edge.from].term,edge.path);
      assert.equal(proofKey(next.term),proofKey(graph.vertices[edge.to].term));
      assert(layers[edge.to]>layers[edge.from]);
    }
  }
});

test('箱への代入で外側と内側の同命題を区別し、コピーを使用箇所に対応づける', () => {
  const capture=examples.find(item=>item.title==='箱をまたぐ参照');
  const result=reduce(identify(capture.term),'');
  const derived=derivation(result.term,capture.context);
  assert(validDerivation(derived));
  const free=proofNodes(derived.proof).filter(node=>node.reference?.id==='g:y');
  const bound=proofNodes(derived.proof).filter(node=>node.reference?.id===derived.proof.discharge.id);
  assert.equal(free.length,1);
  assert.equal(bound.length,1);
  assert(sameType(free[0].type,bound[0].type));
  for (const [title,uses] of [['使用なし',0],['一か所へ',1],['二か所へ',2],['三か所へ',3]]) {
    const example=examples.find(item=>item.title===title);
    const term=identify(example.term);
    const step=reduce(term,'');
    assert.equal(step.copies.length,uses);
    assert.equal(new Set(step.copies.map(copy=>copy.root)).size,uses);
    for (const copy of step.copies) {
      assert(step.uses.includes(copy.use));
      assert.equal(copy.lineage.size,walk(step.kept).length);
      assert.equal(copy.lineage.get(step.kept.id),copy.root);
    }
    if (uses===3) assert(walk(step.term).length>walk(term).length);
  }
});

test('複製例の二手と三手が合流し、探索制限のある図は全経路と区別する', () => {
  const example=examples.find(item=>item.title==='複製と順序');
  const initial=identify(example.term);
  const graph=reductionSpace(initial);
  assert.deepEqual(pathRange(graph),[2,3]);
  const traces=[true,false].map(inner=>{
    let current=initial;
    const sizes=[walk(current).length];
    for(let path;(path=nextRedex(current,inner))!==undefined;) {
      current=reduce(current,path).term;
      sizes.push(walk(current).length);
    }
    return { sizes,key:proofKey(current) };
  });
  assert.equal(traces[0].sizes.length,3);
  assert.equal(traces[1].sizes.length,4);
  assert.notEqual(traces[0].sizes[1],traces[1].sizes[1]);
  assert.equal(traces[0].key,traces[1].key);
  const truncated=reductionSpace(initial,2);
  assert.equal(truncated.vertices.length,2);
  assert.equal(truncated.complete,false);
  assert.equal(pathRange(truncated),null);
});
