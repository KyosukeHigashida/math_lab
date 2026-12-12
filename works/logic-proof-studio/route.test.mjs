import {test} from 'node:test';
import assert from 'node:assert/strict';
import {boundaryPoint,minimumRadius,regularCurve,routedWire,simpleRoute,wireRoute} from './media/circuit-route.js';

const start={x:0,y:0};
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);

function check(route,end) {
  assert.deepEqual(route.curves[0][0],start);
  assert.deepEqual(route.curves.at(-1)[3],end);
  assert(route.curves.every(regularCurve));
  assert(simpleRoute(route.curves));

}

test('return paths stay regular in all quadrants, including aligned terminals',()=>{
  for(const y of [-280,-110,-40,-10,0,10,110]) for(const x of [-140,-45,-14,-2,0,2,14,45,140]) {
    const end={x,y};
    const route=wireRoute(start,end);
    if(!x&&!y){assert.deepEqual(route.curves,[]);assert.deepEqual(route.points,[start]);continue;}
    check(route,end);
    if(y<=-40) assert(minimumRadius(route.curves)>=1);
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

test('small pointer steps produce a continuous regular route across left/right and up/down reversals',()=>{
  const sequences=[
    Array.from({length:121},(_,i)=>({x:i-60,y:-85})),
    Array.from({length:129},(_,i)=>({x:98,y:56-i})),
  ];
  for(const sequence of sequences) {
    let old;
    for(const end of sequence) {
      const route=wireRoute(start,end);
      check(route,end);
      const current=dense(route.points);
      if(old) assert(Math.max(directedDistance(current,old),directedDistance(old,current))<4);
      old=current;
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
  assert.equal(wireRoute(start,end,[],[obstacle]).d,route.d);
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

test('a cubic with a stationary endpoint is rejected by the independent derivative check',()=>{
  const route=wireRoute(start,{x:25,y:-110});
  const curve=structuredClone(route.curves[0]);
  curve[1]=curve[0];
  assert.equal(regularCurve(curve),false);
});

test('an adjacent assumption label does not flip the detour during an ordinary return sweep',()=>{
  const source={x:387,y:40};
  const label={x:448,y:.5,width:26,height:19,key:'given',soft:true};
  let previous;
  for(let y=40;y>=-30;y-=2) {
    const route=wireRoute(source,{x:554,y},[],[label]);
    assert(simpleRoute(route.curves));
    const sampled=dense(route.points);
    assert(sampled.every(p=>p.x<=448||p.x>=474||p.y<=.5||p.y>=19.5));
    assert(minimumRadius(route.curves)>=1);
    if(previous) assert(Math.max(directedDistance(sampled,previous),directedDistance(previous,sampled))<16);
    previous=sampled;
  }
});
