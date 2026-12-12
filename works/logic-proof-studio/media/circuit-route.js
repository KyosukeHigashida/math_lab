const mix=(a,b,t)=>a+(b-a)*t;
const point=(a,b,t)=>({x:mix(a.x,b.x,t),y:mix(a.y,b.y,t)});
const add=(a,b)=>({x:a.x+b.x,y:a.y+b.y});
const sub=(a,b)=>({x:a.x-b.x,y:a.y-b.y});
const scale=(v,s)=>({x:v.x*s,y:v.y*s});
const norm=p=>Math.hypot(p.x,p.y);
const distance=(a,b)=>norm(sub(a,b));
const cross=(a,b)=>a.x*b.y-a.y*b.x;
const down={x:0,y:1};
const inBox=(p,r,pad=0)=>p.x>r.x-pad && p.x<r.x+r.width+pad && p.y>r.y-pad && p.y<r.y+r.height+pad;
const piece=(a,b,ta,tb)=>[a,add(a,ta),sub(b,tb),b];
const line=(a,b)=>[a,point(a,b,1/3),point(a,b,2/3),b];
const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
const svgPath=(curves,origin)=>`M${origin.x} ${origin.y}`+
  curves.map(([,a,b,c])=>` C${a.x} ${a.y} ${b.x} ${b.y} ${c.x} ${c.y}`).join('');

function split([a,b,c,d],t) {
  const ab=point(a,b,t),bc=point(b,c,t),cd=point(c,d,t);
  const u=point(ab,bc,t),v=point(bc,cd,t),mid=point(u,v,t);
  return [[a,ab,u,mid],[mid,v,cd,d]];
}

function thirds(curve) {
  const [first,rest]=split(curve,1/3);
  return [first,...split(rest,.5)];
}

const at=(curve,t)=>split(curve,t)[0][3];

function flatten(curves,tolerance=.24) {
  const points=[];
  for(const curve of curves) {
    function visit(segment,lo,hi,depth) {
      const [a,b,c,d]=segment, chord=sub(d,a), length=norm(chord);
      const polygon=distance(a,b)+distance(b,c)+distance(c,d);
      const deviation=length?Math.max(Math.abs(cross(sub(b,a),chord)),Math.abs(cross(sub(c,a),chord)))/length:polygon;
      if(depth===12||(deviation<=tolerance && polygon-length<=tolerance)) {
        points.push({p:d,curve,t:hi});
        return;
      }
      const [first,second]=split(segment,.5),mid=(lo+hi)/2;
      visit(first,lo,mid,depth+1);
      visit(second,mid,hi,depth+1);
    }
    if(!points.length) points.push({p:curve[0],curve,t:0});
    visit(curve,0,1,0);
  }
  return points;
}

// Convex-hull separation of the quadratic derivative from zero. Subdivide
// ambiguous hulls. A route that cannot be certified is not used for blending.
export function regularCurve(curve) {
  const v=curve.slice(1).map((p,i)=>sub(p,curve[i]));
  function certify([a,b,c],depth) {
    if(['x','y'].some(axis=>[a,b,c].every(p=>p[axis]>1e-8)||[a,b,c].every(p=>p[axis]<-1e-8))) return true;
    if(!depth) return false;
    const p=point(a,b,.5),q=point(b,c,.5),m=point(p,q,.5);
    return certify([a,p,m],depth-1)&&certify([m,q,c],depth-1);
  }
  return certify(v,13);
}

function crosses(a,b,c,d) {
  const ab=sub(b,a), cd=sub(d,c), ac=sub(c,a), det=cross(ab,cd);
  if(Math.abs(det)<1e-10) {
    if(Math.abs(cross(ac,ab))>1e-8) return false;
    const axis=Math.abs(ab.x)>Math.abs(ab.y)?'x':'y';
    return Math.min(Math.max(a[axis],b[axis]),Math.max(c[axis],d[axis]))>
      Math.max(Math.min(a[axis],b[axis]),Math.min(c[axis],d[axis]))+1e-7;
  }
  const t=cross(ac,cd)/det,u=cross(ac,ab)/det;
  return t>=0 && t<=1 && u>=0 && u<=1;
}

