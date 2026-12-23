import {five,clamp,add,sub,scale,dist,chain} from './model.js'
import {inkLinks} from './links.js'
const edges=[[0,1],[1,2],[2,3],[3,4],[4,0]]
export function pentagon(canvas,lengths,ring=false){
 const ctx=canvas.getContext('2d')
 // Any pair of joints is bounded by the shorter of the two boundary paths.
 // Use one scale for the entire motion, including self-intersecting poses.
 const total=lengths.reduce((a,b)=>a+b)
 const diameter=ring?total:Math.max(...lengths,...lengths.map((v,i)=>{
  const pair=v+lengths[(i+1)%5];return Math.min(pair,total-pair)
 }))
 let pts,center,zoom,w,h
 const screen=p=>add([w/2,h/2],scale(sub(p,center),zoom))
 const world=p=>add(center,scale(sub(p,[w/2,h/2]),1/zoom))
 const hit=p=>pts.reduce((j,q,i)=>i>(ring?1:0)&&dist(q,p)<(j<0?33:dist(pts[j],p))?i:j,-1)
 function draw(k,xy,hot=-1,hold=false,show=true){
  const shape=ring?chain(lengths,...xy):five(lengths,xy,k),ratio=Math.min(2.5,devicePixelRatio||1)
  w=canvas.clientWidth;h=canvas.clientHeight
  if(!w||!h)return
  if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){
   canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio)
  }
  ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,w,h)
  const S=clamp(Math.min(w,h)/340,.83,1.36)
  const bounds=[0,1].map(i=>shape.map(q=>q[i])),lo=bounds.map(v=>Math.min(...v)),hi=bounds.map(v=>Math.max(...v))
  const pad=15*S
  zoom=ring?Math.min((w-2*pad)/total,(h-2*pad)/(total-lengths[0])):(Math.min(w,h)-2*pad)/diameter
  if(!hold||!center)center=scale(add(lo,hi),.5)
  else center=center.map((v,i)=>{const half=([w,h][i]/2-pad)/zoom;return clamp(v,hi[i]-half,lo[i]+half)})
  pts=shape.map(screen)
  if(show)guides(ctx,pts,ring?xy:null,hot,w)
  inkLinks(ctx,pts,ring?edges.slice(0,3):edges,S,i=>i>(ring?1:0),i=>i===hot)
 }
 return {draw,hit,world,point:i=>pts[i]}
}

// Both displays use the same two angular arcs or three oriented triangles.
export function guides(ctx,pts,angles,hot,w){
 const ring=angles!=null
  if(ring){
   // Angles are measured independently from a horizontal reference.
   for(let a=0;a<2;a++){
    const center=pts[a+1],d=dist(center,pts[a+2]),radius=Math.min(d*.32,(w-center[0]-3)/1.34)
    const angle=Math.atan2(Math.sin(angles[a]),Math.cos(angles[a]))
    const color=a?'#ffce7e':'#e3fff7'
    ctx.save();ctx.translate(...center);ctx.strokeStyle=color
    ctx.globalAlpha=hot===a+2?.95:.57;ctx.lineWidth=1.1
    ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(radius*1.34,0);ctx.stroke()
    ctx.beginPath();ctx.arc(0,0,radius,0,angle,angle<0);ctx.stroke()
    ctx.lineTo(0,0);ctx.closePath();ctx.fillStyle=color;ctx.globalAlpha=.09;ctx.fill()
    ctx.restore()
   }
  }else{
   for(let i=1;i<=3;i++){
    ctx.fillStyle=['#95ddc623','#7abcc117','#f6d19919'][i-1]
    ctx.beginPath();ctx.moveTo(...pts[0]);ctx.lineTo(...pts[i]);ctx.lineTo(...pts[i+1]);ctx.closePath();ctx.fill()
   }
   ctx.setLineDash([3,5]);ctx.lineWidth=1;ctx.strokeStyle='#a2beb888'
   ctx.beginPath();ctx.moveTo(...pts[2]);ctx.lineTo(...pts[0]);ctx.lineTo(...pts[3]);ctx.stroke();ctx.setLineDash([])
  }
}
