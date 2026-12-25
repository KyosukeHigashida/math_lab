import {surface,route,exit,edges,nearestSide,carry,tidy,rim,partner} from './model.js';
import {outside,inside,disc,look,maxStrokes} from './media/scene.js';

const {PI,min,max,abs,round,hypot,atan2,cos,sin,cosh,sinh,acosh}=Math;
const clamp=(x,a,b)=>max(a,min(b,x));
const first={yaw:-.20,pitch:.93,distance:1.05,heading:.31,driven:15};
const pace=.72;      // length units per second
const shortest=.14;  // the road keeps one curvature at least this long
const horizon=8;     // farther from the car than this, the disc shows nothing of a track
const overlap=.3;    // how far a road is painted past a side it crosses
const icon=d=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const playing='M8 5.5v13M16 5.5v13',paused='M8 5l11 7-11 7z';

export async function mount(root){
 root.innerHTML=`<div class="pleat">
 <figure class="p-out"><figcaption>外から見ると</figcaption>
  <div class="p-shell"><canvas tabindex="0" role="img" aria-label="ひだの面と、その上を走る車の跡。ドラッグか矢印キーで回す"></canvas></div>
  <div class="p-tools"><button type="button" data-play data-playback-control></button><button type="button" data-reset aria-label="跡を消して初めに戻す">${icon('M6 9.5A7 7 0 1 1 5 13M5.5 4.5v5h5')}</button>
   <span>つかむと回る。光る二つの縁は、円盤では同じ一本の線。</span></div></figure>
 <figure class="p-in"><figcaption>走る本人から見ると</figcaption>
  <canvas aria-hidden="true"></canvas></figure>
 <figure class="p-disc"><figcaption>ポアンカレ円盤で見ると</figcaption>
  <canvas role="img" aria-label="同じ五十四角形を敷き詰めた円盤。中央の車の道が、辺を越えて一本に続く"></canvas></figure>
 <div class="p-steer"><input type="range" min="-85" max="85" step="1" value="0" aria-label="道の曲がり方">
   <div><span>左へ</span><button type="button" data-line>まっすぐ</button><span>右へ</span></div></div>
 <div class="p-edges"><p><span>左右の車輪が走った長さ</span><strong></strong></p>
   <div><span>左</span><i><b></b></i><output></output></div><div><span>右</span><i><b></b></i><output></output></div></div></div>`;
 const $=q=>root.querySelector(q);
 const canvas=$('.p-shell canvas'),view=$('.p-in canvas'),chart=$('.p-disc canvas'),bend=$('input'),play=$('[data-play]'),line=$('[data-line]');
 const verdict=$('.p-edges strong'),bars=[...root.querySelectorAll('.p-edges b')],sums=[...root.querySelectorAll('.p-edges output')];
 const sample=surface(),sculpture=outside(canvas,sample),ride=inside(view),map=disc(chart);
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 // A leg is a stretch of road inside the 54-gon with one curvature. The car is at
 // arc length s of the last leg; aim is the curvature asked for by the reader.
 // The disc shows the road unfolded: trace holds its finished stretches, cut only
 // where the steering changed, in the coordinates of the 54-gon the car is in now.
 let trace,stretch,heading;
 let legs,leg,s,aim,total,turns,measured,plan,trail,glow;
 let yaw,pitch,running,last=0,raf,drag,dirty=true,ghost=0,sharp=1,slow=0;

 // The strip near a side it does not cross still shows up beyond the glued side.
 function echoes(way,from,to,known){
  const found=new Set(),n=24;
  for(let i=0;i<=n;i++){
   const {q,L}=way.at(from+(to-from)*i/n);
   for(const w of [-look.roadHalf,look.roadHalf]){
    const {side,out}=nearestSide(q.map((v,j)=>v*cosh(w)+L[j]*sinh(w)));if(out>0&&!known.includes(side))found.add(side);
   }
  }
  return [...found].map(side=>route(carry(side,way.at(0)),way.k));
 }
 function begin(frame,k,entered=-1){
  const way=route(tidy(frame),k);
  leg={way,k,begun:total,length:0,out:exit(way),from:entered<0?0:-overlap,crossed:false};
  leg.echo=echoes(way,0,leg.out,[entered,nearestSide(way.at(leg.out).q).side]);
  legs.push(leg);s=0;plan=null;
 }
 // Where the road will go if nothing is touched: to the side, and on from the opposite one.
 function foresee(){
  const now=route(leg.way.at(s),aim),end=exit(now),there=now.at(end),{side}=nearestSide(there.q);
  const next=route(tidy(carry(side,there)),aim),far=exit(next);
  plan={now,end,next,far,side,s};
  const points=[];
  const add=(way,a,b)=>{for(let i=0,n=max(1,round((b-a)/.075));i<=n;i++)points.push(...at(way.at(a+i*(b-a)/n).q).p,0,0,0)};
  add(leg.way,0,s);add(now,0,end);
  trail=new Float32Array(points);
 }
 const at=q=>{const t=atan2(q[1],q[0]);return sample(min(rim(t)*.9995,acosh(max(1,q[2]))),t)};
 const unit=v=>{const m=hypot(...v);return v.map(x=>x/m)};
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 // The two wheels touch the surface at the road's edges; the body hangs between
 // them. Averaging over a wheel's length keeps mesh facets out of the motion.
 function car(){
  const reach=[-.09,-.045,0,.045,.09],up=[0,0,0],hubs=[];
  const touch=[1,-1].map(side=>{
   const w=side*look.roadHalf,near=reach.map(x=>{const {q,L}=leg.way.at(s+x);return at(q.map((v,i)=>v*cosh(w)+L[i]*sinh(w)))});
   for(const {N} of near)N.forEach((v,i)=>up[i]+=v);
   return near[2].p;
  });
  const Lft=unit(touch[0].map((v,i)=>v-touch[1][i])),F=unit(cross(Lft,up)),U=cross(F,Lft);
  touch.forEach(p=>hubs.push(p.map((v,i)=>v+look.wheel*U[i])));
  // It shrinks into one side and grows out of the opposite one.
  const gap=clamp((-nearestSide(leg.way.at(s).q).out-.02)/.24,.01,1);
  return {hubs,F,Lft,U,turns,size:gap*gap*(3-2*gap)};
 }
 function strokes(){
  const age=l=>total-l.begun-l.length,list=[];
  const mid=l=>({from:l.from,to:l.length+(l.crossed?overlap:0),age:max(0,age(l)),phase:l.begun});
  for(const l of legs)for(const way of [l.way,...l.echo])list.push({way,...mid(l)});
  return list;
 }
 const here=()=>({way:route(leg.way.at(s),leg.k),from:-stretch,to:0,end:total});
 function unfolded(){
  return [...trace,here()].slice(1-maxStrokes).map(({way,from,to,end})=>({way,from,to,age:total-end,phase:end}));
 }
 function draw(){
  if(!canvas.width||!view.width||!chart.width)return;
  if(!plan)foresee();
  sculpture.aim(yaw,pitch);
  const past=strokes(),done=s-plan.s;
  const room=maxStrokes-2,kept=past.slice(-room);
  const ahead=[{way:plan.now,from:done,to:plan.end+overlap,age:-1,phase:leg.begun+plan.s},
   {way:plan.next,from:-overlap,to:plan.far+overlap,age:-1,phase:leg.begun+plan.s+plan.end}];
  const endless=[{way:plan.now,from:done,to:12,age:-1,phase:leg.begun+plan.s}];
  const approach=clamp(1-(plan.end-done)/.7,0,1);
  const f={here:leg.way.at(s),ghost,side:approach>0?plan.side:glow.side,crossing:approach>0?plan.side:partner[glow.side],heading,glow:max(approach,glow.power),
   car:car(),trail,ratio:canvas.width/canvas.clientWidth,strokes:[...kept,...ahead],view:[...kept,...endless],unfolded:[...unfolded(),...endless]};
  sculpture.draw(f);ride.draw(f);map.draw(f);
  const scale=max(8,...measured)*1.02;
  measured.forEach((v,i)=>{bars[i].style.transform=`scaleX(${v/scale})`;sums[i].textContent=v.toFixed(2)});
  dirty=false;
 }
 function inSight({way,from},[x,y,z]){
  for(let u=0;u>=max(from,-2*horizon);u-=.5){const {q}=way.at(u);if(z*q[2]-x*q[0]-y*q[1]<cosh(horizon))return true}
  return false;
 }
 function drive(step){
  while(step>1e-9){
   if(aim!==leg.k&&(leg.length>=shortest||leg.length===0)){
    if(stretch>0)trace.push(here());
    stretch=0;
    if(leg.length===0)legs.pop();
    begin(leg.way.at(s),aim);measured=[0,0];
   }
   const go=min(step,leg.out-s,aim!==leg.k?max(1e-6,shortest-leg.length):Infinity);
   s+=go;leg.length=s;total+=go;step-=go;stretch+=go;heading+=go*leg.k;
   edges(leg.k,look.roadHalf).forEach((e,i)=>{turns[i]+=go*e/look.wheel;measured[i]+=go*e});
   if(s>=leg.out-1e-9){
    const end=leg.way.at(s),{side}=nearestSide(end.q);
    leg.crossed=true;glow={side,power:1};
    trace=trace.filter(x=>inSight(x,end.q)).map(x=>({...x,way:route(carry(side,x.way.at(0)),x.way.k)}));
    begin(carry(side,end),leg.k,partner[side]);
   }
  }
  while(legs.length>maxStrokes||total-legs[0].begun-legs[0].length>look.fadeAfter)legs.shift();
  dirty=true;
 }
 function compare(){
  line.setAttribute('aria-pressed',String(!aim));
  verdict.textContent=aim?(aim>0?'右が長い':'左が長い'):'左右とも同じ';
 }
 function steer(value){
  value=abs(value)<7?0:clamp(round(value),-85,85);
  bend.value=value;
  const k=value?-value/100:0;if(k===aim)return;
  aim=k;plan=null;dirty=true;compare();
  bend.setAttribute('aria-valuetext',k?(k>0?'左へ ':'右へ ')+abs(value):'まっすぐ');
 }
 function playback(value){
  if(running!==value){play.innerHTML=icon(value?playing:paused);play.setAttribute('aria-label',value?'一時停止':'走らせる')}
  running=value;last=0;
 }
 function reset(){
  ({yaw,pitch}=first);legs=[];trace=[];stretch=0;heading=PI/2;total=0;turns=[0,0];measured=[0,0];aim=0;ghost=0;bend.value=0;
  const {distance:d,heading:a}=first;
  begin({q:[-sinh(d)*sin(a),sinh(d)*cos(a),cosh(d)],T:[cos(a),sin(a),0],L:[-cosh(d)*sin(a),cosh(d)*cos(a),sinh(d)]},0);
  // Open mid-drive, with a few tracks already down.
  drive(first.driven);measured=[0,0];turns=[0,0];glow={side:0,power:0};
  compare();playback(!reduced);
 }
 function tick(now){
  // On a device that cannot keep up, draw fewer pixels rather than fewer frames.
  if(dirty&&last){
   slow=now-last>45?slow+1:max(0,slow-1);
   if(slow>24&&sharp>.5){sharp*=.75;slow=0;resize()}
  }
  const dt=min(60,now-(last||now))/1000;last=now;
  const goal=aim?.75:0;
  if(ghost!==goal){ghost=reduced||abs(goal-ghost)<.02?goal:ghost+(goal-ghost)*min(1,dt*9);dirty=true}
  if(running&&!document.hidden){
   glow.power=max(0,glow.power-dt*1.1);
   drive(pace*dt);
  }
  if(dirty)draw();
  raf=requestAnimationFrame(tick);
 }
 function resize(){
  const ratio=min(2,devicePixelRatio||1)*sharp;
  for(const el of [canvas,view,chart]){
   const w=round(el.clientWidth*ratio),h=round(el.clientHeight*ratio);
   if(el.width!==w||el.height!==h){el.width=w;el.height=h}
  }
  draw();
 }
 function draggable(el,kind,down,move){
  let from;
  el.addEventListener('pointerdown',e=>{
   if(drag||e.button)return;
   drag=kind;from=down(e);el.setPointerCapture(e.pointerId);
  });
  el.addEventListener('pointermove',e=>{if(drag===kind&&el.hasPointerCapture(e.pointerId)){move(e,from);dirty=true}});
  el.addEventListener('lostpointercapture',()=>{if(drag===kind)drag=null});
 }
 draggable(canvas,'turn',e=>({x:e.clientX,y:e.clientY,yaw,pitch}),(e,a)=>{
  yaw=a.yaw+5*(e.clientX-a.x)/canvas.clientWidth;
  pitch=clamp(a.pitch+4*(e.clientY-a.y)/canvas.clientHeight,-1.57,1.57);
 });
 // On the ride, pulling sideways bends the road that way.
 draggable(view,'steer',e=>({x:e.clientX,value:+bend.value}),(e,a)=>steer(a.value+150*(e.clientX-a.x)/view.clientWidth));
 bend.oninput=()=>steer(+bend.value);
 line.onclick=()=>steer(0);
 play.onclick=()=>playback(!running);
 $('[data-reset]').onclick=reset;
 canvas.onkeydown=e=>{
  const x=(e.key==='ArrowRight')-(e.key==='ArrowLeft'),y=(e.key==='ArrowDown')-(e.key==='ArrowUp');
  if(!x&&!y)return;
  e.preventDefault();yaw+=.1*x;pitch=clamp(pitch+.1*y,-1.57,1.57);dirty=true;
 };
 reset();
 const observer=new ResizeObserver(resize);observer.observe(canvas);observer.observe(view);observer.observe(chart);
 resize();raf=requestAnimationFrame(tick);root.dataset.ready='true';
 return {destroy(){observer.disconnect();cancelAnimationFrame(raf);sculpture.destroy();ride.destroy();map.destroy();root.replaceChildren()}};
}