export function simpleRoute(curves) {
  if(!curves.every(regularCurve)) return false;
  for(let i=1;i<curves.length;i++) {
    const [a,b]=curves[i], before=curves[i-1];
    const u=sub(a,before[2]),v=sub(b,a),product=norm(u)*norm(v);
    if(u.x*v.x+u.y*v.y<=0||Math.abs(cross(u,v))>1e-6*product) return false;
  }
  const points=flatten(curves,.08).map(item=>item.p);
  for(let i=1;i<points.length;i++) for(let j=i+2;j<points.length;j++) {
    if(crosses(points[i-1],points[i],points[j-1],points[j])) return false;
  }
  return true;
}

// At each corner two cubics meet with equal first and second derivatives.
// Their outer handles are collinear with the adjoining straight segments,
// giving zero curvature at those joins as well.
function rounded(knots,radius=34) {
  const curves=[];
  let previous=knots[0];
  function straight(to) {
    if(distance(previous,to)>1e-6) curves.push(line(previous,to));
    previous=to;
  }
  for(let i=1;i<knots.length-1;i++) {
    const a=knots[i-1],b=knots[i],c=knots[i+1];
    const left=distance(a,b),right=distance(b,c),span=Math.min(radius,left*.43,right*.43);
    if(span<1e-6) continue;
    const u=scale(sub(b,a),1/left),v=scale(sub(c,b),1/right);
    if(norm(sub(u,v))<1e-6) continue;
    if(norm(add(u,v))<1e-6) return [];
    const p=add(b,scale(u,-span)), q=add(b,scale(v,span));
    const p2=point(p,b,2/3),q1=point(q,b,2/3),join=point(p2,q1,.5);
    straight(p);
    curves.push([p,point(p,b,1/3),p2,join],[join,q1,point(q,b,1/3),q]);
    previous=q;
  }
  straight(knots.at(-1));
  return curves;
}

function score(curves,obstacles,neighbors) {
  let cost=0;
  const points=flatten(curves,1.1).map(item=>item.p);
  for(let i=1;i<points.length;i++) {
    const p=points[i-1],q=points[i],length=distance(p,q),pieces=Math.max(1,Math.ceil(length/12));
    cost+=length;
    for(let j=0;j<pieces;j++) {
      const here=point(p,q,(j+.5)/pieces);
      if(obstacles.some(box=>inBox(here,box,3))) cost+=65;
      for(const track of neighbors) {
        const follows=track.some((there,k)=>{
          if(!k||distance(here,there)>9) return false;
          const earlier=track[k-1],other=distance(earlier,there);
          const dot=(q.x-p.x)*(there.x-earlier.x)+(q.y-p.y)*(there.y-earlier.y);
          return Math.abs(dot)>.83*length*other;
        });
        if(follows) cost+=12;
      }
    }
  }
  return cost;
}

function shiftedDirect(curve,offset) {
  if(!offset) return [curve];
  return thirds(curve).map((c,i)=>c.map((p,j)=>
    (i===0&&j<2||i===2&&j>1)?p:{...p,x:p.x+offset}));
}

function returnCurve(start,end,side,extra=0) {
  const dx=(end.x-start.x)*side, dy=end.y-start.y, d=distance(start,end);
  const reach=Math.min(1,d/38);
  const width=Math.max(35*reach,dx*.57+12*reach)+extra;
  const height=32*reach;
  const a={x:start.x+side*width,y:start.y};
  const b={x:end.x-side*width,y:end.y};
  const arm=Math.min(width*.59,Math.abs(b.x-a.x)*.24);
  const incline=Math.min(height*.43,-dy*.23);
  const inward={x:-side*arm,y:-incline};
  const nose=scale(down,height);
  return [piece(start,a,nose,inward),piece(a,b,inward,inward),piece(b,end,inward,nose)];
}

