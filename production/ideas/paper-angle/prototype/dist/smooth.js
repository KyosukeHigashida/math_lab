'use strict';
// Geodesic polar grids. The positive smooth model is a spherical cap.
// The negative one is z=b(x²-y²)/2, not a constant curvature plane.
const Surfaces=(()=>{
const tau=2*Math.PI,{sin,cos,sqrt,hypot}=Math;
function saddle(b,n=192,steps=96){
 const rays=[];
 for(let i=0;i<n;i++){
  const u=i*tau/n,h=1/steps;
  let x=0,y=0,v=cos(u),w=sin(u);
  const ray=[[0,0,0]];
  // Geodesic acceleration is normal to the graph, integrated at
  // uniform arc length using the midpoint method and speed correction.
  function accel(x,y,v,w){return b*b*(v*v-w*w)/(1+b*b*(x*x+y*y))}
  for(let j=1;j<=steps;j++){
   let a=accel(x,y,v,w),X=x+h*v/2,Y=y+h*w/2,V=v-h*x*a/2,W=w+h*y*a/2;
   let A=accel(X,Y,V,W);x+=h*V;y+=h*W;v-=h*A*X;w+=h*A*Y;
   let speed=sqrt(v*v+w*w+b*b*(x*v-y*w)**2);v/=speed;w/=speed;
   ray.push([x,y,b*(x*x-y*y)/2])
  }
  rays.push(ray)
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
 return {point,length:r=>sign<0?tau*sin(k*r)/k:circumference(point,r,n),k,target,n}
}
return {model,circumference}
})();
if(typeof module!=='undefined')module.exports=Surfaces;
