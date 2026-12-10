import { BASE, FREE_GRID, START, measureTriangle } from "../model.js";

const point = (x, y) => ({ x, y });
export const outlines = {
  concave: [[1,1],[7,1],[8,4],[5,3],[2,5]].map(([x,y]) => point(x,y)),
  convex: [[1,1],[7,1],[9,3],[6,5],[2,4]].map(([x,y]) => point(x,y)),
  triangle: [...BASE, START],
};

export const pointKey = ({ x, y }) => `${x},${y}`;
const same = (a, b) => a.x === b.x && a.y === b.y;
export const edgesOf = face => face.map((p, i) => [p, face[(i + 1) % face.length]]);
export const edgeKey = (a, b) => [pointKey(a), pointKey(b)].sort().join("/");
export const cross = (a, b, p) => (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
export const signedDoubleArea = outline => edgesOf(outline).reduce((sum, [a,b]) => sum + a.x * b.y - a.y * b.x, 0);

export function onSegment(a, b, p) {
  return cross(a,b,p) === 0 && p.x >= Math.min(a.x,b.x) && p.x <= Math.max(a.x,b.x)
    && p.y >= Math.min(a.y,b.y) && p.y <= Math.max(a.y,b.y);
}

export const gcd = (a,b) => b ? gcd(b,a%b) : Math.abs(a);
export const boundaryByEdges = outline => edgesOf(outline)
  .reduce((sum,[a,b])=>sum+gcd(Math.abs(b.x-a.x),Math.abs(b.y-a.y)),0);

export function intersects(a, b, c, d) {
  const abC = cross(a,b,c), abD = cross(a,b,d), cdA = cross(c,d,a), cdB = cross(c,d,b);
  return abC * abD < 0 && cdA * cdB < 0
    || onSegment(a,b,c) || onSegment(a,b,d) || onSegment(c,d,a) || onSegment(c,d,b);
}

export function simpleOutline(outline) {
  return !outlineIssue(outline);
}

export function outlineIssue(outline) {
  const length = outline.length;
  if (length < 3) return "輪郭には少なくとも三つの頂点が必要です。";
  if (new Set(outline.map(pointKey)).size !== length) return "二つの頂点が同じ格子点に重なります。";
  const edges = edgesOf(outline);
  for (const [i,[a,b]] of edges.entries()) {
    if (edges.some(([c,d],j)=>j>i+1 && !(i===0 && j===length-1) && intersects(a,b,c,d))) {
      return "離れた辺が交差するか触れ合います。";
    }
  }
  if (signedDoubleArea(outline)===0) return "囲まれた面積が0になります。";
  if (edges.some(([a,b],i)=>{
    const c=edges[(i+1)%length][1];
    return cross(a,b,c)===0 && !onSegment(a,c,b);
  })) return "隣り合う辺が折り返して重なります。";
  return "";
}

export function moveVertex(outline, index, next) {
  if (!outline[index] || !Number.isInteger(next.x) || !Number.isInteger(next.y)
    || next.x < 0 || next.x > FREE_GRID.width || next.y < 0 || next.y > FREE_GRID.height
    || same(outline[index], next)) return outline;
  const candidate = outline.map((p,i) => (i === index ? next : p));
  return simpleOutline(candidate) ? candidate : outline;
}

export function insertionCandidates(outline, after) {
  const a = outline[after], b = outline[(after + 1) % outline.length];
  if (!a) return [];
  const distance = p => (2*p.x-a.x-b.x)**2 + (2*p.y-a.y-b.y)**2;
  const candidates = Array.from({length:(FREE_GRID.width+1)*(FREE_GRID.height+1)}, (_,i)=>
    point(i%(FREE_GRID.width+1),Math.floor(i/(FREE_GRID.width+1))))
    .filter(p=>!outline.some(vertex=>same(vertex,p))).sort((p,q)=>distance(p)-distance(q));
  const exact = candidates.filter(p=>onSegment(a,b,p));
  return exact.length ? exact : candidates.filter(p=>simpleOutline(outline.toSpliced(after+1,0,p))).slice(0,1);
}

export function insertVertex(outline, after, candidate = insertionCandidates(outline,after)[0]) {
  if (!candidate || !outline[after] || !Number.isInteger(candidate.x) || !Number.isInteger(candidate.y)
    || candidate.x<0 || candidate.x>FREE_GRID.width || candidate.y<0 || candidate.y>FREE_GRID.height) return outline;
  const next = outline.toSpliced(after+1,0,candidate);
  return simpleOutline(next) ? next : outline;
}

export function deleteVertex(outline,index) {
  const next = outline.toSpliced(index,1);
  return simpleOutline(next) ? next : outline;
}

export function location(outline, p) {
  let inside = false;
  for (const [a,b] of edgesOf(outline)) {
    if (onSegment(a,b,p)) return "boundary";
    if ((a.y > p.y) !== (b.y > p.y) && (cross(a,b,p) > 0) === (b.y > a.y)) {
      inside = !inside;
    }
  }
  return inside ? "interior" : "outside";
}

export function measurePolygon(outline, holes = []) {
  const doubleArea = Math.abs(signedDoubleArea(outline))
    - holes.reduce((sum,hole) => sum + Math.abs(signedDoubleArea(hole)), 0);
  const minX = Math.min(...outline.map(p=>p.x)), maxX = Math.max(...outline.map(p=>p.x));
  const minY = Math.min(...outline.map(p=>p.y)), maxY = Math.max(...outline.map(p=>p.y));
  const points = [];
  let interior = 0, boundary = 0;
  for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) {
    const p = point(x,y);
    let kind = location(outline,p);
    if (kind === "interior") {
      for (const hole of holes) {
        const inHole = location(hole,p);
        if (inHole !== "outside") { kind = inHole === "boundary" ? "boundary" : "outside"; break; }
      }
    }
    if (kind === "outside") continue;
    if (kind === "interior") interior++; else boundary++;
    points.push({ ...p, kind });
  }
  return { area: doubleArea / 2, interior, boundary, points };
}

