import test from "node:test";
import assert from "node:assert/strict";
import { BASE, FREE_GRID, LEMMA_RANGES, LIMITS, OBSERVATION_GRID, START, gridPoints, measureTriangle, snapApex, snapLemma } from "./model.js";

const counts = apex => {
  const { area, interior, boundary } = measureTriangle(apex);
  return [area, interior, boundary];
};

test("one horizontal move exchanges lattice points at constant area", () => {
  assert.deepEqual(counts(START), [12, 7, 12]);
  assert.deepEqual(counts({ x: 5, y: 4 }), [12, 9, 8]);
  assert.deepEqual(counts({ x: 6, y: 4 }), [12, 7, 12]);
  assert.equal(counts({ x: 5, y: 5 })[0], 15);
});

test("independent edge gcd and Pick's theorem match all 55 playable states (including all prior 45)", () => {
  const gcd = (a, b) => b === 0 ? a : gcd(b, a % b);
  const [left, right] = BASE;
  assert.equal((LIMITS.right-LIMITS.left+1)*(LIMITS.top-LIMITS.bottom+1),55);
  assert.equal(LIMITS.right,OBSERVATION_GRID.width);
  assert.equal(LIMITS.top,OBSERVATION_GRID.height);
  for (let x = LIMITS.left; x <= LIMITS.right; x++) {
    for (let y = LIMITS.bottom; y <= LIMITS.top; y++) {
      const [area, interior, boundary] = counts({ x, y });
      assert.equal(boundary, right.x - left.x + gcd(Math.abs(x - left.x), y) + gcd(Math.abs(x - right.x), y));
      assert.equal(area, interior + boundary / 2 - 1);
    }
  }
});

test("snapping cannot create a degenerate triangle", () => {
  assert.deepEqual(snapApex(4.7, 3.1), { x: 5, y: 3 });
  assert.deepEqual(snapApex(-10, -1), { x: 0, y: 1 });
  assert.deepEqual(snapApex(22, 18), { x: 10, y: 5 });
});

import {
  boundaryByEdges, boundaryState, cross, crossSection, deleteVertex, initialMesh, insertVertex, insertionCandidates, lemmaCases, location,
  measurePolygon, meshChoices, meshStatistics, moveVertex, openings, outer,
  outlines, parallelogram, pointKey, pointWeight, rectilinearMesh, refineMesh, simpleOutline,
  triangulate, weightSamples,
} from "./media/geometry.js";

test("all horizontal cross sections have the same length at a fixed height", () => {
  for (const t of [0,.25,.5,.75,1]) {
    for (let x=1; x<=9; x++) {
      const section = crossSection({x,y:4},t);
      assert.equal(section.y,4*t);
      assert.equal(section.right-section.left,6*(1-t));
    }
  }
  assert.equal(pointWeight(weightSamples[0],.5),13);
  assert.equal(pointWeight(weightSamples[1],.5),13);
  assert.notEqual(pointWeight(weightSamples[0],1),pointWeight(weightSamples[1],1));
  assert.equal(pointWeight(weightSamples[0],.5)-weightSamples[0].area,1);
});

test("the free outline supports every vertex and rejects crossings and reversals", () => {
  const shape = outlines.convex;
  for (let index=0; index<shape.length; index++) {
    const {x,y} = shape[index];
    const moves = [{x:x+1,y},{x:x-1,y},{x,y:y+1},{x,y:y-1}];
    assert(moves.some(move=>moveVertex(shape,index,move)!==shape));
  }
  const crossing = [{x:0,y:0},{x:3,y:3},{x:0,y:3},{x:3,y:0}];
  assert(!simpleOutline(crossing));
  const withStraightBoundary = [{x:0,y:0},{x:1,y:0},{x:3,y:0},{x:3,y:3},{x:0,y:3}];
  assert(simpleOutline(withStraightBoundary));
  assert(!simpleOutline([{x:0,y:0},{x:2,y:0},{x:1,y:0},{x:3,y:3},{x:0,y:3}]));
  const extra = insertVertex(withStraightBoundary,1);
  assert.equal(extra.length,6);
  assert.deepEqual(deleteVertex(extra,2),withStraightBoundary);
  const data = measurePolygon(outlines.concave);
  assert.deepEqual([data.area,data.interior,data.boundary],[17,13,10]);
});