// Subdivision resolves small variations of radius near a turning point. The
// derivative check above remains a separate certificate of nonzero speed.
export function minimumRadius(curves) {
  function curvature([a,b,c,d],t) {
    const u=sub(b,a),v=sub(c,b),w=sub(d,c),s=1-t;
    const speed=scale(add(add(scale(u,s*s),scale(v,2*s*t)),scale(w,t*t)),3);
    const acceleration=scale(add(scale(sub(v,u),s),scale(sub(w,v),t)),6);
    return Math.abs(cross(speed,acceleration))/norm(speed)**3;
  }
  function refine(curve,a,b,ka,kb,depth) {
    const m=(a+b)/2, km=curvature(curve,m);
    if(depth===0||(depth<5&&Math.abs(km-(ka+kb)/2)<.002)) return Math.max(ka,km,kb);
    return Math.max(refine(curve,a,m,ka,km,depth-1),refine(curve,m,b,km,kb,depth-1));
  }
  return 1/Math.max(...curves.map(c=>refine(c,0,1,curvature(c,0),curvature(c,1),7)));
}

function distributeCurve(curve,count) {
  const splitCurves=[];
  let next=curve;
  for(let i=count;i>1;i--) {
    const [first,remainder]=split(next,1/i);
    splitCurves.push(first);next=remainder;
  }
  return [...splitCurves,next];
}

function wideReturn(start,end) {
  const dx=end.x-start.x,dy=end.y-start.y;
  const side=Math.sign(dx);
  const height=Math.min(48,Math.max(22,-dy*.28))*Math.min(1,distance(start,end)/46);
  const reach=Math.min(32,Math.abs(dx)*.37);
  if(reach<.01) return [];
  return rounded([
    start,{x:start.x,y:start.y+height},
    {x:start.x+side*reach,y:start.y+height},
    {x:end.x-side*reach,y:end.y-height},
    {x:end.x,y:end.y-height},end
  ]);
}

function shape(start,end,side,offset) {
  const dy=end.y-start.y,dx=end.x-start.x,d=distance(start,end);
  if(d<1e-6) return [];
  const shallow=Math.sqrt(2.8*Math.abs(dx))*(1-smooth(Math.max(0,dy)/(30+.45*Math.abs(dx))));
  const h=Math.max(.44*dy,Math.min(48,shallow+.20*Math.max(0,-dy)),Math.min(8,d*.26));

  const direct=piece(start,end,scale(down,h),scale(down,h));
  if(dy>=0) return dy>h || !offset?shiftedDirect(direct,offset):[direct];
  const range=57+Math.min(65,-dy*.32);
  const amount=smooth((range-Math.abs(dx))/range)*smooth((-dy)/(Math.abs(dx)*.7||-dy));
  const target=Math.min(3,d*.12);
  if(amount===0&&minimumRadius([direct])>=target) return [direct];
  const curved=returnCurve(start,end,side,offset);
  if(amount>.9999||(Math.abs(dx)<=12&&dy< -24)) return curved;
  const base=distributeCurve(direct,curved.length);
  const blended=base.map((c,i)=>c.map((p,j)=>point(p,curved[i][j],amount)));
  if(simpleRoute(blended)&&minimumRadius(blended)>=target) return blended;
  // The two arms of a small bend can pass very near one another when
  // blended with a return. Prefer a regular route with a wider turn.
  const candidates=[curved,[direct],wideReturn(start,end)].filter(c=>c.length&&simpleRoute(c));
  const quality=candidates.map(c=>({c,r:Math.min(target,minimumRadius(c))}));
  return quality.sort((a,b)=>b.r-a.r)[0]?.c??curved;
}

function crossingsOf(flat,regions) {
  const result=[];
  for(const [index,region] of regions.entries()) {
    for(let j=1;j<flat.length;j++) {
      const a=flat[j-1],b=flat[j];
      const steps=Math.max(1,Math.ceil(distance(a.p,b.p)/7));
      let found=null;
      for(let i=0;i<steps;i++) {
        const start=a.curve===b.curve?a.t:0;
        let lo=mix(start,b.t,i/steps),hi=mix(start,b.t,(i+1)/steps);
        if(inBox(at(b.curve,lo),region)||!inBox(at(b.curve,hi),region)) continue;
        for(let k=0;k<13;k++) {
          const mid=(lo+hi)/2;
          if(inBox(at(b.curve,mid),region)) hi=mid;
          else lo=mid;
        }
        found=at(b.curve,(lo+hi)/2);
        break;
      }
      if(found) {result.push({...found,index});break;}
    }
  }
  return result;
}