export function crossSection(apex, fraction) {
  return {
    y: apex.y * fraction,
    left: BASE[0].x + (apex.x - BASE[0].x) * fraction,
    right: BASE[1].x + (apex.x - BASE[1].x) * fraction,
  };
}

export const weightSamples = [START, { x: 5, y: START.y }].map(apex => ({ apex, ...measureTriangle(apex) }));
export const pointWeight = ({ interior,boundary }, weight) => interior + weight * boundary;

export function initialMesh(outline) {
  return [signedDoubleArea(outline) > 0 ? outline : [...outline].reverse()];
}

// A manual operation can choose any ear or any not-yet-inserted lattice point.
export function meshChoices(faces, latticePoints) {
  const index = faces.findIndex(face => face.length > 3);
  if (index !== -1) {
    const face = faces[index];
    return face.flatMap((b,i) => {
      const a = face.at(i - 1), c = face[(i + 1) % face.length];
      const ear = [a,b,c];
      if (cross(a,b,c) <= 0 || face.some(p => !ear.includes(p) && location(ear,p) !== "outside")) return [];
      return [{ kind:"ear", id:pointKey(b), point:b, diagonal:[a,c], index, position:i, ear }];
    });
  }
  const used = new Set(faces.flat().map(pointKey));
  return latticePoints.filter(p => !used.has(pointKey(p))).map(p=>({ kind:"point", id:pointKey(p), point:p }));
}

export function refineMesh(faces, choice) {
  if (choice.kind==="flip") return faces.map((face,i)=>{
    if (i===choice.replace[0]) return choice.triangles[0];
    if (i===choice.replace[1]) return choice.triangles[1];
    return face;
  });
  if (choice.kind === "ear") {
    const face = faces[choice.index];
    return faces.toSpliced(choice.index,1,choice.ear,face.filter((_,i) => i !== choice.position));
  }
  return faces.flatMap(triangle => location(triangle,choice.point) === "outside"
    ? [triangle] : edgesOf(triangle).map(([a,b]) => [a,b,choice.point])
      .filter(nodes => signedDoubleArea(nodes) !== 0));
}

const distanceSquared=(a,b)=>(a.x-b.x)**2+(a.y-b.y)**2;
const oriented=points=>cross(...points)>0 ? points : [points[0],points[2],points[1]];

