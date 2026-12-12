import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {restoreWorkspace} from './media/circuit-editor.js';
import {layoutCircuit} from './media/circuit-layout.js';
import {resolveScene,rigidMembers,sceneConflicts,sweepScene} from './media/circuit-contact.js';
import {bottom,placeScene,right,terminalBox,translatedPlace} from './media/circuit-scene.js';
import {test} from 'node:test';
import {minimumRadius, wireRoute} from './media/circuit-route.js';

test('revisiting the same endpoints after an orbit removes incidental winding', () => {
  const start = {x:0, y:0};
  const end = {x:130, y:100};
  const initial = wireRoute(start,end);
  let route = initial;
  let from=end;
  for(const to of [{x:130,y:-110},{x:-130,y:-110},{x:-130,y:100},end]) {
    for(let i=1;i<=28;i++) {
      const next={x:from.x+(to.x-from.x)*i/28,y:from.y+(to.y-from.y)*i/28};
      route=wireRoute(start,next,[],[],{previous:route.memory});
    }
    from=to;
  }
  assert.equal(route.d,initial.d);
});

test('a near-return never makes a subpixel curl during a two-dimensional sweep', () => {
  const start = {x:0, y:0};
  let previous;
  for(let x=-60;x<=60;x+=3) for(let y=-65;y<=25;y+=3) {
    const route=wireRoute(start,{x,y},[],[],{previous});
    assert(minimumRadius(route.curves)>=1, `subpixel bend at (${x}, ${y})`);
    previous=route.memory;
  }
});

function contactSeed() {
  const fixture=JSON.parse(readFileSync(new URL('./review/geometry-refactor/contact.fixture.json',import.meta.url)));
  const state=restoreWorkspace({version:2,board:fixture.board,places:fixture.positions});
  const natural=layoutCircuit(state,()=>({width:32,height:19}),900);
  return {state,natural,initial:placeScene(state,natural,state.places)};
}

test('an inside drag transmits through a trapped external port to the whole owner', () => {
  const {state,natural,initial}=contactSeed();
  assert.deepEqual(sceneConflicts(state,initial),[]);
  const moved=sweepScene(state,natural,initial,['h/n1:0'],205,0);
  assert(Math.abs(moved.x-205)<.001, `accepted only ${moved.x} of 205px`);
  assert.deepEqual(sceneConflicts(state,moved.scene),[]);
  assert(right(moved.scene.positions.n1.frame)>right(initial.positions.n1.frame)+100);
  assert(moved.scene.positions.n3.x>initial.positions.n3.x);
  assert.equal(moved.scene.positions['h/n3:0'].x-initial.positions['h/n3:0'].x,
    moved.scene.positions.n3.x-initial.positions.n3.x);
});

test('contact cascades have fixed ownership and valid snapshots during a seeded multi-direction sweep', () => {
  const {state,natural,initial}=contactSeed();
  const board=structuredClone(state.board);
  const active=['h/n1:0'];
  let scene=initial;
  for (const [dx,dy] of [[205,0],[-345,0],[0,310],[0,-430],[526,270],[-330,-106]]) {
    const result=sweepScene(state,natural,scene,active,dx,dy);
    assert(Math.abs(dx-result.x)<.001);
    assert(Math.abs(dy-result.y)<.001);
    assert.deepEqual(sceneConflicts(state,result.scene),[]);
    assert.deepEqual(state.board,board);
    scene=result.scene;
  }
  let seed=601;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32;};
  for(let step=0;step<80;step++) {
    const id=['n1','n2','n3','h/n1:0','n1:0','n2:0','h/n3:0'][Math.floor(random()*7)];
    const dx=Math.round(random()*300-150),dy=Math.round(random()*300-150);
    const movers=state.board.blocks[id]?rigidMembers(state,[id]):[id];
    const result=sweepScene(state,natural,scene,movers,dx,dy);
    assert.deepEqual(sceneConflicts(state,result.scene),[],`step ${step}: ${id}`);
    assert.deepEqual(state.board,board);
    scene=result.scene;
  }
  assert.deepEqual(placeScene(state,natural,scene.positions).positions,scene.positions);
});

test('four starting faces can transmit through an outside terminal already touching the expanding frame', () => {
  const {state,natural,initial}=contactSeed();
  const bounds=initial.positions.n1.frame;
  const outside=initial.positions.n3.frame;
  const point=initial.coordinates.get('n3>');
  const portBox=terminalBox(point,initial.labels.get('n3>'),state.available.get('n3>'));
  for(const [dx,dy] of [[-340,0],[340,0],[0,-340],[0,440]]) {
    const axis=dx?'x':'y',cross=dx?'y':'x',sign=Math.sign(dx||dy);
    const end=dx?right:bottom;
    const middle=(a,key)=>a[key]+a[key==='x'?'width':'height']/2;
    const delta=(a,b)=>axis==='x'?[a,b]:[b,a];
    const positions={...initial.positions};
    const lead=sign>0?end(bounds)-portBox[axis]:bounds[axis]-end(portBox);
    const centered=middle(bounds,cross)-middle(portBox,cross);
    positions['n3>']=translatedPlace(positions['n3>'],...delta(lead,centered));
    const touched=translatedPlace(portBox,...delta(lead,centered));
    const rest=sign>0?end(touched)-outside[axis]+8:touched[axis]-end(outside)-8;
    const align=middle(bounds,cross)-middle(outside,cross);
    for(const id of rigidMembers(state,['n3']).filter(id=>id!=='n3>')) {
      positions[id]=translatedPlace(positions[id],...delta(rest,align));
    }
    const settled=resolveScene(state,natural,placeScene(state,natural,positions)).scene;
    assert.deepEqual(sceneConflicts(state,settled),[]);
    const next=sweepScene(state,natural,settled,['h/n1:0'],dx,dy);
    assert.deepEqual(sceneConflicts(state,next.scene),[]);
    assert(sign*(next.scene.positions.n3.frame[axis]-settled.positions.n3.frame[axis])>20,`${axis} ${sign}`);
    assert(Math.abs((next[axis]-(dx||dy)))<.01,`${axis} ${sign}: ${next[axis]}`);
  }
});

test('a rule port may touch its stem, and it pushes its own box before the formula can overlap',()=>{
  const {state,natural,initial}=contactSeed();
  const id='n2:0';
  const x=initial.positions.n2.x;
  const centered=sweepScene(state,natural,initial,[id],x-initial.positions[id].x,0).scene;
  const moved=sweepScene(state,natural,centered,[id],0,92);
  assert(Math.abs(moved.y-92)<.001);
  assert.deepEqual(sceneConflicts(state,moved.scene),[]);
  assert(moved.contacts.some(contact=>contact.from===id&&contact.to==='n2'));
  assert(moved.scene.positions.n2.y>centered.positions.n2.y+30);
});
