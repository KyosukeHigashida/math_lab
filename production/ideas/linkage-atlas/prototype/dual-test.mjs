import assert from 'node:assert/strict'
import {analyze,five,presets,dist,lerp,add} from './dist/model.js'
import {geometry,chart,locate,supports} from './dist/fold-model.js'
import {coordinates,sample,cast,reveal} from './dist/contact.js'
import {moveJoint} from './dist/links.js'
const l=presets[5][2],g=analyze('five',l),at=coordinates(g),src=geometry(chart(g),1,1)
const center=[0,1].map(i=>g.poly.reduce((s,p)=>s+p[i],0)/g.poly.length)
const check=(xy,k)=>{
 const pts=five(l,xy,k)
 for(let j=0;j<5;j++)assert(Math.abs(dist(pts[j],pts[(j+1)%5])-l[j])<1e-6)
 return pts
}
assert(supports(g))
for(let k=0;k<8;k++){
 for(let i=0;i<7;i++)for(let j=0;j<=10;j++){
  const xy=lerp(g.poly[i],g.poly[(i+1)%7],j/10),other=k^g.sides[i],loc=locate(g,xy,at)
  const a=check(xy,k),b=check(xy,other)
  a.forEach((p,j)=>assert(dist(p,b[j])<1e-5))
  assert(Math.hypot(...sample(src,k,loc).map((v,i)=>v-sample(src,other,loc)[i]))<1e-5)
 }
 for(let j=1;j<5;j++){
  const begin=check(center,k)
  let changed=false
  for(const shift of [[2,1],[-2,1],[2,-1],[-2,-1]]){
   const next=moveJoint(l,g,k,center,j,add(begin[j],shift))
   if(dist(check(next.xy,next.k)[j],begin[j])>.2)changed=true
  }
  assert(changed)
 }
}
const transform=(yaw,pitch)=>{
 const a=yaw+.15,b=pitch+.3,c=Math.cos(a),s=Math.sin(a),C=Math.cos(b),S=Math.sin(b),out=src.slice()
 for(let i=0;i<src.length;i+=3){
  const x=src[i],y=src[i+1],z=src[i+2],q=x*s+y*c
  out[i]=x*c-y*s;out[i+1]=q*C-z*S;out[i+2]=q*S+z*C
 }
 return out
}
let hits=0,revealed=0,err=0
const seen=new Set()
for(const pitch of [0,1,2,3,4,5]){
 const v=transform(0,pitch)
 for(let i=-18;i<=18;i++)for(let j=-18;j<=18;j++){
  const x=i/20,y=j/20,hit=cast(v,at,x,y)
  if(!hit)continue
  const {xy,k,z}=hit,p=sample(v,k,locate(g,xy,at))
  err=Math.max(err,Math.hypot(p[0]-x,p[1]-y,p[2]-z))
  hits++;seen.add(k);check(xy,k)
 }
 for(let k=0;k<8;k++){
  const loc=locate(g,center,at)
  const r=transform(...reveal(src,at,k,loc,0,pitch))
  const [x,y,z]=sample(r,k,loc)
  assert(Math.abs(cast(r,at,x,y).z-z)<1e-4)
  revealed++
 }
}
assert.equal(seen.size,8)
assert(err<.00001)
console.log({hits,revealed,err})
