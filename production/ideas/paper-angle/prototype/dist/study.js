'use strict';
(()=>{
 const modal=$('#study'),slider=$('#distance'),choices=all('#study .choose button');
 const models=new Map(),canvases=all('#study canvas');
 const size=192;
 let mode,model,views=[],spin=.65,hold,resumeMain,auto=0;
 function geometry(point){
  const points=[];
  for(let i=0;i<size;i++){
   let line=[];
   for(let j=0;j<=40;j++)line.push(point(i,j/40));
   points.push(line)
  }
  return {point,points}
 }
 // Separate z-buffer so a circle disappears behind a fold at grazing angles.
 function build(view,canvas,index){
  const g=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
  const c=cs(spin),s=sn(spin),snE=mode===1?.64:.76,csE=Math.sqrt(1-snE*snE);
  function project3([x,y,z]){
   const yy=s*x+c*y;
   return [c*x-s*y,yy*snE-z*csE,yy*csE+z*snE]
  }
  const points=view.points.map(col=>col.map(project3));
  let y0=1,y1=-1;
  for(let column of points)for(let [,y] of column){y0=Math.min(y0,y);y1=Math.max(y1,y)}
  const k=Math.min(.46*w,.88*h/(y1-y0)),cy=h/2-k*(y1+y0)/2;
  const depths=new Float32Array(w*h).fill(-3),image=g.createImageData(w,h),pixels=image.data;
  function projectXY(x,y,z){return [w*.5+x*k,cy+y*k,z]}
  let nodes=points.map((col,i)=>col.map((p,j)=>{
   const [x,y,z]=projectXY(...p);
   const a=col[0],b=col[Math.min(40,j+1)],q=col[Math.max(0,j-1)],l=points[(i+size-1)%size][j||1],r=points[(i+1)%size][j||1];
   const X=b[0]-q[0],Y=b[1]-q[1],Z=b[2]-q[2],dx=r[0]-l[0],dy=r[1]-l[1],dz=r[2]-l[2];
   let nx=Y*dz-Z*dy,ny=Z*dx-X*dz,nz=X*dy-Y*dx;
   let light=.69+.38*(-.53*nx-.41*ny+.74*nz)/(Math.hypot(nx,ny,nz)||1);
   return [x,y,z,j/40,i/size,light]
  }));
  function paint(a,b,c){
   const u=b[0]-a[0],v=b[1]-a[1],U=c[0]-a[0],V=c[1]-a[1],det=u*V-v*U;
   if(abs(det)<1e-7)return;
   const xmin=Math.floor(Math.min(a[0],b[0],c[0])),xmax=Math.ceil(Math.max(a[0],b[0],c[0]));
   const ymin=Math.floor(Math.min(a[1],b[1],c[1])),ymax=Math.ceil(Math.max(a[1],b[1],c[1]));
   for(let y=ymin;y<=ymax;y++)for(let x=xmin;x<=xmax;x++){
    let t=((x-a[0])*V-(y-a[1])*U)/det,j=(u*(y-a[1])-v*(x-a[0]))/det,q=1-t-j;
    if(q<-.000001||j<-.000001||t<-.000001)continue;
    const h=y*w+x,z=q*a[2]+t*b[2]+j*c[2];if(z<depths[h])continue;
    depths[h]=z;
    let R=q*a[3]+t*b[3]+j*c[3],A=q*a[4]+t*b[4]+j*c[4],L=q*a[5]+t*b[5]+j*c[5];
    if(abs(R*8-Math.round(R*8))<.028||abs(A*24-Math.round(A*24))*R<.012)L*=.76;
    let wedge=index===0&&mode===2&&A>tau/model.target;
    pixels[4*h]=L*(wedge?238:255);pixels[4*h+1]=L*(wedge?105:246);pixels[4*h+2]=L*(wedge?70:219);pixels[4*h+3]=255
   }
  }
  for(let i=0;i<size;i++){
   const next=(i+1)%size,a=nodes[i],b=next?nodes[next]:nodes[0].map(p=>[...p.slice(0,4),1,p[5]]);
   for(let j=1;j<=40;j++){paint(a[j-1],b[j-1],a[j]);paint(a[j],b[j-1],b[j])}
  }
  return radius=>{
   g.putImageData(image,0,0);
   const pos=(i,r)=>projectXY(...project3(view.point(i%size,r)));
   let prev=pos(0,radius);
   g.lineCap='round';g.strokeStyle='#0b385b';
   for(let i=1;i<=size;i++){
    const p=pos(i,radius);
    if(depths[Math.round(p[1])*w+Math.round(p[0])]<p[2]+.015){
     g.beginPath();g.moveTo(...prev.slice(0,2));g.lineTo(...p.slice(0,2));
     g.lineWidth=4+4*abs(sn(Math.atan2(p[1]-prev[1],p[0]-prev[0])-.6));g.stroke()
    }
    prev=p
   }
   const [x,y]=pos(0,0);g.fillStyle='#b84729';g.beginPath();g.arc(x,y,6,0,tau);g.fill();
  }
 }
 let draw=[];
 function refresh(){
  const rr=Number(slider.value)/100;
  slider.style.setProperty('--t',slider.value+'%');
  change($('#study output'),rr.toFixed(2));
  draw.forEach((fn,i)=>{
   fn(rr);const ratio=(i===0?model.target:model.length(rr)/rr)/tau;
   change(all('#study strong')[i],(ratio*100).toFixed(1)+'%')
  });
  change($('#verdict'),rr===1?'縁では同じ。半径を小さくしてみよう。':'右の円だけ、小さくするほど平面に近づく。')
 }
 function reproject(){draw=views.map((v,i)=>build(v,canvases[i],i));refresh()}
 function choose(i){
  cancelAnimationFrame(auto);mode=i+1;spin=mode===1?.6:1.54;
  const key=mode+'-'+deg,D=deg*tau/360;
  if(!models.has(key)){
   const smoothModel=Surfaces.model(mode===1?-1:1,D,size);
   const fn=shape(mode,D,1);
   let sharp=(i,r)=>fn((mode===1?D/2:0)+i*smoothModel.target/size).map(u=>r*u);
   models.set(key,{model:smoothModel,views:[geometry(sharp),geometry(smoothModel.point)]});
   if(models.size>4)models.delete(models.keys().next().value)
  }
  ({model,views}=models.get(key));
  choices.forEach((b,j)=>b.setAttribute('aria-pressed',i===j));
  all('#study figcaption').forEach((el,j)=>change(el,(i?['波打つ紙','滑らかな鞍形']:['とんがり帽子','球面'])[j]));
  change($('#surfaceNote'),i?'右は双曲放物面 z = b(x² − y²)/2 の一部です。中心から曲面に沿ってまっすぐ進む経路を数値計算し、同じ距離の点を結んで円周を近似しています。場所によって曲率の大きさは変わります。':'右は半径 R の球面の一部です。面に沿って測った半径 r の円周は 2πR sin(r/R)。小さな円では sin(r/R) が r/R に近づくので、円周はほぼ 2πr になります。');
  reproject()
 }
 choices.forEach((e,i)=>e.onclick=()=>choose(i));
 slider.oninput=()=>{cancelAnimationFrame(auto);refresh()};
 $('#smoothOpen').onclick=()=>{
  resumeMain=playing;seek(p);modal.showModal();modal.scrollTop=0;
  slider.value=100;choose(m===2?1:0);
  if(reduced)return;
  let t0;
  function sweep(t){
   t0??=t;
   let v=(t-t0-1300)/3000;
   if(v>0){slider.value=Math.round(100-73*smooth(v));refresh()}
   if(v<1)auto=requestAnimationFrame(sweep)
  }
  auto=requestAnimationFrame(sweep)
 };
 for(const canvas of canvases){
  canvas.onpointerdown=e=>{cancelAnimationFrame(auto);hold=[e.clientX,spin,e.pointerId];canvas.setPointerCapture(e.pointerId)};
  canvas.onpointermove=e=>{if(hold&&hold[2]===e.pointerId){
   spin=hold[1]+(e.clientX-hold[0])*3/canvas.clientWidth;
   if(!hold.pending)hold.pending=requestAnimationFrame(()=>{if(hold)hold.pending=null;if(modal.open)reproject()})
  }};
  canvas.onpointercancel=canvas.onpointerup=canvas.onlostpointercapture=()=>hold=null
 }
 $('#study .close').onclick=()=>modal.close();
 modal.onclose=()=>{cancelAnimationFrame(auto);if(resumeMain)run(false)};
})();
