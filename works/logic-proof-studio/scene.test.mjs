import {test} from 'node:test';
import assert from 'node:assert/strict';
import {addNode,circuit,editCircuit,goal,input,output,wireAcross} from './media/circuit.js';
import {resolveScene,rigidMembers,sceneConflicts,sweepScene} from './media/circuit-contact.js';
import {geometrySnapshot} from './media/circuit-geometry-state.js';
import {restoreWorkspace} from './media/circuit-editor.js';
import {layoutCircuit,placeCircuit} from './media/circuit-layout.js';
import {boundaryPoint,boundaryPosition,routedWire} from './media/circuit-route.js';
import {bottom,placeScene,resizedPlace,right,sceneFromLegacy,translatedPlace} from './media/circuit-scene.js';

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
  const index=route.curves.findIndex(curve=>curve[3].x===p.x&&curve[3].y===p.y);
  const earlier=route.curves[index][2], later=route.curves[index+1][1];
  assert(earlier.y<p.y && later.y>p.y);
  assert.equal(earlier.x,p.x);
  assert.equal(later.x,p.x);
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
  const migrated=geometrySnapshot(state,layout,{n3:{x:-100,y:112}},[],undefined,true).scene;
  assert.equal(migrated.branchCollision,false);
  assert.equal(migrated.positions.n2.x,world.n2.x);
  assert(migrated.positions.n3.x>world.n3.x);
  assert.deepEqual(scene(state,migrated.positions).positions,migrated.positions);
});

test('a swept drag pushes a chain and leaves it where contact ended',()=>{
  const state=editCircuit(circuit('intro'),board=>{
    addNode(board,'andI');addNode(board,'andI');addNode(board,'andI');
  });
  const layout=natural(state);
  const seed=scene(state);
  const places={...seed.positions};
  places.goal={...places.goal,y:720};
  for(const [i,id] of ['n1','n2','n3'].entries()) {
    const {x,y}=places[id];
    for(const member of rigidMembers(state,[id])) {
      places[member]=translatedPlace(places[member],150+i*178-x,325-y);
    }
  }
  const settled=resolveScene(state,layout,scene(state,places)).scene;
  assert.deepEqual(sceneConflicts(state,settled),[]);
  const movers=rigidMembers(state,['n1']);
  const clear=sweepScene(state,layout,settled,movers,8,0).scene;
  assert.deepEqual(clear.positions.n2,settled.positions.n2);
  const pushed=sweepScene(state,layout,clear,movers,490,0).scene;
  assert.deepEqual(sceneConflicts(state,pushed),[]);
  assert(pushed.positions.n2.x>settled.positions.n2.x+30);
  assert(pushed.positions.n3.x>settled.positions.n3.x+30);
  assert.deepEqual(pushed.positions.goal,settled.positions.goal);
  assert.equal(pushed.positions.n2.y,settled.positions.n2.y);
  assert.equal(pushed.positions.n3.y,settled.positions.n3.y);
  const back=sweepScene(state,layout,pushed,movers,-490,0).scene;
  assert.deepEqual(back.positions.n2,pushed.positions.n2);
  assert.deepEqual(back.positions.n3,pushed.positions.n3);
});

test('a growing case branch pushes the other branch as a rigid subtree',()=>{
  const state=editCircuit(circuit('intro'),board=>{
    const owner=addNode(board,'orE');
    addNode(board,'andI',input(owner,1));
    addNode(board,'andI',input(owner,2));
  });
  const layout=natural(state), initial=resolveScene(state,layout,scene(state)).scene;
  const left='n1:1', other='n1:2';
  const pushed=sweepScene(state,layout,initial,[left],290,0).scene;
  assert.deepEqual(sceneConflicts(state,pushed),[]);
  assert(right(pushed.scopes.get(left))+6<=pushed.scopes.get(other).x+.001);
  const bx=pushed.scopes.get(other).x-initial.scopes.get(other).x;
  assert(bx>30);
  for(const id of [other,'h/'+other,'n3','n3>']) {
    assert(Math.abs(pushed.positions[id].x-initial.positions[id].x-bx)<1e-7);
    assert.equal(pushed.positions[id].y,initial.positions[id].y);
  }
  const back=sweepScene(state,layout,pushed,[left],-280,0).scene;
  assert.deepEqual(back.scopes.get(other),pushed.scopes.get(other));
  assert.deepEqual(back.positions.n1.frame,pushed.positions.n1.frame);
});

test('a pre-existing overlap repairs once and preserves the proof and scope assignments',()=>{
  const original=editCircuit(circuit('0'),board=>{
    const n=addNode(board,'arrowI');
    wireAcross(board,'h/n1:0',input(n,0));
    wireAcross(board,output(n),goal);
  });
  const layout=natural(original), base=scene(original);
  const illegal={...base.positions,goal:{x:base.positions.n1.x,y:base.positions.n1.y}};
  const restored=restoreWorkspace({version:2,board:original.board,places:illegal});
  const raw=scene(restored,restored.places);
  assert(sceneConflicts(restored,raw).length);
  const fixed=resolveScene(restored,layout,raw);
  assert(fixed.moved.length);
  assert.deepEqual(sceneConflicts(restored,fixed.scene),[]);
  assert.deepEqual(restored.board,original.board);
  assert.deepEqual(resolveScene(restored,layout,scene(restored,fixed.scene.positions)).moved,[]);
});
