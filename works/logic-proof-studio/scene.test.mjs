import {test} from 'node:test';
import assert from 'node:assert/strict';
import {addNode,circuit,editCircuit,goal,input,output,wireAcross} from './media/circuit.js';
import {restoreWorkspace} from './media/circuit-editor.js';
import {layoutCircuit,placeCircuit} from './media/circuit-layout.js';
import {boundaryPoint,boundaryPosition,routedWire} from './media/circuit-route.js';
import {bottom,migrateScene,placeScene,resizedPlace,right,sceneFromLegacy,translatedPlace} from './media/circuit-scene.js';

const natural=state=>layoutCircuit(state,()=>({width:32,height:19}),600);
const scene=(state,places={})=>placeScene(state,natural(state),places);
const rect=(scene,id)=>scene.positions[id].frame;

test('four directions grow just the necessary edge of every ancestor and never shrink on retreat',()=>{
  const state=editCircuit(circuit('4'),board=>{
    let room;
    for(let i=0;i<3;i++) room=input(addNode(board,'arrowI',room),0);
  });
  const first=scene(state);
  const id='n3:0';
  for(const [dx,dy] of [[-550,0],[550,0],[0,-550],[0,550]]) {
    const grown=scene(state,{...first.positions,[id]:translatedPlace(first.positions[id],dx,dy)});
    assert.equal(grown.coordinates.get('h/n2:0').x,first.coordinates.get('h/n2:0').x);
    assert.equal(grown.coordinates.get('h/n2:0').y,first.coordinates.get('h/n2:0').y);
    assert.equal(grown.coordinates.get(goal).y,first.coordinates.get(goal).y);
    for(const box of ['n1','n2','n3']) {
      const before=rect(first,box), after=rect(grown,box);
      for(const [changed,edge] of [[dx<0,r=>r.x],[dx>0,right],[dy<0,r=>r.y],[dy>0,bottom]]) {
        if(changed) assert.notEqual(edge(after),edge(before));
        else assert.equal(edge(after),edge(before));
      }
    }
    const returned=scene(state,{...grown.positions,[id]:first.positions[id]});
    assert.deepEqual(rect(returned,'n3'),rect(grown,'n3'));
    assert.deepEqual(rect(returned,'n1'),rect(grown,'n1'));
    const node=returned.nodes.find(node=>node.id==='n3');
    const smaller=resizedPlace(returned.positions.n3,node.minimum,'nw',1000,1000);
    assert.equal(right(smaller.frame),right(node.frame));
    assert.equal(bottom(smaller.frame),bottom(node.frame));
    assert(smaller.frame.width>=node.minimum.width);
    assert(smaller.frame.height>=node.minimum.height);
  }
});

test('case rooms keep their own frames and terminals independent across expansion and new saves',()=>{
  const state=editCircuit(circuit('intro'),board=>addNode(board,'orE'));
  const first=scene(state);
  const left='n1:1', rightRoom='n1:2';
  const moved=scene(state,{...first.positions,[left]:translatedPlace(first.positions[left],-280,0)});
  assert.deepEqual(moved.scopes.get(rightRoom),first.scopes.get(rightRoom));
  assert.deepEqual(moved.coordinates.get(rightRoom),first.coordinates.get(rightRoom));
  assert(rect(moved,'n1').x<rect(first,'n1').x);
  const restored=restoreWorkspace(JSON.parse(JSON.stringify({version:2,board:state.board,places:moved.positions})));
  assert.deepEqual(scene(restored,restored.places).positions,moved.positions);
  const collision=scene(state,{...first.positions,[left]:translatedPlace(first.positions[left],280,0)});
  assert(collision.branchCollision);
});

test('legacy placement migrates and a moved connected conclusion preserves the circuit exactly',()=>{
  const state=editCircuit(circuit('0'),board=>{
    const box=addNode(board,'arrowI');
    wireAcross(board,output(box),goal);
    wireAcross(board,'h/n1:0',input(box,0));
  });
  const legacy=restoreWorkspace({version:1,board:state.board,places:{n1:{x:197,y:151,resize:{w:-50}}}});
  const old=placeCircuit(legacy,natural(legacy),legacy.places);
  const world=sceneFromLegacy(old);
  const moved=scene(legacy,{...world,'n1:0':translatedPlace(world['n1:0'],-210,50)});
  assert.equal(moved.coordinates.get('n1:0').x,world['n1:0'].x-210);
  assert.deepEqual(legacy.board,state.board);
});

test('a manual crossing keeps its side and ratio during expansion and has a paired tangent',()=>{
  const old={x:50,y:70,width:110,height:110};
  const position=boundaryPosition(old,{x:93,y:70});
  assert.equal(position.side,'n');
  const expanded={...old,width:210};
  const p=boundaryPoint(expanded,position);
  assert.equal(p.x,50+210*position.t);
  const route=routedWire({x:20,y:25},{x:185,y:140},[expanded],[position],[],{});
  assert.deepEqual(route.crossings[0],{...p,side:'n',index:0});
  const earlier=route.points[29], later=route.points[31];
  assert(earlier.y<p.y && later.y>p.y);
  assert(Math.abs(earlier.x-p.x)<2 && Math.abs(later.x-p.x)<2);
});

test('migration resolves a pre-existing overlap between case branches once',()=>{
  const state=editCircuit(circuit('intro'),board=>{
    const owner=addNode(board,'orE');
    addNode(board,'andI',input(owner,1));
    addNode(board,'andI',input(owner,2));
  });
  const layout=natural(state);
  const old=placeCircuit(state,layout,{n3:{x:-100,y:112}});
  const world=sceneFromLegacy(old);
  const migrated=migrateScene(state,layout,old);
  assert.equal(migrated.branchCollision,false);
  assert.equal(migrated.positions.n2.x,world.n2.x);
  assert(migrated.positions.n3.x>world.n3.x);
  assert.deepEqual(scene(state,migrated.positions).positions,migrated.positions);
});
