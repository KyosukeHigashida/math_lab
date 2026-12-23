import mesh from './chart.js'
export const {p,paths,w,tri}=mesh
export const count=p.length
export const bits=[4,2,1,4,2,1,2]
// A sheet index records the three orientations. The middle bit is the
// front/back of a pair. The other two bits select its place on the wheel.
export const sectors=[0,4,5,1]
export const slot=k=>sectors.indexOf(k&5)
export const clamp=x=>Math.max(0,Math.min(1,x))
export const ease=(t,a,b)=>{let x=clamp((t-a)/(b-a));return x*x*(3-2*x)}
export const supports=g=>g.type==='poly'&&!g.singular&&g.genus===4&&g.sides.join()===bits.join()
export function chart(g){
 const cx=g.poly.reduce((s,x)=>s+x[0],0)/7,cy=g.poly.reduce((s,x)=>s+x[1],0)/7
 const radius=Math.max(...g.poly.flatMap(([x,y])=>[Math.abs(x-cx),Math.abs(y-cy)]))
 return w.map(row=>[0,1].map(i=>row.reduce((s,a,j)=>s+a*(g.poly[j][i]-(i?cy:cx)),0)/radius))
}
export function locate(g,xy,at=w.map(row=>[0,1].map(i=>row.reduce((s,a,j)=>s+a*g.poly[j][i],0)))){
 let best=-Infinity,loc
 for(let j=0;j<tri.length;j+=3){
  const ids=tri.slice(j,j+3),[[a,b],[c,d],[e,f]]=ids.map(i=>at[i])
  const det=(c-a)*(f-b)-(e-a)*(d-b)
  if(Math.abs(det)<1e-8)continue
  const u=((xy[0]-a)*(f-b)-(xy[1]-b)*(e-a))/det,v=((c-a)*(xy[1]-b)-(d-b)*(xy[0]-a))/det
  const weights=[1-u-v,u,v],score=Math.min(...weights)
  if(score>best){best=score;loc={ids,weights}}
  if(score>=-1e-6)break
 }
 return loc
}
// One vertex buffer persists through all phases. Paired boundaries follow
// the same 3-D path from contact onwards. No surface is substituted at the end.
export function geometry(flat,t,aspect,out=new Float32Array(24*count)){
 const shape=ease(t,.115,.238),bend=ease(t,.238,.405),twist=ease(t,.42,.57),turn=ease(t,.565,.645),gather=ease(t,.645,.72),seal=ease(t,.73,.883)
 // Turn each chart to align its edges with the flattening of the junction.
 const turnFlat=ease(t,.042,.115),angleFlat=Math.PI/4*turnFlat
 const fc=Math.cos(angleFlat)*(1-.16*turnFlat),fs=Math.sin(angleFlat)*(1-.16*turnFlat)
 const portrait=aspect<1.16

 const startY=portrait?.86:.88,startX=portrait?aspect*.87:Math.min(1.8,aspect*.89)
 const r0=Math.min((portrait?startX:startY)*.434,(portrait?startY:startX)*.214)
 for(let k=0;k<8;k++){
  const i=slot(k),side=(k&2)?-1:1,flip=i%2?-1:1
  const sx=i===0||i===3?-1:1,sy=i<2?1:-1
  const gx=sx*startX*.5+(portrait?0:-side*startX*.25),gy=sy*startY*.5+(portrait?side*startY*.25:0)
  const theta=(Math.PI/4-(i===3?-1:i)*Math.PI/2)*turn
  const c=Math.cos(theta),s=Math.sin(theta)
  const rad=Math.min(aspect,1)*(.385+.159*gather+.068*seal)

  // Rotate in separate quadrants before bringing the outer cuffs into contact.
  const offset=(1-gather)*Math.min(aspect,1)*(.483+.06*Math.sin(turn*Math.PI))*bend
  const colX=gx*(1-bend)+sx*offset,colY=gy*(1-bend)+sy*offset
  const angle=Math.PI*bend
  const ca=Math.cos(angle),sa=Math.sin(angle)
  for(let j=0;j<count;j++){
   const [x,y,z,h]=p[j],a=h*twist*Math.PI
   const X=flip*x*Math.cos(a)+side*z*Math.sin(a),Z=side*z*Math.cos(a)-flip*x*Math.sin(a)
   const yy=y+(1-seal)*(.244*h)
   const u=(portrait?1.04:.88)*r0
   const h0=-(y-.77)-bend*(yy-y+.77-.78*(1-gather))
   const u0=flip===1?x:flip*X
   const d0=side*z*bend
   const X1=bend===1?X:flip===1?u0:ca*u0-sa*h0
   const Y1=bend===1?-h0:flip===1?ca*h0-sa*d0:sa*u0+ca*h0
   const Z1=bend===1?Z:flip===1?sa*h0-ca*d0:d0
   const size=u*(1-bend)+rad*bend
   const kx=(fc*flat[j][0]-fs*flat[j][1])*r0*(1-shape)+shape*size*(X1*c-Y1*s)
   const ky=(fs*flat[j][0]+fc*flat[j][1])*r0*(1-shape)+shape*size*(X1*s+Y1*c)
   const kz=shape*(Z1*size+side*.29*Math.sin(angle))
   const n=(k*count+j)*3
   out[n]=colX+kx;out[n+1]=colY+ky;out[n+2]=kz
  }
 }
 return out
}
