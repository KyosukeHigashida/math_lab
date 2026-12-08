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
export function transport(p, q, v, fraction = 1) {
  const axis = cross(p, q),
    n = norm(axis),
    d = dot(p, q);
  if (d < -0.98) throw Error("Near antipodal vertices");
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
