// The driver's seat: a steering wheel, a speedometer with a needle for each of the
// two wheels, a trip meter for each below it, and an accelerator. Let go of the
// steering wheel and it comes back to straight; the accelerator stays where the foot left it.
// A screen folded away under them explains one part of the work at a time, with its
// present value. While it is open the part it speaks of is lit in gold, and touching a
// part brings up its explanation.
const {PI,abs,min,max,sin,cos,atan2,exp,floor}=Math;
const clamp=(x,a=0,b=1)=>max(a,min(b,x));
const lock=120;             // degrees the steering wheel turns either way
const deep=84;              // travel of the pedal in its drawing
const f=x=>x.toFixed(2);
const spot=(a,r)=>[100+r*sin(a*PI/180),100-r*cos(a*PI/180)];
const face=v=>-100+200*clamp(v/80);  // kilometres per hour to degrees
const list=(n,g)=>Array.from({length:n},(_,i)=>g(i)).join('');
const sweep=(r,a,b)=>abs(a-b)<.4?'':`M${spot(a,r).map(f)}A${r} ${r} 0 ${abs(b-a)>180?1:0} ${b>a?1:0} ${spot(b,r).map(f)}`;
const needle=(a,w)=>`M${[spot(a-90,w),spot(a,72),spot(a+90,w),spot(a+180,14)].map(p=>p.map(f)).join('L')}Z`;
const drum=`<i><b>${[0,1,2,3,4,5,6,7,8,9,0].join('<br>')}</b></i>`;
const meter=(name,side)=>`<span class="${side}">${name}<span class="d-drums">${drum.repeat(4)}</span></span>`;

const L='<b class="d-left">左</b>',R='<b class="d-right">右</b>';
// name, icon, explanation, and what is so right now
const topics={
 needle:['針','M4 17a8 8 0 0 1 16 0M12 17 9 8M12 17l4-7',
  '左右の車輪の速さです。曲がると外側の車輪が速くなり、針が二本に開きます。まっすぐなら、金色の一本に重なります。',
  ({speeds:[l,r],bent})=>!l?'止まっている':bent?`${L} ${l.toFixed(0)} km/h、${R} ${r.toFixed(0)} km/h`:`左右とも ${l.toFixed(0)} km/h`],
 trip:['数字','M3 7h18v10H3zM9 7v10M15 7v10',
  '左右の車輪が走った距離です。まっすぐなら同じだけ増え、曲がると外側が長くなります。曲がり始めと、まっすぐに戻ったときに、0 から数え直します。',
  ({trip:[l,r],bent})=>bent?`${r>l?R:L}の車輪が ${abs(r-l).toFixed(1)} m 長い`:`左右とも ${floor(l)} m`],
 dashes:['破線','M12 20v-3M12 14v-3M12 8V5',
  'ここからまっすぐ進んだ場合の道です。ハンドルを切ると現れ、車がどれだけそれていくかがわかります。',
  ({trip:[l,r],bent})=>bent?`${r>l?'左':'右'}へそれている`:'まっすぐなので、破線はない'],
 rims:['光る縁','M5 5q5 7 0 14M19 5q-5 7 0 14',
  '光る二つの縁は、同じ場所です。車が片方に着くと、もう片方から出てきます。丸い地図では、車が越える一本の線になります。',
  ({toRim})=>`次の縁まで ${toRim.toFixed(0)} m`],
 tile:['円盤','M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18M8 7l8 1 1 7-6 3-5-5z',
  'この世界を上から見た、丸い地図です。色の濃いところが、外に見えているひだ一枚。縁を越えると隣が濃くなり、道はそのまま続きます。',
  ({crossed})=>`これまでに越えた縁は ${crossed} 本`],
};

