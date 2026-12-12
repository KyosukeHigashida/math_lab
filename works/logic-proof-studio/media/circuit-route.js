import { at, distance, flatten, line, mixPoint, piece, scale, subtract, vectorLength } from './circuit-curve.js';
export { minimumRadius, regularCurve, simpleRoute } from './circuit-curve.js';

const dot=(a,b)=>a.x*b.x+a.y*b.y;
const add=(a,b)=>({x:a.x+b.x,y:a.y+b.y});
const unit=v=>scale(v,1/vectorLength(v));
const inset=(t,min,max)=>Math.max(min,Math.min(max,t));
const contains=(r,p)=>p.x>r.x&&p.x<r.x+r.width&&p.y>r.y&&p.y<r.y+r.height;
const grow=(r,pad)=>({...r,x:r.x-pad,y:r.y-pad,width:r.width+2*pad,height:r.height+2*pad});

// A positive projection on the chord makes the cubic regular and simple.
// Downward strings retain their S-shape. Near horizontal and backward,
// relaxing the terminal tangent lets the turn disappear continuously.
function chordCurve(a,b) {
  const delta=subtract(b,a), length=vectorLength(delta);
  if(length<1e-7) return [];
  const vertical=inset(delta.y/Math.max(72,length),0,1);
  const down=.96*vertical*vertical*(3-2*vertical);
  const handle=add(scale(delta,(1-down)/3),{x:0,y:down*length/3});
  return [piece(a,b,handle,handle)];
}

const intersects=(a,b,r)=>{
  let lo=0,hi=1;
  for(const [axis,length] of [['x','width'],['y','height']]) {
    const first=r[axis]+.0001,last=r[axis]+r[length]-.0001,d=b[axis]-a[axis];
    if(Math.abs(d)<1e-8) {
      if(a[axis]<first||a[axis]>last) return false;
    } else {
      const u=(first-a[axis])/d,v=(last-a[axis])/d;
      lo=Math.max(lo,Math.min(u,v));
      hi=Math.min(hi,Math.max(u,v));
      if(lo>=hi) return false;
    }
  }
  return lo<hi;
};

function shortest(start,end,rectangles) {
  const blockers=rectangles.filter(r=>!contains(r,start)&&!contains(r,end));
  if(!blockers.some(r=>intersects(start,end,r))) return [start,end];
  // Eight pixels of clearance remains after trimming each detour corner.
  const expanded=blockers.map(r=>grow(r,r.soft?7:14));
  const corners=expanded.flatMap(({x,y,width,height,key,soft},index)=>{
    // For a label, prefer the side already facing the wire's source. A
    // small endpoint displacement should not swap the full detour from one
    // side of an annotation to the other when both paths remain usable.
    const resting=blockers[index], below=start.y>=resting.y+resting.height, above=start.y<=resting.y;
    return [{x,y},{x:x+width,y},{x,y:y+height},{x:x+width,y:y+height}].map((point,corner)=>({
      ...point,key:(key??index)+':'+corner,
      bendCost:soft&&((below&&corner<2)||(above&&corner>=2))?42:0
    }));
  })
    .filter(p=>!blockers.some(r=>contains(r,p)))
    .sort((p,q)=>distance(start,p)+distance(p,end)-distance(start,q)-distance(q,end)||p.x-q.x||p.y-q.y).slice(0,32);
  const points=[start,end,...corners];
  const costs=points.map(()=>Infinity), previous=[], seen=new Set();
  costs[0]=0;
  while(seen.size<points.length) {
    const here=costs.reduce((best,c,i)=>!seen.has(i)&&c<(costs[best]??Infinity)?i:best,-1);
    if(here<0||here===1) break;
    seen.add(here);
    for(const [i,p] of points.entries()) {
      if(seen.has(i)) continue;
      const cost=costs[here]+distance(points[here],p)+(i===1?0:4+(p.bendCost??0));
      if(cost>=costs[i]||blockers.some(r=>intersects(points[here],p,r))) continue;
      previous[i]=here;
      costs[i]=cost;
    }
  }
  if(!Number.isFinite(costs[1])) return [start,end];
  const path=[];
  for(let i=1;i!==undefined;i=previous[i]) path.unshift(points[i]);
  return path;
}

function rounded(knots) {
  const path=knots.filter((p,i)=>!i||distance(p,knots[i-1])>1e-7);
  let cursor=path[0];
  const curves=[];
  function join(p) {
    if(distance(cursor,p)>1e-7) curves.push(line(cursor,p));
    cursor=p;
  }
  for(let i=1;i<path.length-1;i++) {
    const a=path[i-1], k=path[i], b=path[i+1];
    const u=unit(subtract(k,a)),v=unit(subtract(b,k));
    const half=Math.acos(inset(dot(u,v),-1,1))/2;
    if(half<1e-4) {join(k);continue;}
    const span=Math.min(12,distance(a,k)*.43,distance(k,b)*.43);
    const trim=Math.min(span,12*Math.tan(half));
    const start=add(k,scale(u,-trim)),end=add(k,scale(v,trim));
    const handle=4/3*Math.tan(half/2)*trim/Math.tan(half);
    join(start);
    curves.push(piece(start,end,scale(u,handle),scale(v,handle)));
    cursor=end;
  }
  if(path.length>1) join(path.at(-1));
  return curves;
}

