export function initial() {
  // The asymmetry deliberately leaves both Fourier pairs visible at generation zero.
  return Array.from({ length: 5 }, (_, i) => {
    const angle = 2 * Math.PI * i / 5 - Math.PI / 2;
    return [.5 + .28 * Math.cos(angle) + .17 * Math.cos(2*angle + .5),
      .5 + .28 * Math.sin(angle) - .16 * Math.sin(2*angle + .7)];
  });
}
export const centroid=p=>[0,1].map(k=>p.reduce((s,v)=>s+v[k],0)/p.length);
export const step=(p,a=.5)=>p.map((v,i)=>v.map((x,k)=>(1-a)*x+a*p[(i+1)%p.length][k]));
export const spread=p=>{const c=centroid(p);return p.reduce((s,v)=>s+(v[0]-c[0])**2+(v[1]-c[1])**2,0);};

// The real Fourier sum of modes k and 5-k, separately in each coordinate.
// Five vertices have exactly two such pairs and the constant centroid mode.
export function modePair(points, frequency) {
  const n = points.length;
  return points.map((_, i) => [0, 1].map(axis =>
    (2 / n) * points.reduce((sum, point, j) =>
      sum + point[axis] * Math.cos(2 * Math.PI * frequency * (i - j) / n), 0)));
}

export const modeNorm = offsets => Math.sqrt(offsets.reduce((sum, [x, y]) => sum + x*x + y*y, 0));

export function contraction(ratio, frequency, n = 5) {
  const angle = 2 * Math.PI * frequency / n;
  return Math.hypot(1 - ratio + ratio * Math.cos(angle), ratio * Math.sin(angle));
}
