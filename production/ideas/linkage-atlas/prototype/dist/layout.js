import {tau,polar,add,sub,lerp,scale,dist,norm,angle} from './model.js'
function bend(e,v,w,a,b,offset){
 let d=angle(sub(b,a))
 e.at=t=>{let u=e.p===v?t:1-t;return add(lerp(a,b,u),polar(d+Math.PI/2,offset*Math.sin(Math.PI*u)))}
}
function ring(e,v,center,r,start,sweep){
 e.ring={center,r}
 e.at=t=>add(center,polar(start+sweep*(e.p===v?t:1-t),r))
}
const other=(e,v)=>e.p===v?e.q:e.p
export function layout(g,w,h){
 const nc=g.components.length
 g.components.forEach((c,i)=>{
  const cols=nc===1?1:nc<=2||w/h<2.3?2:4,rows=Math.ceil(nc/cols)
  const W=w/cols,H=h/rows,O=[(i%cols+.5)*W,(Math.floor(i/cols)+.5)*H],r=Math.min(W*.405,H*.406)
  const L=c.nodes.filter(v=>v.id[0]==='l'),R=c.nodes.filter(v=>v.id[0]==='r')
  const [A,B]=L.length<=R.length?[L,R]:[R,L]
  if(c.edges.every(e=>e.p.edges.length===2&&e.q.edges.length===2)){
   let v=c.nodes[0],e=v.edges[0],s=tau/c.edges.length
   for(let j=0;j<c.edges.length;j++){
    ring(e,v,O,r,Math.PI+j*s,s)
    v=other(e,v);e=v.edges.find(q=>q!==e)
   }
   c.circle=[O,r];return
  }
  if(g.lo===0){
   const u=[O[0]-r*.93,O[1]],v=[O[0]+r*.93,O[1]]
   const fit=(y)=>[O[0],O[1]+y*r]
   if(R.length===1){
    const x=fit(.67),a=add(O,[-r*.76,-r*.56]),b=add(O,[r*.76,-r*.56])
    ;[[L[0],a],[L[1],b]].forEach(([l,p])=>l.edges.filter(e=>!e.extra).forEach((e,j)=>bend(e,l,R[0],p,x,(j?1:-1)*r*.182)))
    L[0].edges.filter(e=>e.extra).forEach((e,j)=>bend(e,L[0],L[1],a,b,(j?1:-1)*r*.19))
   }else{
    L.forEach((l,j)=>l.edges.filter(e=>!e.extra).forEach(e=>bend(e,l,e.q,j?v:u,fit(e.q===R[0]?-.94:.94),(j?-1:1)*(e.q===R[0]?-1:1)*.24*r)))
    L[0].edges.filter(e=>e.extra).forEach((e,j)=>bend(e,L[0],L[1],u,v,(j?1:-1)*r*.28))
   }return
  }
  if(A.length===1&&B.length===1){
   c.edges.forEach((e,j)=>bend(e,A[0],B[0],add(O,[-r*1.13,0]),add(O,[r*1.13,0]),r*2*(j/(c.edges.length-1)-.5)))
  }else if(A.length===1){
   let m=B.length,rr=m===2?Math.min(.71*H/2,.215*W):r*.5
   B.forEach((v,j)=>{
    const a=j*tau/m+(m===4?Math.PI/4:0)
    if(m===4)v.edges.forEach((e,k)=>bend(e,A[0],v,O,add(O,polar(a,r*1.22)),(k?1:-1)*.28*r))
    else if(v.edges.length===2)v.edges.forEach((e,k)=>ring(e,v,add(O,polar(a,rr)),rr,a,(k?1:-1)*Math.PI))
    else v.edges.forEach((e,k)=>bend(e,A[0],v,O,add(O,polar(a,2*rr)),(k-1.5)*.55*rr))
   })
  }else if(B.length===4){
   const left=add(O,[-r*1.07,0]),right=add(O,[r*1.07,0])
   B.forEach((v,j)=>v.edges.forEach(e=>{
    const y=(j-1.5)*.62*r
    e.at=t=>{const x=(other(e,v)===A[0]?0:1),u=(v===e.p?1-t:t)*.5+x*(v===e.p?t:1-t)
     return add(lerp(left,right,u),[0,y*Math.sin(u*Math.PI)])}
   }))
  }else{
   A.forEach((v,j)=>B.forEach((u,k)=>v.edges.filter(e=>other(e,v)===u).forEach((e,z)=>{
    bend(e,v,u,add(O,[(j?1:-1)*1.06*r,0]),add(O,[0,(k?1:-1)*.92*r]),(z?1:-1)*.28*r)
   })))
  }
 })
 g.nodes.forEach(v=>v.pos=v.edges[0].at(v.edges[0].p===v?0:1))
}
