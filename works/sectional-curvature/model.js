export const models={
  product:{name:'球面 × 直線',k:1,product:true},
  flat:{name:'ユークリッド空間',k:0},
  sphere:{name:'単位三次元球面',k:1},
  hyper:{name:'三次元双曲空間',k:-1},
  negProduct:{name:'双曲平面 × 直線',k:-1,product:true}
};
export const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
export const norm=v=>Math.hypot(...v);
const add=(v,w)=>v.map((x,i)=>x+w[i]);
const scale=(v,a)=>v.map(x=>x*a);
export const S=(k,r)=>k>0?Math.sin(Math.sqrt(k)*r)/Math.sqrt(k):k<0?Math.sinh(Math.sqrt(-k)*r)/Math.sqrt(-k):r;
export function frame(azimuth,tilt,heading) {
  const a=[Math.cos(azimuth),Math.sin(azimuth),0];
  const b=[-Math.sin(azimuth)*Math.cos(tilt),Math.cos(azimuth)*Math.cos(tilt),Math.sin(tilt)];
  return {a,b,v:add(scale(a,Math.cos(heading)),scale(b,Math.sin(heading))),
    w:add(scale(a,-Math.sin(heading)),scale(b,Math.cos(heading)))};
}
export function sectional(model,v,w) {
  const {k,product}=models[model];
  return product?k*(v[0]*w[1]-v[1]*w[0])**2:k;
}
export function jacobi(model,v,w,t) {
  const {k,product}=models[model];
  if(!product) return S(k,t);
  const h=Math.hypot(v[0],v[1]);
  if(h<1e-12)return t;
  const m=(-v[1]*w[0]+v[0]*w[1])/h;
  return Math.hypot(m*S(k*h*h,t),Math.sqrt(Math.max(0,1-m*m))*t);
}
const factor=(k,v,t)=>{
  const speed=norm(v), r=t*speed;
  return [k>0?Math.cos(r):Math.cosh(r),...scale(v,speed?S(k,r)/speed:0)];
};
// Both geodesics have unit speed in the full metric. In a product,
// use the factor distance and the difference in the line coordinate.
export function distance(model,v,w,t,opening) {
  const {k,product}=models[model];
  const u=add(scale(v,Math.cos(opening)),scale(w,Math.sin(opening)));
  if(!product) return k>0?2*Math.asin(Math.sin(t)*Math.sin(opening/2)):
    k<0?2*Math.asinh(Math.sinh(t)*Math.sin(opening/2)):2*t*Math.sin(opening/2);
  const d=factor(k,v.slice(0,2),t).map((x,i)=>x-factor(k,u.slice(0,2),t)[i]);
  const chord=Math.sqrt(Math.max(0,(k>0?1:-1)*d[0]**2+d[1]**2+d[2]**2));
  return Math.hypot(k>0?2*Math.asin(chord/2):2*Math.asinh(chord/2),t*(v[2]-u[2]));
}

// The displayed frame is carried with an isometry along this base geodesic.
// Homogeneity keeps its measured curvature independent of the base point.
export function basePoint(model,s) {
  const {k}=models[model];
  if(!k)return [s,0,0];
  return [k>0?Math.cos(s):Math.cosh(s),S(k,s),0,0];
}