export function meshImprovements(faces) {
  const sides=new Map();
  for(const [i,face] of faces.entries()) for(const [a,b] of edgesOf(face)) {
    const id=edgeKey(a,b), opposite=face.find(p=>p!==a && p!==b);
    if(!sides.has(id)) {sides.set(id,{a,b,c:opposite,first:i});continue;}
    const {a:u,b:v,c,first}=sides.get(id),d=opposite;
    if(cross(u,v,c)*cross(u,v,d)>=0 || cross(c,d,u)*cross(c,d,v)>=0) continue;
    const saving=distanceSquared(u,v)-distanceSquared(c,d);
    if(saving<=0) continue;
    sides.get(id).flip={kind:"flip",id:`flip:${id}`,point:{x:(a.x+b.x)/2,y:(a.y+b.y)/2},saving,
      diagonal:[c,d],replace:[first,i],triangles:[oriented([c,d,u]),oriented([d,c,v])]};
  }
  return [...sides.values()].map(edge=>edge.flip).filter(Boolean).sort((a,b)=>b.saving-a.saving);
}

export function preferredMeshChoice(faces,choices) {
  if (choices[0]?.kind==="flip") return choices[0];
  function quality(face) {
    const squarePerimeter=edgesOf(face).reduce((sum,[a,b])=>sum+distanceSquared(a,b),0);
    return signedDoubleArea(face)/squarePerimeter;
  }
  let best, score=-Infinity;
  for (const choice of choices) {
    const parts=choice.kind==="ear" ? [choice.ear] : refineMesh(faces,choice).filter(face=>face.includes(choice.point));
    const candidate=Math.min(...parts.map(quality));
    if(candidate>score) {best=choice;score=candidate;}
  }
  return best;
}

export function meshStatistics(faces) {
  const vertices = [...new Map(faces.flat().map(p=>[pointKey(p),p])).values()];
  const edges = new Map();
  for (const face of faces) for (const [a,b] of edgesOf(face)) {
    const id = edgeKey(a,b);
    if (edges.has(id)) edges.get(id).count++;
    else edges.set(id,{ a,b,count:1,id });
  }
  const lineList = [...edges.values()];
  const faceCount = faces.length, triangles = faces.filter(face=>face.length === 3).length;
  return { vertices, edges:lineList, faceCount, triangles,
    boundaryEdges:lineList.filter(edge=>edge.count === 1).length,
    internalEdges:lineList.filter(edge=>edge.count === 2).length,
    chi:vertices.length - lineList.length + faceCount };
}

export function triangulate(outline) {
  let faces = initialMesh(outline);
  const { points } = measurePolygon(outline);
  for (let choice; (choice = meshChoices(faces,points)[0]);) faces = refineMesh(faces,choice);
  return faces;
}

export const outer = [[0,0],[10,0],[10,6],[0,6]].map(([x,y])=>point(x,y));
export const openings = [2,6].map(x => [point(x,2),point(x+2,2),point(x+2,4),point(x,4)]);
export function rectilinearMesh(holes) {
  const triangles = [];
  for (let y = 0; y < 6; y++) for (let x = 0; x < 10; x++) {
    if (holes.some(hole=>location(hole,point(x+.5,y+.5)) === "interior")) continue;
    const a = point(x,y), b = point(x+1,y), c = point(x+1,y+1), d = point(x,y+1);
    triangles.push([a,b,c],[a,c,d]);
  }
  return triangles;
}

export const lemmaCases = {
  primitive: { u:point(2,1), v:point(1,1) },
  extra: { u:point(3,1), v:point(1,2) },
};

export function parallelogram({u,v}) {
  const o = point(0,0), sum = point(u.x+v.x,u.y+v.y);
  const signed = cross(o,u,v), sign = Math.sign(signed), determinant = Math.abs(signed);
  const representatives = [];
  const corners = [o,u,v,sum];
  const min = axis=>Math.min(...corners.map(p=>p[axis])), max = axis=>Math.max(...corners.map(p=>p[axis]));
  for(let y=min("y"); y<=max("y"); y++) for(let x=min("x"); x<=max("x"); x++) {
    const a = sign*(x*v.y - y*v.x), b = sign*(u.x*y - u.y*x);
    if (a >= 0 && a < determinant && b >= 0 && b < determinant) representatives.push(point(x,y));
  }
  const outside = representatives.find(p => cross(u,v,p)*sign < 0);
  return { o,u,v,sum,determinant,representatives,outside,
    reflected: outside && point(sum.x-outside.x,sum.y-outside.y) };
}

export function boundaryState(excluded) {
  const regions = openings.filter((_,index)=>excluded.has(index));
  const data = measurePolygon(outer,regions);
  const mesh = meshStatistics(rectilinearMesh(regions));
  return { ...data,mesh,components:regions.length+1,chi:mesh.chi,correction:0-mesh.chi };
}
