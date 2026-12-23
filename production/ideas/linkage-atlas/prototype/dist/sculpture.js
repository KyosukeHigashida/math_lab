import {prepareRotation} from './rotation.js'
import {ringMesh,onRing} from './torus.js'
import {cast,coordinates,sample,reveal} from './contact.js'
import {geometry,chart,paths,tri as faces,bits,count as size,slot,locate,clamp,ease} from './fold-model.js'
// Depth-buffered smooth shading in software, also available in embedded browsers.
export function sculpture(canvas,g,focus,xy){
 const ring=g.type==='torus',mesh=ring?ringMesh:undefined
 const {count,tri,sheets}=mesh||{count:size,tri:faces,sheets:8}
 const flat=ring?null:chart(g),at=ring?mesh.at:coordinates(g)
 const find=p=>ring?onRing(p):locate(g,p,at)
 const ctx=canvas.getContext('2d',{alpha:true})
 const n=sheets*count,xyz=new Float32Array(n*3),verts=new Float32Array(3*n),normal=new Float32Array(3*n),lum=new Float32Array(2*n),levels=new Float32Array(n)
 let img,depth,buf,W,H,ratio,loc=find(xy),lastT,lines,portrait
 let cachedT,cachedAspect
 const cavity=new Float32Array(n)
 // Never snapshot the displayed canvas: it can contain the previous marker.
 // Only unmarked pixels and static seams enter the background.
 const still=document.createElement('canvas')
 const background=still.getContext('2d')
 let patchRect=null
 const TAU=2*Math.PI
 function resize(fast){
  ratio=Math.min(Math.max(fast?1:1.7,devicePixelRatio||1),fast?1.4:2.5,(fast?1180:2200)/Math.max(canvas.clientWidth,canvas.clientHeight))
  const w=Math.max(1,Math.round(canvas.clientWidth*ratio)),h=Math.max(1,Math.round(canvas.clientHeight*ratio))
  if(w===W&&h===H)return
  canvas.width=W=w;canvas.height=H=h
 }
 // A common ink ramp from cold shadow to a warm, diffuse highlight.
 const ramp=[[5,24,35],[11,46,62],[14,77,87],[33,112,117],[78,149,143],[139,184,165],[198,209,181],[236,229,200],[255,246,221]]
 const ink=new Uint32Array(256)
 for(let i=0;i<256;i++){
  const h=i/32,j=Math.floor(h)
  const [r,g,b]=ramp[j].map((v,k)=>Math.round(v+(ramp[j+1][k]-v)*(h-j)))
  ink[i]=0xff000000|r|g<<8|b<<16
 }
 const tables=[]
 for(let t=0;t<8;t++){
  let tab=new Uint32Array(256)
  const pal=[[63,121,120],[142,170,155],[78,133,133],[187,184,154],[89,141,137],[181,175,146],[123,157,146],[164,180,164]][t]
  for(let i=0;i<256;i++){
   let rgb=pal.map((a,j)=>Math.round(i<145?12+(a-12)*i/145:a+([253,249,225][j]-a)*(i-145)/110))
   tab[i]=0xff000000|rgb[0]|rgb[1]<<8|rgb[2]<<16
  }
  tables.push(tab)
 }
 // Warm one shared rasterizer after the first frame; keep the software path
 // for hosts without WebGL2 and the full-resolution resting frame.
 const warm=()=>prepareRotation(ink,tables)
 if(typeof window!=='undefined'){
  if(window.requestIdleCallback)window.requestIdleCallback(warm,{timeout:1200})
  else setTimeout(warm,100)
 }
 // A camera turn leaves the positions, welded normals and contours in
 // object space unchanged. Rebuild only when the fold or aspect changes.
 function bake(t){
  normal.fill(0)
  for(let k=0;k<sheets;k++){
   let off=k*count
   for(let f=0;f<tri.length;f+=3){
    const i=3*(off+tri[f]),j=3*(off+tri[f+1]),h=3*(off+tri[f+2])
    const ax=xyz[j]-xyz[i],ay=xyz[j+1]-xyz[i+1],az=xyz[j+2]-xyz[i+2]
    const bx=xyz[h]-xyz[i],by=xyz[h+1]-xyz[i+1],bz=xyz[h+2]-xyz[i+2]
    const X=ay*bz-az*by,Y=az*bx-ax*bz,Z=ax*by-ay*bx
    normal[i]+=X;normal[i+1]+=Y;normal[i+2]+=Z
    normal[j]+=X;normal[j+1]+=Y;normal[j+2]+=Z
    normal[h]+=X;normal[h+1]+=Y;normal[h+2]+=Z
   }
  }
  // The chart orientations alternate at every identification. Average opposite
  // normals on welded boundaries only, keeping open boundaries distinct.
  if(!ring)for(let e=0;e<7;e++){
   const bit=bits[e]
   if(t<(bit===2?.405:e===2||e===3?.883:.72))continue
   for(let k=0;k<sheets;k++)if(!(k&bit))for(let id of paths[e]){
    for(let j=0;j<3;j++){
     const ai=3*(k*count+id)+j,bi=ai+3*bit*count
     const v=(normal[ai]-normal[bi])*.5
     normal[ai]=v;normal[bi]=-v
    }
   }
  }
  if(ring)for(const [a,b] of mesh.weld)for(let j=0;j<3;j++){
   normal[3*a+j]=normal[3*b+j]=(normal[3*a+j]+normal[3*b+j])*.5
  }
  for(let i=0;i<n;i++){
   const j=i*3,x=xyz[j],y=xyz[j+1],z=xyz[j+2]
   const d=1/Math.sqrt(normal[j]**2+normal[j+1]**2+normal[j+2]**2+1e-30)
   normal[j]*=d;normal[j+1]*=d;normal[j+2]*=d
   cavity[i]=ring?clamp((.73-Math.hypot(x,y))*3.15):clamp(1-5.2*Math.abs(z))
   levels[i]=(ring?z+.045*x-.052*y:z+.065*x-.05*y)*(ring?29:36)
  }
 }
 function paint(t,yaw,pitch,show,fast,large=false,rotating=false){
  lastT=t;lines=show;resize(fast);ctx.resetTransform()
  const a=yaw+.34*ease(t,.21,.46)-.75*ease(t,.56,.81)+.56*ease(t,.85,1)
  const b=pitch+.42*ease(t,.215,.42)+.23*ease(t,.43,.62)-.35*ease(t,.78,1)
  const ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b)
  const fade=ease(t,.875,.98)
  const roll=paint.roll*fade,cr=Math.cos(roll),sr=Math.sin(roll)
  const live=t===1
  const bands=live&&show&&Math.min(W,H)>140
  const zoom=1+.085*ease(t,.36,.43)-.085*ease(t,.52,.59)+.05*fade
  let maxX=0,maxY=0
  portrait=large&&ring&&H>W*1.09
  if(cachedT!==t||cachedAspect!==W/H){
   cachedT=t;cachedAspect=W/H
   if(ring)xyz.set(mesh.xyz);else geometry(flat,t,W/H,xyz)
   bake(t)
  }
  for(let i=0;i<n*3;i+=3){
   const x=xyz[i],y=xyz[i+1],z=xyz[i+2],q=sa*x+ca*y
   const X=ca*x-sa*y,Y=cb*q-sb*z
   const h=X*cr-Y*sr,v=X*sr+Y*cr
   verts[i]=portrait?-v:h
   verts[i+1]=portrait?h:v
   verts[i+2]=sb*q+cb*z
   maxX=Math.max(maxX,Math.abs(verts[i]))
   maxY=Math.max(maxY,Math.abs(verts[i+1]))
  }
  const sc=Math.min(live?Infinity:H*.57*zoom,(W/2-(large?5:12)*ratio)/maxX,(H/2-(large?5:12)*ratio)/maxY)
  for(let i=0;i<n*3;i+=3){
   verts[i]=W/2+sc*verts[i]
   verts[i+1]=H/2-sc*verts[i+1]
   verts[i+2]*=sc
  }
  const light=ease(t,.14,.405)
  for(let i=0;i<n;i++){
   // Project the normal with the same rotation, reversing orientation
   // for the screen's downward y axis.
   const j=i*3,x=normal[j],y=normal[j+1],z=normal[j+2],q=sa*x+ca*y
   const h=ca*x-sa*y,v=cb*q-sb*z,rx=h*cr-v*sr,ry=h*sr+v*cr
   const X=portrait?ry:-rx,Y=portrait?rx:ry,Z=-(sb*q+cb*z)
   const key=-.43*X-.69*Y+.57*Z
   const rim=1-Math.abs(Z)
   const bounce=.87*X+.24*Y-.42*Z
   const inner=cavity[i]
   const depthLight=verts[j+2]/sc
   // Choose the side once per face. Adjacent vertices at grazing incidence
   // can otherwise light opposite sides and leave speckles on the rim.
   const fill=-53+56*rim*rim*rim+17*depthLight-fade*(ring?28:14)*inner
   lum[i]=154+light*(fill+112*key+36*Math.max(0,bounce))
   lum[i+n]=154+light*(fill-112*key+36*Math.max(0,-bounce))
  }
  if(rotating){
   const gpu=warm()
   if(gpu){
    const [x,y,z]=sample(verts,focus,loc)
    const visible=!live||(cast(verts,at,x,y,mesh)?.z??z)<z+.05*ratio
    const radius=(live?Math.max(8,Math.min(11,W/ratio*.022)):5)*ratio
    if(gpu(ctx,W,H,ratio,verts,lum,levels,tri,count,sheets,live,bands,show&&!ring,fade,
      [x,y,z,visible?radius:0],segment=>strokes(t,show,segment))){
     paint.marker={x:x/ratio,y:y/ratio,visible,portrait,clear:visible}
     return
    }
   }
  }
  // Keep the full-quality pixel buffers across GPU drags.
  if(!img||img.width!==W||img.height!==H){
   img=ctx.createImageData(W,H);buf=new Uint32Array(img.data.buffer)
   depth=new Float32Array(W*H)
  }
  depth.fill(-1e6);buf.fill(0)
  for(let k=0;k<sheets;k++){
   const tab=tables[k],off=k*count
   for(let f=0;f<tri.length;f+=3){
    const i=3*(off+tri[f]),j=3*(off+tri[f+1]),h=3*(off+tri[f+2])
    const x=verts[i],y=verts[i+1],z=verts[i+2],ax=verts[j]-x,ay=verts[j+1]-y,bx=verts[h]-x,by=verts[h+1]-y
    const det=ax*by-ay*bx
    // A finished sheet has alternating winding. Cull only a closed shell,
    // never an open sheet during folding.
    if(Math.abs(det)<.00001||live&&det*(1-2*((k^(k>>1)^(k>>2))&1))>0)continue
    const x0=Math.max(0,Math.ceil(x+Math.min(0,ax,bx))),x1=Math.min(W-1,Math.floor(x+Math.max(0,ax,bx)))
    const y0=Math.max(0,Math.ceil(y+Math.min(0,ay,by))),y1=Math.min(H-1,Math.floor(y+Math.max(0,ay,by)))
    const du=by/det,dv=-ay/det,dz1=verts[j+2]-z,dz2=verts[h+2]-z
    const face=det>0?0:n
    const l=lum[face+i/3],dl1=lum[face+j/3]-l,dl2=lum[face+h/3]-l
    const c0=levels[i/3],c1=levels[j/3]-c0,c2=levels[h/3]-c0
    const slope=bands?Math.sqrt((du*c1+dv*c2)**2+((ax*c2-bx*c1)/det)**2):0
    const width=slope*ratio*.37
    const density=width>.001&&width<.38?clamp(1.4-width*4)*clamp(width*130):0
    for(let yy=y0;yy<=y1;yy++){
     let u=du*(x0-x)-bx/det*(yy-y),v=dv*(x0-x)+ax/det*(yy-y)
     for(let xx=x0,ix=yy*W+x0;xx<=x1;xx++,ix++,u+=du,v+=dv){
      if(u<-.0001||v<-.0001||u+v>1.0001)continue
      const zz=z+u*dz1+v*dz2
      if(zz<depth[ix])continue
      depth[ix]=zz
      let tone=l+u*dl1+v*dl2
      if(live){
       if(density){
        const level=c0+u*c1+v*c2,step=Math.round(level)
        const edge=Math.abs(level-step)
        tone+=density*(step%4===0?31:18)*clamp(1.25-edge/width)
       }
       // Dither the tonal ramp to keep dark gradients quiet on small screens.
       const grain=((Math.imul(ix^ix>>>9,0x27d4eb2d)>>>24)-128)*.044
       const tint=show&&!ring?((k&1)?6:-6)+((k&4)?3:-3):0
       buf[ix]=ink[Math.min(255,Math.max(0,(tone+grain+tint)|0))]
       continue
      }
      const color=tab[Math.min(255,Math.max(0,tone|0))]
      if(fade<.001)buf[ix]=color
      else{
       const c=ink[Math.min(255,Math.max(0,tone|0))],v=fade
       buf[ix]=0xff000000|((color&255)*(1-v)+(c&255)*v)|(((color>>8&255)*(1-v)+(c>>8&255)*v)<<8)|(((color>>16&255)*(1-v)+(c>>16&255)*v)<<16)
      }
     }
    }
   }
  }
  patchRect=null
  if(live&&!rotating){
   if(still.width!==W||still.height!==H){still.width=W;still.height=H}
   background.putImageData(img,0,0)
   strokes(t,show,null,background)
   restore()
  }else{
   ctx.putImageData(img,0,0)
   strokes(t,show)
  }
  mark(live&&!rotating)
 }
 function restore(){
  // Torus guide curves move with the point. On a fixed genus-four view
  // only the small rectangle covered by the last inlay needs restoring.
  if(!ring&&patchRect){
   const [x,y,w,h]=patchRect
   ctx.clearRect(x,y,w,h)
   ctx.drawImage(still,x,y,w,h,x,y,w,h)
  }else{
   ctx.clearRect(0,0,W,H)
   ctx.drawImage(still,0,0)
  }
  patchRect=null
 }
 function strokes(t,show,segment,target=ctx){
  if(ring){if(show&&segment)guides(segment);return}
  const live=t===1
  target.lineCap='round';target.lineJoin='round'
  const masks=[1,2,4],lineColors=['#cae5dc','#f3ba76','#e3d8b3']
  const active=t<.42?2:t<.57?0:t<.73?1:t<.884?4:0
  if(!ring)for(let e=0;e<7;e++){
   const bit=bits[e],center=e===2||e===3
   const hot=bit===2?active===2:center?active===4:active===1
   const joined=t>=(bit===2?.405:center?.883:.72)
   if(!show&&joined)continue
   const ids=paths[e]
   const stroke=hot?'#ffb658':live?['#ffdb94','#e8fff2','#ffe8c2'][masks.indexOf(bit)]:lineColors[masks.indexOf(bit)]
   const alpha=hot?1:joined?.88:.9
   const width=ratio*(hot?2.65:joined?1.08:1.35),rgb=parseInt(stroke.slice(1),16)
   if(!segment){target.strokeStyle=stroke;target.globalAlpha=alpha;target.lineWidth=width}
   for(let k=0;k<sheets;k++){
    if(joined&&k&bit)continue
    const off=k*count
    if(!segment)target.beginPath()
    let pen=false
    for(let j=0;j<ids.length-1;j++){
     const a=3*(off+ids[j]),b=3*(off+ids[j+1])
     const x=verts[a],y=verts[a+1],z=verts[a+2],dx=verts[b]-x,dy=verts[b+1]-y,dz=verts[b+2]-z
     if(segment){
      segment(x,y,z,x+dx,y+dy,z+dz,rgb,alpha,width,3*ratio)
      continue
     }
     const steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)/3))
     for(let l=0;l<=steps;l++){
      const v=l/steps,X=x+dx*v,Y=y+dy*v
      if(z+dz*v+3*ratio<depth[Math.round(Y)*W+Math.round(X)]){pen=false;continue}
      if(pen)target.lineTo(X,Y);else target.moveTo(X,Y)
      pen=true
     }
    }
    if(!segment)target.stroke()
   }
  }
  target.globalAlpha=1
 }
 // Both parameter curves and the point use the same visible depth as the surface.
 // The angle curves stay on the same triangles as the camera moves.
 // Cache their barycentric coordinates instead of locating them every frame.
 const curves=[{},{}]
 function guides(segment){
  const [u,v]=xy
  ctx.save()
  for(let axis=0;axis<2;axis++){
   ctx.beginPath();let down=false,px,py,pz
   const active=paint.joint===axis+2,muted=paint.joint>=2&&!active
   const steps=axis?mesh.M*3:mesh.N*3
   const curve=curves[axis],fixed=axis?u:v
   if(!curve.samples)curve.samples=new Float64Array(6*(steps+1))
   const list=curve.samples
   if(curve.fixed!==fixed){
    curve.fixed=fixed
    for(let j=0;j<=steps;j++){
     const a=j*TAU/steps,{ids,weights}=onRing(axis?[u,a]:[a,v])
     for(let k=0;k<3;k++){list[j*6+k]=ids[k]*3;list[j*6+k+3]=weights[k]}
    }
   }
   for(let j=0;j<list.length;j+=6){
    const a=list[j],b=list[j+1],c=list[j+2],s=list[j+3],t=list[j+4],r=list[j+5]
    const x=verts[a]*s+verts[b]*t+verts[c]*r
    const y=verts[a+1]*s+verts[b+1]*t+verts[c+1]*r
    const z=verts[a+2]*s+verts[b+2]*t+verts[c+2]*r
    if(segment){
     if(j){
      segment(px,py,pz,x,y,z,0x062c39,muted?.13:.44,(active?3.6:2.7)*ratio,2*ratio)
      segment(px,py,pz,x,y,z,axis?0xffce7e:0xe3fff7,muted?.37:1,(active?2.45:1.45)*ratio,2*ratio)
     }
     px=x;py=y;pz=z;continue
    }
    const o=Math.round(y)*W+Math.round(x)
    if(depth[o]<-1e5||z+2*ratio<depth[o]){down=false;continue}
    if(down)ctx.lineTo(x,y);else ctx.moveTo(x,y)
    down=true
   }
   if(segment)continue
   ctx.strokeStyle='#062c39';ctx.globalAlpha=muted?.13:.44;ctx.lineWidth=(active?3.6:2.7)*ratio;ctx.stroke()
   ctx.strokeStyle=axis?'#ffce7e':'#e3fff7';ctx.globalAlpha=muted?.37:1
   ctx.lineWidth=(active?2.45:1.45)*ratio;ctx.stroke()
  }
  ctx.restore()
 }
 function mark(saved){
  if(ring&&lines)guides()
  const [x,y,z]=sample(verts,focus,loc),live=lastT===1
  const visible=live?(cast(verts,at,x,y,mesh)?.z??z)<z+.05*ratio:z+4*ratio>=depth[Math.round(x)+W*Math.round(y)]
  paint.marker={x:x/ratio,y:y/ratio,visible,portrait}
  if(!visible)return
  // An inlay measured in camera-space XYZ, clipped to the nearest skin.
  // Its apparent width contracts naturally at grazing angles.
  const r=(live?Math.max(8,Math.min(11,W/ratio*.022)):5)*ratio
  const x0=Math.max(0,Math.floor(x-2*r)),y0=Math.max(0,Math.floor(y-2*r))
  const w=Math.min(W-x0,Math.ceil(4*r)),h=Math.min(H-y0,Math.ceil(4*r))
  if(w<1||h<1)return
  // Read the base anew even if successive marker rectangles overlap.
  const patch=(live&&!ring&&saved?background:ctx).getImageData(x0,y0,w,h),data=patch.data
  if(saved&&!ring)patchRect=[x0,y0,w,h]
  let area=0
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   const dz=depth[(y0+j)*W+x0+i]-z
   if(Math.abs(dz)>2*r)continue
   const d=Math.sqrt((x0+i-x)**2+(y0+j-y)**2+dz*dz)/r
   if(d>=2)continue
   const o=4*(j*w+i),f=clamp((1.075-d)*r),edge=clamp((d-.76)*r)
   if(d<1)area++
   const a=Math.min(1,Math.max(f,.26*(2-d)**2)),highlight=1-clamp(d*1.42)
   data[o]+=a*(255-data[o])
   data[o+1]+=a*(60+highlight*91+edge*166-data[o+1])
   data[o+2]+=a*(25+highlight*36+edge*139-data[o+2])
  }
  paint.marker.clear=area>.29*Math.PI*r*r
  ctx.putImageData(patch,x0,y0)
 }
 paint.setPoint=(k,point,hit)=>{focus=k;xy=point;loc=hit||find(point)}
 paint.update=(k,point,hit)=>{
  paint.setPoint(k,point,hit)
  restore();mark(true)
 }
 paint.pick=(x,y)=>cast(verts,at,x*ratio,y*ratio,mesh)
 // A touch on the surface always wins, even inside the previous grip area.
 // Keep the generous drag handle only on the empty side of a silhouette.
 paint.contact=(x,y,pad=0)=>{
  const hit=paint.pick(x,y)
  if(hit)return {hit,spin:false,offset:[0,0]}
  const m=paint.marker
  if(m.visible&&Math.hypot(m.x-x,m.y-y)<36)return {spin:false,offset:[m.x-x,m.y-y]}
  const rim=pad?nearestRim(x,y,pad):null
  return {hit:rim,spin:!rim,offset:[0,0]}
 }
 paint.slide=(x,y,pad=42)=>paint.pick(x,y)||nearestRim(x,y,pad)
 function nearestRim(x,y,pad){
  // Follow the nearest rim when a finger runs slightly outside the silhouette.
  const X=x*ratio,Y=y*ratio,R=Math.ceil(pad*ratio)
  let best=R*R,px,py
  for(let j=Math.max(1,Math.ceil(Y-R));j<Math.min(H-1,Y+R);j++){
   for(let i=Math.max(1,Math.ceil(X-R));i<Math.min(W-1,X+R);i++){
    const o=j*W+i,d=(i-X)**2+(j-Y)**2
    if(d>=best||Math.min(depth[o],depth[o-1],depth[o+1],depth[o-W],depth[o+W])<-1e5)continue
    best=d;px=i;py=j
   }
  }
  return px===undefined?null:cast(verts,at,px,py,mesh)
 }
 paint.reveal=(a,b)=>reveal(xyz,at,focus,loc,a,b,mesh)
 paint.roll=ring?.36:0
 return paint
}
