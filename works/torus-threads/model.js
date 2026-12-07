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
export function segments(p,q,tilt,selected=-1) {
  const {count,longitude,meridian}=winding(p,q), steps=240*Math.max(longitude,meridian), result=[];
  for(let k=0;k<count;k++) for(let i=0;i<steps;i++) {
    const a=project(point(p,q,k,TAU*i/steps),tilt), b=project(point(p,q,k,TAU*(i+1)/steps),tilt);
    result.push({a,b,k,depth:(a.depth+b.depth)/2, dim:selected>=0 && selected!==k});
  }
  return result.sort((a,b)=>a.depth-b.depth);
}
