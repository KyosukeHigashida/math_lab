import { boundaryByEdges, cross, edgeKey, edgesOf, gcd, intersects, location, outlineIssue, pointKey, signedDoubleArea } from "./geometry.js";
import { gridPoints } from "../model.js";

export const boundaryGrid={width:14,height:10};
export const maxInner=2;
export const boardPoints=gridPoints(boundaryGrid);

export const initialBoundary=[
  {id:0,points:[[0,0],[10,0],[10,1],[14,1],[14,9],[5,9],[5,10],[0,10]]},
  {id:1,points:[[2,2],[5,2],[4,5],[2,4]]},
].map(loop=>({...loop,points:loop.points.map(([x,y],i)=>({id:`${loop.id}:${i}`,x,y}))}));

const latticePoint=({x,y})=>Number.isInteger(x) && Number.isInteger(y)
  && x>=0 && y>=0 && x<=boundaryGrid.width && y<=boundaryGrid.height;
const touches=(a,b)=>edgesOf(a).some(([p,q])=>edgesOf(b).some(([r,s])=>intersects(p,q,r,s)));

export function validBoundary(loops) {
  return !boundaryIssue(loops);
}

export function boundaryIssue(loops) {
  if (!loops.length || loops.length>maxInner+1) return "この盤面では外周一つと内周二つまで置けます。";
  for(const {points} of loops) {
    if(!points.every(latticePoint)) return "頂点が表示された格子の範囲を外れます。";
    const issue=outlineIssue(points);
    if(issue) return issue;
  }
  const [outer,...inner]=loops.map(loop=>loop.points);
  for(const [i,path] of inner.entries()) {
    if(touches(outer,path)) return "外周と内周が触れるか交差します。";
    if(location(outer,path[0])!=="interior") return "内周は外周の内側に置きます。";
    for(const other of inner.slice(0,i)) {
      if(touches(path,other)) return "内周どうしが触れるか交差します。";
      if(location(path,other[0])!=="outside" || location(other,path[0])!=="outside") {
        return "一つの内周の中に別の内周は置けません。";
      }
    }
  }
  return "";
}

export function regionLocation(loops,p) {
  const outer=location(loops[0].points,p);
  if (outer!=="interior") return outer;
  for (let i=1;i<loops.length;i++) {
    const inner=location(loops[i].points,p);
    if (inner!=="outside") return inner==="interior" ? "outside" : "boundary";
  }
  return "interior";
}

export function measureBoundary(loops) {
  const doubleArea=loops.reduce((sum,{points},i)=>sum+(i===0 ? 1 : -1)*Math.abs(signedDoubleArea(points)),0);
  const points=boardPoints.map(p=>({...p,kind:regionLocation(loops,p)}));
  const interior=points.filter(p=>p.kind==="interior").length;
  const boundary=points.filter(p=>p.kind==="boundary").length;
  const gcdBoundary=loops.reduce((sum,loop)=>sum+boundaryByEdges(loop.points),0);
  return {area:doubleArea/2,interior,boundary,gcdBoundary,points,components:loops.length,
    chi:2-loops.length,sum:interior+boundary/2,correction:loops.length-2};
}

export function vertexCandidate(loops,loop,vertex,p) {
  return loops.map((item,i)=>i!==loop ? item : {...item,points:item.points.map((prior,j)=>j===vertex ? {...prior,...p} : prior)});
}
export function translatedCandidate(loops,loop,delta) {
  return loops.map((item,i)=>i!==loop || i===0 ? item : {...item,points:item.points.map(p=>({...p,x:p.x+delta.x,y:p.y+delta.y}))});
}
export function withoutVertex(loops,loop,vertex) {
  return loops.map((item,i)=>i===loop ? {...item,points:item.points.toSpliced(vertex,1)} : item);
}
export function withVertex(loops,loop,edge,p) {
  return loops.map((item,i)=>i===loop ? {...item,points:item.points.toSpliced(edge+1,0,p)} : item);
}

export function edgeCandidates(loops,loop,index) {
  const outline=loops[loop].points,a=outline[index],b=outline[(index+1)%outline.length];
  const n=gcd(Math.abs(a.x-b.x),Math.abs(a.y-b.y));
  if (n>1) return Array.from({length:n-1},(_,j)=>({x:a.x+(b.x-a.x)*(j+1)/n,y:a.y+(b.y-a.y)*(j+1)/n}));
  const distance=p=>(2*p.x-a.x-b.x)**2+(2*p.y-a.y-b.y)**2;
  return boardPoints.filter(p=>distance(p)<=24)
    .sort((p,q)=>distance(p)-distance(q)).filter(p=>validBoundary(withVertex(loops,loop,index,p))).slice(0,2);
}

// Try progressively smaller neighbourhoods of the selected cell. All candidates must be strictly in the region.
export function componentCandidate(loops,p) {
  if (loops.length>maxInner || regionLocation(loops,p)!=="interior") return undefined;
  const x=Math.floor(p.x),y=Math.floor(p.y);
  const square=(left,bottom,size)=>[
    {x:left,y:bottom},{x:left+size,y:bottom},{x:left+size,y:bottom+size},{x:left,y:bottom+size},
  ];
  const options=[
    ...[[x-1,y-1],[x-1,y],[x,y-1],[x,y]].map(([a,b])=>square(a,b,2)),
    ...[[x,y],[x-1,y],[x,y-1],[x-1,y-1]].flatMap(([a,b])=>{
      const four=square(a,b,1);
      return [four,...four.map((_,i)=>four.toSpliced(i,1)).filter(triangle=>location(triangle,p)!=="outside")];
    }),
  ];
  return options.find(points=>validBoundary([...loops,{points}]));
}

