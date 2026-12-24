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
export const radius=3.02;
export function surface(){
 const net=patch(),bins=new Map(),sector=PI/8;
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

// Unit-speed solution of P'=T, T'=P+kB, B'=-kT in the hyperboloid.
export function road(d,k,angle=0){
 const O=turn([0,sinh(d),cosh(d)],angle),E=turn([1,0,0],angle),B=turn([0,cosh(d),sinh(d)],angle);
 const A=add(O,B,k),m=Math.sqrt(1-k*k);
 function at(s){
  const a=sinh(m*s)/m,b=(cosh(m*s)-1)/(m*m);
  const q=add(add(O,E,a),A,b),T=add(mul(E,cosh(m*s)),A,a),L=add(B,add(mul(E,a),A,b),-k);
  return {q,T,L,r:acosh(Math.max(1,q[2])),t:Math.atan2(q[1],q[0])};
 }
 const end=acosh(1+(cosh(radius)-O[2])*m*m/A[2])/m;
 return {at,end};
}
export function logMap({q,T,L},p){
 const r=acosh(Math.max(1,lor(q,p))),a=r<1e-7?1:r/sinh(r);
 return [-lor(T,p)*a,-lor(L,p)*a];
}
export function polar(r,t){return [sinh(r)*cos(t),sinh(r)*sin(t),cosh(r)]}

// Extend a frame (position, unit tangent, left normal) to the whole road of
// constant geodesic curvature k, |k|<1, and cut it at the rim.
export function route(F,k){
 const m=Math.sqrt(1-k*k);
 const W=mul(add(F.q,F.L,k),1/m),V=add(F.L,F.q,k);
 function at(s){
  const c=cosh(m*s),h=sinh(m*s);
  const q=add(mul(add(mul(W,c),F.T,h),1/m),V,-k/(m*m));
  const T=add(mul(W,h),F.T,c),L=add(V,q,-k);
  return {q,T,L,s,r:acosh(Math.max(1,q[2])),t:Math.atan2(q[1],q[0])};
 }
 const a=(W[2]+F.T[2])/2,b=(W[2]-F.T[2])/2,c=m*cosh(radius)+k*V[2]/m;
 const root=Math.sqrt(Math.max(0,c*c-4*a*b));
 return {at,k,start:Math.log(2*b/(c+root))/m,end:Math.log((c+root)/(2*a))/m};
}
// The road of curvature k that enters at rim angle t1 and leaves at t2.
export function between(t1,t2,k){
 const phi=((((t1-t2)%(2*PI))+2*PI)%(2*PI))/2,axis=t2+phi;
 let lo=-radius,hi=radius;
 for(let i=0;i<50;i++){
  const d=(lo+hi)/2,{at,end}=road(d,k),turn=((PI/2-at(end).t)%(2*PI)+2*PI)%(2*PI);
  if(turn>phi)lo=d;else hi=d;
 }
 return road((lo+hi)/2,k,axis-PI/2).at(0);
}
// Lengths of the two edges of a ribbon of half-width w, per unit of road.
export function edges(k,w){return [cosh(w)-k*sinh(w),cosh(w)+k*sinh(w)]}
