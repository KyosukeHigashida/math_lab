const mix=(a,b,t)=>a+(b-a)*t;
const point=(a,b,t)=>({x:mix(a.x,b.x,t),y:mix(a.y,b.y,t)});
const add=(a,b)=>({x:a.x+b.x,y:a.y+b.y});
const sub=(a,b)=>({x:a.x-b.x,y:a.y-b.y});
const scale=(v,s)=>({x:v.x*s,y:v.y*s});
const norm=p=>Math.hypot(p.x,p.y);
const distance=(a,b)=>norm(sub(a,b));
const cross=(a,b)=>a.x*b.y-a.y*b.x;
const piece=(a,b,ta,tb)=>[a,add(a,ta),sub(b,tb),b];
const line=(a,b)=>[a,point(a,b,1/3),point(a,b,2/3),b];

function split([a,b,c,d],t) {
  const ab=point(a,b,t),bc=point(b,c,t),cd=point(c,d,t);
  const u=point(ab,bc,t),v=point(bc,cd,t),mid=point(u,v,t);
  return [[a,ab,u,mid],[mid,v,cd,d]];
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


export { at, cross, distance, flatten, line, point as mixPoint, piece, scale, sub as subtract, norm as vectorLength };
