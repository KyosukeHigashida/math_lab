// The driver's seat: a steering wheel, the car's two wheels seen from above with the
// tracks they leave, and an accelerator. Let go of the steering wheel and it comes
// back to straight; the accelerator stays where the foot left it.
const {PI,abs,min,max,sin,cos,atan2,exp,tanh}=Math;
const clamp=(x,a=0,b=1)=>max(a,min(b,x));
const lock=120;             // degrees the steering wheel turns either way
const deep=84;              // travel of the pedal in its drawing
const f=x=>x.toFixed(2);
const spot=(a,r)=>[100+r*sin(a*PI/180),100-r*cos(a*PI/180)];
const scale=40,lens=100;    // drawn length of one unit of road, and of one unit of difference between the wheels
const front=46,tail=25;     // where the leading wheel stands; from its centre to its back
const lanes=[66,134];
const list=(n,g)=>Array.from({length:n},(_,i)=>g(i)).join('');
const sweep=(r,a,b)=>abs(a-b)<.4?'':`M${spot(a,r).map(f)}A${r} ${r} 0 ${abs(b-a)>180?1:0} ${b>a?1:0} ${spot(b,r).map(f)}`;

export function dashboard(root,{turned,pressed}){
 root.innerHTML=`
 <svg class="d-wheel" role="slider" tabindex="0" aria-label="ハンドル" aria-valuemin="-100" aria-valuemax="100" viewBox="0 0 200 200">
  <g class="d-ticks">${list(9,i=>`<path d="M100 2v7" transform="rotate(${i*30-120} 100 100)"/>`)}</g><path class="d-turn"/>
  <g class="d-rim"><circle cx="100" cy="100" r="96" fill="transparent"/><path class="d-spokes" d="M80 97 34 90q-3 10 0 21l46-1ZM120 97l46-7q3 10 0 21l-46-1ZM91 118l-7 46q16 4 32 0l-7-46Z"/>
   <circle class="d-ring" cx="100" cy="100" r="75"/><circle class="d-shine" cx="100" cy="100" r="80"/><path class="d-top" d="M94 16h12v18H94z"/>
   <circle class="d-hub" cx="100" cy="100" r="25"/><path class="d-axle" d="M90 92v16M110 92v16M90 100h20"/></g></svg>
 <div class="d-dial"><svg role="img" viewBox="0 0 200 150">
  <defs><clipPath id="d-window"><circle cx="100" cy="100" r="92"/></clipPath></defs>
  <circle class="d-face" cx="100" cy="100" r="96"/>
  <g clip-path="url(#d-window)"><path class="d-level"/>${list(2,i=>`<g><path class="d-track"/><path class="d-print"/><path class="d-extra"/><g class="d-tyre"><rect x="${lanes[i]-14}" y="-25" width="28" height="50" rx="8"/><path d="M${lanes[i]} 23V-23"/></g></g>`)}</g>
  <text x="34" y="138">左</text><text x="166" y="138">右</text></svg><p></p></div>
 <div class="d-gas"><svg role="slider" tabindex="0" aria-orientation="vertical" aria-label="アクセル" aria-valuemin="0" aria-valuemax="100" viewBox="0 0 84 160">
  <rect class="d-slot" x="6" y="2" width="72" height="156" rx="13"/><path class="d-depth"/><path class="d-arm"/><rect class="d-plate" x="16" width="54" rx="8"/><path class="d-ribs"/></svg><span>アクセル</span></div>`;
 const $=q=>root.querySelector(q);
 const wheel=$('.d-wheel'),rim=$('.d-rim'),turn=$('.d-turn'),pedal=$('.d-gas svg');
 const dial=$('.d-dial svg'),verdict=$('.d-dial p'),level=$('.d-level');
 const sides=[...root.querySelectorAll('.d-dial g>g:has(>.d-track)')].map(g=>['.d-track','.d-print','.d-extra','.d-tyre','.d-tyre path'].map(q=>g.querySelector(q)));
 let x=0,shown=null,grab=null,held=false,key=0,push=0,gas=0,foot=null;
 let ahead=0,lead=0,rolled=[0,0],drawn='',said;
 function place(){
  if(x===shown)return;
  shown=x;const a=x*lock;
  rim.setAttribute('transform',`rotate(${f(a)} 100 100)`);turn.setAttribute('d',sweep(92,0,a));
  wheel.setAttribute('aria-valuenow',Math.round(x*100));
  wheel.setAttribute('aria-valuetext',x?`${x<0?'左':'右'}へ ${Math.round(abs(a))} 度`:'まっすぐ');
  turned(x);
 }
 function step(value){
  gas=value<.03?0:clamp(value);pressed(gas);
  const y=120-deep*gas,h=58-14*gas;
  $('.d-arm').setAttribute('d',`M38 ${f(y)}h10V156H38z`);
  const plate=$('.d-plate');plate.setAttribute('y',f(y-h/2));plate.setAttribute('height',f(h));
  $('.d-ribs').setAttribute('d',list(3,i=>`M27 ${f(y+h*.27*(i-1))}h32`));
  $('.d-depth').setAttribute('d',gas?`M11 146V${f(146-130*gas)}`:'');
  pedal.setAttribute('aria-valuenow',Math.round(gas*100));pedal.setAttribute('aria-valuetext',gas?`深さ ${Math.round(gas*100)} パーセント`:'止まる');
 }
 // The wheel that has run farther stands ahead; the extra length of its track is gold.
 function race(dt){
  lead+=(ahead-lead)*(1-exp(-dt*9));if(abs(ahead-lead)<.002)lead=ahead;
  const now=[lead,...rolled].join();if(now===drawn)return;
  drawn=now;
  // A long turn is squeezed so that both wheels stay in the window.
  const gap=66*tanh(abs(lead)*lens/66),heads=[lead<0?front:front+gap,lead>0?front:front+gap];
  if(lead===0)heads[0]=heads[1]=front;
  sides.forEach(([track,print,extra,tyre,lugs],i)=>{
   const x=lanes[i],y=heads[i],d=`M${x} ${f(y)}V160`;
   track.setAttribute('d',d);print.setAttribute('d',d);print.setAttribute('stroke-dashoffset',f(-rolled[i]*scale%16));
   extra.setAttribute('d',y<heads[1-i]-.5?`M${x} ${f(y+tail)}V${f(heads[1-i]+tail)}`:'');
   tyre.setAttribute('transform',`translate(0 ${f(y)})`);lugs.setAttribute('stroke-dashoffset',f(-rolled[i]*scale%12));
  });
  level.setAttribute('d',`M${lanes[0]} ${f(heads[0])}L${lanes[1]} ${f(heads[1])}`);
  level.classList.toggle('d-even',gap<.5);
 }
 // Turning the wheel by hand. What is turned beyond the stop is not stored up.
 const bearing=e=>{const b=wheel.getBoundingClientRect();return atan2(e.clientX-b.left-b.width/2,b.top+b.height/2-e.clientY)*180/PI};
 wheel.onpointerdown=e=>{if(grab||e.button)return;wheel.setPointerCapture(e.pointerId);grab={id:e.pointerId,from:bearing(e),angle:x*lock}};
 wheel.onpointermove=e=>{
  if(grab?.id!==e.pointerId)return;
  const now=bearing(e);grab.angle=clamp(grab.angle+(now-grab.from+540)%360-180,-lock,lock);grab.from=now;
  x=abs(grab.angle)<4?0:grab.angle/lock;place();
 };
 wheel.onlostpointercapture=e=>{if(grab?.id===e.pointerId)grab=null};
 // The pedal goes down as it is pushed up the slot. A tap on it goes a little deeper;
 // a tap elsewhere in the slot sends it there.
 const depth=e=>{const b=pedal.getBoundingClientRect();return clamp((120-(e.clientY-b.top)*160/b.height)/deep)};
 pedal.onpointerdown=e=>{
  if(foot||e.button)return;
  pedal.setPointerCapture(e.pointerId);
  const d=depth(e),on=abs(d-gas)<.34;foot={id:e.pointerId,y:e.clientY,offset:on?gas-d:0,on,moved:false};
  if(!on)step(d);
 };
 pedal.onpointermove=e=>{
  if(foot?.id!==e.pointerId)return;
  foot.moved||=abs(e.clientY-foot.y)>4;if(foot.moved)step(depth(e)+foot.offset);
 };
 pedal.onpointerup=e=>{if(foot?.id===e.pointerId&&foot.on&&!foot.moved)step(gas+.15)};
 pedal.onlostpointercapture=e=>{if(foot?.id===e.pointerId)foot=null};
 root.onkeydown=e=>{
  const side=(e.key==='ArrowRight')-(e.key==='ArrowLeft'),up=(e.key==='ArrowUp')-(e.key==='ArrowDown');
  if(!side&&!up||e.ctrlKey||e.metaKey||e.altKey)return;
  e.preventDefault();if(side)key=side;else push=up;
 };
 root.onkeyup=e=>{if(/^Arrow(Left|Right)$/.test(e.key))key=0;if(/^Arrow(Up|Down)$/.test(e.key))push=0};
 root.onfocusout=()=>{key=push=0};
 root.oncontextmenu=e=>e.preventDefault();
 return {
  set:step,
  hold(value){held=true;x=abs(value)<.04?0:value;place()},
  release(){held=false},
  tick(dt){
   if(push)step(gas+push*dt*.8);
   if(key&&!grab)x=clamp(x+key*dt*1.6,-1,1);
   else if(!grab&&!held&&x){x*=exp(-dt*7);if(abs(x)<.02)x=0}
   place();race(dt);
  },
  // trip: how far each wheel has run since the car left or rejoined the straight.
  show({trip:[l,r],run}){
   ahead=abs(r-l)<1e-6?0:r-l;rolled=run;
   const words=ahead?`${ahead>0?'右':'左'}の車輪が長く走った`:'左右とも同じ長さ';
   if(words!==said){said=words;verdict.textContent=words;dial.setAttribute('aria-label',words)}
  },
 };
}
