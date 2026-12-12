import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {restoreWorkspace} from './media/circuit-editor.js';
import {layoutCircuit} from './media/circuit-layout.js';
import {sceneConflicts,sweepScene} from './media/circuit-contact.js';
import {placeScene,right} from './media/circuit-scene.js';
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

test('an inside drag transmits through a trapped external port to the whole owner', () => {
  const fixture=JSON.parse(readFileSync(new URL('./review/geometry-refactor/contact.fixture.json',import.meta.url)));
  const state=restoreWorkspace({version:2,board:fixture.board,places:fixture.positions});
  const natural=layoutCircuit(state,()=>({width:32,height:19}),900);
  const initial=placeScene(state,natural,state.places);
  assert.deepEqual(sceneConflicts(state,initial),[]);
  const moved=sweepScene(state,natural,initial,['h/n1:0'],205,0);
  assert(Math.abs(moved.x-205)<.001, `accepted only ${moved.x} of 205px`);
  assert.deepEqual(sceneConflicts(state,moved.scene),[]);
  assert(right(moved.scene.positions.n1.frame)>right(initial.positions.n1.frame)+100);
  assert(moved.scene.positions.n3.x>initial.positions.n3.x);
  assert.equal(moved.scene.positions['h/n3:0'].x-initial.positions['h/n3:0'].x,
    moved.scene.positions.n3.x-initial.positions.n3.x);
});
