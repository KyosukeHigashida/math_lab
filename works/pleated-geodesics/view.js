import {surface,road,logMap,polar,radius} from './model.js';

const {sin,cos,PI,min,max,abs,floor,round}=Math;
const clamp=(x,a,b)=>max(a,min(b,x));
const ink='#14353a',red='#ff5026',white='#fffbea';

function mesh(sample){
 const points=[],faces=[],cols=352;
 for(let i=0;i<=64;i++)for(let j=0;j<cols;j++){
  const a=points.length,b=j===cols-1?a-j:a+1;
  points.push(sample(i*radius/64,j*2*PI/cols));
  if(i)faces.push([a-cols,a,b],[a-cols,b,b-cols]);
 }
 return {points,faces};
}

// Cache the opaque surface and depth buffer until the camera moves.
function render(canvas,{points,faces},yaw,pitch){
 const w=canvas.width,h=canvas.height,scale=min(w/6.45,h/5.95);
 const A=cos(yaw),B=sin(yaw),C=cos(pitch),D=sin(pitch);
 const rotate=([x,y,z])=>[A*x-B*y,-D*(B*x+A*y)-C*z,-C*(B*x+A*y)+D*z];
 function project(p){
  const [x,y,z]=rotate(p);
  return [w/2+x*scale,h/2+y*scale,z];
 }
 const vertices=points.map(v=>[...project(v.p),...rotate(v.N),v.r]);
 const depth=new Float32Array(w*h).fill(-100);
 const ctx=canvas.getContext('2d'),im=ctx.createImageData(w,h),data=im.data;
 for(const face of faces){
  const a=vertices[face[0]],b=vertices[face[1]],c=vertices[face[2]];
  const dx=b[0]-a[0],dy=b[1]-a[1],ex=c[0]-a[0],ey=c[1]-a[1],det=dx*ey-dy*ex;
  if(abs(det)<1e-9)continue;
  // Use the radial change per screen pixel to soften foreshortened rings.
  const dr=b[6]-a[6],er=c[6]-a[6];
  const frequency=6*Math.hypot(dr*ey-er*dy,er*dx-dr*ex)/abs(det);
  const lineScale=1/max(1/19,frequency);
  const lineLight=33*clamp(1.5-3*frequency,0,1);
  const x0=max(0,floor(min(a[0],b[0],c[0]))),x1=min(w-1,max(a[0],b[0],c[0]));
  const y0=max(0,floor(min(a[1],b[1],c[1]))),y1=min(h-1,max(a[1],b[1],c[1]));
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
   const v=((x-a[0])*ey-(y-a[1])*ex)/det,u=((y-a[1])*dx-(x-a[0])*dy)/det,t=1-u-v;
   if(min(t,u,v)<-1e-6)continue;
   const z=t*a[2]+v*b[2]+u*c[2],i=y*w+x;
   if(z<depth[i])continue;
   depth[i]=z;
   const nx=t*a[3]+v*b[3]+u*c[3],ny=t*a[4]+v*b[4]+u*c[4],nz=t*a[5]+v*b[5]+u*c[5];
   const r=t*a[6]+v*b[6]+u*c[6],f=nz>0?1:-1;
   const l=clamp(.34+f*(-.34*nx-.51*ny+.32*nz)+.065*z,0,1);
   const line=max(0,1-abs(r*6-round(r*6))*lineScale);
   const edge=clamp((r-2.986)*30,0,1);
   const gloss=45*(1-abs(nz))**3+line*lineLight+edge*92;
   data[4*i]=8+158*l*l+gloss;
   data[4*i+1]=33+173*l+gloss;
   data[4*i+2]=48+142*l+gloss;
   data[4*i+3]=255;
  }
 }
 ctx.putImageData(im,0,0);
 return {project,hidden:([x,y,z])=>depth[round(y)*w+round(x)]>z+.045};
}
function path(ctx,pts,color,width,dash=[]){
 ctx.beginPath();ctx.setLineDash(dash);
 for(const p of pts)ctx.lineTo(p[0],p[1]);
 ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();ctx.setLineDash([]);
}
function dot(ctx,[x,y],size,fill,stroke){
 ctx.beginPath();ctx.arc(x,y,size,0,2*PI);ctx.fillStyle=fill;ctx.fill();
 if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=size*.25;ctx.stroke()}
}
const series=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n));

