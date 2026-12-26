'use strict';
// Geodesic polar grids. The positive smooth model is a spherical cap.
// The negative one is z=b(x²-y²)/2, not a constant curvature plane.
const Surfaces=(()=>{
const tau=2*Math.PI,{sin,cos,sqrt,hypot}=Math;
// On z = b(x²-y²)/2 a geodesic has acceleration normal to the graph.
// RK4 for (x,y,v,w)' = (v,w,-xA,yA), starting at unit speed.
function trace(b,x,y,v,w,r,steps,ray){
 const h=r/steps,B=b*b;
 function A(x,y,v,w){return B*(v*v-w*w)/(1+B*(x*x+y*y))}
 for(let i=0;i<steps;i++){
  const a=A(x,y,v,w),vx=-x*a,wy=y*a;
  const X=x+h*v/2,Y=y+h*w/2,V=v+h*vx/2,W=w+h*wy/2;
  const a2=A(X,Y,V,W),v2=-X*a2,w2=Y*a2;
  const U=x+h*V/2,T=y+h*W/2,P=v+h*v2/2,Q=w+h*w2/2;
  const a3=A(U,T,P,Q),v3=-U*a3,w3=T*a3;
  const I=x+h*P,J=y+h*Q,G=v+h*v3,H=w+h*w3,a4=A(I,J,G,H);
  x+=h*(v+2*V+2*P+G)/6;y+=h*(w+2*W+2*Q+H)/6;
  v+=h*(vx+2*v2+2*v3-I*a4)/6;w+=h*(wy+2*w2+2*w3+J*a4)/6;
  if(ray)ray.push([x,y,b*(x*x-y*y)/2])
 }
 return [x,y,b*(x*x-y*y)/2]
}
function saddle(b,n=192,steps=96){
 const rays=[];
 for(let i=0;i<n;i++){
  const u=i*tau/n,ray=[[0,0,0]];
  trace(b,0,0,cos(u),sin(u),1,steps,ray);rays.push(ray)
 }
 return (i,r)=>{
   let u=r*steps,k=Math.min(steps-1,Math.floor(u)),p=rays[i%n];
   return p[k].map((a,j)=>a+(p[k+1][j]-a)*(u-k))
 };
}
function perimeter(fn,r,n,step=1){
 let prev=fn(0,r),s=0;
 for(let i=step;i<=n;i+=step){
   const p=fn(i%n,r);s+=hypot(p[0]-prev[0],p[1]-prev[1],p[2]-prev[2]);prev=p
 }
 return s;
}
function circumference(fn,r,n){return (4*perimeter(fn,r,n)-perimeter(fn,r,n,2))/3}
function model(sign,d,n=192){
 const target=tau+sign*d;
 let a=0,b=sign<0?1.55:3.3;
 for(let j=0;j<21;j++){
  let k=(a+b)/2,L=sign<0?tau*sin(k)/k:circumference(saddle(k,96,64),1,96);
  if(sign*(L-target)<0)a=k;else b=k
 }
 let k=(a+b)/2;
 let point=sign<0?(i,r)=>[sin(k*r)/k*cos(i*tau/n),sin(k*r)/k*sin(i*tau/n),(cos(k*r)-1)/k]:saddle(k,n);
 return {sign,point,length:r=>sign<0?tau*sin(k*r)/k:circumference(point,r,n),k,target,n}
}
// The bearing selects the initial tangent at the original centre.
// Shoot a new fan of unit geodesics from the actual needle position.
function circle({sign,k,n},angle,s,r){
 const c=cos(angle),t=sin(angle),points=[];
 if(sign<0){
  const h=sin(k*s),z=cos(k*s),u=cos(k*r),v=sin(k*r);
  for(let i=0;i<n;i++){
   const a=v*cos(tau*i/n),b=v*sin(tau*i/n),q=h*u+z*a;
   points.push([(c*q-t*b)/k,(t*q+c*b)/k,(z*u-h*a-1)/k])
  }
  return {pin:[h*c/k,h*t/k,(z-1)/k],points,length:tau*v/k}
 }
 const pin=trace(k,0,0,c,t,s,Math.ceil(s*64)||1),[x,y]=pin;
 // Orthonormal tangent frame E=(1,0,kx)/g and F=normal × E.
 const X=k*x,Y=k*y,g=hypot(1,X),l=hypot(g,Y),steps=Math.ceil(64*r);
 for(let i=0;i<n;i++){
  const a=cos(tau*i/n),b=sin(tau*i/n);
  points.push(trace(k,x,y,a/g+b*X*Y/(g*l),b*g/l,r,steps))
 }
 return {pin,points,length:circumference(i=>points[i],r,n)}
}
return {model,circumference,circle}
})();
if(typeof module!=='undefined')module.exports=Surfaces;
