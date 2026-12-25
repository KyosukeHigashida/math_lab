// One scene and clock for both views. Never rebuild a pipe when switching.
scene=hold();
const {m,prime,pilot,fb,out}=scene.model;
scene.controls[1].label='消去';
scene.controls[0].disabled=null;
scene.mount();
const svg=scene.svg;
const group=document.createElementNS(svg.namespaceURI,'g');
group.id='art';
while(svg.firstChild)group.append(svg.firstChild);
svg.append(group);
const gold='#ffcf6e',ice='#e4ffff';
const write=(id,v)=>{if($(id).textContent!==v)$(id).textContent=v};
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const tip=(id,color)=>S('path',{id,d:'M-6 -5L2 0L-6 5',stroke:color,'stroke-width':4,fill:'none','stroke-linecap':'round'});
const routes=[[prime,ice],[out,ice],[fb,gold],[pilot,ice]].map(([pipe,color])=>{
 const L=pipe.len,points=[];
 for(let j=0;j<=Math.ceil(L);j++){
  const p=pipe.el.getPointAtLength(j),q=pipe.el.getPointAtLength(j+1);
  points.push('translate('+p.x+' '+p.y+') rotate('+Math.atan2(q.y-p.y,q.x-p.x)*180/Math.PI+')');
 }
 return {pipe,points,color,count:Math.ceil(L/86)};
});
group.insertAdjacentHTML('beforeend',S('g',{id:'trace'},
 routes.map(({pipe,color,count})=>Array.from({length:count},(_,i)=>tip(pipe.id+'a'+i,color)).join('')).join('')+
 path('M425 208V219',ice,6,{id:'neck'})+
 S('path',{d:'M425 230v10m-6 -5l6 6 6 -6',stroke:ice,fill:'none','stroke-width':3,id:'push'})+
 T(425,449,'',24,gold,{id:'source'})+
 circ(105,144,38,'none',gold,2,{id:'invite'})));
function render(){
 const both=prime.out&&fb.out;
 const color=fb.out?gold:ice;
 const label=both?'起動水 ＋ 戻り水':fb.out?'戻り水':prime.out?'起動水':pilot.out?'管の残り水':m.pressure>0?'圧力低下':'';
 for(const {pipe,points,count} of routes){
  const period=pipe.len/count;
  for(let i=0;i<count;i++){
   const d=(i+(reduced?.5:(clock*125/period)%1))*period;
   const el=$(pipe.id+'a'+i);
   const wet=pipe.spans.some(([u,v])=>u*pipe.len<=d&&d<=v*pipe.len);
   attr(el,'visibility',wet?'visible':'hidden');
   if(wet)attr(el,'transform',points[Math.floor(d)]);
   if(pipe===pilot)attr(el,'stroke',color);
  }
 }
 for(const id of ['neck','push']){
  attr($(id),'stroke',color);attr($(id),'visibility',pilot.out?'visible':'hidden');
 }
 attr($('push'),'transform','translate(0 '+(m.pressure*18)+')');
 attr($('invite'),'opacity',m.start||m.reset||out.out?0:reduced?.7:.54+.36*Math.sin(clock*4));
 attr($('source'),'fill',color);
 write('source',pilot.out?label+' が押す':'');
 write('force',document.body.classList.contains('trace')?(pilot.out?label+'が押す':m.pressure?'ばねが戻る':''):'');
 write('state',m.reset?'給水を遮断中':m.start?'起動中':prime.spans.length?'起動水が通過中':out.out?'起動終了':'起動待ち');
 for(const btn of [scene.controls[0].el,svg.querySelector('[data-act=start]')])attr(btn,'aria-disabled',String(m.reset>0));
}
scene.parts.push(render);
function view(b){
 document.body.classList.toggle('trace',b);
 attr($('base'),'aria-pressed',!b);attr($('follow'),'aria-pressed',b);render();
}
$('base').onclick=()=>view(false);
$('follow').onclick=()=>view(true);
$('slow').onclick=()=>{slow=!slow;attr($('slow'),'aria-pressed',slow)};
function pause(value){
 paused=value;cancelAnimationFrame(raf);last=0;
 attr($('pause'),'aria-pressed',paused);write('pause',paused?'再開する':'一時停止');
 if(!paused&&!document.hidden)raf=requestAnimationFrame(tick);
}
$('pause').onclick=()=>pause(!paused);
for(const [i,key] of ['start','reset'].entries()){
 const run=()=>{
  if(key==='start'&&m.reset>0)return;
  scene.handlers[key]();scene.post();scene.paint(0);
  if(paused)pause(false);
 };
 for(const el of [svg.querySelector('[data-act='+key+']'),scene.controls[i].el]){
  el.onclick=e=>{if(!e.detail)run()};
  el.onpointerdown=e=>{
   if(e.button||!e.isPrimary)return;
   el.setPointerCapture(e.pointerId);run();
  };
  if(el.namespaceURI===svg.namespaceURI)el.onkeydown=e=>{
   if(['Enter',' '].includes(e.key)){e.preventDefault();if(!e.repeat)run()}
  };
 }
}
document.addEventListener('visibilitychange',()=>pause(paused));
scene.post();scene.paint(0);pause(reduced);
