export const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
export const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const add = (a, b) => a.map((x, i) => x + b[i]);
export const scale = (a, s) => a.map((x) => x * s);
export const norm = (a) => Math.hypot(...a);
export const unit = (a) => {
  const n = norm(a);
  if (n < 1e-12) throw Error("Zero vector");
  return scale(a, 1 / n);
};
export function rotate(v, axis, angle) {
  const c = Math.cos(angle),
    s = Math.sin(angle);
  return add(
    add(scale(v, c), scale(cross(axis, v), s)),
    scale(axis, dot(axis, v) * (1 - c)),
  );
}
const antipodalLimit=-1+1e-7;
export function transport(p, q, v, fraction = 1) {
  const axis = cross(p, q),
    n = norm(axis),
    d = dot(p, q);
  if (d < antipodalLimit) throw Error("Near antipodal vertices");
  if (n < 1e-12) return [...v];
  return rotate(v, scale(axis, 1 / n), Math.atan2(n, d) * fraction);
}
export const arc = (p, q, t) => transport(p, q, p, t);
export const area = ([p, q, r]) =>
  2 * Math.atan2(dot(p, cross(q, r)), 1 + dot(p, q) + dot(q, r) + dot(r, p));
export function holonomy(vertices, v) {
  let w = v;
  for (let i = 0; i < 3; i++)
    w = transport(vertices[i], vertices[(i + 1) % 3], w);
  return Math.atan2(dot(vertices[0], cross(v, w)), dot(v, w));
}
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export function validTriangle(v) {
  return (
    v.every(
      (p, i) =>
        dot(p, v[(i + 1) % 3]) > -0.95 &&
        norm(cross(p, v[(i + 1) % 3])) > 0.025,
    ) && Math.abs(dot(v[0], cross(v[1], v[2]))) > 0.015
  );
}

// Frame on a directed great-circle arc. The course and its left direction
// are both parallel-transported along that arc.
export function courseFrame(start, end, position) {
  const left = unit(cross(start, end));
  const forward = unit(cross(left, position));
  return { forward, left };
}

// Normalized positive barycentric points partition the shorter-arc
// spherical triangle. Callers use validTriangle before editing vertices.
export function sphericalPatch(vertices, divisions = 18) {
  const [a,b,c]=vertices;
  const at=(i,j)=>unit(add(add(scale(a,divisions-i-j),scale(b,i)),scale(c,j)));
  const rows=Array.from({length:divisions+1},(_,i)=>
    Array.from({length:divisions-i+1},(_,j)=>at(i,j)));
  const triangles=[];
  for(let i=0;i<divisions;i++)for(let j=0;j<divisions-i;j++){
    triangles.push([rows[i][j],rows[i+1][j],rows[i][j+1]]);
    if(j+1<divisions-i)triangles.push([rows[i+1][j],rows[i+1][j+1],rows[i][j+1]]);
  }
  return triangles;
}

// Upper sheet of <p,p>_L=-1. Disk coordinates use curvature -1.
export const minus=(a,b)=>a.map((x,i)=>x-b[i]);
export const lorentz=(a,b)=>-a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
export function lift([x,y]) {
  const r=x*x+y*y, d=1-r;
  return [(1+r)/d,2*x/d,2*y/d];
}
export const disk=([z,x,y])=>[x/(z+1),y/(z+1)];
export const diskDerivative=(p,v)=>[(v[1]-disk(p)[0]*v[0])/(p[0]+1),(v[2]-disk(p)[1]*v[0])/(p[0]+1)];
export function diskVector(p,[u,v]) {
  const [x,y]=disk(p), d=1-x*x-y*y, a=x*u+y*v;
  // Derivative of the inverse stereographic chart, normalized in the metric.
  return scale([4*a/(d*d),2*u/d+4*x*a/(d*d),2*v/d+4*y*a/(d*d)],d/(2*Math.hypot(u,v)));
}
function hyperEdge(p,q) {
  const delta=minus(p,q), l=Math.max(0,lorentz(delta,delta));
  const d=2*Math.asinh(Math.sqrt(l)/2);
  const u=scale(minus(delta.map(x=>-x),scale(p,l/2)),1/Math.sinh(d));
  return {u,d};
}