test("each available first manual cut and either refinement order preserves area and Euler characteristic", () => {
  for (const outline of Object.values(outlines)) {
    const data = measurePolygon(outline);
    const coarse = initialMesh(outline);
    const starts = meshChoices(coarse,data.points);
    assert(starts.length);
    for (const first of starts) for (const reverse of [false,true]) {
      let faces = refineMesh(coarse,first);
      while (true) {
        const counts = meshStatistics(faces);
        assert.equal(counts.chi,1);
        const sum = faces.reduce((a,face)=>a+measurePolygon(face).area,0);
        assert.equal(sum,data.area);
        const choices = meshChoices(faces,data.points);
        if (!choices.length) {
          assert.equal(counts.vertices.length,data.interior+data.boundary);
          assert.equal(counts.boundaryEdges,data.boundary);
          assert.equal(counts.triangles,2*data.area);
          assert.equal(3*counts.triangles,2*counts.internalEdges+counts.boundaryEdges);
          assert(faces.every(face=>Math.abs(cross(...face))===1));
          assert(counts.edges.every(edge=>edge.count<=2));
          break;
        }
        faces = refineMesh(faces,reverse ? choices.at(-1) : choices[0]);
      }
    }
    assert.equal(triangulate([...outline].reverse()).length,2*data.area);
  }
});

test("an extra representative reflects into the triangle and a primitive example has determinant one", () => {
  const extra = parallelogram(lemmaCases.extra);
  assert(extra.representatives.length > 1);
  assert.equal(location([extra.o,extra.u,extra.v],extra.outside),"outside");
  assert.notEqual(location([extra.o,extra.u,extra.v],extra.reflected),"outside");
  assert(![extra.o,extra.u,extra.v].some(p=>pointKey(p)===pointKey(extra.reflected)));
  const primitive = parallelogram(lemmaCases.primitive);
  assert.equal(primitive.representatives.length,1);
  assert.equal(primitive.determinant/2,.5);
});

test("zero, either one, and two holes retain independent area, counts and primitive edge incidences", () => {
  for (let i=0; i<4; i++) {
    const holes = openings.filter((_,index)=>i & (1 << index));
    const stats = meshStatistics(rectilinearMesh(holes));
    const data = measurePolygon(outer,holes);
    const h = holes.length;
    assert.deepEqual([data.area,data.interior,data.boundary],[60-4*h,45-9*h,32+8*h]);
    assert.equal(stats.chi,1-h);
    assert.equal(stats.triangles/2,data.area);
    assert.equal(3*stats.triangles,2*stats.edges.length-data.boundary);
    assert.equal(data.area,data.interior+data.boundary/2-stats.chi);
    const current=boundaryState(new Set([0,1].filter(index=>i & (1 << index))));
    assert.deepEqual([current.components,current.chi,current.correction],[h+1,1-h,h-1]);
    assert.equal(current.area,current.interior+current.boundary/2+current.correction);
    assert.equal(data.boundary,boundaryByEdges(outer)+holes.reduce((sum,shape)=>sum+boundaryByEdges(shape),0));
  }
});

test("every on-edge insertion preserves the figure, and a non-lattice midpoint proposes a separate shape", () => {
  const original=outlines.concave;
  const candidates=insertionCandidates(original,0);
  assert.equal(candidates.length,5);
  for(const p of candidates) {
    const expanded=insertVertex(original,0,p);
    assert.equal(expanded.length,original.length+1);
    assert.deepEqual(measurePolygon(expanded),measurePolygon(original));
    assert.equal(boundaryByEdges(expanded),boundaryByEdges(original));
    assert.deepEqual(deleteVertex(expanded,1),original);
  }
  const [preview]=insertionCandidates(original,1);
  assert.notEqual(cross(original[1],original[2],preview),0);
  assert.notEqual(measurePolygon(insertVertex(original,1,preview)).area,measurePolygon(original).area);
});

