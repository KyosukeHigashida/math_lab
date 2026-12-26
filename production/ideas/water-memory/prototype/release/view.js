'use strict';
const $=id=>document.getElementById(id), gold='#ffca74',blue='#91e3dc',white='#fcf0ce';
const attr=(el,key,v)=>{if(el.getAttribute(key)!==String(v))el.setAttribute(key,v)};
const write=(el,v)=>{if(el.textContent!==v)el.textContent=v};
let s=circuit(),owner=null,automatic=0,paused=false,frame=0,at=performance.now(),remainder=0;
const waterHistory=new Uint8Array(600),foam=new Uint8Array(13);
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const paths=[
 ['main','M83 219H148',15],['run','M212 219H300',15],
 ['exit','M300 219V286',12],['back','M300 219V58Q300 40 282 40H198Q180 40 180 58V84',10],
 ['prime','M88 84H180',10],['pilot','M180 84V125',10]
];
const pipe=(id,d,w,c)=>'<path id="'+id+'" d="'+d+'" stroke-width="'+w+'" stroke="'+c+'"/>';
$('pipes').innerHTML=[...['#0c1d1e','#718078','#0a1d20'].map((c,i)=>paths.map(([key,d,w])=>pipe(key+i,d,w+6-i*3,c)).join('')),
 ...paths.map(([key,d,w])=>pipe(key,d,w-2,key==='back'?gold:blue))].join('');