function boundarySegments(loops) {
  return loops.flatMap(({points})=>edgesOf(points).flatMap(([a,b])=>{
    const n=gcd(Math.abs(b.x-a.x),Math.abs(b.y-a.y));
    const dx=(b.x-a.x)/n,dy=(b.y-a.y)/n;
    return Array.from({length:n},(_,i)=>[
      {x:a.x+dx*i,y:a.y+dy*i},
      {x:a.x+dx*(i+1),y:a.y+dy*(i+1)},
    ]);
  }));
}

function properCross(a,b,c,d) {
  return !(Math.max(a.x,b.x)<Math.min(c.x,d.x) || Math.max(c.x,d.x)<Math.min(a.x,b.x)
    || Math.max(a.y,b.y)<Math.min(c.y,d.y) || Math.max(c.y,d.y)<Math.min(a.y,b.y))
    && cross(a,b,c)*cross(a,b,d)<0 && cross(c,d,a)*cross(c,d,b)<0;
}

// Complete a constrained planar graph with legal primitive segments, shortest first.
// Primitive segments have no intervening lattice vertex. A disjoint chord through any leftover
// non-triangular region face would have been eligible, so maximality triangulates the region.
export function triangulateBoundary(loops,measure=measureBoundary(loops)) {
  if (!validBoundary(loops)) throw new Error("Invalid polygon boundary");
  const points=measure.points.filter(p=>p.kind!=="outside");
  const nodes=new Map(points.map(p=>[pointKey(p),{point:p,neighbours:[]}]));
  const sides=new Map();
  const insert=(a,b)=>{
    const id=edgeKey(a,b);
    if (sides.has(id)) return;
    const first=nodes.get(pointKey(a)), second=nodes.get(pointKey(b));
    first.neighbours.push(second); second.neighbours.push(first);
    sides.set(id,{id,a:first.point,b:second.point,count:0});
  };
  for (const [a,b] of boundarySegments(loops)) insert(a,b);

  const candidates=[];
  for (const [i,a] of points.entries()) for (let j=i+1;j<points.length;j++) {
    const b=points[j],dx=b.x-a.x,dy=b.y-a.y;
    if (gcd(Math.abs(dx),Math.abs(dy))!==1) continue;
    if (sides.has(edgeKey(a,b))) continue;
    if (regionLocation(loops,{x:(a.x+b.x)/2,y:(a.y+b.y)/2})!=="interior") continue;
    candidates.push({a,b,distance:dx*dx+dy*dy});
  }
  candidates.sort((a,b)=>a.distance-b.distance);
  for (const {a,b} of candidates) {
    let blocked=false;
    for (const side of sides.values()) if (properCross(a,b,side.a,side.b)) {blocked=true; break;}
    if (!blocked) insert(a,b);
  }
  for (const {point,neighbours} of nodes.values()) {
    const angle=({point:p})=>Math.atan2(p.y-point.y,p.x-point.x);
    neighbours.sort((a,b)=>angle(a)-angle(b));
  }

  const used=new Set(),vertices=new Set(),faces=[];
  let doubleArea=0;
  for (const a of nodes.values()) for (const b of a.neighbours) {
    const direction=(p,q)=>`${pointKey(p.point)}/${pointKey(q.point)}`;
    if (used.has(direction(a,b))) continue;
    const face=[];
    let p=a,q=b;
    while (!used.has(direction(p,q))) {
      used.add(direction(p,q)); face.push(p.point);
      const next=q.neighbours.at(q.neighbours.indexOf(p)-1);
      p=q; q=next;
    }
    if (face.length<3) continue;
    const [u,v]=face;
    // An exact dyadic point just to the left of the edge identifies the face,
    // even for concave excluded and exterior faces.
    const probe={x:(u.x+v.x)/2-(v.y-u.y)/4096,y:(u.y+v.y)/2+(v.x-u.x)/4096};
    if (regionLocation(loops,probe)!=="interior") continue;
    const area=signedDoubleArea(face);
    if (face.length!==3 || area!==1) throw new Error("Unrefined region face");
    doubleArea+=area;
    faces.push(face);
    for (const vertex of face) vertices.add(pointKey(vertex));
    for (const [p,q] of edgesOf(face)) sides.get(edgeKey(p,q)).count++;
  }
  const edges=[...sides.values()], n=vertices.size, t=faces.length, e=edges.length;
  if (doubleArea!==2*measure.area || n!==points.length || edges.some(edge=>edge.count<1 || edge.count>2)
    || edges.filter(edge=>edge.count===1).length!==measure.gcdBoundary || measure.boundary!==measure.gcdBoundary
    || 3*t!==2*e-measure.boundary || n-e+t!==measure.chi) throw new Error("Inconsistent constrained triangulation");
  return {faces,edges,vertices:n,chi:n-e+t};
}
