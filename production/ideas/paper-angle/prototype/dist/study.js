'use strict';
(()=>{
 const modal=$('#study'),slider=$('#distance'),choices=all('#study .choose button');
 const models=new Map(),canvases=all('#study canvas');
 const size=192;
 let mode,model,views=[],spin=.65,hold,resumeMain,auto=0;
 let offset=0,angle=0,wanted=26,sharp,draw=[],pending=0;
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
  const c=cs(spin),s=sn(spin),snE=mode===1?.86:.90,csE=Math.sqrt(1-snE*snE);
  function project3([x,y,z]){
   const yy=s*x+c*y;
   return [c*x-s*y,yy*snE-z*csE,yy*csE+z*snE]
  }
  const points=view.points.map(col=>col.map(project3));
  let y0=1,y1=-1;
  for(let column of points)for(let [,y] of column){y0=Math.min(y0,y);y1=Math.max(y1,y)}
  const k=Math.min(.46*w,.88*h/(y1-y0)),cy=h/2-k*(y1+y0)/2;
  const depths=new Float32Array(w*h).fill(-3),image=g.createImageData(w,h),pixels=image.data;
  const radii=new Float32Array(w*h),turns=new Float32Array(w*h);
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
    radii[h]=R;
    turns[h]=R>0?(q*a[3]*a[4]+t*b[3]*b[4]+j*c[3]*c[4])/R:0;
    const grid=Math.min(abs(R*8-Math.round(R*8))/.044,abs(A*24-Math.round(A*24))*R/.022);
    L*=1-.28*clamp(1-grid);
    let wedge=index===0&&mode===2&&A>tau/model.target;
    pixels[4*h]=L*(wedge?238:255);pixels[4*h+1]=L*(wedge?105:246);pixels[4*h+2]=L*(wedge?70:219);pixels[4*h+3]=255
   }
  }
  for(let i=0;i<size;i++){
   const next=(i+1)%size,a=nodes[i],b=next?nodes[next]:nodes[0].map(p=>[...p.slice(0,4),1,p[5]]);
   for(let j=1;j<=40;j++){paint(a[j-1],b[j-1],a[j]);paint(a[j],b[j-1],b[j])}
  }
  const project=p=>projectXY(...project3(p));
  const origin=project([0,0,0]);
  function pick(e){
   const box=canvas.getBoundingClientRect();
   const x=Math.round((e.clientX-box.left)*w/box.width),y=Math.round((e.clientY-box.top)*h/box.height);
   if(x<0||x>=w||y<0||y>=h)return;
   const at=y*w+x;
   if(depths[at]===-3)return;
   return [radii[at],index===0?sharp.bearing(turns[at]):turns[at]*tau]
  }
  function render({points,pin}){
   g.putImageData(image,0,0);
   const scale=w/canvas.clientWidth;
   let prev=project(points.at(-1));
   g.lineCap='round';g.strokeStyle='#0b385b';
   for(const point of points){
    const p=project(point);
    if(depths[Math.round(p[1])*w+Math.round(p[0])]<p[2]+.015){
     g.beginPath();g.moveTo(prev[0],prev[1]);g.lineTo(p[0],p[1]);
     g.lineWidth=scale*(1.35+1.45*abs(sn(Math.atan2(p[1]-prev[1],p[0]-prev[0])-.6)));g.stroke()
    }
    prev=p
   }
   function dot([x,y],radius,fill){
    g.beginPath();g.arc(x,y,radius*scale,0,tau);
    g.fillStyle=fill;g.fill();g.lineWidth=1.35*scale;g.strokeStyle='#fff6dd';g.stroke()
   }
   if(offset>.04)dot(origin,2.6,'#3f3228');
   dot(project(pin),5.3,'#ca4825')
  }
  return {pick,render}
 }
 // Match initial directions, accounting for the nonuniform relation between
 // developed arc length and azimuth of a folded paper with excess angle.
 function paperChart(mode,D,T){
  const fn=shape(mode,D,1),lo=mode===1?D/2:0;
  const ray=f=>fn(lo+T*f);
  function bearing(f){const [x,y]=ray(f);return Math.atan2(y,x)}
  const start=bearing(0);
  function position(a){
   const target=((a-start)%tau+tau)%tau;
   let l=0,h=1;
   for(let j=0;j<24;j++){
    const t=(l+h)/2,delta=bearing(t)-start;
    if((delta<0?delta+tau:delta)<target)l=t;else h=t
   }
   return (l+h)/2
  }
  const point=(f,r)=>ray((f%1+1)%1).map(x=>x*r);
  function circle(a,s,r){
   const f=position(a),disk=Paper.disk(mode,D,r,s),points=[];
   for(let i=0;i<size;i++){
    const [q,t]=disk.at(i/size);points.push(point(f+t/T,q))
   }
   return {points,pin:point(f,s),length:disk.length}
  }
  return {bearing,circle,point}
 }
 const labels=all('#study strong'),verdict=all('#verdict span'),shift=$('#shift');
 function refresh(){
  const limit=Math.floor(100*(1-offset)+1e-7);
  slider.value=Math.min(wanted,limit);
  const rr=Number(slider.value)/100;
  slider.style.setProperty('--t',(slider.value-5)*100/(slider.max-5||1)+'%');
  change($('#study output'),rr.toFixed(2));
  change($('#offset'),'中央からの距離　'+offset.toFixed(2));
  slider.setAttribute('aria-valuetext','半径 '+rr.toFixed(2));
  change($('#study .track span'),wanted>limit?'縁で制限':'半径');
  change(shift,offset>0?'中央に戻す':'頂点を外す');
  const outside=offset>=rr,cut=mode===1,word=cut?'短い':'長い';
  const circles=[sharp.circle(angle,offset,rr),Surfaces.circle(model,angle,offset,rr)];
  circles.forEach((circle,i)=>{
   draw[i].render(circle);
   const percent=circle.length*100/(tau*rr);
   change(labels[i],!i&&outside?'100%':percent.toFixed(abs(percent-100)<.01?3:2)+'%')
  });
  change(verdict[0],outside?'左は頂点を囲まず、平面と同じ。':rr===1?'縁の長さは左右で同じです。':'左は頂点を囲み、平面より'+word+'。');
  change(verdict[1],rr===1?'円を小さくして針を動かそう。':cut?'球面はどこでも同じだけ短い。':'鞍形はどこでも長く、差は場所で変わる。')
 }
 function reproject(){draw=views.map((v,i)=>build(v,canvases[i],i));refresh()}
 function stop(){
  cancelAnimationFrame(auto);cancelAnimationFrame(pending);pending=auto=0
 }
 function choose(i){
  stop();hold=null;mode=i+1;
  const key=mode+'-'+deg,D=deg*tau/360;
  if(!models.has(key)){
   const model=Surfaces.model(mode===1?-1:1,D,size);
   const sharp=paperChart(mode,D,model.target);
   models.set(key,{model,sharp,views:[geometry((j,r)=>sharp.point(j/size,r)),geometry(model.point)]});
   if(models.size>4)models.delete(models.keys().next().value)
  }
  ({model,views,sharp}=models.get(key));
  choices.forEach((b,j)=>b.setAttribute('aria-pressed',i===j));
  all('#study figcaption').forEach((el,j)=>{
   const name=(i?['波打つ紙','滑らかな鞍形']:['とんがり帽子','球面'])[j];
   change(el,name);canvases[j].setAttribute('aria-label',name+'の針を動かす')
  });
  change($('#surfaceNote'),i?'右は双曲放物面 z = b(x² − y²)/2 の一部です。曲率は −b² / (1 + b²(x² + y²))² で、どの点でも負です。針から面に沿ってまっすぐ進む道を各方向に数値計算し、同じ距離の点を結んで円周を近似しています。':'右は半径 R の球面の一部です。どの点でも曲率は 1/R² で、面に沿って測った半径 r の円周は 2πR sin(r/R) です。');
  reproject()
 }
 function place(s,a){
  offset=s<.035?0:Math.min(.94,Math.round(s*1000)/1000);
  if(abs(offset-wanted/100)<.005)offset=wanted/100;
  if(offset)angle=a;
  refresh()
 }
 function travel(target,delay=0){
  stop();const start=offset;
  if(reduced){place(target,angle);return}
  let t0;
  function tick(t){
   t0??=t;
   let v=(t-t0-delay)/(delay?2600:750);
   if(v>0)place(start+(target-start)*smooth(v),angle);
   if(v<1)auto=requestAnimationFrame(tick)
  }
  auto=requestAnimationFrame(tick)
 }
 shift.onclick=()=>travel(offset?0:.52);
 choices.forEach((e,i)=>e.onclick=()=>choose(i));
 slider.onpointerdown=stop;
 slider.oninput=()=>{stop();wanted=Math.min(+slider.value,Math.floor((1-offset)*100+1e-7));refresh()};
 $('#smoothOpen').onclick=()=>{
  resumeMain=playing;seek(p);modal.showModal();modal.scrollTop=0;
  offset=slide;spin=.56;
  wanted=offset?Math.round(100*r):26;
  angle=-spin;choose(m===2?1:0);
  if(offset){angle=m?sharp.bearing(bearing):bearing*tau;refresh()}
  else if(!reduced)travel(.52,1150)
 };
 canvases.forEach((canvas,i)=>{
  canvas.onpointerdown=e=>{
   if(hold||e.button!==0)return;
   stop();const point=draw[i].pick(e);
   hold={x:e.clientX,spin,id:e.pointerId,move:!!point};
   canvas.setPointerCapture(e.pointerId);
   if(point)place(...point)
  };
  canvas.onpointermove=e=>{
   if(!hold||hold.id!==e.pointerId)return;
   if(hold.move){
    const point=draw[i].pick(e);
    if(point){hold.point=point;if(!pending)pending=requestAnimationFrame(()=>{pending=0;if(hold)place(...hold.point)})}
   }else{
    spin=hold.spin+(e.clientX-hold.x)*3/canvas.clientWidth;
    if(!pending)pending=requestAnimationFrame(()=>{pending=0;reproject()})
   }
  };
  canvas.onpointercancel=canvas.onpointerup=canvas.onlostpointercapture=e=>{
   if(hold?.id!==e.pointerId)return;
   if(pending){stop();if(hold.move)place(...hold.point);else reproject()}
   hold=null
  };
  canvas.onkeydown=e=>{
   const dir={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
   if(!dir&&e.key!=='Home')return;
   e.preventDefault();stop();
   if(!dir)return place(0,angle);
   const x=offset*cs(angle+spin)+dir[0]*.04,y=offset*sn(angle+spin)+dir[1]*.04;
   place(Math.hypot(x,y),Math.atan2(y,x)-spin)
  }
 });
 new ResizeObserver(()=>{if(modal.open&&draw.length)refresh()}).observe(canvases[0]);
 $('#study .close').onclick=()=>modal.close();
 modal.onclose=()=>{stop();hold=null;if(resumeMain)run(false)};
})();
