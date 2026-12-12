import test from "node:test";
import assert from "node:assert/strict";
import {
  dot,
  norm,
  unit,
  cross,
  transport,
  area,
  holonomy,
  wrap,
} from "./model.js";
const close = (a, b) => assert(Math.abs(a - b) < 1e-10);
test("octant area, signed holonomy, reversed loop and edge roundtrip", () => {
  const p = [1, 0, 0],
    q = [0, 1, 0],
    r = [0, 0, 1],
    v = [0, 1, 0];
  close(area([p, q, r]), Math.PI / 2);
  close(holonomy([p, q, r], v), Math.PI / 2);
  close(holonomy([p, r, q], v), -Math.PI / 2);
  transport(q, p, transport(p, q, v)).forEach((x, i) => close(x, v[i]));
});
test("tangency and norm at every intermediate point; Gauss–Bonnet for varied triangles", () => {
  for (let i = 1; i <= 80; i++) {
    const p = unit([1, 0.01 * i, 0.2]),
      q = unit([0.1, 1, 0.003 * i]),
      r = unit([0.002 * i, 0.2, 1]),
      v = unit(cross(p, [0, 0, 1]));
    for (let t = 0; t <= 1; t += 0.1) {
      const at = transport(p, q, p, t),
        w = transport(p, q, v, t);
      close(dot(at, w), 0);
      close(norm(w), 1);
    }
    close(wrap(holonomy([p, q, r], v) - area([p, q, r])), 0);
  }
  assert.throws(() => transport([1, 0, 0], [-1, 0, 0], [0, 1, 0]));
});

test("A heading relative to a great-circle course frame stays constant along the edge", async () => {
  const {courseFrame, arc, transport, dot, norm}=await import('./model.js');
  const a=[1,0,0], b=[0,1,0], h=[0,.6,.8];
  for(const fraction of [0,.21,.5,.89,1]){
    const at=arc(a,b,fraction), moved=transport(a,b,h,fraction);
    const {forward,left}=courseFrame(a,b,at);
    assert(Math.abs(dot(moved,forward)-.6)<1e-10);
    assert(Math.abs(dot(moved,left)-.8)<1e-10);
    assert(Math.abs(dot(at,forward))<1e-10);
    assert(Math.abs(norm(left)-1)<1e-10);
  }
});

test('Sampled patches partition oriented spherical areas without changing their sign', async () => {
  const {sphericalPatch, area, unit, norm}=await import('./model.js');
  const [a,b,c]=[[1,0,0],[0,1,0],[0,0,1]];
  for(const triangle of [[a,b,c],[a,c,b],[unit([1,0,-.3]),unit([-.5,.866,-.3]),unit([-.5,-.866,-.3])]]){
    const patch=sphericalPatch(triangle,9);
    assert.equal(patch.length,81);
    for(const points of patch) for(const p of points) assert(Math.abs(norm(p)-1)<1e-10);
    assert(Math.abs(patch.reduce((sum, tile)=>sum+area(tile),0)-area(triangle))<1e-10);
  }
});

import { lift, travel, angle as transportAngle, signedArea, lorentz, edgePoint, course, triangleProblem } from './model.js';
test('three exact geometries, inverse traversal, and loops of decreasing area',()=>{
  const points=[[-.48,-.29],[.52,-.15],[.16,.62]];
  for(const mode of ['plane','sphere','hyper']) {
    const vertices=mode==='sphere'?[[1,0,0],[0,1,0],[0,0,1]]:points.map(p=>mode==='hyper'?lift(p):p);
    const k={plane:0,sphere:1,hyper:-1}[mode];
    for(const reverse of [false,true]) {
      const at=travel(mode,vertices,reverse,.27,3);
      const s=signedArea(mode,at.sequence.slice(0,3));
      assert(Math.abs(transportAngle(mode,at.start,at.initial,at.v)-k*s)<2e-10);
      for(const t of [.11,.8,1.1,2.8,3]) {
        const now=travel(mode,vertices,reverse,.27,t);
        const dotProduct=mode==='hyper'?lorentz:dot;
        assert(Math.abs(dotProduct(now.v,now.v)-1)<1e-9);
        if(mode!=='plane')assert(Math.abs(dotProduct(now.p,now.v))<1e-9);
      }
    }
    const p=vertices[0],q=vertices[1],v=course(mode,p,q);
    const there=edgePoint(mode,p,q,v,1);
    const back=edgePoint(mode,q,p,there.v,1);
    assert(back.v.every((x,i)=>Math.abs(x-v[i])<1e-10));
    const small=f=>[p,...vertices.slice(1).map(q=>edgePoint(mode,p,q,course(mode,p,q),f).p)];
    if(k) {
      const a=travel(mode,small(.001),false,0,3);
      assert(Math.abs(transportAngle(mode,p,a.initial,a.v)/signedArea(mode,small(.001))-k)<1e-7);
      assert(Math.abs(signedArea(mode,small(.001)))<Math.abs(signedArea(mode,small(.01)))/80);
    }
  }
});

test('an almost antipodal but admissible edge can be followed without interrupting the work',()=>{
  const vertices=[[1,0,0],[-Math.cos(.08),Math.sin(.08),0],[0,0,1]];
  assert.equal(triangleProblem('sphere',vertices),'');
  const carried=travel('sphere',vertices,false,.24,.5);
  assert(Math.abs(dot(carried.p,carried.v))<1e-10);
  assert(Math.abs(norm(carried.v)-1)<1e-10);
  assert.match(triangleProblem('sphere',[[1,0,0],[-1,0,0],[0,0,1]]),/向かい合う/);
  const equator=[0,1,2].map(i=>[Math.cos(i*2*Math.PI/3),Math.sin(i*2*Math.PI/3),0]);
  assert.match(triangleProblem('sphere',equator),/同じ測地線/);
});
