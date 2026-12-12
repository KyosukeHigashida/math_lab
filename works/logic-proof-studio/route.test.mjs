import {test} from 'node:test';
import assert from 'node:assert/strict';
import {boundaryPoint,minimumRadius,regularCurve,routedWire,savedRoute,simpleRoute,wireRoute} from './media/circuit-route.js';

const start={x:0,y:0};
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);

function check(route,end) {
  assert.deepEqual(route.curves[0][0],start);
  assert.deepEqual(route.curves.at(-1)[3],end);
  assert(route.curves.every(regularCurve));
  assert(simpleRoute(route.curves));
  const [a,b]=route.curves[0], [,,c,d]=route.curves.at(-1);
  assert(Math.abs(a.x-b.x)<1e-8&&b.y>a.y);
  assert(Math.abs(d.x-c.x)<1e-8&&d.y>c.y);
}

test('return paths stay regular in all quadrants, including aligned terminals',()=>{
  for(const y of [-280,-110,-40,-10,0,10,110]) for(const x of [-140,-45,-14,-2,0,2,14,45,140]) {
    const end={x,y};
    const route=wireRoute(start,end);
    if(!x&&!y){assert.deepEqual(route.curves,[]);assert.deepEqual(route.points,[start]);continue;}
    check(route,end);
    if(y<=-40) assert(minimumRadius(route.curves)>.85);
    if(!y&&Math.abs(x)>40) assert(minimumRadius(route.curves)>2);
  }
});

function dense(points) {
  const grid=[];
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],n=Math.max(1,Math.ceil(distance(a,b)));
    for(let j=0;j<n;j++) grid.push({x:a.x+(b.x-a.x)*j/n,y:a.y+(b.y-a.y)*j/n});
  }
  return [...grid,points.at(-1)];
}

const directedDistance=(a,b)=>Math.max(...a.map(p=>Math.min(...b.map(q=>distance(p,q)))));

test('small pointer steps carry a regular route across left/right and up/down reversals',()=>{
  const sequences=[
    Array.from({length:121},(_,i)=>({x:i-60,y:-85})),
    Array.from({length:129},(_,i)=>({x:98,y:56-i})),
  ];
  for(const sequence of sequences) {
    let previous,old;
    for(const end of sequence) {
      const route=wireRoute(start,end,[],[],{previous});
      check(route,end);
      const current=dense(route.points);
      if(old) assert(Math.max(directedDistance(current,old),directedDistance(old,current))<4);
      old=current;
      previous=route.memory;
      assert.equal(wireRoute(start,end,[],[],{previous}).d,route.d);
    }
  }
});

test('a downward wire detours around a card and retains the same path on release',()=>{
  const end={x:0,y:145};
  const obstacle={x:-12,y:47,width:24,height:38};
  const route=wireRoute(start,end,[],[obstacle]);
  check(route,end);
  assert(route.points.some(p=>Math.abs(p.x)>14));
  assert(!dense(route.points).some(p=>Math.abs(p.x)<12&&p.y>47&&p.y<85));
  assert.equal(wireRoute(start,end,[],[obstacle],{previous:route.memory}).d,route.d);
});

test('a full orbit retains its winding without unbounded subdivision',()=>{
  const points=[
    ...Array.from({length:46},(_,i)=>({x:140,y:110-4*i})),
    ...Array.from({length:70},(_,i)=>({x:136-4*i,y:-70})),
    ...Array.from({length:45},(_,i)=>({x:-140,y:-66+4*i})),
    ...Array.from({length:35},(_,i)=>({x:-136+4*i,y:110})),
  ];
  let previous,route;
  for(const end of points) {
    route=wireRoute(start,end,[],[],{previous});
    assert(route.curves.length<=32);
    check(route,end);
    previous=route.memory;
  }
  assert(Math.abs(route.memory.lift-Math.PI/2)>Math.PI*1.9);
  assert.equal(wireRoute(start,points.at(-1),[],[],{previous}).d,route.d);
  for(const end of [...points].reverse()) {
    route=wireRoute(start,end,[],[],{previous:route.memory});
    assert(route.curves.length<=32);
    check(route,end);
  }
  const end=points[0];
  for(let i=0;i<80&&route.settling;i++) route=wireRoute(start,end,[],[],{previous:route.memory,advance:4});
  assert(Math.abs(route.memory.lift)<Math.PI);
});

test('manually selected boundary crossings remain on the requested side in a regular whole route',()=>{
  const room={x:0,y:0,width:120,height:120};
  const outside=[{x:60,y:-30},{x:145,y:60},{x:60,y:150},{x:-40,y:60}];
  const inside=[{x:20,y:23},{x:98,y:93},{x:60,y:60}];
  for(const side of ['n','s','e','w']) for(const t of [.025,.5,.975])
    for(const a of outside) for(const b of inside) {
      const position={side,t};
      const route=routedWire(a,b,[room],[position],[]);
      assert(route.curves.length>0);
      assert(simpleRoute(route.curves));
      assert.deepEqual(route.crossings,[{...boundaryPoint(room,position),side,index:0}]);
    }
});

test('a valid geometric snapshot is reusable and degenerate handles are rejected',()=>{
  const end={x:25,y:-110};
  const wire=wireRoute(start,end);
  const valid=savedRoute(JSON.parse(JSON.stringify(wire.memory)));
  assert.equal(wireRoute(start,end,[],[],{previous:valid}).d,wire.d);
  valid.curves[0][1]=valid.curves[0][0];
  assert.equal(savedRoute(valid),null);
});
