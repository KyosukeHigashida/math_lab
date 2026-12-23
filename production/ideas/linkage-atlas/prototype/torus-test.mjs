import assert from 'node:assert/strict'
import {ringMesh as mesh,onRing} from './dist/torus.js'
import {sample,cast,reveal} from './dist/contact.js'
import {chain,dist,tau} from './dist/model.js'
let hits=0
const l=[32,29,24]
for(let i=0;i<=64;i++)for(let j=0;j<=32;j++){
 const u=tau*(i/32-1),v=tau*j/32
 const p=sample(mesh.xyz,0,onRing([u,v]))
 const q=sample(mesh.xyz,0,onRing([u+tau,v-tau]))
 assert(p.every((a,n)=>Math.abs(a-q[n])<1e-6))
 if(v<.01||v>Math.PI-.01)continue
 const hit=cast(mesh.xyz,mesh.at,p[0],p[1],mesh)
 assert(hit&&Math.abs(hit.z-p[2])<1e-5)
 const a=chain(l,u,v),b=chain(l,...hit.xy)
 a.forEach((pt,n)=>assert(dist(pt,b[n])<1e-4))
 hits++
}
for(let j=0;j<12;j++){
 const loc=onRing([j*.85,4.8])
 const [yaw,pitch]=reveal(mesh.xyz,mesh.at,0,loc,0,.4,mesh)
 const a=yaw+.15,b=pitch+.3
 const tmp=mesh.xyz.slice()
 for(let i=0;i<tmp.length;i+=3){
  const [x,y,z]=tmp.subarray(i,i+3),q=Math.sin(a)*x+Math.cos(a)*y
  tmp.set([Math.cos(a)*x-Math.sin(a)*y,Math.cos(b)*q-Math.sin(b)*z,Math.sin(b)*q+Math.cos(b)*z],i)
 }
 const p=sample(tmp,0,loc)
 assert(Math.abs(cast(tmp,mesh.at,p[0],p[1],mesh).z-p[2])<.00031)
}
console.log({hits})

// Rotation is defined in screen axes regardless of the orientation of the ring.
import {orbit} from './dist/orbit.js'
function camera([a,b,c],[x,y,z]){
 a+=.15;b+=.3
 const X=x*Math.cos(a)-y*Math.sin(a),T=x*Math.sin(a)+y*Math.cos(a)
 const Y=T*Math.cos(b)-z*Math.sin(b),Z=T*Math.sin(b)+z*Math.cos(b)
 return [X*Math.cos(c)-Y*Math.sin(c),X*Math.sin(c)+Y*Math.cos(c),Z]
}
for(let i=0;i<300;i++){
 const angles=[Math.sin(i)*3,i*.03,i*2.17],x=Math.cos(i)*.12,y=Math.sin(i)*.21
 const p=[i%13/13,.36,-.28]
 const [X,Y,Z]=camera(angles,p)
 const h=Y*Math.sin(y)+Z*Math.cos(y)
 const expect=[X*Math.cos(x)+h*Math.sin(x),Y*Math.cos(y)-Z*Math.sin(y),h*Math.cos(x)-X*Math.sin(x)]
 const got=camera(orbit(...angles,x,y),p)
 assert(got.every((v,j)=>Math.abs(v-expect[j])<1e-8))
}
console.log('300 screen rotations match')
