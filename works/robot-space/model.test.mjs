import assert from 'node:assert/strict';
import test from 'node:test';
import {isAllowed,segmentAllowed,findRoute,clearanceWitness} from './model.js';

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

test('壁・障害物の余裕は接触条件と一致する',()=>{
  assert.deepEqual(clearanceWitness({x:.4,y:2,r:.4},[]),{
    point:{x:0,y:2,boundary:'左の壁'},distance:.4,margin:0,
  });
  const obstacle={x:2,y:2,width:1,height:1};
  const corner=clearanceWitness({x:1.75,y:1.75,r:.3},[obstacle]);
  assert.deepEqual(corner.point,{x:2,y:2,boundary:'障害物'});
  assert(Math.abs(corner.distance-Math.sqrt(2)/4)<1e-12);
  for(const x of [.3,.4,.41,1.5,2,2.1,3.3]) {
    const point={x,y:2,r:.4};
    assert.equal(isAllowed(point,[obstacle]),clearanceWitness(point,[obstacle]).margin>1e-10);
  }
});