const routeCache=new WeakMap();
const regionKey=regions=>regions.map(({x,y,width,height})=>[x,y,width,height].join(',')).join('|');

function result(start,curves,regions,memory,crossings) {
  const key=regionKey(regions);
  const cached=!crossings&&routeCache.get(memory);
  if(cached&&cached.key===key&&cached.route.curves===curves) return cached.route;
  const flat=flatten(curves);
  const route={d:svgPath(curves,start), curves,
    crossings:crossings??crossingsOf(flat,regions),
    points:flat.length?flat.map(item=>item.p):[start], memory,settling:false};
  if(!crossings) routeCache.set(memory,{key,route});
  return route;
}

const rotate=(p,a)=>({x:p.x*Math.cos(a)-p.y*Math.sin(a),y:p.x*Math.sin(a)+p.y*Math.cos(a)});
const angleDelta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));

function routeAngle(curves,start) {
  let angle=Math.PI/2;
  for(const {p} of flatten(curves,.13).slice(1)) {
    if(distance(start,p)>1e-7) angle+=angleDelta(angle,Math.atan2(p.y-start.y,p.x-start.x));
  }
  return angle;
}

// A similarity moves the whole route. Two radial twists undo its rotation
// at the terminal neighbourhoods. Each twist preserves radii and is
// invertible; the discs are disjoint. The endpoint tangents remain fixed.
function carryRoute(curves,previous,start,end) {
  const prior=sub(previous.end,previous.start),next=sub(end,start);
  const angle=Math.atan2(cross(prior,next),prior.x*next.x+prior.y*next.y);
  const factor=norm(next)/norm(prior),radius=norm(next)*.46;
  function move(p,tangent) {
    let q=add(start,scale(rotate(sub(p,previous.start),angle),factor));
    let v=scale(rotate(tangent,angle),factor);
    for(const c of [start,end]) {
      const u=sub(q,c),r=norm(u)/radius;
      if(r>=1) continue;
      const twist=-angle*(1-r*r)**3;
      const rate=6*angle*(1-r*r)**2*(u.x*v.x+u.y*v.y)/radius**2;
      q=add(c,rotate(u,twist));
      v=rotate(add(v,scale({x:-u.y,y:u.x},rate)),twist);
    }
    return [q,v];
  }
  function warp(c) {
    const [a,u]=move(c[0],sub(c[1],c[0]));
    const [b,v]=move(c[3],sub(c[3],c[2]));
    return piece(a,b,u,v);
  }
  const carried=curves.map(warp);
  carried[0][0]=start;
  carried.at(-1)[3]=end;
  if(simpleRoute(carried)) return carried;
  // An affinity exactly preserves regularity in nonvertical sweeps.
  const horizontal=next.x/prior.x,velocity=(next.y-prior.y)/prior.x;
  if(horizontal>.58&&horizontal<1.72&&Math.abs(velocity)<.48) {
    return curves.map(c=>c.map(p=>{
      const q=sub(p,previous.start);
      return add(start,{x:q.x*horizontal,y:q.y+q.x*velocity});
    }));
  }
  if(curves.length>16) return null;
  const precise=curves.flatMap(c=>split(c,.5).map(warp));
  precise[0][0]=start;
  precise.at(-1)[3]=end;
  return simpleRoute(precise)?precise:null;
}