const ratio=t=>inset(t,.025,.975);
export function boundaryPosition(region,p) {
  const x=ratio((p.x-region.x)/region.width),y=ratio((p.y-region.y)/region.height);
  return [{side:'n',t:x},{side:'s',t:x},{side:'w',t:y},{side:'e',t:y}]
    .sort((a,b)=>distance(boundaryPoint(region,a),p)-distance(boundaryPoint(region,b),p))[0];
}
export function boundaryPoint({x,y,width,height},{side,t}) {
  if(side==='n'||side==='s') return {x:x+t*width,y:y+(side==='s'?height:0)};
  return {x:x+(side==='e'?width:0),y:y+t*height};
}

function findCrossings(flat,regions) {
  return regions.flatMap((r,index)=>{
    for(let i=1;i<flat.length;i++) {
      const a=flat[i-1], b=flat[i];
      if(!intersects(a.p,b.p,r)||contains(r,a.p)) continue;
      let lo=a.curve===b.curve?a.t:0,hi=b.t;
      if(!contains(r,b.p)) {
        // Very small regions can fall within one straight tessellation step.
        const options=['n','s','w','e'].map(side=>{
          const axis=side==='n'||side==='s'?'y':'x';
          const q=boundaryPoint(r,{side,t:0})[axis];
          return (q-a.p[axis])/(b.p[axis]-a.p[axis]);
        }).filter(t=>Number.isFinite(t)&&t>=0&&t<=1).sort((a,b)=>a-b);
        const candidate=options.find(t=>contains(grow(r,.001),mixPoint(a.p,b.p,t)));
        if(candidate!==undefined) return [{...mixPoint(a.p,b.p,candidate),index}];
        continue;
      }
      for(let j=0;j<14;j++) {
        const middle=(lo+hi)/2;
        if(contains(r,at(b.curve,middle))) hi=middle;
        else lo=middle;
      }
      return [{...at(b.curve,(lo+hi)/2),index}];
    }
    return [];
  });
}

function svgPath(start,curves) {
  return `M${start.x} ${start.y}`+curves.map(([,a,b,c])=>` C${a.x} ${a.y} ${b.x} ${b.y} ${c.x} ${c.y}`).join('');
}
export const wireStroke=(start,end)=>svgPath(start,chordCurve(start,end));

function result(start,curves,regions,manual=[],variant='') {
  const flat=flatten(curves,.20);
  const d=svgPath(start,curves);
  const automatic=manual.length===regions.length?[]:findCrossings(flat,regions);
  return {d,curves,variant,points:flat.length?flat.map(item=>item.p):[start],
    crossings:[...automatic.filter(p=>!manual.some(m=>m.index===p.index)),...manual].sort((a,b)=>a.index-b.index)};
}

export function wireRoute(start,end,regions=[],obstacles=[]) {
  const direct=chordCurve(start,end);
  if(!direct.length||!obstacles.length) return result(start,direct,regions);
  const bounds=flatten(direct,1).map(item=>item.p);
  const blockers=obstacles.filter(r=>!contains(grow(r,1),start)&&!contains(grow(r,1),end));
  if(!blockers.some(r=>bounds.slice(1).some((p,i)=>intersects(bounds[i],p,grow(r,1))))) return result(start,direct,regions);
  const path=shortest(start,end,blockers.map(r=>grow(r,2)));
  return result(start,path.length>2?rounded(path):[line(start,end)],regions,[],path.slice(1,-1).map(p=>p.key).join('/'));
}

const inward={n:{x:0,y:1},s:{x:0,y:-1},w:{x:1,y:0},e:{x:-1,y:0}};
export function routedWire(start,end,regions,manual,obstacles) {
  if(!manual.some(Boolean)) return wireRoute(start,end,regions,obstacles);
  const knots=[start], gates=[];
  let cursor=start;
  for(const [i,region] of regions.entries()) {
    if(!manual[i]) continue;
    const gate={...boundaryPoint(region,manual[i]),side:manual[i].side,index:i};
    const direction=inward[gate.side];
    // A short normal runs through the authored crossing; the neighboring
    // turns are rounded on either side rather than moving the crossing itself.
    const depth=Math.min(18,(direction.x?region.width:region.height)*.22,
      Math.max(3,distance(cursor,gate)*.42),Math.max(3,distance(gate,end)*.42));
    const before=add(gate,scale(direction,-depth)), after=add(gate,scale(direction,depth));
    knots.push(...shortest(cursor,before,[...obstacles,region]).slice(1),gate,after);
    gates.push(gate);
    cursor=after;
  }
  knots.push(...shortest(cursor,end,obstacles).slice(1));
  return result(start,rounded(knots),regions,gates,knots.map(p=>p.key).filter(Boolean).join('/'));
}
