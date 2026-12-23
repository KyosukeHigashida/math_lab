export const pi=Math.PI,tau=2*pi,rad=pi/180,{sin,cos,sqrt,atan2,hypot,asin,abs}=Math
export const clamp=(x,a,b)=>Math.max(a,Math.min(x,b)),wrap=a=>((a%tau)+tau)%tau,angle=a=>wrap(a+pi)-pi
export const dot=(x,y)=>x.reduce((r,a,i)=>r+a*y[i],0),add=(a,b,k=1)=>a.map((x,i)=>x+b[i]*k),mul=(a,k)=>a.map(x=>k*x),unit=a=>mul(a,1/hypot(...a))
export const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x]
export const base=(l,p)=>[cos(l)*cos(p),cos(l)*sin(p),sin(l)]
export function lift(l,p,t){
 const c=cos(pi/4-l/2),s=sin(pi/4-l/2)
 return [c*cos(t+p),c*sin(t+p),s*cos(t),s*sin(t)]
}
export function hopf([a,b,u,v]){
 return [2*(a*u+b*v),2*(b*u-a*v),a*a+b*b-u*u-v*v]
}
export function project([a,b,u,v]){
 return 1-v<1e-12?null:[a/(1-v),b/(1-v),u/(1-v)]
}
export function inverse(q){
 const k=2/(1+dot(q,q))
 return [...mul(q,k),1-k]
}
// Coordinates of the projected circle in its own plane.
export function fiber(l,p){
 let c=cos(pi/4-l/2),s=sin(pi/4-l/2),v=[-sin(p),cos(p),0],u=[c*cos(p),c*sin(p),s]
 if(c<1e-8)return {line:true,l,p}
 return {u,v,n:cross(u,v),o:mul(v,s/c),r:1/c,s,c,l,p}
}
export const onRing=(f,a)=>add(add(f.o,f.u,f.r*cos(a)),f.v,f.r*sin(a))
export const toPhase=(f,a)=>atan2(sin(a)+f.s,f.c*cos(a))
export function cut(A,B){
 // The disk lies in the plane through the origin normal to A.n.
 let a=dot(A.n,B.u),b=dot(A.n,B.v),d=dot(A.n,B.o)/B.r
 let w=atan2(b,a),h=Math.acos(clamp(-d/hypot(a,b),-1,1))
 return [onRing(B,w+h),onRing(B,w-h)].find(x=>hypot(...add(x,A.o,-1))<A.r)
}
export function frame(yaw,pitch,roll=0){
 const right=[cos(yaw),sin(yaw),0],front=[sin(yaw)*cos(pitch),-cos(yaw)*cos(pitch),sin(pitch)],up=cross(front,right)
 const x=add(mul(right,cos(roll)),up,-sin(roll)),y=add(mul(right,sin(roll)),up,cos(roll))
 return {x,y,z:front,apply(q){return [dot(x,q),dot(y,q),dot(front,q)]}}
}

// The equatorial three-ball charts retain (a,b,u) and the sign of v.
// At norm 1 the two representatives are the same point of S³.
export function section(v,direction){
 const radius=sqrt(Math.max(0,(1-v)*(1+v)))
 return [...mul(unit(direction),radius),v]
}
export function ballLift(x,side){
 const gap=1-dot(x,x)
 return [...x,side*(gap<8*Number.EPSILON?0:sqrt(gap))]
}
export function fiberCoordinates(q){
 const [x,y,z]=hopf(q)
 if(hypot(q[2],q[3])<1e-12)return {l:pi/2,p:atan2(q[1],q[0]),t:0}
 return {l:atan2(z,hypot(x,y)),p:atan2(y,x),t:atan2(q[3],q[2])}
}