// For a full orbit, an ordinary direct arc is in a different winding class.
// A compact spiral with monotonically increasing radius represents the
// transported class. Both endpoint tangents are vertically down.
function woundReturn(start,end,angle) {
  const {x:dx,y:dy}=sub(end,start),d=distance(start,end);
  if(dy<8||d<15) return null;
  const shift=angle-Math.PI/2, slope=dx/d;
  const knots=Array.from({length:25},(_,i)=>{
    const t=i/24;
    const r=d*t+(d-dy)*t*t*(1-t);
    const dr=d+(d-dy)*(2*t-3*t*t);
    const theta=Math.PI/2+shift*t*t*(3-2*t)+slope*t*t*(t-1);
    const derivative=shift*6*t*(1-t)+slope*(3*t*t-2*t);
    const radial={x:Math.cos(theta),y:Math.sin(theta)};
    const angular={x:-radial.y,y:radial.x};
    return {p:i===0?start:i===24?end:add(start,scale(radial,r)),
      tangent:i===0||i===24?scale(down,d/72):scale(add(scale(radial,dr),scale(angular,r*derivative)),1/72)};
  });
  const curves=knots.slice(1).map((k,i)=>piece(knots[i].p,k.p,knots[i].tangent,k.tangent));
  return simpleRoute(curves)?curves:null;
}

// Match progress along the routes, not Bézier indices. In particular a
// rounded return and a single descending cubic may have different knots.
function along(curves,count) {
  const flat=flatten(curves,.09);
  let length=0;
  const lengths=flat.map((item,i)=>i?(length+=distance(item.p,flat[i-1].p)):0);
  let index=1;
  return Array.from({length:count+1},(_,i)=>{
    const lengthAt=length*i/count;
    while(index<lengths.length-1&&lengths[index]<lengthAt) index++;
    const a=flat[index-1],b=flat[index],c=b.curve;
    const t=i===0?0:i===count?1:mix(a.curve===c?a.t:0,b.t,(lengthAt-lengths[index-1])/Math.max(1e-9,lengths[index]-lengths[index-1]));
    const u=sub(c[1],c[0]),v=sub(c[2],c[1]),w=sub(c[3],c[2]);
    const direction=add(add(scale(u,(1-t)**2),scale(v,2*t*(1-t))),scale(w,t*t));
    return {p:i===0?curves[0][0]:i===count?curves.at(-1)[3]:at(c,t),direction};
  });
}

function followRoute(start,end,aim,previous,advance,expected) {
  const old=previous?.curves;
  if(!old?.length||!aim.length) return aim;
  const travel=distance(previous.start,start)+distance(previous.end,end);
  if(travel<1e-7&&!advance) return old;
  if(travel>14||distance(previous.start,previous.end)<travel*3.4) return aim;
  const carried=travel<1e-7?old:carryRoute(old,previous,start,end);
  if(!carried) return aim;
  const limit=travel?Math.max(1.7,travel*.96):advance;
  if(carried.length===aim.length&&Math.max(...carried.flatMap((c,i)=>c.map((p,j)=>distance(p,aim[i][j]))))<limit) return aim;
  if(expected!==null&&Number.isFinite(expected)&&Math.abs(routeAngle(aim,start)-expected)>Math.PI) return carried;
  const count=24;
  const from=along(carried,count),to=along(aim,count);
  const gap=Math.max(...from.map((k,i)=>distance(k.p,to[i].p)));
  if(gap<limit) return aim;
  const amount=Math.min(1,limit/gap);
  const radius=Math.min(2.0,distance(start,end)*.064,minimumRadius(carried)*.94);
  for(const factor of [1,.5,.25]) {
    const t=amount*factor;
    const points=from.map(({p},i)=>point(p,to[i].p,t));
    const directions=from.map(({direction:a},i)=>{
      const {direction:b}=to[i];
      const angle=Math.atan2(a.y,a.x)+t*Math.atan2(cross(a,b),a.x*b.x+a.y*b.y);
      return {x:Math.cos(angle),y:Math.sin(angle)};
    });
    const trial=points.slice(1).map((point,i)=>{
      const begin=points[i],length=distance(begin,point)*.33;
      return piece(begin,point,scale(directions[i],length),scale(directions[i+1],length));
    });
    if(simpleRoute(trial)&&minimumRadius(trial)>=radius) return trial;
  }
  if(end.y>start.y+18) {
    // When opposite arms nearly meet, shorten the older route locally.
    // This gives it room to approach the monotone route on the next frame.
    for(const rate of [.7,.35,.12]) {
      const points=from.map(({p},i)=>i===0||i===count?p:point(p,point(from[i-1].p,from[i+1].p,.5),rate));
      const max=Math.max(...points.map((p,i)=>distance(p,from[i].p)));
      if(max>limit) continue;
      const dirs=points.map((p,i)=>i===0?from[0].direction:i===count?from[count].direction:sub(points[i+1],points[i-1]));
      const trial=points.slice(1).map((p,i)=>{
        const a=points[i],size=distance(a,p)*.32;
        return piece(a,p,scale(dirs[i],size/Math.max(1e-8,norm(dirs[i]))),
          scale(dirs[i+1],size/Math.max(1e-8,norm(dirs[i+1]))));
      });
      if(simpleRoute(trial)&&minimumRadius(trial)>=radius) return trial;
    }
  }
  return carried;
}

