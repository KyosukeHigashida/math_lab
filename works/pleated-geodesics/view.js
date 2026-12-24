import {surface,road,route,between,edges,radius} from './model.js';
import {outside,inside,look} from './media/scene.js';

const {PI,min,max,abs,round,hypot,atan2}=Math;
const clamp=(x,a,b)=>max(a,min(b,x));
const first={yaw:-.20,pitch:.93,angle:0,distance:1.1,progress:.30};
const pace=.62; // length units per second
const icon=d=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const playing='M8 5.5v13M16 5.5v13',paused='M8 5l11 7-11 7z';

export async function mount(root){
 root.innerHTML=`<div class="pleat">
 <figure class="p-out"><figcaption>外から見ると</figcaption>
  <div class="p-shell"><canvas tabindex="0" role="img" aria-label="ひだの面と、その上の道。ドラッグか矢印キーで回す"></canvas>
   <button class="p-end" data-end="start" role="slider" aria-label="道の入り口" aria-valuemin="0" aria-valuemax="359"></button>
   <button class="p-end" data-end="end" role="slider" aria-label="道の出口" aria-valuemin="0" aria-valuemax="359"></button>
   <button class="p-self" role="slider" aria-label="走る位置" aria-valuemin="0" aria-valuemax="100"></button></div>
  <div class="p-tools"><button type="button" data-play data-playback-control></button><button type="button" data-reset aria-label="初めに戻す">${icon('M6 9.5A7 7 0 1 1 5 13M5.5 4.5v5h5')}</button>
   <span>つかむと回る。白い輪で道を変える。</span></div></figure>
 <figure class="p-in"><figcaption>走る本人から見ると</figcaption>
  <canvas aria-hidden="true"></canvas>
  <div class="p-steer"><input type="range" min="-85" max="85" step="1" value="0" aria-label="道の曲がり方">
   <div><span>左へ</span><button type="button" data-line>まっすぐ</button><span>右へ</span></div></div>
  <div class="p-edges"><p><span>左右の車輪が走った長さ</span><strong></strong></p>
   <div><span>左</span><i><b></b></i><output></output></div><div><span>右</span><i><b></b></i><output></output></div></div></figure></div>`;
 const $=q=>root.querySelector(q);
 const canvas=$('.p-shell canvas'),view=$('.p-in canvas'),bend=$('input'),play=$('[data-play]'),line=$('[data-line]');
 const self=$('.p-self'),ends=[...root.querySelectorAll('.p-end')];
 const bars=[...root.querySelectorAll('.p-edges b')],verdict=$('.p-edges strong'),sums=[...root.querySelectorAll('.p-edges output')];
 const sample=surface(),sculpture=outside(canvas,sample,radius),ride=inside(view);
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 // The road is a frame (where the bend pivots) and a curvature; s is the traveller.
 let frame,k,way,s,yaw,pitch,running,rest=0,last=0,raf,drag,dirty=true,trail,ghost=0,shown=1,sharp=1,slow=0;

 function lay(){
  way=route(frame,k);s=clamp(s,way.start,way.end);
  const n=Math.floor((way.end-way.start)/.075);
  trail=new Float32Array(6*(n+1));
  for(let i=0;i<=n;i++){
   const v=way.at(way.start+i*(way.end-way.start)/n);
   trail.set(sample(min(v.r,radius),v.t).p,6*i);
  }
  dirty=true;
 }
 function place(v){return sample(min(v.r,radius),v.t)}
 const unit=v=>{const m=hypot(...v);return v.map(x=>x/m)};
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 // The two wheels touch the surface at the road's edges; the body hangs between
 // them. Averaging over a wheel's length keeps mesh facets out of the motion.
 const wheelPath=(x,side)=>{
  const {q,L}=way.at(x),w=side*look.roadHalf,p=q.map((v,i)=>v*Math.cosh(w)+L[i]*Math.sinh(w));
  return sample(min(radius,Math.acosh(max(1,p[2]))),atan2(p[1],p[0]));
 };
 function car(){
  const reach=[-.09,-.045,0,.045,.09],up=[0,0,0],hubs=[];
  const touch=[1,-1].map(side=>{
   const near=reach.map(x=>wheelPath(s+x,side));
   for(const {N} of near)N.forEach((v,i)=>up[i]+=v);
   return near[2].p;
  });
  const Lft=unit(touch[0].map((v,i)=>v-touch[1][i])),F=unit(cross(Lft,up)),U=cross(F,Lft);
  touch.forEach(p=>hubs.push(p.map((v,i)=>v+look.wheel*U[i])));
  const turns=edges(k,look.roadHalf).map(e=>(s-way.start)*e/look.wheel);
  return {hubs,F,Lft,U,turns,size:shown};
 }
 function draw(){
  if(!canvas.width||!view.width)return;
  sculpture.aim(yaw,pitch);
  const f={here:way.at(s),k,from:way.start-s,to:way.end-s,radius,ghost,car:car(),trail,ratio:canvas.width/canvas.clientWidth};
  sculpture.draw(f);ride.draw(f);
  [[ends[0],way.at(way.start)],[ends[1],way.at(way.end)],[self,way.at(s)]].forEach(([el,v])=>{
   const [x,y]=sculpture.project(place(v).p);el.style.transform=`translate(${x}px,${y}px)`;
  });
  const done=s-way.start,whole=(way.end-way.start)*1.13;
  edges(k,look.roadHalf).forEach((e,i)=>{
   bars[i].style.transform=`scaleX(${done*e/whole})`;sums[i].textContent=(done*e).toFixed(2);
  });
  dirty=false;
 }
 function describe(){
  const degree=v=>round(v.t*180/PI+360)%360;
  [way.start,way.end].forEach((x,i)=>{ends[i].setAttribute('aria-valuenow',degree(way.at(x)));ends[i].setAttribute('aria-valuetext',degree(way.at(x))+'度')});
  self.setAttribute('aria-valuenow',round(100*(s-way.start)/(way.end-way.start)));
 }
 function playback(value){
  if(running!==value){play.innerHTML=icon(value?playing:paused);play.setAttribute('aria-label',value?'一時停止':'走らせる')}
  running=value;last=0;
 }
 function steer(value){
  value=abs(value)<7?0:clamp(round(value),-85,85);
  bend.value=value;
  if(-value/100===k)return;
  frame=way.at(s);s=0;k=value?-value/100:0;
  compare();
  bend.setAttribute('aria-valuetext',k?(k>0?'左へ ':'右へ ')+abs(value):'まっすぐ');
  lay();
 }
 function compare(){
  line.setAttribute('aria-pressed',String(!k));
  verdict.textContent=k?(k>0?'右が長い':'左が長い'):'左右とも同じ';
 }
 function moveEnd(which,t){
  const at=(s-way.start)/(way.end-way.start),other=way.at(which?way.start:way.end).t;
  const gap=((t-other)%(2*PI)+2*PI)%(2*PI);
  t=other+clamp(gap,.35,2*PI-.35);
  frame=between(which?other:t,which?t:other,k);s=0;lay();
  s=way.start+at*(way.end-way.start);
 }
 function reset(){
  ({yaw,pitch}=first);k=0;frame=road(first.distance,0,first.angle).at(0);s=0;
  bend.value=0;compare();lay();
  s=way.start+first.progress*(way.end-way.start);rest=0;ghost=0;shown=1;
  playback(!reduced);describe();
 }
 function tick(now){
  // On a device that cannot keep up, draw fewer pixels rather than fewer frames.
  if(dirty&&last){
   slow=now-last>45?slow+1:max(0,slow-1);
   if(slow>24&&sharp>.5){sharp*=.75;slow=0;resize()}
  }
  const dt=min(60,now-(last||now))/1000;last=now;
  const aim=k?.75:0;
  if(ghost!==aim){ghost=reduced||abs(aim-ghost)<.02?aim:ghost+(aim-ghost)*min(1,dt*9);dirty=true}
  if(running&&!document.hidden&&drag!=='self'&&drag!=='end'){
   // At the far rim the car waits, shrinks away and grows again at the entrance.
   if(s>=way.end){rest+=dt;shown=clamp((1.1-rest)*4,.01,1);dirty=true;if(rest>1.1){s=way.start;rest=0}}
   else{s=min(way.end,s+pace*dt);shown=min(1,shown+dt*4);dirty=true}
  }
  if(dirty)draw();
  raf=requestAnimationFrame(tick);
 }
 function resize(){
  const ratio=min(2,devicePixelRatio||1)*sharp;
  for(const el of [canvas,view]){
   const w=round(el.clientWidth*ratio),h=round(el.clientHeight*ratio);
   if(el.width!==w||el.height!==h){el.width=w;el.height=h}
  }
  draw();
 }
 // Every drag: capture the pointer, follow it, and describe the result once.
 function draggable(el,kind,down,move){
  let from;
  el.addEventListener('pointerdown',e=>{
   if(drag||e.button)return;
   drag=kind;from=down?.(e)||{};el.setPointerCapture(e.pointerId);
  });
  el.addEventListener('pointermove',e=>{if(drag===kind&&el.hasPointerCapture(e.pointerId)){move(e,from);dirty=true}});
  el.addEventListener('lostpointercapture',()=>{if(drag===kind){drag=null;describe()}});
 }
 const local=e=>{const b=canvas.getBoundingClientRect();return [e.clientX-b.left,e.clientY-b.top]};
 draggable(canvas,'turn',e=>({x:e.clientX,y:e.clientY,yaw,pitch}),(e,a)=>{
  yaw=a.yaw+5*(e.clientX-a.x)/canvas.clientWidth;
  pitch=clamp(a.pitch+4*(e.clientY-a.y)/canvas.clientHeight,-1.57,1.57);
 });
 // Among nearby points of a curve, prefer the one next to where the drag already is.
 function nearest(e,points,stay){
  const [x,y]=local(e);let best=Infinity,found;
  for(const [value,p] of points){
   const [u,v]=sculpture.project(p),d=hypot(u-x,v-y)+stay(value);
   if(d<best){best=d;found=value}
  }
  return found;
 }
 const rim=Array.from({length:720},(_,i)=>[i*PI/360,sample(radius,i*PI/360).p]);
 ends.forEach((el,which)=>{
  draggable(el,'end',null,e=>{
   const now=way.at(which?way.end:way.start).t;
   moveEnd(which,nearest(e,rim,t=>14*(1-Math.cos(t-now))));
  });
  el.onkeydown=e=>{
   const d=(e.key==='ArrowRight'||e.key==='ArrowUp')-(e.key==='ArrowLeft'||e.key==='ArrowDown');if(!d)return;
   e.preventDefault();moveEnd(which,way.at(which?way.end:way.start).t+d*PI/60);describe();
  };
 });
 draggable(self,'self',()=>{playback(false);shown=1;rest=0},e=>{
  const n=trail.length/6,points=Array.from({length:n},(_,i)=>[way.start+i*(way.end-way.start)/(n-1),trail.subarray(6*i,6*i+3)]);
  s=nearest(e,points,x=>9*abs(x-s));
 });
 self.onkeydown=e=>{
  const d=(e.key==='ArrowRight'||e.key==='ArrowUp')-(e.key==='ArrowLeft'||e.key==='ArrowDown');if(!d)return;
  e.preventDefault();playback(false);s=clamp(s+d*.1,way.start,way.end);dirty=true;describe();
 };
 // On the ride, pulling sideways bends the road that way.
 draggable(view,'steer',e=>({x:e.clientX,value:+bend.value}),(e,a)=>steer(a.value+150*(e.clientX-a.x)/view.clientWidth));
 bend.oninput=()=>steer(+bend.value);
 bend.onchange=describe;
 line.onclick=()=>{steer(0);describe()};
 play.onclick=()=>{shown=1;if(s>=way.end&&!running){s=way.start;rest=0}dirty=true;playback(!running);describe()};
 $('[data-reset]').onclick=reset;
 canvas.onkeydown=e=>{
  const x=(e.key==='ArrowRight')-(e.key==='ArrowLeft'),y=(e.key==='ArrowDown')-(e.key==='ArrowUp');
  if(!x&&!y)return;
  e.preventDefault();yaw+=.1*x;pitch=clamp(pitch+.1*y,-1.57,1.57);dirty=true;
 };
 reset();
 const observer=new ResizeObserver(resize);observer.observe(canvas);observer.observe(view);
 resize();raf=requestAnimationFrame(tick);root.dataset.ready='true';
 return {destroy(){observer.disconnect();cancelAnimationFrame(raf);sculpture.destroy();ride.destroy();root.replaceChildren()}};
}
