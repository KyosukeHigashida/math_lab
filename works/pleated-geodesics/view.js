import {surface,route,exit,edges,nearestSide,carry,tidy,rim,partner} from './model.js';
import {dashboard} from './media/dashboard.js';
import {outside,inside,disc,look,maxStrokes} from './media/scene.js';

const {PI,min,max,abs,round,hypot,atan2,cos,sin,cosh,sinh,acosh}=Math;
const clamp=(x,a,b)=>max(a,min(b,x));
const first={yaw:-.20,pitch:.93,distance:1.05,heading:.31,driven:15};
const top=1.8,cruise=.4;  // top speed in length units per second; how far the pedal is down at the start
const metres=10;          // the dashboard reads one length unit as ten metres
const tightest=.85;       // geodesic curvature at full lock
const shortest=.14;  // the road keeps one curvature at least this long
const horizon=8;     // farther from the car than this, the disc shows nothing of a track
const overlap=.3;    // how far a road is painted past a side it crosses

// Without WebGL 2 nothing can be driven; one moment of the drive is shown instead.
function photograph(root){
 root.innerHTML=`<figure class="p-still"><img src="${new URL('./preview.png',import.meta.url)}" width="640" height="400" alt="ひだの寄った立体の上を、朱色の道が山と谷を越えて走り、小さな車が縁に着いたところ">
 <figcaption>お使いの環境では、立体を動かして見せることができません。これは、車が走っている途中の一場面です。</figcaption></figure>`;
 root.dataset.ready='true';
 return {destroy(){root.replaceChildren()}};
}
export async function mount(root){
 root.innerHTML=`<div class="pleat">
 <figure class="p-out"><figcaption>外から見ると<small>つかむと回る</small></figcaption>
  <div class="p-shell"><canvas tabindex="0" role="img" aria-label="ひだの面と、その上を走る車の跡。ドラッグか矢印キーで回す"></canvas>
   <button type="button" data-reset aria-label="跡を消して初めに戻す"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9.5A7 7 0 1 1 5 13M5.5 4.5v5h5"/></svg></button></div></figure>
 <figure class="p-in"><figcaption>走る本人から見ると</figcaption>
  <canvas aria-hidden="true"></canvas></figure>
 <figure class="p-disc"><figcaption>ポアンカレ円盤で見ると</figcaption>
  <canvas role="img" aria-label="同じ五十四角形を敷き詰めた円盤。中央の車の道が、辺を越えて一本に続く"></canvas></figure>
 <div class="p-dash" data-work-surface="運転席の計器盤。針と目盛りを読むための盤面"></div></div>`;
 const $=q=>root.querySelector(q);
 const canvas=$('.p-shell canvas'),view=$('.p-in canvas'),chart=$('.p-disc canvas'),dash=dashboard($('.p-dash'),{turned:wheel,pressed:depth=>{gas=depth},chosen:key=>{topic=key;$('.pleat').toggleAttribute('data-topic',!!key);if(key)$('.pleat').dataset.topic=key;dirty=true}});
 const sample=surface();
 let sculpture,ride,map;
 try{sculpture=outside(canvas,sample);ride=inside(view);map=disc(chart)}catch(error){console.warn(error);return photograph(root)}
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 // A leg is a stretch of road inside the 54-gon with one curvature. The car is at
 // arc length s of the last leg; aim is the curvature the steering wheel asks for.
 // The disc shows the road unfolded: trace holds its finished stretches, cut only
 // where the steering changed, in the coordinates of the 54-gon the car is in now.
 let trace,stretch,heading;
 let legs,leg,s,aim,total,turns,trip,gas,speed,plan,trail,glow;
 let topic,crossed,yaw,pitch,last=0,raf,drag,dirty=true,ghost=0,sharp=1,slow=0,drew=false,light=false;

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
  // While the screen speaks of the rims, the next pair stays lit.
  const approach=topic==='rims'?1:clamp(1-(plan.end-done)/.7,0,1);
  const f={here:leg.way.at(s),ghost,side:approach>0?plan.side:glow.side,crossing:approach>0?plan.side:partner[glow.side],heading,glow:max(approach,glow.power),
   car:car(),trail,ratio:canvas.width/canvas.clientWidth,strokes:[...kept,...ahead],view:[...kept,...endless],unfolded:[...unfolded(),...endless]};
  sculpture.draw(f);ride.draw(f);map.draw(f);
  dash.show({speeds:edges(leg.k,look.roadHalf).map(e=>speed*e*metres*3.6),trip:trip.map(v=>v*metres),bent:leg.k!==0,toRim:(plan.end-done)*metres,crossed});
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
    
    // The trip meters start again whenever the car leaves or rejoins the straight.
    if(Math.sign(aim)!==Math.sign(leg.k))trip=[0,0];
    begin(leg.way.at(s),aim);
   }
   const go=min(step,leg.out-s,aim!==leg.k?max(1e-6,shortest-leg.length):Infinity);
   s+=go;leg.length=s;total+=go;step-=go;stretch+=go;heading+=go*leg.k;
   edges(leg.k,look.roadHalf).forEach((e,i)=>{turns[i]+=go*e/look.wheel;trip[i]+=go*e});
   if(s>=leg.out-1e-9){
    const end=leg.way.at(s),{side}=nearestSide(end.q);
    leg.crossed=true;crossed++;glow={side,power:1};
    trace=trace.filter(x=>inSight(x,end.q)).map(x=>({...x,way:route(carry(side,x.way.at(0)),x.way.k)}));
    begin(carry(side,end),leg.k,partner[side]);
   }
  }
  while(legs.length>maxStrokes||total-legs[0].begun-legs[0].length>look.fadeAfter)legs.shift();
  dirty=true;
 }
 // The wheel turns smoothly; the road follows in steps of curvature, so that one
 // sweep of the hand leaves a few stretches of road and not a hundred.
 function wheel(x){
  const k=-tightest*Math.sign(x)*abs(x)**1.3;
  if(k===0?aim===0:aim!==0&&abs(k-aim)<.07)return;
  aim=k||0;plan=null;dirty=true;
 }
 function reset(){
  ({yaw,pitch}=first);legs=[];trace=[];crossed=0;stretch=0;heading=PI/2;total=0;turns=[0,0];trip=[0,0];aim=0;ghost=0;
  const {distance:d,heading:a}=first;
  begin({q:[-sinh(d)*sin(a),sinh(d)*cos(a),cosh(d)],T:[cos(a),sin(a),0],L:[-cosh(d)*sin(a),cosh(d)*cos(a),sinh(d)]},0);
  // Open mid-drive, with a few tracks already down.
  drive(first.driven);trip=[0,0];crossed=0;turns=[0,0];glow={side:0,power:0};
  gas=reduced?0:cruise;speed=gas*top;dash.set(gas);dirty=true;
 }
 function tick(now){
  // On a device that cannot keep up, draw a rougher picture rather than fewer frames;
  // the slower it is, the sooner.
  if(drew&&last){
   slow=now-last>45?slow+min(5,(now-last)/45):max(0,slow-1);
   if(slow>24&&!light){lighten();slow=0}
   else if(slow>24&&sharp*min(2,devicePixelRatio||1)>(now-last>100?.35:.8)){sharp*=.75;slow=0;resize()}
  }
  const dt=min(100,now-(last||now))/1000;last=now;
  const goal=aim?.75:0;
  if(ghost!==goal){ghost=reduced||abs(goal-ghost)<.02?goal:ghost+(goal-ghost)*min(1,dt*9);dirty=true}
  dash.tick(dt);
  const wanted=gas*top;
  if(speed!==wanted){speed=abs(wanted-speed)<.015?wanted:speed+(wanted-speed)*(1-Math.exp(-dt*4));dirty=true}
  if(glow.power){glow.power=max(0,glow.power-dt*1.1);dirty=true}
  if(speed)drive(speed*dt);
  drew=dirty;if(dirty)draw();
  raf=requestAnimationFrame(tick);
 }
 function lighten(){light=true;sculpture.roughen();dirty=true}
 function resize(){
  const ratio=min(2,devicePixelRatio||1)*sharp;
  for(const el of [canvas,view,chart]){
   const w=round(el.clientWidth*ratio),h=round(el.clientHeight*ratio);
   if(el.width!==w||el.height!==h){el.width=w;el.height=h}
  }
  draw();
 }
 function draggable(el,kind,down,move,up=()=>{}){
  let from;
  el.addEventListener('pointerdown',e=>{
   if(drag||e.button)return;
   drag=kind;from=down(e);el.setPointerCapture(e.pointerId);
  });
  el.addEventListener('pointermove',e=>{if(drag===kind&&el.hasPointerCapture(e.pointerId)){move(e,from);dirty=true}});
  el.addEventListener('lostpointercapture',()=>{if(drag===kind){drag=null;up()}});
 }
 draggable(canvas,'turn',e=>({x:e.clientX,y:e.clientY,yaw,pitch}),(e,a)=>{
  yaw=a.yaw+5*(e.clientX-a.x)/canvas.clientWidth;
  pitch=clamp(a.pitch+4*(e.clientY-a.y)/canvas.clientHeight,-1.57,1.57);
 });
 // On the ride, pulling sideways turns the steering wheel.
 draggable(view,'steer',e=>{dash.hold(0);return {x:e.clientX}},(e,a)=>dash.hold(clamp(2.2*(e.clientX-a.x)/view.clientWidth,-1,1)),()=>dash.release());
 $('[data-reset]').onclick=reset;
 canvas.onkeydown=e=>{
  const x=(e.key==='ArrowRight')-(e.key==='ArrowLeft'),y=(e.key==='ArrowDown')-(e.key==='ArrowUp');
  if(!x&&!y)return;
  e.preventDefault();yaw+=.1*x;pitch=clamp(pitch+.1*y,-1.57,1.57);dirty=true;
 };
 // Text marked elsewhere on the page is let go as soon as the work is touched.
 $('.pleat').addEventListener('pointerdown',()=>getSelection()?.removeAllRanges());
 chart.onclick=()=>dash.choose('tile');
 reset();
 const observer=new ResizeObserver(resize);observer.observe(canvas);observer.observe(view);observer.observe(chart);
 resize();
 // Time a picture now that the shaders are ready. If it is slow, first take a rougher
 // mesh, which hardly shows, and only then fewer pixels.
 const cost=()=>{const began=performance.now();draw();for(const x of [sculpture,ride,map])x.finish();return performance.now()-began};
 cost();
 if(cost()>40){
  lighten();cost();
  const still=cost();if(still>40){sharp=clamp(Math.sqrt(40/still),min(1,.35/min(2,devicePixelRatio||1)),1);resize()}
 }
 root.dataset.ready='true';
 // While the reader is down in the commentary the car waits, and drives on from there.
 const watcher=new IntersectionObserver(seen=>{
  cancelAnimationFrame(raf);last=0;if(seen.at(-1).isIntersecting)raf=requestAnimationFrame(tick);
 });
 watcher.observe($('.pleat'));
 return {destroy(){observer.disconnect();watcher.disconnect();cancelAnimationFrame(raf);sculpture.destroy();ride.destroy();map.destroy();root.replaceChildren()}};
}