export function wireRoute(start,end,regions=[],obstacles=[],{previous,neighbors=[],advance=0}={}) {
  const dx=end.x-start.x,dy=end.y-start.y;
  const side=previous?.side??(dx<0?-1:1);
  if(!advance&&previous?.curves&&distance(previous.start,start)+distance(previous.end,end)<1e-7) {
    return {...result(start,previous.curves,regions,previous),settling:Boolean(previous.settling)};
  }
  const options=dy>32?[0,-48,48,-88,88]:dy<0?[0,18,32]:[0];
  const nearby=obstacles.length||neighbors.length;
  let aim=0,offset=0;
  if(nearby&&options.length>1) {
    const last=previous?.offset??0;
    const prices=new Map(options.map(opt=>[opt,score(shape(start,end,side,opt),obstacles,neighbors)+(opt?18:0)]));
    aim=options.reduce((best,opt)=>prices.get(opt)<prices.get(best)?opt:best,0);
    if(prices.has(previous?.aim)&&prices.get(previous.aim)<=prices.get(aim)+32) aim=previous.aim;
    const travel=previous?.start?distance(previous.start,start)+distance(previous.end,end):Infinity;
    const allowance=Math.min(8,travel*.42+advance*.45);
    offset=previous?mix(last,aim,Math.min(1,allowance/Math.max(1e-6,Math.abs(aim-last)))):aim;
    // A return's reach, unlike a down-going offset, can only grow.
    if(dy<0) offset=Math.max(0,offset);
  }
  let target=shape(start,end,side,offset);
  const expected=previous?.curves?.length&&target.length?
    previous.lift+angleDelta(previous.lift,Math.atan2(dy,dx)):null;
  if(expected!==null&&Number.isFinite(expected)&&Math.abs(routeAngle(target,start)-expected)>Math.PI) {
    target=woundReturn(start,end,expected)??target;
  }
  const curves=followRoute(start,end,target,previous,advance,expected);
  const settling=curves!==target&&curves!==previous?.curves;
  const lift=routeAngle(curves,start);
  return {...result(start,curves,regions,{side,aim,offset,start,end,curves,settling,lift}),settling};

}

export function savedRoute(memory) {
  const position=p=>p&&[p.x,p.y].every(n=>Number.isFinite(n)&&Math.abs(n)<1e6);
  if(!Array.isArray(memory?.curves)||!memory.curves.length||memory.curves.length>32||
    !memory.curves.every(c=>Array.isArray(c)&&c.length===4&&c.every(position))) return null;
  const {curves}=memory,start=curves[0][0],end=curves.at(-1)[3];
  if(!simpleRoute(curves)||!curves.slice(1).every((c,i)=>distance(c[0],curves[i][3])<1e-7)) return null;
  const a=sub(curves[0][1],start),b=sub(end,curves.at(-1)[2]);
  if(Math.abs(a.x)>1e-7||Math.abs(b.x)>1e-7||a.y<=0||b.y<=0) return null;
  const limited=value=>Number.isFinite(value)?Math.max(-90,Math.min(90,value)):0;
  return {start,end,curves,aim:limited(memory.aim),offset:limited(memory.offset),side:memory.side<0?-1:1,
    lift:routeAngle(curves,start),settling:false};
}