test("seeded free edits admit complete, non-overlapping primitive triangulations and legal Euler increments", () => {
  let seed=1139034241;
  const random=n=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)>>>8)%n;
  const deltas=new Set(["0,1,1","1,3,2","1,2,1"]);
  const seen=new Set();
  let outline=outlines.concave;
  for(let attempt=0;attempt<240;attempt++) {
    const index=random(outline.length);
    const kind=random(6);
    const candidate=kind===0 && outline.length<10 ? insertVertex(outline,index)
      : kind===1 && outline.length>3 ? deleteVertex(outline,index)
        : moveVertex(outline,index,{x:random(11),y:random(7)});
    if(candidate===outline) continue;
    outline=candidate;
    const id=outline.map(pointKey).join(";");
    if(seen.has(id)) continue;
    seen.add(id);
    const region=measurePolygon(outline);
    assert.equal(region.boundary,boundaryByEdges(outline));
    let faces=initialMesh(outline);
    let coarse=meshStatistics(faces);
    assert.deepEqual([coarse.vertices.length,coarse.edges.length,coarse.faceCount],[outline.length,outline.length,1]);
    for(let choices; (choices=meshChoices(faces,region.points)).length;) {
      faces=refineMesh(faces,choices[random(choices.length)]);
      const next=meshStatistics(faces);
      assert(deltas.has([next.vertices.length-coarse.vertices.length,next.edges.length-coarse.edges.length,next.faceCount-coarse.faceCount].join(",")));
      assert.equal(next.chi,1);
      coarse=next;
    }
    assert.deepEqual(coarse.vertices.map(pointKey).sort(),region.points.map(pointKey).sort());
    assert(coarse.edges.every(edge=>edge.count===1 || edge.count===2));
    assert.equal(coarse.boundaryEdges,region.boundary);
    assert.equal(3*faces.length,2*coarse.internalEdges+region.boundary);
    assert(faces.every(face=>face.length===3 && Math.abs(cross(...face))===1));
    assert.equal(faces.length,2*region.area);
    for (const [i,face] of faces.entries()) {
      const centroid={x:face.reduce((sum,p)=>sum+p.x,0)/3,y:face.reduce((sum,p)=>sum+p.y,0)/3};
      assert.equal(location(outline,centroid),"interior");
      assert(faces.every((other,j)=>j===i || location(other,centroid)!=="interior"));
    }
    for(const [i,{a,b}] of coarse.edges.entries()) for(const {a:c,b:d} of coarse.edges.slice(i+1)) {
      assert(!(cross(a,b,c)*cross(a,b,d)<0 && cross(c,d,a)*cross(c,d,b)<0));
    }
  }
  assert(seen.size>65,`only ${seen.size} editable outlines`);
});

test("half-open representatives agree with the determinant for both orientations and negative coordinates", () => {
  for(let x=-3;x<=3;x++) for(let y=-3;y<=3;y++) for(let s=-3;s<=3;s++) for(let t=-3;t<=3;t++) {
    const det=x*t-y*s;
    if (!det) continue;
    const q=parallelogram({u:{x,y},v:{x:s,y:t}});
    assert.equal(q.determinant,Math.abs(det));
    assert.equal(q.representatives.length,Math.abs(det));
    assert(q.representatives.some(p=>p.x===0 && p.y===0));
    for(const p of q.representatives) {
      if(p.x===0 && p.y===0) continue;
      const triangle=[q.o,q.u,q.v];
      const inside=location(triangle,p)==="outside" ? {x:q.sum.x-p.x,y:q.sum.y-p.y} : p;
      assert.notEqual(location(triangle,inside),"outside");
      assert(!triangle.some(vertex=>pointKey(vertex)===pointKey(inside)));
    }
  }
});

import {
  boardPoints, componentCandidate, initialBoundary, measureBoundary, regionLocation, translatedCandidate,
  triangulateBoundary, validBoundary, vertexCandidate, withVertex, withoutVertex,
} from "./media/boundary-model.js";
import { edgesOf, meshImprovements, preferredMeshChoice } from "./media/geometry.js";

const loop=(id,coordinates)=>({id,points:coordinates.map(([x,y],i)=>({id:`${id}/${i}`,x,y}))});
const rectangle=(id,x,y,w,h)=>loop(id,[[x,y],[x+w,y],[x+w,y+h],[x,y+h]]);