const channels=paths.slice(1).map(([key,d,w])=>{
 const el=$(key),len=el.getTotalLength(),n=s[key].a.length;
 const markers=[];
 for(let i=0;i<Math.ceil(len/46);i++){
  const arrow=document.createElementNS(el.namespaceURI,'path');
  arrow.setAttribute('d','M-3 -2.5L0 0 -3 2.5');arrow.setAttribute('stroke','#163839');arrow.setAttribute('stroke-width',1.8);
  $('pipes').appendChild(arrow);markers.push(arrow);
 }
 const transforms=Array.from({length:Math.ceil(len)},(_,j)=>{
  const p=el.getPointAtLength(j),q=el.getPointAtLength(j+1);
  return 'translate('+p.x+','+p.y+') rotate('+Math.atan2(q.y-p.y,q.x-p.x)*180/Math.PI+')';
 });
 el.setAttribute('stroke-linecap','butt');
 return {el,key,len,n,markers,transforms};
});
$('drops').innerHTML=Array.from(foam,(_,i)=>'<rect x="296" y="'+(288+i*2.7)+'" width="8" height="2.8" fill="'+blue+'"/>').join('');
const canvas=$('plot'),ctx=canvas.getContext('2d');
canvas.width=1200;canvas.height=92;
let lastInput=0,caption='',pending='',since=0,periodic=false;
function tick(){
 s.step();
 if(automatic&&s.age>=automatic)s.lift();
 // Confirm three whole repeating windows, independent of the chosen trigger.
 if(!s.held&&s.t>=600&&s.t>=lastInput+453&&s.t%10===0){
  periodic=true;
  let total=0;
  for(let i=0;i<453;i++){
   const v=waterHistory[(s.t+599-i)%600];
   if(i>=151&&v!==waterHistory[(s.t+750-i)%600]){periodic=false;break}
   total+=v;
  }
  periodic=periodic&&total===414;
 }
 waterHistory[s.t%600]=s.q;foam.copyWithin(1,0,12);foam[0]=s.drop;
}
function drawLine({el,key,len,n,markers,transforms}){
 const p=s[key],value=i=>p.a[(p.i+n-1-i)%n];
 attr(el,'visibility',p.count?'visible':'hidden');
 if(p.count&&p.count<n){
  let on=true,start=0;const dash=[];
  for(let j=0;j<n;j++)if(!!value(j)!==on){dash.push((j-start)*len/n);start=j;on=!on}
  dash.push((n-start)*len/n);if(on)dash.push(len);
  attr(el,'stroke-dasharray',dash.join(' '));
 }else attr(el,'stroke-dasharray','none');
 if(key==='pilot')attr(el,'stroke',value(n-1)===3?white:value(n-1)===2?gold:blue);
 markers.forEach((el,i)=>{
  const k=(i+(reduced.matches?.5:((s.t*markers.length/n)%1)))/markers.length;
  const wet=value(Math.floor(k*n));
  attr(el,'visibility',wet?'visible':'hidden');
  if(wet)attr(el,'transform',transforms[Math.floor(k*len)]);
 });
}
function draw(){
 const p=s.pressure,dy=25*p/30,c=s.source===3?white:s.source===2?gold:blue;
 $('rig').classList.toggle('held',s.held);$('rig').classList.toggle('idle',s.still);
 attr($('start'),'aria-pressed',s.held);attr($('start'),'aria-disabled',!!s.cut);
 attr($('halo'),'visibility',s.still?'visible':'hidden');
 for(const ch of channels)drawLine(ch);
 attr($('main'),'opacity',s.cut?0:1);attr($('lever'),'transform','rotate('+(s.cut?90:0)+' 56 219)');
 attr($('plunger'),'transform','translate(0 '+dy+')');
 attr($('bore'),'opacity',+s.q);attr($('jet'),'opacity',+!!s.source);attr($('jet'),'stroke',c);attr($('jet'),'stroke-width',8);
 attr($('chamber'),'height',p?26+dy:0);attr($('chamber'),'fill',s.source?c:'#668d85');
 attr($('push'),'opacity',+!!s.source);attr($('push'),'transform','translate(0 '+dy+')');
 let zig='M0 '+(28+dy);for(let j=1;j<=8;j++)zig+='L'+(j===8?0:j%2?9:-9)+' '+(28+dy+(41-dy)*j/8);
 attr($('spring'),'d',zig);
 for(let i=0;i<13;i++)attr($('drops').children[i],'opacity',foam[i]);
 const next=s.still?'弁は閉じている':s.cut?'給水を遮断中':s.held?'起動水を送る':s.latched?'戻り水が押す':periodic?'切れ目が一周する':s.prime.count?'起動水が残る':'戻り水の通り道';
 if(next!==pending){pending=next;since=s.t}
 if(!caption||paused||s.still||s.held||s.cut||s.latched||periodic||s.t-since>=25)caption=next;
 write($('why'),caption);
 write($('signal'),s.cut?'消去中':s.held?'起動中':s.latched?'自己保持':periodic?'周期 1.51 秒':s.still?(s.t?'停止':'起動待ち'):'水の移動中');
 write($('duration'),'起動　'+(s.age/100).toFixed(2)+' 秒');
 ctx.clearRect(0,0,1200,92);
 ctx.fillStyle='#54746c';for(let i=0;i<6;i++)ctx.fillRect(i*200,10,2,72);
 ctx.fillStyle=blue;
 let left=-1;
 for(let i=0;i<=600;i++){
  const on=i<600&&waterHistory[(s.t+1+i)%600];
  if(on&&left<0)left=i;
  if(!on&&left>=0){ctx.fillRect(left*2,27,(i-left)*2,38);left=-1}
 }
 ctx.fillStyle=gold;ctx.fillRect(1196,8,4,76);
}
function advance(now){
 if(paused||document.hidden)return;
 if(s.still&&!frame&&!waterHistory.some(Boolean)&&!foam.some(Boolean)){at=now;remainder=0;return}
 remainder+=Math.max(0,now-at);at=now;
 const steps=Math.floor(remainder/10);remainder-=10*steps;
 for(let i=0;i<steps;i++){
  if(i>620&&s.still)break;
  if(i>620&&s.latched&&!s.held){s.t+=steps-i;break}
  tick();
 }
}
function animate(){
 frame=0;advance(performance.now());draw();
 if(s.still&&!waterHistory.some(Boolean)&&!foam.some(Boolean))return;
 schedule();
}
function schedule(){if(!paused&&!frame&&!document.hidden)frame=requestAnimationFrame(animate)}
function wake(){
 at=performance.now();paused=false;write($('pause'),'一時停止');draw();schedule();
}
function change(n){
 for(const b of document.querySelectorAll('[data-n]'))attr(b,'aria-pressed',+b.dataset.n===n);
 automatic=n;lastInput=s.t;periodic=false;caption='';pending='';
}
function start(id){
 if(owner!==null||s.cut)return;
 advance(performance.now());owner=id;
 if(automatic&&s.held)s.lift();
 change(0);s.press();wake();
}
function lift(id){
 if(owner===null||id!==owner)return;
 advance(performance.now());owner=null;lastInput=s.t;s.lift();draw();schedule();
}
function clearFlow(){
 advance(performance.now());owner=null;change(0);s.clear();wake();
}
const startKey=$('start');
startKey.onpointerdown=e=>{
 if(e.button!==0||!e.isPrimary)return;
 e.preventDefault();startKey.setPointerCapture(e.pointerId);start(e.pointerId);
};
for(const name of ['pointerup','pointercancel','lostpointercapture'])startKey.addEventListener(name,e=>lift(e.pointerId));
startKey.oncontextmenu=e=>e.preventDefault();
const action=e=>e.key===' '||e.key==='Enter';
startKey.onkeydown=e=>{if(action(e)){e.preventDefault();if(!e.repeat)start('key')}};
startKey.onkeyup=e=>{if(action(e))lift('key')};
startKey.onblur=()=>lift('key');
$('reset').onclick=clearFlow;
$('reset').onkeydown=e=>{if(action(e)){e.preventDefault();if(!e.repeat)clearFlow()}};
for(const b of document.querySelectorAll('[data-n]'))b.onclick=()=>{
 owner=null;s=circuit();waterHistory.fill(0);foam.fill(0);remainder=0;change(+b.dataset.n);s.press();wake();
};
$('pause').onclick=()=>{
 if(paused){wake();return}
 advance(performance.now());lift(owner);paused=true;cancelAnimationFrame(frame);frame=0;draw();write($('pause'),'再開する');
};
window.addEventListener('blur',()=>lift(owner));
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){lift(owner);cancelAnimationFrame(frame);frame=0}
 else{at=performance.now();schedule()}
});
change(0);draw();$('recovery').hidden=true;