const clampRatio=t=>Math.max(.025,Math.min(.975,t));

export function boundaryPosition(region,p) {
  const {x,y,width,height}=region;
  const options=[
    {side:'n',t:clampRatio((p.x-x)/width)},
    {side:'s',t:clampRatio((p.x-x)/width)},
    {side:'w',t:clampRatio((p.y-y)/height)},
    {side:'e',t:clampRatio((p.y-y)/height)}
  ];
  return options.sort((a,b)=>distance(boundaryPoint(region,a),p)-distance(boundaryPoint(region,b),p))[0];
}

export function boundaryPoint({x,y,width,height},{side,t}) {
  if(side==='n'||side==='s') return {x:x+t*width,y:y+(side==='s'?height:0)};
  return {x:x+(side==='e'?width:0),y:y+t*height};
}

const tangent={n:down,s:{x:0,y:-1},w:{x:1,y:0},e:{x:-1,y:0}};

function directedLegs(a,b,ta,tb,alternatives=false) {
  const d=distance(a,b);
  if(d<1e-6) return [[]];
  const length=Math.min(32,d*.30);
  const direct=[piece(a,b,scale(ta,length),scale(tb,length))];
  const choices=simpleRoute(direct)?[direct]:[];
  if(!alternatives&&choices.length) return choices;
  const delta=sub(b,a), normal=scale({x:-delta.y,y:delta.x},1/d);
  for(const reach of [.42,1,1.42]) {
    const p=add(a,scale(ta,length*reach)),q=sub(b,scale(tb,length*reach));
    for(const side of [1,-1]) {
      const mid=add(point(p,q,.5),scale(normal,side*(length+18)*reach));
      const near=rounded([a,p,mid,q,b]);
      if(near.length&&simpleRoute(near)) choices.push(near);
      if(!alternatives&&choices.length) return choices;
      const sweep=scale(normal,side*(length+28)*reach);
      const far=rounded([a,p,add(p,sweep),add(q,sweep),q,b]);
      if(far.length&&simpleRoute(far)) choices.push(far);
      if(!alternatives&&choices.length) return choices;
    }
  }
  if(ta===down&&tb===down) choices.push(shape(a,b,1,0));
  return choices;
}

const manualCache=new WeakMap();

export function routedWire(start,end,regions,manual,obstacles,options) {
  const auto=wireRoute(start,end,regions,obstacles,options);
  if(!manual.some(Boolean)) return auto;
  const key=regionKey(regions)+'/'+manual.map(p=>p?p.side+':'+p.t:'-').join(',');
  const cached=manualCache.get(auto.memory);
  if(cached?.key===key) return cached.route;
  const crossings=regions.map((region,i)=>{
    const position=manual[i]??boundaryPosition(region,auto.crossings.find(c=>c.index===i)??start);
    return {...boundaryPoint(region,position),side:position.side,index:i};
  });
  const knots=[start,...crossings,end];
  const legs=knots.slice(1).map((b,i)=>{
    const a=knots[i];
    return [a,b,tangent[a.side]??down,tangent[b.side]??down];
  });
  const initial=legs.map(leg=>directedLegs(...leg)[0]);
  let curves=initial.flatMap(c=>c??[]);
  if(initial.some(c=>!c)||!simpleRoute(curves)) {
    let candidates=[[]];
    for(const leg of legs) {
      const next=directedLegs(...leg,true);
      candidates=candidates.flatMap(path=>next.flatMap(parts=>{
        const joined=[...path,...parts];
        return simpleRoute(joined)?[{joined,cost:score(joined,obstacles,[])}]:[];
      })).sort((a,b)=>a.cost-b.cost).slice(0,7).map(c=>c.joined);
      if(!candidates.length) break;
    }
    curves=candidates[0]??[];
  }
  const route=result(start,curves,regions,auto.memory,curves.length?crossings:[]);
  manualCache.set(auto.memory,{key,route});
  return route;
}