export function dashboard(root,{turned,pressed,chosen}){
 root.innerHTML=`
 <svg class="d-wheel" role="slider" tabindex="0" aria-label="ハンドル" aria-valuemin="-100" aria-valuemax="100" viewBox="0 0 200 200">
  <g class="d-ticks">${list(9,i=>`<path d="M100 2v7" transform="rotate(${i*30-120} 100 100)"/>`)}</g><path class="d-turn"/>
  <g class="d-rim"><circle cx="100" cy="100" r="96" fill="transparent"/><path class="d-spokes" d="M80 97 34 90q-3 10 0 21l46-1ZM120 97l46-7q3 10 0 21l-46-1ZM91 118l-7 46q16 4 32 0l-7-46Z"/>
   <circle class="d-ring" cx="100" cy="100" r="75"/><circle class="d-shine" cx="100" cy="100" r="80"/><path class="d-top" d="M94 16h12v18H94z"/>
   <circle class="d-hub" cx="100" cy="100" r="25"/><path class="d-axle" d="M90 92v16M110 92v16M90 100h20"/></g></svg>
 <div class="d-dial"><svg role="img" aria-label="左右の車輪の速さを示す二本の針" viewBox="0 0 200 122">
  <circle class="d-face" cx="100" cy="100" r="96"/><g class="d-ticks">${list(9,i=>`<path d="M100 11v${i%2?6:11}" transform="rotate(${face(i*10)} 100 100)"/>`)}</g>
  ${[0,20,40,60,80].map(v=>{const [x,y]=spot(face(v),61);return `<text x="${f(x)}" y="${f(y+5)}">${v}</text>`}).join('')}<text class="d-unit" x="100" y="119">km/h</text>
  <path class="d-gap"/><path class="d-needle d-left"/><path class="d-needle d-right"/><path class="d-needle d-both"/><circle class="d-pin" cx="100" cy="100" r="7"/></svg>
  <p class="d-trip">${meter('左','d-left')}${meter('右','d-right')}m</p></div>
 <div class="d-gas"><svg role="slider" tabindex="0" aria-orientation="vertical" aria-label="アクセル" aria-valuemin="0" aria-valuemax="100" viewBox="0 0 84 160">
  <rect class="d-slot" x="6" y="2" width="72" height="156" rx="13"/><path class="d-depth"/><path class="d-arm"/><rect class="d-plate" x="16" width="54" rx="8"/><path class="d-ribs"/></svg><span>アクセル</span></div>
 <button type="button" class="d-more" aria-expanded="false">くわしく<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11"/><path d="m7.5 10 4.5 4.5 4.5-4.5"/></svg></button>
 <div class="d-guide" hidden data-work-surface="説明を映す画面。計器盤の一部" role="group" aria-label="説明"><div>${Object.entries(topics).map(([key,[name,icon]])=>`<button type="button" data-topic="${key}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icon}"/></svg>${name}</button>`).join('')}</div>
  <p class="d-what"></p><p class="d-now"><span>いま</span><span></span></p></div>`;
 const $=q=>root.querySelector(q);
 const wheel=$('.d-wheel'),rim=$('.d-rim'),turn=$('.d-turn'),pedal=$('.d-gas svg');
 const [left,right]=['.d-needle.d-left','.d-needle.d-right'].map($),both=$('.d-both'),gap=$('.d-gap'),what=$('.d-what'),now=$('.d-now span:last-child');
 const drums=[...root.querySelectorAll('.d-drums')].map(d=>[...d.querySelectorAll('b')].reverse());
 let x=0,shown=null,grab=null,held=false,key=0,push=0,gas=0,foot=null,topic='trip',open=false,state,said;
 function place(){
  if(x===shown)return;
  shown=x;const a=x*lock;
  rim.setAttribute('transform',`rotate(${f(a)} 100 100)`);turn.setAttribute('d',sweep(92,0,a));
  wheel.setAttribute('aria-valuenow',Math.round(x*100));
  wheel.setAttribute('aria-valuetext',x?`${x<0?'左':'右'}へ ${Math.round(abs(a))} 度`:'まっすぐ');
  turned(x);
 }
 function report(){
  const words=state&&open?topics[topic][3](state):'';if(words!==said)now.innerHTML=said=words;
 }
 function choose(key){
  if(!open)return;
  topic=key;what.textContent=topics[key][2];report();chosen(key);
  for(const b of root.querySelectorAll('[data-topic]'))b.setAttribute('aria-pressed',String(b.dataset.topic===key));
 }
 for(const b of root.querySelectorAll('[data-topic]'))b.onclick=()=>choose(b.dataset.topic);
 $('.d-more').onclick=()=>{
  open=!open;$('.d-guide').hidden=!open;$('.d-more').setAttribute('aria-expanded',String(open));
  if(open)choose(topic);else chosen(null);
 };
 $('.d-dial svg').onclick=()=>choose('needle');$('.d-trip').onclick=()=>choose('trip');
 function step(value){
  gas=value<.03?0:clamp(value);pressed(gas);
  const y=120-deep*gas,h=58-14*gas;
  $('.d-arm').setAttribute('d',`M38 ${f(y)}h10V156H38z`);
  const plate=$('.d-plate');plate.setAttribute('y',f(y-h/2));plate.setAttribute('height',f(h));
  $('.d-ribs').setAttribute('d',list(3,i=>`M27 ${f(y+h*.27*(i-1))}h32`));
  $('.d-depth').setAttribute('d',gas?`M11 146V${f(146-130*gas)}`:'');
  pedal.setAttribute('aria-valuenow',Math.round(gas*100));pedal.setAttribute('aria-valuetext',gas?`深さ ${Math.round(gas*100)} パーセント`:'止まる');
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
  set:step,choose,
  hold(value){held=true;x=abs(value)<.04?0:value;place()},
  release(){held=false},
  tick(dt){
   if(push)step(gas+push*dt*.8);
   if(key&&!grab)x=clamp(x+key*dt*1.6,-1,1);
   else if(!grab&&!held&&x){x*=exp(-dt*7);if(abs(x)<.02)x=0}
   place();
  },
  // speeds in km/h; trip in metres, since the car last left or rejoined the straight.
  show(next){
   state=next;report();
   const {speeds:[l,r],trip,bent}=state;
   const a=face(l),b=face(r),same=!bent||!l;
   left.setAttribute('d',same?'':needle(a,4));right.setAttribute('d',same?'':needle(b,4));both.setAttribute('d',same?needle(a,4.6):'');
   const arc=same?'':sweep(56,a,b);gap.setAttribute('d',arc&&arc+'L100 100Z');
   drums.forEach((cells,i)=>{
    // A drum turns with the one below it only while that one passes from 9 to 0.
    let rest=floor(trip[i]/10),roll=trip[i]%10,carry=max(0,roll-9);
    for(const cell of cells){
     cell.style.transform=`translateY(${f(-roll*100/11)}%)`;
     const digit=rest%10;rest=floor(rest/10);roll=digit+carry;carry=digit===9?carry:0;
    }
   });
  },
 };
}