export async function mount(root){
 root.innerHTML=`<div class="pleat">
 <div class="p-stage"><div class="p-shell"><canvas aria-hidden="true"></canvas><canvas tabindex="0" aria-label="ひだの上の道。矢印で回転、左右の端点をドラッグして道を移動"></canvas></div>
 <div class="p-map"><div>足もとの地図</div><canvas aria-label="現在地から見た方向と距離"></canvas><small>右が正面、上が左手。地図を上下になぞって道を曲げる。</small></div></div>
 <div class="p-play"><button data-play data-playback-control>一時停止</button><input aria-label="道の上の位置" type="range" min="0" max="1000"><button data-reset>初めに戻す</button></div>
 <div class="p-controls"><label>道の位置<input aria-label="道の位置" type="range" min="0" max="245" value="110"></label><label>左へ曲がる<input aria-label="曲がり方" type="range" min="-85" max="85" value="0" step="1">右へ曲がる</label><button data-line>まっすぐ</button></div>
 <p>面を回す　／　端の輪で道を移す　／　矢印を引いて歩く<br>点線はひだの裏側。細い輪は面の中心から等間隔です。</p></div>`;
 const [base,canvas,map]=root.querySelectorAll('canvas'),[progress,offset,bend]=root.querySelectorAll('input');
 const [play,reset,line]=root.querySelectorAll('button');
 const ctx=canvas.getContext('2d'),mc=map.getContext('2d');
 const sample=surface(),sheet=mesh(sample);
 const rings=Array.from({length:18},(_,i)=>series(320,t=>polar((i+1)/6,t*2*PI)));
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 let yaw=-.20,pitch=.93,phase=.29,running=!reduced,frame,last=0,drag,ratio,camera,route,track,projected,dirty=true,angle=0;
 function locate(s){
  const v=route.at(s);return {...v,p:sample(v.r,v.t).p,s};
 }
 function rebuild(){
  route=road(+offset.value/100,-bend.value/100,angle);
  track=series(600,t=>locate((2*t-1)*route.end));projected=null;
  line.setAttribute('aria-pressed',String(+bend.value===0));
 }
 function resize(){
  ratio=min(2,window.devicePixelRatio||1);
  for(const el of [base,canvas,map]){
   el.width=round(el.clientWidth*ratio);el.height=round(el.clientHeight*ratio);
  }
  dirty=true;draw();
 }
 function local(here){
  const w=map.width,h=map.height,K=min(w/3.3,h/1.45);
  mc.clearRect(0,0,w,h);
  const xy=([x,y])=>[w/2+K*x,h/2-K*y];
  const point=q=>xy(logMap(here,q));
  mc.save();mc.beginPath();mc.roundRect(0,0,w,h,8);mc.clip();
  for(const ring of rings)path(mc,ring.map(point),'rgba(24,101,97,.28)',ratio*.85);
  path(mc,[[0,h/2],[w,h/2]],ink,ratio,[4*ratio,4*ratio]);
  path(mc,track.map(v=>point(v.q)),red,ratio*3);
  for(const v of marks())dot(mc,point(v.q),2.5*ratio,white,ink);
  marker(mc,xy([0,0]),0);
  mc.restore();
 }
 function marks(){
  const n=floor(route.end*2);return series(2*n,t=>route.at((2*t-1)*n/2));
 }
 function marker(c,[x,y],alpha){
  c.save();c.translate(x,y);c.rotate(alpha);c.scale(ratio,ratio);
  dot(c,[0,0],8,ink,white);
  c.beginPath();c.moveTo(5,0);c.lineTo(-3,-4);c.lineTo(-3,4);c.closePath();c.fillStyle=white;c.fill();c.restore();
 }
 function draw(){
  if(!canvas.width||!canvas.height)return;
  if(dirty){camera=render(base,sheet,yaw,pitch);projected=null;dirty=false}
  const {project,hidden}=camera;
  projected??=track.map(v=>project(v.p));
  ctx.clearRect(0,0,canvas.width,canvas.height);
  path(ctx,projected,'#ff623cad',ratio*2,[ratio*3,ratio*4]);
  let pts=[];
  for(let i=0;i<=projected.length;i++){
   if(i<projected.length&&!hidden(projected[i])){pts.push(projected[i]);continue}
   if(pts.length>1){path(ctx,pts,white,ratio*5);path(ctx,pts,red,ratio*3)}
   pts=[];
  }
  for(const v of marks()){
   const p=project(sample(v.r,v.t).p);if(!hidden(p))dot(ctx,p,ratio*2.6,white,ink);
  }
  for(const p of [projected[0],projected.at(-1)])dot(ctx,p,ratio*6,white,red);
  const s=(2*phase-1)*route.end,here=locate(s),p=project(here.p);
  const q=project(locate(s+(phase>.999?-.001:.001)).p);
  marker(ctx,p,Math.atan2(q[1]-p[1],q[0]-p[0])+(phase>.999?PI:0));
  local(here);progress.value=round(1000*phase);
 }
 function playback(value){
  running=value;play.textContent=value?'一時停止':'再生';last=0;
 }
 function tick(now){
  if(running&&!document.hidden&&!drag){
   phase+=min(60,now-(last||now))/(5400*route.end);
   if(phase>=1){phase=1;playback(false)}
   draw();
  }else if(dirty)draw();
  last=now;frame=requestAnimationFrame(tick);
 }
 play.onclick=()=>{if(phase>=1)phase=0;playback(!running)};
 progress.oninput=()=>{playback(false);phase=progress.value/1000;draw()};
 offset.oninput=bend.oninput=()=>{rebuild();draw()};
 line.onclick=()=>{bend.value=0;rebuild();draw()};
 reset.onclick=()=>{
  yaw=-.20;pitch=.93;phase=.29;angle=0;offset.value=110;bend.value=0;dirty=true;
  playback(!reduced);rebuild();draw();
 };
 function pos(e){const box=canvas.getBoundingClientRect();return [(e.clientX-box.left)*ratio,(e.clientY-box.top)*ratio]}
 canvas.onpointerdown=e=>{
  if(drag)return;
  const [x,y]=pos(e),dist=p=>Math.hypot(x-p[0],y-p[1])/ratio;
  const end=dist(projected[0])<19?-1:dist(projected.at(-1))<19?1:0;
  const scrub=!end&&dist(camera.project(locate((phase*2-1)*route.end).p))<18;
  if(scrub)playback(false);
  drag={x,y,yaw,pitch,end,scrub,id:e.pointerId};
  canvas.setPointerCapture(e.pointerId);
 };
 canvas.onpointermove=e=>{
  if(!drag||e.pointerId!==drag.id)return;
  const [x,y]=pos(e);
  if(drag.end){
   let best=Infinity;
   const baseT=route.at(drag.end*route.end).t-angle;
   for(let j=0;j<720;j++){
    const t=j*PI/360,p=camera.project(sample(radius,t).p);
    const distance=Math.hypot(p[0]-x,p[1]-y)+ratio*10*(1-cos(t-baseT-angle));
    if(distance<best){angleCandidate=t-baseT;best=distance}
   }
   angle=angleCandidate;rebuild();draw();
  }else if(drag.scrub){
   let best=Infinity;
   projected.forEach((p,i)=>{const d=Math.hypot(p[0]-x,p[1]-y);if(d<best){best=d;phase=i/600}});draw();
  }else{
   yaw=drag.yaw+5*(x-drag.x)/canvas.width;pitch=clamp(drag.pitch+4*(y-drag.y)/canvas.height,-1.57,1.57);dirty=true;
  }
 };
 let angleCandidate=0;
 canvas.onlostpointercapture=()=>{drag=null};
 canvas.onkeydown=e=>{
  if(!['ArrowUp','ArrowDown','ArrowRight','ArrowLeft'].includes(e.key))return;
  e.preventDefault();
  yaw+=.1*((e.key==='ArrowRight')-(e.key==='ArrowLeft'));
  pitch=clamp(pitch+.1*((e.key==='ArrowDown')-(e.key==='ArrowUp')),-1.57,1.57);dirty=true;
 };
 function steer(e){
  const rect=map.getBoundingClientRect();
  const delta=(e.clientY-rect.top)/rect.height-.5;
  bend.value=abs(delta)<.045?0:round(clamp(delta*190,-85,85));
  rebuild();draw();
 }
 map.onpointerdown=e=>{map.setPointerCapture(e.pointerId);steer(e)};
 map.onpointermove=e=>{if(map.hasPointerCapture(e.pointerId))steer(e)};
 const observer=new ResizeObserver(resize);observer.observe(canvas);observer.observe(map);
 playback(running);rebuild();resize();frame=requestAnimationFrame(tick);root.dataset.ready='true';
 return {destroy(){observer.disconnect();cancelAnimationFrame(frame);root.replaceChildren()}};
}
