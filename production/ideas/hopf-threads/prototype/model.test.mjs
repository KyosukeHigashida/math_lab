import {pi,rad,tau,sin,cos,abs,hypot,add,dot,base,project,lift,inverse,hopf,fiber,onRing,toPhase,cut,frame} from './dist/model.js'
import assert from 'node:assert/strict'
let err=0,N=0
function eq(x,y){
 let e=hypot(...add(x,y,-1))
 err=Math.max(err,e);N++
 assert.ok(e<1e-8,'error '+e)
}
for(let i=0;i<3600;i++){
 let l=((i*13)%179-89)*rad,p=i*rad,t=i*.037,f=fiber(l,p),g=fiber((((i*11)%168)-84)*rad,p+1.827)
 let q=lift(l,p,t),v=hopf(q)
 eq(base(l,p),v)
 eq(inverse(project(q)),q)
 eq(onRing(f,t),project(lift(l,p,toPhase(f,t))))
 eq(hopf(inverse(onRing(f,t))),v)
 let X=cut(f,g)
 assert(X)
 eq(hopf(inverse(X)),base(g.l,g.p))
 assert(Math.abs(dot(X,f.n))<1e-8&&hypot(...add(X,f.o,-1))<f.r)
 const c=frame(l,p,t)
 eq(c.apply(c.x),[1,0,0])
 eq(c.apply(c.y),[0,1,0])
}
assert.equal(project(lift(-pi/2,0,pi/2)),null)
for(let z=-20;z<=20;z++)eq(hopf(inverse([0,0,z])),[0,0,-1])
console.log({N,err})
import {section,ballLift,fiberCoordinates,unit} from './dist/model.js'
for(let j=0;j<=120;j++){
 for(let i=0;i<=80;i++){
 let v=i/40-1, q=section(v,base((j-60)*pi/120,1.4*j))
 eq([dot(q,q)],[1])
 eq(ballLift(q.slice(0,3),v<0?-1:1),q)
 const {l,p,t}=fiberCoordinates(q)
 eq(lift(l,p,t),q)
 }}
for(const t of [0,pi,tau])for(const l of [-pi/2,.4,pi/2]){
 const a=lift(l,.75,t).slice(0,3)
 assert(hypot(...add(ballLift(a,-1),ballLift(a,1),-1))<5e-8)
}
eq(lift(-pi/2,1,pi/2),[0,0,0,1])
console.log('All sections, seams, phases:',N,err)

import {spin,coreSection,torusPoint,sideAt,sliceProbe,projectedFiber,cycleChart,cycleData,motionState} from './dist/heegaard.js'
const beforeSplitting=N
for(let i=0;i<=360;i++){
 const theta=i*pi/720,alpha=i*.937,beta=i*1.347,eta=i*pi/720
 const q=torusPoint(eta,alpha,beta)
 eq(spin(spin(q,theta),-theta),q)
 eq(spin([0,sin(theta),0,cos(theta)],theta),[0,0,0,1])
 const y=3*sin(alpha),z=2*cos(beta),probe=sliceProbe(y,z,theta)
 eq([sideAt(y,z,cos(2*theta),sin(2*theta))/(1+y*y+z*z)**2],[hopf(probe.q)[2]])
 const f=projectedFiber(probe.l,probe.p,theta)
 if(f.line)eq([y],[0])
 else{
 const vector=add([0,y,z],f.o,-1)
 eq([dot(vector,f.n),hypot(...vector)],[0,f.r])
 }
 const U=i/360
 for(let north of [true,false]){
 const tips=coreSection(theta,north)
 for(const r of tips??[0]){
 eq(hopf(sliceProbe(r,0,theta).q),[0,0,north?1:-1])
 }
 const chart=cycleChart(U,north)
 const fromChart=(a,b)=>{
 const [x,y,z,w]=inverse(chart(a,b))
 return north?[x,y,z,w]:[z,w,x,y]
 }
 eq(fromChart(alpha,beta),torusPoint(pi/4*(north?1-U:1+U),alpha,beta))
 const {a,b}=cycleData(U,north)
 eq([hypot(...add(fromChart(alpha,beta),fromChart(alpha+pi,beta),-1)),
 hypot(...add(fromChart(alpha,beta),fromChart(alpha,beta+pi),-1))],[2*a,2*b])
 eq(hopf(fromChart(alpha,beta)),hopf(fromChart(alpha+1.67,beta+1.67)))
 }
 eq(cycleChart(1,true)(alpha,beta),cycleChart(1,true)(alpha,0))
 eq(cycleChart(1,false)(alpha,beta),cycleChart(1,false)(0,beta))
}
assert.ok(projectedFiber(-pi/2,0,0).line)
assert.ok(projectedFiber(0,0,pi/4).line)
assert.ok(projectedFiber(pi/2,0,pi/2).line)
eq([motionState(0,false),motionState(5,false),motionState(10,false),motionState(7,true)],[0,.5,1,1])
console.log('Heegaard splitting checks:',N-beforeSplitting,'max absolute error (all tests)',err)
