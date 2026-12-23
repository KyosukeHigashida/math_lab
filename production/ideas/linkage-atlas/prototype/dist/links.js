import {angle,add,sub,polar,dist,scale,five,clamp,project} from './model.js'

// The glyph is the joint. Its hit area is independent of its printed size.
export function inkLinks(ctx,points,edges,S,free,hot,lit=-1){
 const ink='#e3e6d9',pin='#f4c375'
 const unit=clamp(S,.94,1.2)
 ctx.save()
 ctx.lineCap='butt';ctx.lineWidth=3.65*unit
 edges.forEach(([a,b],i)=>{
  ctx.strokeStyle=i===lit?pin:ink
  ctx.beginPath();ctx.moveTo(...points[a]);ctx.lineTo(...points[b]);ctx.stroke()
 })
 points.forEach((p,i)=>{
  const moving=free(i),on=moving&&hot(i),r=unit*(on?1.22:1)*[4.7,6.4,4.65,7.3,6.5][i]
  ctx.save();ctx.translate(...p)
  ctx.beginPath()
  if(i===0)ctx.arc(0,0,r,0,Math.PI*2)
  else if(i===2)ctx.rect(-r,-r,2*r,2*r)
  else{
   const n=i===1?3:i===3?10:4
   for(let j=0;j<n;j++){
    const a=j*2*Math.PI/n-Math.PI/2,d=j%2&&n===10?r*.49:r
    ctx.lineTo(Math.cos(a)*d,Math.sin(a)*d)
   }
   ctx.closePath()
  }
  ctx.globalCompositeOperation='destination-out';ctx.lineJoin='round';ctx.lineWidth=3
  ctx.strokeStyle='#000';ctx.stroke()
  ctx.globalCompositeOperation='source-over'
  ctx.fillStyle=moving?(on?'#ffe7ac':pin):ink
  ctx.fill();ctx.restore()
 })
 ctx.restore()
}
const nearestEdge=(a,b,z)=>{
 const v=sub(b,a),d=sub(z,a)
 return add(a,scale(v,clamp((v[0]*d[0]+v[1]*d[1])/(v[0]**2+v[1]**2))))
}
const steps=Array.from({length:16},(_,j)=>polar(Math.PI*j/8))
// Drag in the diagonal plane, keeping the local sheet unless the moving triangle flattens.
// A small movement cost selects a continuous branch for an underdetermined joint.
export function moveJoint(l,g,k,xy,j,target){
 const before=five(l,xy,k)
 if(j===2)return {k,xy:project(g.poly,[target[0],xy[1]])}
 if(j===1||j===4)target=polar(angle(target),l[j===1?0:4])
 let best=Infinity,ans={k,xy}
 function solve(sheet,start){
  let pos=start,d=Infinity
  function test(z){
   const q=project(g.poly,z)
   // Keep the inverse local when two circle intersections fit the same cursor.
   if(dist(q,xy)>Math.min(12,Math.max(4,3*dist(target,before[j]))))return
   const pts=five(l,q,sheet)
   const err=dist(pts[j],target)**2+.0008*dist(q,xy)**2+.0002*pts.reduce((s,v,i)=>s+dist(v,before[i])**2,0)
   if(err<d){d=err;pos=q}
  }
  test(start)
  if(j===1){
   const dx=Math.sqrt(Math.max(0,l[1]**2-target[1]**2))
   for(const sign of [1,-1])test([target[0]+sign*dx,xy[1]])
  }
  if(j===3){
   const dx=Math.sqrt(Math.max(0,l[2]**2-target[1]**2))
   for(const sign of [1,-1])test([target[0]+sign*dx,Math.hypot(...target)])
  }
  for(let r=Math.max(1,Math.min(8,Math.sqrt(d)));r>.002;r*=.5){
   const origin=pos
   for(const v of steps)test(add(origin,scale(v,r)))
  }
  if(d<best){best=d;ans={k:sheet,xy:pos}}
 }
 solve(k,xy)
 const relevant=j===1?1:j===3?2:6
 g.poly.forEach((a,i)=>{
  const bit=g.sides[i]
  if(!(bit&relevant))return
  const b=g.poly[(i+1)%g.poly.length],near=nearestEdge(a,b,xy)
  if(dist(near,xy)<1.8||dist(ans.xy,nearestEdge(a,b,ans.xy))<.04)solve(k^bit,near)
 })
 return ans
}
