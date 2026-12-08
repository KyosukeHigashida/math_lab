export const TAU = 2 * Math.PI;
export function gcd(a,b) { while (b) [a,b] = [b,a%b]; return a; }
export function winding(p,q) {
  if (![p,q].every(n => Number.isInteger(n) && n >= 1 && n <= 8)) throw new RangeError("Windings must be integers from 1 to 8");
  const count = gcd(p,q);
  return { count, longitude: p/count, meridian: q/count };
}
export function point(p,q,k,t) {
  const {count,longitude,meridian} = winding(p,q);
  if (!Number.isInteger(k) || k<0 || k>=count) throw new RangeError("Invalid component");
  const u=longitude*t, v=meridian*t+TAU*k/p;
  return { x:(2+0.72*Math.cos(v))*Math.cos(u), y:(2+0.72*Math.cos(v))*Math.sin(u), z:0.72*Math.sin(v), u, v };
}
export function project({x,y,z}, tilt=0.62, yaw=0.35) {
  const horizontal=x*Math.cos(yaw)-y*Math.sin(yaw), away=x*Math.sin(yaw)+y*Math.cos(yaw);
  return {x:300+horizontal*96, y:250-(z*Math.cos(tilt)-away*Math.sin(tilt))*96, depth:z*Math.sin(tilt)+away*Math.cos(tilt)};
}
export function segments(p,q,tilt,selected=-1,yaw=.35) {
  const {count,longitude,meridian}=winding(p,q), steps=240*Math.max(longitude,meridian), result=[];
  for(let k=0;k<count;k++) for(let i=0;i<steps;i++) {
    const a=project(point(p,q,k,TAU*i/steps),tilt,yaw), b=project(point(p,q,k,TAU*(i+1)/steps),tilt,yaw);
    result.push({a,b,k,phase:(i+.5)/steps,depth:(a.depth+b.depth)/2, dim:selected>=0 && selected!==k});
  }
  return result.sort((a,b)=>a.depth-b.depth);
}

// Break the lifted straight line into pieces at square edges. The midpoint
// chooses the tile, so the endpoint of an exiting piece stays on that edge.
export function flatThread(p, q, k) {
  const { longitude, meridian } = winding(p, q);
  const offset = k / p;
  const cuts = [0, 1];
  for (let i = 1; i < longitude; i++) cuts.push(i / longitude);
  for (let i = 1; i <= meridian; i++) {
    const t = (i - offset) / meridian;
    if (t > 0 && t < 1) cuts.push(t);
  }
  cuts.sort((a, b) => a - b);
  return cuts.slice(1).flatMap((end, i) => {
    const start = cuts[i];
    if (end - start < 1e-12) return [];
    const middle = (start + end) / 2;
    const x = Math.floor(longitude * middle), y = Math.floor(meridian * middle + offset);
    const at = t => [longitude * t - x, meridian * t + offset - y];
    return [{ start, end, a: at(start), b: at(end) }];
  });
}

// Identify each change of tile, including the closing point at t = 1.
export function threadSeams(pieces) {
  return pieces.flatMap((piece, i) => {
    const to = pieces[(i + 1) % pieces.length].a;
    const from = piece.b;
    const axes = ['左右', '上下'].filter((_, axis) => Math.abs(from[axis] - to[axis])>.5);
    return axes.length ? [{ phase: piece.end, from, to, axes }] : [];
  });
}