export function edgePoint(mode,p,q,v,t) {
  if(mode==='sphere') return {p:arc(p,q,t),v:transport(p,q,v,t)};
  if(mode==='plane') return {p:add(p,scale(minus(q,p),t)),v};
  const {u,d}=hyperEdge(p,q);
  const a=d*t, next=add(scale(p,Math.cosh(a)),scale(u,Math.sinh(a)));
  const nextU=add(scale(p,Math.sinh(a)),scale(u,Math.cosh(a)));
  return {p:next,v:add(v,scale(minus(nextU,u),lorentz(v,u)))};
}

export const coordinate=(mode,p)=>mode==='hyper'?disk(p):p;
export const drawableVector=(mode,p,v)=>mode==='hyper'?diskDerivative(p,v):v;
export const orient=(mode,p,v)=>{
  if(mode==='sphere') return cross(p,v);
  const u=drawableVector(mode,p,v);
  return mode==='plane'?[-u[1],u[0]]:diskVector(p,[-u[1],u[0]]);
};
export function course(mode,p,q) {
  if(mode==='sphere') return courseFrame(p,q,p).forward;
  if(mode==='plane') return unit(minus(q,p));
  return hyperEdge(p,q).u;
}
export function metric(mode,v,w) {return mode==='hyper'?lorentz(v,w):dot(v,w);}
export function angle(mode,p,v,w) {return Math.atan2(metric(mode,orient(mode,p,v),w),metric(mode,v,w));}
export function signedArea(mode,vertices) {
  if(mode==='sphere') return area(vertices);
  const points=vertices.map(p=>coordinate(mode,p));
  return points.reduce((sum,[x,y],i)=>{
    const [u,v]=points[(i+1)%3], wedge=x*v-y*u;
    return sum+(mode==='hyper'?2*Math.atan2(wedge,1-x*u-y*v):wedge/2);
  },0);
}
export function travel(mode,vertices,reverse,heading,time) {
  const sequence=reverse?[vertices[0],vertices[2],vertices[1],vertices[0]]:[...vertices,vertices[0]];
  // Heading is relative to the same physical reference course in both directions.
  const reference=course(mode,vertices[0],vertices[1]);
  const initial=add(scale(reference,Math.cos(heading)),scale(orient(mode,vertices[0],reference),Math.sin(heading)));
  const leg=Math.min(2,Math.floor(time));
  let v=initial;
  for(let i=0;i<leg;i++) v=edgePoint(mode,sequence[i],sequence[i+1],v,1).v;
  const now=edgePoint(mode,sequence[leg],sequence[leg+1],v,time-leg);
  const forward=edgePoint(mode,sequence[leg],sequence[leg+1],course(mode,sequence[leg],sequence[leg+1]),time-leg).v;
  const previous=leg && time===leg?edgePoint(mode,sequence[leg-1],sequence[leg],course(mode,sequence[leg-1],sequence[leg]),1).v:null;
  return {...now,initial,forward,previous,start:vertices[0],leg,sequence};
}

export function triangleProblem(mode,vertices) {
  for(let i=0;i<3;i++) {
    const p=vertices[i],q=vertices[(i+1)%3];
    if(mode==='sphere' && dot(p,q)<antipodalLimit) return '向かい合う頂点では辺を一つに決められません。';
    if(norm(minus(p,q))<1e-5) return '重なった頂点を少し離してください。';
  }
  const coplanar=mode==='sphere' && Math.abs(dot(vertices[0],cross(vertices[1],vertices[2])))<1e-12;
  if(coplanar || Math.abs(signedArea(mode,vertices))<1e-10) return '三点が同じ測地線に近づいています。';
  return '';
}
