const {PI,cos,sin,cosh,sinh,acosh,hypot,floor}=Math;
const add=(a,b,k=1)=>a.map((v,i)=>v+k*b[i]);
const mul=(a,k)=>a.map(v=>v*k);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const lor=(a,b)=>a[2]*b[2]-a[0]*b[0]-a[1]*b[1];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const turn=([x,y,z],a)=>[x*cos(a)-y*sin(a),y*cos(a)+x*sin(a),z];

// A quadrilateral net in H² and the corresponding discrete Amsler patch.
// Complete each rhombus by a half-turn around the midpoint of its diagonal.
function half(p,a,b,product){
  const m=add(a,b);
  return add(mul(m,2*product(p,m)/product(m,m)),p,-1);
}
export function patch(waves=8,n=100){
 const angle=PI/waves,h=3.8/n;
 const rows=[];
 for(let i=0;i<=n;i++){
  const row=[];rows.push(row);
  for(let j=0;j<=n;j++){
   let q,N,p;
   if(!i||!j){
    const t=h*(i+j),a=i?0:angle;
    q=turn([sinh(t),0,cosh(t)],a);
    N=turn([0,(i?1:-1)*sin(t),cos(t)],a);
    p=turn([t,0,0],a);
   }else{
    const d=rows[i-1][j-1],a=rows[i-1][j],b=row[j-1];
    q=half(d.q,a.q,b.q,lor);
    N=half(d.N,a.N,b.N,dot);
    p=add(a.p,cross(N,a.N),h/sin(h));
   }
   row.push({q,N,p,x:q[0]/q[2],y:q[1]/q[2]});
  }
 }
 return rows;
}
// The world is a closed surface of genus 5: a regular 54-gon of the hyperbolic
// plane with angles 2π/3, its sides glued in pairs so that three corners meet at
// each point. Every partner lies at least 13 sides (87°) away along the rim.
export const folds=8,sides=54;
export const partner=[27,38,19,44,23,40,25,42,21,36,47,28,53,32,49,34,51,30,45,2,37,8,41,4,43,6,39,0,11,46,17,50,13,52,15,48,9,20,1,26,5,22,7,24,3,18,29,10,35,14,31,16,33,12];
export const inner=acosh(cos(PI/3)/sin(PI/sides)),corner=acosh(1/Math.tan(PI/sides)/Math.sqrt(3));
const step=2*PI/sides;
export const rim=t=>Math.atanh(Math.tanh(inner)/cos(t-step*Math.round(t/step)));
// The side nearest to q, and the signed distance to its line (positive outside).
export function nearestSide(q){
 const side=(Math.round(Math.atan2(q[1],q[0])/step)+sides)%sides,e=step*side;
 return {side,out:Math.asinh((q[0]*cos(e)+q[1]*sin(e))*cosh(inner)-q[2]*sinh(inner))};
}
// Carry a point or tangent vector out through a side and in through its partner.
export function through(side,v){
 const e=step*side,o=step*partner[side],c=cosh(2*inner),h=sinh(2*inner);
 const x=v[0]*cos(e)+v[1]*sin(e),y=v[1]*cos(e)-v[0]*sin(e),X=h*v[2]-c*x;
 return [X*cos(o)+y*sin(o),X*sin(o)-y*cos(o),c*v[2]-h*x];
}
export const carry=(side,{q,T,L})=>({q:through(side,q),T:through(side,T),L:through(side,L)});
// Remove the rounding error that repeated steps would otherwise accumulate.
export function tidy({q,T,L}){
 const p=mul(q,1/Math.sqrt(lor(q,q)));
 let t=add(T,p,-lor(T,p));t=mul(t,1/Math.sqrt(-lor(t,t)));
 let l=add(add(L,p,-lor(L,p)),t,lor(L,t));l=mul(l,1/Math.sqrt(-lor(l,l)));
 return {q:p,T:t,L:l};
}
// Sample position and normal of the pleated plane at polar coordinates (r,t).
export function surface(){
 const net=patch(folds),bins=new Map(),sector=PI/folds;
 function triangle(a,b,c){
  const dx=b.x-a.x,dy=b.y-a.y,ex=c.x-a.x,ey=c.y-a.y,D=dx*ey-dy*ex;
  if(D<=0)return;
  const tri={a,b,c,dx,dy,ex,ey,D};
  for(let i=floor(100*Math.min(a.x,b.x,c.x));i<=100*Math.max(a.x,b.x,c.x);i++)
   for(let j=floor(100*Math.min(a.y,b.y,c.y));j<=100*Math.max(a.y,b.y,c.y);j++){
    const key=i*200+j;
    if(!bins.has(key))bins.set(key,[]);
    bins.get(key).push(tri);
   }
 }
 for(let i=0;i<100;i++)for(let j=0;j<100-i;j++){
  const a=net[i][j],b=net[i+1][j],c=net[i][j+1];
  triangle(a,b,c);triangle(net[i+1][j+1],c,b);
 }
 return function sample(r,t){
  const k=floor(t/sector),u=t-k*sector,f=k%2?-1:1;
  const x=Math.tanh(r)*cos(u),y=Math.tanh(r)*sin(u);
  for(const {a,b,c,dx,dy,ex,ey,D} of bins.get(floor(x*100)*200+floor(y*100))||[]){
   const v=((x-a.x)*ey-(y-a.y)*ex)/D,w=((y-a.y)*dx-(x-a.x)*dy)/D;
   if(v< -1e-7||w< -1e-7||v+w>1.0000001)continue;
   function interp(key){
    const [X,Y,Z]=a[key].map((z,l)=>(1-v-w)*z+v*b[key][l]+w*c[key][l]);
    return turn(key==='p'?[X,Y,f*Z]:[f*X,f*Y,Z],k*sector);
   }
   return {p:interp('p'),N:interp('N'),r};
  }
  throw Error('outside patch '+[r,t]);
 };
}

// Unit-speed road of constant geodesic curvature k, |k|<1, through a frame:
// P'=T, T'=P+kL, L'=-kT in the hyperboloid.
export function route(F,k){
 const m=Math.sqrt(1-k*k);
 const W=mul(add(F.q,F.L,k),1/m),V=add(F.L,F.q,k);
 function at(s){
  const c=cosh(m*s),h=sinh(m*s);
  const q=add(mul(add(mul(W,c),F.T,h),1/m),V,-k/(m*m));
  const T=add(mul(W,h),F.T,c),L=add(V,q,-k);
  return {q,T,L};
 }
 return {at,k,V,W,T:F.T};
}
// Arc length at which the road leaves the 54-gon.
export function exit(way){
 let a=0,b=.02;
 while(nearestSide(way.at(b).q).out<0&&b<40){a=b;b+=.1}
 for(let i=0;i<30;i++){const c=(a+b)/2;if(nearestSide(way.at(c).q).out<0)a=c;else b=c}
 return b;
}
// Lengths of the two edges of a ribbon of half-width w, per unit of road.
export function edges(k,w){return [cosh(w)-k*sinh(w),cosh(w)+k*sinh(w)]}