test("boundary editing rejects crossings, contact, containment, degeneration and out-of-range coordinates", () => {
  const outer=rectangle(0,0,0,12,10);
  const inner=rectangle(1,2,2,3,3);
  const second=rectangle(2,8,6,3,2);
  assert(validBoundary([outer,inner,second]));
  assert(!validBoundary([outer,inner,rectangle(2,5,2,1,2)]));
  assert(!validBoundary([outer,inner,rectangle(2,4,4,2,2)]));
  assert(!validBoundary([outer,inner,rectangle(2,3,3,1,1)]));
  assert(!validBoundary([outer,rectangle(1,0,2,2,2)]));
  assert(!validBoundary([outer,loop(1,[[2,2],[5,5],[2,5],[5,2]])]));
  assert(!validBoundary([outer,loop(1,[[2,2],[3,2],[4,2]])]));
  assert(!validBoundary([rectangle(0,-1,0,12,10),inner]));
  const notch=loop(0,[[0,0],[12,0],[12,10],[6,10],[6,4],[4,4],[4,10],[0,10]]);
  assert(!validBoundary([notch,rectangle(1,3,6,5,2)]));
  const shape=[outer,inner];
  const shifted=translatedCandidate(shape,1,{x:2,y:3});
  const math=state=>Object.entries(measureBoundary(state)).filter(([name])=>name!=="points");
  assert.deepEqual(math(shifted),math(shape));
  assert.notDeepEqual(measureBoundary(shifted).points,measureBoundary(shape).points);
  assert.notEqual(measureBoundary(vertexCandidate(shape,1,2,{x:6,y:5})).area,measureBoundary(shape).area);
  assert(componentCandidate(shape,{x:10.5,y:7.5}));
  assert(!componentCandidate(shape,{x:13,y:8}));
  assert(!componentCandidate([outer,inner,second],{x:8,y:2}));
});

function rayWinding(path,p) {
  let angle=0;
  for (const [a,b] of edgesOf(path)) {
    const px=a.x-p.x,py=a.y-p.y,qx=b.x-p.x,qy=b.y-p.y;
    const determinant=px*qy-py*qx,dot=px*qx+py*qy;
    if (determinant===0 && dot<=0) return "boundary";
    angle+=Math.atan2(determinant,dot);
  }
  return Math.abs(angle)>Math.PI ? "interior" : "outside";
}

test("fixed seeded edits keep independent area, classifications, boundary and constrained triangulations consistent", () => {
  const extra=loop(2,[[10,5],[12,6],[10,7]]);
  const slanted=loop(0,[[0,0],[13,1],[14,8],[8,8],[7,10],[3,9],[1,10]]);
  const concave=loop(1,[[2,3],[5,2],[5,4],[4,3],[3,5]]);
  const roots=[initialBoundary.slice(0,1),[slanted,concave],[...initialBoundary,extra]];
  let seed=31415926;
  // Use the higher bits of the generator for coordinate and operation choices.
  const take=n=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)>>>9)%n;
  let valid=0;
  const components=new Set();
  for(const root of roots) {
    let state=root;
    for(let i=0;i<55;i++) {
      const j=take(state.length), k=take(state[j].points.length), p=state[j].points[k];
      const variant=take(8);
      const substitute={x:p.x+take(5)-2,y:p.y+take(5)-2};
      const preview=componentCandidate(state,{x:take(14)+.5,y:take(10)+.5});
      const proposal=variant===0 && preview ? [...state,loop(100+i,preview.map(p=>[p.x,p.y]))]
        : variant===1 && j>0 ? state.toSpliced(j,1)
          : variant===2 ? translatedCandidate(state,j,{x:take(5)-2,y:take(5)-2})
            : variant===3 && state[j].points.length<11 ? withVertex(state,j,k,{...substitute,id:`ins:${i}`})
              : variant===4 ? withoutVertex(state,j,k)
                : vertexCandidate(state,j,k,substitute);
      if(validBoundary(proposal)) state=proposal;
      const measure=measureBoundary(state), mesh=triangulateBoundary(state);
      valid++;components.add(state.length);
      const areaByTrapezoids=path=>Math.abs(edgesOf(path).reduce((n,[a,b])=>n+(a.x-b.x)*(a.y+b.y),0))/2;
      const independently=state.reduce((n,ring,index)=>n+(index===0 ? 1 : -1)*areaByTrapezoids(ring.points),0);
      assert.equal(measure.area,independently);
      for(const point of boardPoints) {
        const [outer,...inside]=state.map(ring=>rayWinding(ring.points,point));
        const kind=outer!=="interior" ? outer : inside.includes("boundary") ? "boundary"
          : inside.includes("interior") ? "outside" : "interior";
        assert.equal(regionLocation(state,point),kind);
      }
      assert.equal(measure.boundary,measure.gcdBoundary);
      assert.equal(measure.sum-measure.area,2-state.length);
      assert.equal(mesh.vertices,measure.interior+measure.boundary);
      assert.equal(mesh.chi,measure.chi);
      assert.equal(mesh.faces.length,2*independently);
      assert.equal(3*mesh.faces.length,2*mesh.edges.length-measure.boundary);
      for(const face of mesh.faces) {
        assert.equal(Math.abs(cross(...face)),1);
        const p={x:face.reduce((n,p)=>n+p.x,0)/3,y:face.reduce((n,p)=>n+p.y,0)/3};
        assert.equal(rayWinding(state[0].points,p),"interior");
        assert(state.slice(1).every(ring=>rayWinding(ring.points,p)==="outside"));
      }
      for(const [index,{a,b}] of mesh.edges.entries()) for(const {a:c,b:d} of mesh.edges.slice(index+1)) {
        assert(!(cross(a,b,c)*cross(a,b,d)<0 && cross(c,d,a)*cross(c,d,b)<0));
      }
    }
  }
  assert.equal(valid,165);
  assert.deepEqual([...components].sort(),[1,2,3]);
});

