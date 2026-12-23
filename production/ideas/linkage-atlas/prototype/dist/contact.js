import {tri,count,w} from './fold-model.js'
export function coordinates(g){
 return w.map(row=>[0,1].map(i=>row.reduce((s,a,j)=>s+a*g.poly[j][i],0)/row.reduce((s,a)=>s+a,0)))
}
export function sample(verts,k,loc){
 const [a,b,c]=loc.ids.map(i=>(i+k*count)*3),[u,v,w]=loc.weights
 return [0,1,2].map(i=>verts[i+a]*u+verts[i+b]*v+verts[i+c]*w)
}
// Orthographic ray through a visible pixel. Keep the closest triangle, and
// transport its barycentric coordinates back into the diagonal chart.
const atlas={tri,count,sheets:8}
export function cast(verts,at,x,y,{tri,count,sheets}=atlas){
 let z=-Infinity,hit
 for(let k=0;k<sheets;k++){
  const offset=k*count*3
  for(let j=0;j<tri.length;j+=3){
   const a=offset+tri[j]*3,b=offset+tri[j+1]*3,c=offset+tri[j+2]*3
   const X=verts[a],U=verts[b],V=verts[c]
   if(x<X&&x<U&&x<V||x>X&&x>U&&x>V)continue
   const Y=verts[a+1],P=verts[b+1],Q=verts[c+1]
   if(y<Y&&y<P&&y<Q||y>Y&&y>P&&y>Q)continue
   const det=(U-X)*(Q-Y)-(V-X)*(P-Y)
   if(Math.abs(det)<1e-12)continue
   const v=((x-X)*(Q-Y)-(V-X)*(y-Y))/det,r=((U-X)*(y-Y)-(x-X)*(P-Y))/det,u=1-v-r
   if(Math.min(u,v,r)<-1e-6)continue
   const zz=u*verts[a+2]+v*verts[b+2]+r*verts[c+2]
   if(zz<=z)continue
   z=zz
   const ids=[tri[j],tri[j+1],tri[j+2]],weights=[u,v,r]
   const xy=[0,1].map(i=>ids.reduce((s,id,n)=>s+at[id][i]*weights[n],0))
   hit={k,xy,z,ids,weights}
  }
 }
 return hit
}
// Find a nearby clear line of sight to a hidden point, including inside the four holes.
export function reveal(src,at,k,loc,yaw,pitch,mesh){
 const tmp=new Float32Array(src.length)
 const dirs=[]
 for(let i=-6;i<6;i++)for(let j=-6;j<6;j++)dirs.push([i*Math.PI/6,j*Math.PI/6])
 dirs.sort((a,b)=>Math.hypot(...a)-Math.hypot(...b))
 for(const [u,v] of dirs){
  const a=yaw+.15+u,b=pitch+.3+v,ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b)
  for(let i=0;i<src.length;i+=3){
   const x=src[i],y=src[i+1],z=src[i+2],q=sa*x+ca*y
   tmp[i]=ca*x-sa*y;tmp[i+1]=cb*q-sb*z;tmp[i+2]=sb*q+cb*z
  }
  const [x,y,z]=sample(tmp,k,loc)
  const h=cast(tmp,at,x,y,mesh)
  if(!h||h.z>z+.0003)continue
  if([[.026,0],[-.026,0],[0,.026],[0,-.026]].every(([dx,dy])=>{
   const near=cast(tmp,at,x+dx,y+dy,mesh)
   return near&&Math.abs(near.z-z)<.065
  }))return [yaw+u,pitch+v]
 }
 return [yaw,pitch+Math.PI]
}
