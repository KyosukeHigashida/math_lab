// The path, its boundary crossings and its interaction samples all come
// from the same cubic geometry. None of these points changes scope.
const mix=(a,b,t)=>a+(b-a)*t;
const point=(a,b,t)=>({x:mix(a.x,b.x,t),y:mix(a.y,b.y,t)});
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const inBox=(p,r,pad=0)=>p.x>r.x-pad && p.x<r.x+r.width+pad && p.y>r.y-pad && p.y<r.y+r.height+pad;
const piece=(a,b,ta,tb)=>[a,{x:a.x+ta.x,y:a.y+ta.y},{x:b.x-tb.x,y:b.y-tb.y},b];
const path=curves=>{
  const [origin]=curves[0];
  return `M${origin.x} ${origin.y}`+curves.map(([,a,b,c])=>` C${a.x} ${a.y} ${b.x} ${b.y} ${c.x} ${c.y}`).join('');
};

function split([a,b,c,d],t) {
  const ab=point(a,b,t),bc=point(b,c,t),cd=point(c,d,t);
  const u=point(ab,bc,t),v=point(bc,cd,t),mid=point(u,v,t);
  return [[a,ab,u,mid],[mid,v,cd,d]];
}

function thirds(curve) {
  const [first,rest]=split(curve,1/3);
  return [first,...split(rest,.5)];
}

function at(curve,t) {
  return split(curve,t)[0][3];
}

function sample(curves) {
  const points=[curves[0][0]];
  for(const curve of curves) for(let i=1;i<=10;i++) points.push(at(curve,i/10));
  return points;
}

function score(curves,obstacles,neighbors) {
  let score=0;
  const points=sample(curves);
  for(let i=1;i<points.length;i++) {
    const here=points[i],prev=points[i-1],length=distance(prev,here);
    score+=length;
    if(obstacles.some(box=>inBox(here,box,3))) score+=65;
    for(const track of neighbors) {
      const follows=track.some((there,j)=>{
        if(!j||distance(here,there)>9) return false;
        const earlier=track[j-1],other=distance(earlier,there);
        const dot=(here.x-prev.x)*(there.x-earlier.x)+(here.y-prev.y)*(there.y-earlier.y);
        return Math.abs(dot)>.83*length*other;
      });
      if(follows) score+=12;
    }
  }
  return score;
}

export function wireRoute(start,end,regions=[],obstacles=[],{previous,neighbors=[],animate=false}={}) {
  const dy=end.y-start.y,dx=end.x-start.x;
  const h=.44*Math.max(0,dy);
  const vertical={x:0,y:h};
  const direct=piece(start,end,vertical,vertical);
  const reverse=Math.min(1,Math.max(0,-dy/65));
  const bend=reverse*reverse*(3-2*reverse);
  const side=previous?.side??(dx<0?-1:1);
  const subdivided=thirds(direct);
  function geometry(offset) {
    if(!bend&&!offset) return [direct];
    // Shift paired join handles together, keeping both endpoint handles fixed.
    const base=subdivided.map((curve,i)=>curve.map((p,j)=>
      (i===0&&j<2||i===2&&j>1)?p:{...p,x:p.x+offset}));
    if(!bend) return base;
    const bypass=side*64*Math.exp(-((dx/58)**2))+offset;
    const a={x:mix(start.x,end.x,.30)+bypass,y:start.y+30};
    const b={x:mix(start.x,end.x,.70)+bypass,y:end.y-30};
    const up={x:0,y:-24},down={x:0,y:24};
    const returnPath=[piece(start,a,down,up),piece(a,b,up,up),piece(b,end,up,down)];
    return base.map((curve,i)=>curve.map((p,j)=>point(p,returnPath[i][j],bend)));
  }
  const scored=[0];
  const directCost=score(geometry(0),obstacles,neighbors);
  if(obstacles.length || neighbors.length) scored.push(-48,48,-88,88);
  let aim=0,best=directCost;
  for(const offset of scored.slice(1)) {
    const value=score(geometry(offset),obstacles,neighbors)+18;
    if(value<best) {best=value;aim=offset;}
  }
  if(previous && previous.aim!==aim && scored.includes(previous.aim)) {
    const former=score(geometry(previous.aim),obstacles,neighbors)+(previous.aim?18:0);
    // A small score change during a drag cannot switch detour sides.
    if(former<=best+32) aim=previous.aim;
  }
  const difference=aim-(previous?.offset??0);
  const offset=animate&&previous&&Math.abs(difference)>1?previous.offset+Math.sign(difference)*Math.min(3,Math.abs(difference)*.38):aim;
  const curves=geometry(offset);
  const crossings=[];
  for(const [index,region] of regions.entries()) {
    for(const curve of curves) {
      let found;
      for(let i=1;i<=32;i++) {
        const a=(i-1)/32,b=i/32;
        if(inBox(at(curve,a),region)||!inBox(at(curve,b),region)) continue;
        let low=a,high=b;
        for(let step=0;step<10;step++) {
          const mid=(low+high)/2;
          if(inBox(at(curve,mid),region)) high=mid;
          else low=mid;
        }
        found=at(curve,(low+high)/2);
        break;
      }
      if(found) {crossings.push({...found,index});break;}
    }
  }
  return {d:path(curves),crossings,points:sample(curves),memory:{aim,offset,side},settling:offset!==aim};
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

function routeThrough(start,end,regions,manual,obstacles,options) {
  const auto=wireRoute(start,end,regions,obstacles,options);
  const crossings=regions.map((region,i)=>{
    const position=manual[i]??boundaryPosition(region,auto.crossings.find(c=>c.index===i)??start);
    return {...boundaryPoint(region,position),side:position.side,index:i};
  });
  const knots=[start,...crossings,end];
  const handles=knots.map((p,i)=>{
    const a=knots[i-1], b=knots[i+1];
    const len=Math.min(24,(a?distance(a,p):Infinity)/4,(b?distance(b,p):Infinity)/4);
    switch(p.side) {
      case 's': return {x:0,y:-len};
      case 'w': return {x:len,y:0};
      case 'e': return {x:-len,y:0};
      default: return {x:0,y:len};
    }
  });
  const curves=[];
  for(let i=1;i<knots.length;i++) {
    const a=knots[i-1],b=knots[i];
    // Allow each leg to avoid labels while the paired handles at the
    // boundary retain the same vector on both sides.
    const base=thirds(piece(a,b,handles[i-1],handles[i]));
    const options=[0,-32,32,-60,60].map(offset=>base.map((curve,k)=>curve.map((p,j)=>
      (k===0&&j<2||k===2&&j>1)?p:{...p,x:p.x+offset})));
    curves.push(...options.sort((a,b)=>score(a,obstacles,[])-score(b,obstacles,[]))[0]);
  }
  return {d:path(curves),crossings,points:sample(curves),memory:auto.memory,settling:false};
}

export function routedWire(start,end,regions,manual,obstacles,options) {
  return manual.some(Boolean)?routeThrough(start,end,regions,manual,obstacles,options):
    wireRoute(start,end,regions,obstacles,options);
}