test("auto refinements and reversible shorter diagonals keep every primitive face and all counts", () => {
  const polygon=outlines.concave;
  const measure=measurePolygon(polygon);
  let faces=initialMesh(polygon);
  for(let options; (options=meshChoices(faces,measure.points)).length;) faces=refineMesh(faces,preferredMeshChoice(faces,options));
  const before=meshStatistics(faces);
  const length=state=>state.edges.reduce((n,{a,b})=>n+(a.x-b.x)**2+(a.y-b.y)**2,0);
  let count=0;
  for(let options; (options=meshImprovements(faces)).length;) {
    const old=meshStatistics(faces);
    faces=refineMesh(faces,options[0]);count++;
    const observed=meshStatistics(faces);
    assert(length(observed)<length(old));
    assert.deepEqual([observed.chi,observed.faceCount,observed.vertices.length,observed.edges.length],
      [before.chi,before.faceCount,before.vertices.length,before.edges.length]);
    assert(faces.every(face=>Math.abs(cross(...face))===1));
  }
  assert(count>0);
});


test("the free grid and primitive partitions include every point of the sixth row", () => {
  const rectangle=[{x:0,y:0},{x:FREE_GRID.width,y:0},{x:FREE_GRID.width,y:FREE_GRID.height},{x:0,y:FREE_GRID.height}];
  assert.deepEqual(moveVertex(outlines.triangle,2,{x:0,y:FREE_GRID.height})[2],{x:0,y:6});
  assert.equal(measurePolygon(rectangle).points.length,gridPoints(FREE_GRID).length);
  const mesh=triangulate(rectangle), stats=meshStatistics(mesh);
  assert.equal(mesh.length,120);
  assert.equal(stats.vertices.length,77);
  assert.equal(stats.chi,1);
  assert(mesh.every(face=>Math.abs(cross(...face))===1));
});

test("both lemma scales admit the complete visible lattice, including every corner and negative determinant", () => {
  const v={x:1,y:0};
  for(const radius of LEMMA_RANGES) {
    for(const p of gridPoints({width:radius*2,height:radius*2})) {
      const u={x:p.x-radius,y:p.y-radius};
      assert.deepEqual(snapLemma(u,radius),u);
      const q=parallelogram({u,v});
      assert.equal(q.determinant,Math.abs(u.y));
      assert.equal(q.representatives.length,q.determinant);
      assert.deepEqual(q.sum,{x:u.x+1,y:u.y});
    }
  }
});
