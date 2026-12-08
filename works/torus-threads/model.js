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

// An orthographic mesh with a depth sample every two projection units. All
// thread marks use the same projection and choose the foreground with it.
export function torusSurface(tilt, yaw) {
  const width=300, height=270, top=-20, pitch=2;
  const depth=new Float32Array(width*height).fill(-Infinity);
  const light=new Float32Array(width*height);
  const horizontal=96, vertical=36;
  const mesh=Array.from({length:horizontal},(_,i)=>Array.from({length:vertical},(_,j)=>{
    const u=i*TAU/horizontal, v=j*TAU/vertical;
    const cv=Math.cos(v), sv=Math.sin(v), r=2+.72*cv;
    const p=project({x:r*Math.cos(u),y:r*Math.sin(u),z:.72*sv},tilt,yaw);
    const normal=project({x:cv*Math.cos(u),y:cv*Math.sin(u),z:sv},tilt,yaw);
    return {x:p.x/pitch,y:(p.y-top)/pitch,z:p.depth,
      light:.62*normal.depth-.23*(normal.x-300)/96-.43*(normal.y-250)/96};
  }));
  function fillTriangle(a,b,c) {
    const determinant=(b.y-c.y)*(a.x-c.x)+(c.x-b.x)*(a.y-c.y);
    if(Math.abs(determinant)<1e-10)return;
    const minX=Math.max(0,Math.floor(Math.min(a.x,b.x,c.x)));
    const maxX=Math.min(width-1,Math.ceil(Math.max(a.x,b.x,c.x)));
    const minY=Math.max(0,Math.floor(Math.min(a.y,b.y,c.y)));
    const maxY=Math.min(height-1,Math.ceil(Math.max(a.y,b.y,c.y)));
    for(let y=minY;y<=maxY;y++) for(let x=minX;x<=maxX;x++){
      const dx=x+.5-c.x,dy=y+.5-c.y;
      const u=((b.y-c.y)*dx+(c.x-b.x)*dy)/determinant;
      const v=((c.y-a.y)*dx+(a.x-c.x)*dy)/determinant;
      const w=1-u-v;
      if(u<0||v<0||w<0)continue;
      const z=u*a.z+v*b.z+w*c.z, index=y*width+x;
      if(z<=depth[index])continue;
      depth[index]=z;
      light[index]=u*a.light+v*b.light+w*c.light;
    }
  }
  for(let i=0;i<horizontal;i++)for(let j=0;j<vertical;j++){
    const next=mesh[(i+1)%horizontal], k=(j+1)%vertical;
    fillTriangle(mesh[i][j],next[j],next[k]);
    fillTriangle(mesh[i][j],next[k],mesh[i][k]);
  }
  return {width,height,top,pitch,depth,light};
}

// The tolerance covers the mesh approximation and subpixel sampling near
// silhouettes. A surface point itself must not be hidden by its own mesh.
export function visibleOnTorus(surface, {x,y,depth}) {
  const ix=Math.floor(x/surface.pitch),iy=Math.floor((y-surface.top)/surface.pitch);
  if(ix<0||ix>=surface.width||iy<0||iy>=surface.height)return true;
  return depth>=surface.depth[iy*surface.width+ix]-.055;
}
