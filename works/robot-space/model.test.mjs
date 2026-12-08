import assert from 'node:assert/strict';
import test from 'node:test';
import {isAllowed,segmentAllowed,findRoute} from './model.js';

const barrier={x:2.35,y:1,width:.72,height:4};
const start={x:.8,y:1},goal={x:5.35,y:1};

test('配置空間の経路は、端点が自由でも障害物や接触を横切れない',()=>{
  assert(isAllowed({...start,r:.4},[barrier]));
  assert(isAllowed({...goal,r:.4},[barrier]));
  assert(!segmentAllowed(start,goal,.4,[barrier]));
  assert(segmentAllowed({...start,y:.5},{...goal,y:.5},.4,[barrier]));
  assert(!segmentAllowed({...start,y:.5},{...goal,y:.5},.5,[barrier]));
  // Distance attained in the middle of an oblique segment at a rectangle vertex.
  const box={x:2,y:2,width:.6,height:.5};
  assert(!segmentAllowed({x:1,y:2.5},{x:2.5,y:1},.36,[box]));
  assert(segmentAllowed({x:1,y:2.5},{x:2.5,y:1},.35,[box]));
});

test('幅1の通路を通る経路のすべての線分が厳密に自由',()=>{
  const low=findRoute(start,goal,.4,[barrier]);
  assert(low.path.length>2);
  assert.deepEqual(low.path[0],start);
  assert.deepEqual(low.path.at(-1),goal);
  assert(low.path.every((p,i)=>i===0||segmentAllowed(low.path[i-1],p,.4,[barrier])));
  assert(low.scanned.length>10);
  assert.deepEqual(findRoute(start,goal,.5,[barrier]).path,[]);
  const moved={...barrier,x:0};
  assert.deepEqual(findRoute(start,goal,.4,[moved]).path,[]);
});
