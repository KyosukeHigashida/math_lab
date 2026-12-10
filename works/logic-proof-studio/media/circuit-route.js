// Each route has one tangent at every join. Crossings are read from
// the resulting curve, independently of the proof's scope constraints.
const mix=(a,b,t)=>a+(b-a)*t;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const inBox=(p,r,pad=0)=>p.x>r.x-pad && p.x<r.x+r.width+pad && p.y>r.y-pad && p.y<r.y+r.height+pad;
const at=(curve,t)=>{
  const [a,b,c,d]=curve;
  const u=1-t;
  return {x:u*u*u*a.x+3*u*u*t*b.x+3*u*t*t*c.x+t*t*t*d.x,y:u*u*u*a.y+3*u*u*t*b.y+3*u*t*t*c.y+t*t*t*d.y};
};
const path=curves=>{
  const [origin]=curves[0];
  return `M${origin.x} ${origin.y}`+curves.map(([,a,b,c])=>` C${a.x} ${a.y} ${b.x} ${b.y} ${c.x} ${c.y}`).join('');
};

export function wireRoute(start,end,regions=[],obstacles=[]) {
  const span=Math.max(20,Math.min(110,Math.abs(end.y-start.y)*.44));
  const piece=(a,b,ta,tb)=>[a,{x:a.x+ta.x,y:a.y+ta.y},{x:b.x-tb.x,y:b.y-tb.y},b];
  const vertical={x:0,y:span};
  const cost=curves=>{
    let length=0,collisions=0;
    for(const curve of curves) {
      let previous=curve[0];
      for(let i=1;i<=20;i++) {
        const point=at(curve,i/20);
        length+=distance(previous,point);
        if(obstacles.some(box=>inBox(point,box,3))) collisions++;
        previous=point;
      }
    }
    return length+collisions*54;
  };
  const candidates=[];
  if(end.y>=start.y+15) {
    candidates.push([piece(start,end,vertical,vertical)]);
    if(obstacles.length) for(const offset of [-54,54,-100,100]) {
      const middle={x:mix(start.x,end.x,.5)+offset,y:mix(start.y,end.y,.5)};
      const tangent={x:(end.x-start.x)/6,y:(end.y-start.y)/6};
      const upright={x:0,y:vertical.y*.59};
      candidates.push([piece(start,middle,upright,tangent),piece(middle,end,tangent,upright)]);
    }
  } else {
    // A wire still leaves the underside and enters from above when the user
    // places its destination higher. Route the return in an outside lane.
    const down={x:0,y:23},up={x:0,y:-26};
    for(const offset of [-94,94,-145,145]) {
      const x=offset<0?Math.min(start.x,end.x)+offset:Math.max(start.x,end.x)+offset;
      const a={x,y:start.y+30},b={x,y:end.y-30};
      candidates.push([piece(start,a,down,up),piece(a,b,up,up),piece(b,end,up,down)]);
    }
  }
  const best=candidates.reduce((best,curves)=>cost(curves)<cost(best)?curves:best,candidates[0]);
  const crossings=[];
  for(const region of regions) {
    for(const curve of best) {
      let found;
      for(let i=1;i<=32;i++) {
        const a=(i-1)/32,b=i/32;
        if(inBox(at(curve,a),region) || !inBox(at(curve,b),region)) continue;
        let low=a,high=b;
        for(let step=0;step<9;step++) {
          const mid=(low+high)/2;
          if(inBox(at(curve,mid),region)) high=mid;
          else low=mid;
        }
        found=at(curve,(low+high)/2);
        break;
      }
      if(found) {crossings.push(found);break;}
    }
  }
  return {d:path(best),crossings};
}
