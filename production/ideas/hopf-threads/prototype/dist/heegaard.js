// Orthonormal frame in C²; the point sent to infinity is (i sin θ, i cos θ).
import {pi,sin,cos,clamp,project,inverse,fiber,fiberCoordinates} from './model.js'
export function spin([a,b,u,v],theta){
 const c=cos(theta),s=sin(theta)
 return [c*a-s*u,c*b-s*v,s*a+c*u,s*b+c*v]
}
export function torusPoint(eta,alpha,beta){
 return [cos(eta)*cos(alpha),cos(eta)*sin(alpha),sin(eta)*cos(beta),sin(eta)*sin(beta)]
}
export function projectedFiber(latitude,longitude,theta){
 const q=spin(torusPoint(pi/4-latitude/2,longitude,0),theta)
 const {l,p}=fiberCoordinates(q)
 return fiber(l,p)
}
// North minus south for (0,y,z) in projected coordinates, multiplied by (1+r²)². A=cos 2θ, B=sin 2θ.
export function sideAt(y,z,A,B,d=y*y+z*z-1){
 return A*(4*y*y-4*z*z-d*d)+4*B*y*d
}
export function sliceProbe(y,z,theta){
 let q=spin(inverse([0,y,z]),-theta)
 return {...fiberCoordinates(q),q}
}
export function cycleData(u,north){
 const eta=(1-u)*pi/4
 const a=cos(eta),b=sin(eta)
 return north?{a,b}:{a:b,b:a}
}
// Each view looks from the opposite pole, keeping that entire solid torus bounded.
// At the common torus, a point (α,β) in both views denotes exactly the same point in S³.
export function cycleChart(u,north){
 const {a,b}=cycleData(u,north)
 return (alpha,beta)=>{
 const q=[a*cos(alpha),a*sin(alpha),b*cos(beta),b*sin(beta)]
 return project(north?q:[q[2],q[3],q[0],q[1]])
 }
}
export function ease(t){return .5-.5*cos(pi*clamp(t,0,1))}
export function motionState(t,cycles){
 // Hold at both ends. For inversion, also dwell at the unique singular view.
 const d=cycles?5.4:7.6,m=d+2.6,x=t%(2*m)
 let a=x<=m?x:2*m-x
 a-=1.3
 if(cycles)return ease(a/d)
 const k=(d-1.3)/2
 return a<k?.5*ease(a/k):.5+.5*ease((a-k-1.3)/k)
}
// Both cores meet X=0 at phases ±π/2, except when one lies on the Z axis.
export function coreSection(theta,north){
 const x=north?cos(theta):-sin(theta),v=north?sin(theta):cos(theta)
 if(Math.abs(x)<1e-10)return null
 // Use x² = 1 - v² to avoid cancellation close to a pole.
 return [(1+v)/x,-x/(1+v)]
}
