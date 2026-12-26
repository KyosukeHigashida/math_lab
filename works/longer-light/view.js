import { quickestCrossing, edgeRoute, tieDistance } from './model.js';

// Everything that outlives a frame is registered here, so destroy() leaves
// no animation, observer, worker or listener behind.
function lifetime() {
  const controller = new AbortController(), frames = new Set(), release = [];
  return {
    signal: controller.signal,
    onEnd: callback => release.push(callback),
    requestAnimationFrame(callback) {
      if (controller.signal.aborted) return 0;
      const id = window.requestAnimationFrame(time => { frames.delete(id); callback(time); });
      frames.add(id);
      return id;
    },
    cancelAnimationFrame(id) { frames.delete(id); window.cancelAnimationFrame(id); },
    end() {
      controller.abort();
      frames.forEach(id => window.cancelAnimationFrame(id));
      frames.clear();
      release.splice(0).forEach(callback => callback());
    },
  };
}

async function openStage(root, reason, markup) {
  const host = document.createElement('div');
  host.dataset.workSurface = reason;
  root.replaceChildren(host);
  const stage = host.attachShadow({ mode: 'open' });
  const sheet = document.createElement('link');
  sheet.rel = 'stylesheet';
  sheet.href = new URL('./media/stage.css', import.meta.url);
  const loaded = new Promise((resolve, reject) => {
    sheet.onload = resolve;
    sheet.onerror = () => reject(Error('Could not load ' + sheet.href));
  });
  const body = document.createElement('div');
  body.className = 'body';
  body.innerHTML = markup;
  stage.append(sheet, body);
  await loaded;
  return { host, stage, body };
}

const markup = `<section id="chapters" aria-label="遠回りの光の三つの場面">
<button data-i="0"><i>Ⅰ</i> 遠回り</button>
<button data-i="1"><i>Ⅱ</i> 寄り道</button>
<button data-i="2"><i>Ⅲ</i> 波の干渉</button>
</section>
<div id="space"><canvas id="art" tabindex="0" role="img" aria-describedby="hint" aria-label="遠回りの光。方向キーで照準を動かし、Enter キーでつかむ、離す。"></canvas><canvas id="noteInk" role="img" aria-label="波長を変えたときの波の重なり" hidden></canvas></div>
<div id="optical">
<div id="probeArea" hidden><canvas id="phaseInk" width="408" height="92" aria-label="近くの波と、それらを足した波"></canvas><span id="probeText"></span><button id="unprobe" aria-label="波の比較を閉じる">×</button></div>
<div id="sweep"><span id="from"></span><div class="rail"><div id="ticks"></div><input type="range" min="0" max="1000" step="1" id="tune"></div><span id="to"></span><button id="autoSweep" aria-pressed="true">自動</button></div>
</div>
<section id="notes" aria-label="解説" hidden>
<div class="notehead"><span id="noteCount"></span><h3 id="noteTitle"></h3><button id="noteClose" aria-label="解説を閉じる">×</button></div>
<p id="noteText" aria-live="polite"></p>
<div class="notenav"><button id="notePrev">戻る</button><button id="noteNext">次へ</button></div>
</section>
<div class="bar"><div class="hint" id="hint" role="status"></div>
<div class="group"><div id="read"></div><div class="tools"><div id="actions"></div><button id="play"></button><button id="reset" title="最初に戻す" aria-label="最初に戻す"><svg viewBox="0 0 24 24"><path d="M4 10a8 8 0 1 1 1.5 7M4 4v6h6"/></svg></button></div></div></div>`;

export async function mount(root) {
const life=lifetime(),{requestAnimationFrame}=life;
const {stage}=await openStage(root,'黒い側とオレンジの側に光を走らせる盤',markup);
const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
let onScreen=true,px=1,py=1,posX=0,posY=0,lastFrame=0,lastPaint=0,waveDirty=false;
const $=s=>stage.querySelector(s),art=$('#art'),PI=Math.PI,T=2*PI,{sin,cos,abs,min,max,sqrt,floor,round,exp,hypot,atan2}=Math,
cl=(x,l=0,h=1)=>max(l,min(x,h)),mix=(x,y,t)=>x+(y-x)*t,mod=(x,n)=>(x%n+n)%n,smooth=t=>cl(t)**2*(3-2*cl(t)),seq=(n,f)=>Array.from({length:n},(_,i)=>f(i)),
dist=(a,b)=>hypot(a[0]-b[0],a[1]-b[1]),along=(a,b,t)=>a.map((x,i)=>mix(x,b[i],t)),
milk='#fffcf2';
let c=art.getContext('2d'),time=0,dt=0,paused=false,active=null,scene,scale=1,cursor=null;
function stroke(points,col,w=1.7,close=false,fill=null){c.beginPath();for(let p of points)c.lineTo(...p);if(close)c.closePath();if(fill){c.fillStyle=fill;c.fill('evenodd')}if(w){c.lineWidth=w;c.strokeStyle=col;c.stroke()}}
function line(a,b,col,w){stroke([a,b],col,w)}
function dot(p,r,col,edge,w=1.5){c.beginPath();c.arc(...p,max(.01,r),0,T);if(col){c.fillStyle=col;c.fill()}if(edge){c.lineWidth=w;c.strokeStyle=edge;c.stroke()}}
function glow(p,r,col){let g=c.createRadialGradient(...p,0,...p,r);g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00');dot(p,r,g)}
function layer(w,h=w){let a=document.createElement('canvas');a.width=w;a.height=h;return a}
function say(s){if($('#read').textContent!==s)$('#read').textContent=s}
function run(on){paused=!on;let b=$('#play');b.title=b.ariaLabel=on?'一時停止':'再生';b.innerHTML='<svg viewBox="0 0 24 24" fill="currentColor" style="width:18px"><path d="'+(on?'M6 4h3v16H6zM15 4h3v16h-3z':'M6 4l14 8-14 8z')+'"/></svg>'}
function controls(){let el=$('#actions');el.replaceChildren();for(let [txt,fn,on] of scene.buttons()){let b=document.createElement('button');b.textContent=txt;b.className=on?'on':'';if(txt==='解説'){b.setAttribute('aria-controls','notes');b.setAttribute('aria-expanded',String(!$('#notes').hidden))}b.onclick=()=>{fn();controls();paint()};el.append(b)}}
const accent='#ffc76d',ink='#fffbef';
function build(){
// Store positions relative to the entire visible canvas, including portrait margins.
let a=null,b=null,center=[.5,.513],angle=-Math.atan(.135),n=1.6,test=null,drag=null,travel=0;
let speed=305,tailSeconds=.2;
const slow=2; // In the detour scene the amber side runs at exactly half speed.
const white=['#fffefa','#fff3b0','#ffb541'],ice=['#efffff','#8eeaff','#27aaff'],jade=['#e1fff6','#72ffd7','#26cfa1'];
const addV=(p,v,t)=>[p[0]+v[0]*t,p[1]+v[1]*t],proj=(p,q,v)=>(p[0]-q[0])*v[0]+(p[1]-q[1])*v[1];
function frame(){
 const W=art.clientWidth/scale,H=art.clientHeight/scale;
 const O=[500-W/2,300-H/2],px=1/scale;
 const at=([u,v])=>[O[0]+W*u,O[1]+H*v],rel=([x,y])=>[(x-O[0])/W,(y-O[1])/H];
 if(!a){
   const x=cl(.5-416/W,.082,.16),y=cl(.5-230/H,.105,.215);
   a=[x,y];b=[1-x,1-y];
 }
 const A=at(a),B=at(b),C=at(center),t=[cos(angle),sin(angle)],v=[-t[1],t[0]];
 const h=p=>proj(p,C,v),s=p=>proj(p,C,t),P=x=>addV(C,t,x);
 let lo=-Infinity,hi=Infinity;
 for(let i=0;i<2;i++)if(abs(t[i])>1e-10){
   let x=(O[i]-C[i])/t[i],y=x+(i?H:W)/t[i];lo=max(lo,min(x,y));hi=min(hi,max(x,y))
 }
 const span=hi-lo,mid=P((lo+hi)/2),ends=[P(lo+span*.12),P(hi-span*.12)];
 return {W,H,O,px,at,rel,A,B,C,t,v,h,s,P,lo,hi,mid,ends,span}
}
// A ray is parametrized by accumulated optical length, including paths with two bends.
function ray(points,indices,col,w,size,palette=null){
 let marks=[0];
 for(let i=0;i<indices.length;i++)marks.push(marks[i]+indices[i]*dist(points[i],points[i+1]));
 const end=marks[marks.length-1];
 function at(u){
   if(u<=0)return points[0];
   for(let i=1;i<marks.length;i++)if(u<marks[i])return along(points[i-1],points[i],(u-marks[i-1])/(marks[i]-marks[i-1]));
   return points[points.length-1]
 }
 function part(u,t){
   let p=[at(u)];
   for(let i=1;i<marks.length-1;i++)if(u<marks[i]&&marks[i]<t)p.push(points[i]);
   p.push(at(t));return p
 }
 return {points,marks,indices,end,at,part,col,w,size,palette}
}
function paths(f){
 const {A,B,h,s,P,lo,hi,span}=f,ha=h(A),hb=h(B),xa=s(A),xb=s(B);
 const na=ha>0?n:1,nb=hb>0?n:1,crossing=(ha>0)!==(hb>0);
 const via=(x,...ink)=>ray([A,P(x),B],[na,nb],...ink);
 const blueStyle=['#a1e3ff',2.25,11.5,ice],whiteStyle=[milk,3.1,13,white];
 let straight,fastest,edge=false;
 if(crossing){
   const direct=mix(xa,xb,ha/(ha-hb));
   straight=via(direct,...blueStyle);
   const {opt,cost}=quickestCrossing({xa,ha,xb,hb,na,nb,lo,hi});
   if(cost(opt)<straight.end-1e-7)fastest=via(opt,...whiteStyle);
 }else{
   straight=ray([A,B],[na],...blueStyle);
   // In the slow layer, also compare the limiting path along the fast side.
   if(na>1){
     const {x,y,sign}=edgeRoute({xa,ha,xb,hb,n,lo,hi});
     if((y-x)*sign>0){
       let route=ray([A,P(x),P(y),B],[n,1,n],...whiteStyle);
       if(route.end<straight.end-1e-7){fastest=route;edge=true}
     }
   }
 }
 const same=!fastest;
 if(same)fastest=ray(straight.points,straight.indices,...whiteStyle);
 const chosen=test==null?null:via(lo+span*test,'#78f4ed',2.4,9,jade);
 const candidates=seq(12,i=>via(lo+span*(i+.85)/12.7,'#ffda8c86',1.25,3.4));
 return {fastest,straight,chosen,candidates,same,edge,crossing,via}
}
function surface(f){
 const {W,H,C,t,v,px,ends,span,lo,hi,P}=f;
 const R=W+H,l=P(-R),r=P(R);
 const g=c.createLinearGradient(...C,...addV(C,v,max(260,H*.55)));
 g.addColorStop(0,'#9c4007');g.addColorStop(1,'#c5660d');
 stroke([l,r,addV(r,v,R),addV(l,v,R)],null,0,true,g);
 c.save();c.shadowColor='#ffa900';c.shadowBlur=chapter===2?0:11;line(l,r,'#ffcb62',max(2,1.1*px));c.shadowBlur=0;
 // Two narrow highlights in the light itself expose the twisting gesture.
 for(let i=0;i<ends.length;i++){
   const q=ends[i],lit=drag?.kind==='spin'&&drag.side===i;
   let w=min(span*.118,px*(lit?48:33)),L=addV(q,t,-w),U=addV(q,t,w);
   let shine=c.createLinearGradient(...L,...U);
   shine.addColorStop(0,'#ffdd8300');shine.addColorStop(.5,'#fffbea');shine.addColorStop(1,'#ffdd8300');
   c.shadowBlur=chapter===2?0:lit?17:8;c.shadowColor='#ffba45';line(L,U,shine,px*(lit?4:2.8));
   glow(q,px*(lit?23:14),lit?'#ffe19698':'#ffcf665e')
 }
 c.restore()
}

function inside(f,p){
 const pad=min(13*f.px,f.W*.07,f.H*.07);
 return f.rel(p).map((x,i)=>{let e=pad/(i?f.H:f.W);return cl(x,e,1-e)})
}
// All paths read the same clock. Only the viewing speed near the finish changes.
function advance(first,last,cycle){
 const lead=last-first;
 const rate=lead<.00001?1:cl(lead/(speed*.75),.18,1);
 const margin=max(.001,min(46,first*.22));
 for(let left=dt;left>0;left-=.005){
   let near=smooth((travel-first+margin)/(margin*.85))*smooth((last+margin-travel)/(margin*.85));
   travel=mod(travel+speed*min(left,.005)*mix(1,rate,near),cycle)
 }
}
function ember(p,r,palette){
 const [core,tone,edge]=palette;
 let g=c.createRadialGradient(...p,0,...p,r*4.4);
 for(let [x,col] of [[0,core],[.105,core],[.16,tone],[.24,edge+'cc'],[.39,edge+'62'],[.68,edge+'20'],[1,edge+'00']])g.addColorStop(x,col);
 dot(p,r*4.4,g)
}
function pulse(r){
 const {part,end,at,size,palette}=r,main=!!palette;
 if(travel>=end+speed*tailSeconds)return;
 const tint=main?palette[1]:'#fff4ca',q=at(travel);
 c.save();
 for(let i=0;i<15;i++){
   let t=travel-speed*tailSeconds*i/15,u=t-speed*tailSeconds/15;
   if(t<0||u>end)continue;
   const strength=1-i/15;
   c.globalAlpha=(main?.86:.65)*strength;
   stroke(part(u,t),tint,(main?2.6:1.3)+strength*(main?4.3:2.3))
 }
 if(main)for(let k of [2,1]){
   let u=travel-speed*k*.10;if(u<=0||u>=end)continue;
   c.globalAlpha=k===1?.9:.68;ember(at(u),k===1?4.6:3.5,palette)
 }
 c.globalAlpha=cl(1-(travel-end)/(speed*tailSeconds));
 if(main)ember(q,size,palette);
 else{glow(q,size*3.6,'#ffb22c77');dot(q,size,milk)}
 c.restore()
}
function arrival(r,B){
 const age=(travel-r.end)/speed;
 if(age<0||age>.25)return;
 c.save();c.globalAlpha=1-smooth(age/.25);
 glow(B,32+age*115,r.palette[2]+'78');ember(B,13+age*19,r.palette);c.restore()
}
let duration=1,chapter=0,spread=.3,wave=.08,auto=true,raw=false,probe=null,clock=0,roundNo=1,tween=null,fieldCache=null,bet=null,finished=false,note=null,sweep=false,probeAuto=false;
const rail=$('#tune'),autoButton=$('#autoSweep');
const hints=[
 '白と青が同時に出発します。先に着くと思うほうを選んでください。',
 'オレンジの中では、光の速さは半分。黒い側へ寄り道するのは、得でしょうか、損でしょうか。',
 '波長を短くすると、どの道が残るでしょう。境目をなぞると波を比べられます。'
];
function setHint(txt){if($('#hint').textContent!==txt)$('#hint').textContent=txt}
function autoSet(x){auto=x;sweep=false;autoButton.setAttribute('aria-pressed',String(x))}
function slider(q,description){
 const value=round(cl(q)*1000);
 if(rail.valueAsNumber!==value)rail.value=value;
 rail.parentElement.style.setProperty('--pct',value/10+'%');
 rail.setAttribute('aria-valuetext',description)
}
function stage(k){
 chapter=k;drag=null;lastControl='';nextSweep=0;if(k!==2)release();travel=0;clock=0;tween=null;probe=null;raw=false;roundNo=1;
 closeNote();if(k===1)spread=example(0);
 if(k===2)wave=.08;
 autoSet(true);if(k===0)bet=null;run(k!==0&&!reduced.matches);
 $('#chapters').querySelectorAll('button').forEach((b,i)=>{
   b.setAttribute('aria-pressed',String(i===k));
   b.onclick=()=>{if(chapter!==i){stage(i);controls();fit()}}
 });
 $('#optical').hidden=false;autoButton.hidden=k===0;$('#probeArea').hidden=true;$('#ticks').replaceChildren();$('#ticks').dataset.d='';
 setHint(hints[k]);
 $('#from').textContent=['出発','近く','長い波'][k];$('#to').textContent=['到着','遠く','短い波'][k];
 rail.setAttribute('aria-label',['出発からの時間','ゴールまでの距離','波長を短くする'][k]);
 rail.oninput=()=>{
   autoSet(false);tween=null;
   if(chapter===0){run(false);travel=duration*rail.valueAsNumber/1000}
   else if(chapter===2)wave=rail.valueAsNumber/1000;
   else{const z=duo(frame());spread=mix(z.low,z.high,rail.valueAsNumber/1000);
     if(seeking&&abs(z.tie-spread)<.011)spread=z.tie;
     restartDuo();controls()}
   requestPaint()
 };
 let seeking=false;
 rail.onpointerdown=()=>{seeking=true;autoSet(false);tween=null;if(!chapter)run(false)};
 rail.onpointerup=rail.onpointercancel=rail.onblur=()=>{seeking=false};
 autoButton.onclick=()=>{
   autoSet(!auto);tween=null;
   if(auto){
     run(true);
     if(chapter===2){clock=0;wave=.08;raw=false;controls()}
     else{roundNo=0;spread=example(0);restartDuo();controls()}
   }
   paint()
 };
 $('#unprobe').onclick=()=>{probe=null;probeAuto=false;$('#probeArea').hidden=true;fit()};
}
// Both balls sit on the slow side. The detour climbs to the fast side at the
// critical angle, runs just inside it, and comes back down.
function duo(f){
 const {W,H,O,px}=f;
 const h=min(.14*W,.27*H),y=O[1]+.31*H,cx=O[0]+W/2,x=h/sqrt(slow*slow-1);
 const tie=tieDistance(h,slow)/W,low=2.5*x/W,high=1-2*max(24*px/W,.06);
 const D=cl(spread,low,high)*W;
 const A=[cx-D/2,y+h],B=[cx+D/2,y+h];
 const direct=ray([A,B],[slow],'#99e3ff',2.6,12,ice);
 const run=D-2*x,up=slow*hypot(x,h);
 const detour=ray([A,[A[0]+x,y],[B[0]-x,y],B],[slow,1,slow],milk,3.3,13,white);
 return {A,B,x,y,h,D,low,high,tie,direct,detour,up,run}
}
function example(k){
 const z=duo(frame());
 return cl([mix(z.low,z.tie,.35),z.high,z.tie][k],z.low,z.high)
}
function restartDuo(){travel=0;finished=false;setHint(hints[1])}
function choose(k){autoSet(false);tween=null;spread=example(k);restartDuo();run(true)}
// Each note holds the picture at the moment it describes.
const notes={
 0:[
  ['いちばん短い道は、直線','左上の光を、右下のゴールへ届けます。いちばん短い道は、まっすぐな線です。<b class="ice">青い光</b>は、この近道を進みます。'],
  ['オレンジの側では、遅くなる','<b class="ice">点</b>は、同じ時間ごとの光の位置です。オレンジの側に入ると、間隔が狭くなります。ここでは光の速さが、黒い側の6割ほどに落ちるからです。'],
  ['遅い側を、短く抜ける','<b class="milk">白い光</b>は、速い黒い側を長めに進み、遅いオレンジの側を短く抜けます。道のりは長くても、かかる時間は短くなり、青い光より先に着きます。'],
  ['曲がりすぎると、損','では、曲がるほど得でしょうか。境目を通る場所を<b class="jade">緑の道</b>で動かすと、かかる時間は谷の形に変わります。<b class="milk">白い道</b>は、その谷の底です。'],
  ['谷の底で、光は折れる','手前で境目を越えると、遅いオレンジの側が長くなります。先まで行きすぎると、回り道が長くなります。その間のちょうどよい所で、光は折れます。これが「屈折」です。']],
 1:[
  ['光は、円く広がる','光は出発点から、あらゆる向きへ同じ速さで進みます。同じ時間で着いた所をつなぐと、<b class="ice">水色の円</b>になります。この先頭の線を「波面」と呼びます。'],
  ['速い側で、先へ伸びる','境目を越えた光は、速さが2倍になります。すると<b class="milk">白い波面</b>は大きくふくらみ、境目の上では、水色の円よりも先を走ります。'],
  ['斜めの直線は、円の集まり','境目を走る先頭は、通った所から次々に<b class="amber">小さな円</b>を下へ広げます。先に出た円ほど大きいので、円の端がそろい、<b class="milk">斜めの直線</b>になります。'],
  ['ゴールに届く、一本','斜めの波面は、線に直角な向きへ進みます。ゴールに触れたときが、寄り道の光の到着です。その光が来た道を逆にたどると、<b class="milk">白い折れた道</b>になります。上へ飛び去った光は、もう戻りません。']],
 2:[
  ['道を、一本に決めない','ここでは、境目のあらゆる点を通る光を、ぜんぶ同時に走らせます。たくさんの線は、その一つ一つの道です。'],
  ['波長は、波ひとつ分の長さ','光は、山と谷をくり返しながら進む波です。山から次の山までの長さを、<b class="amber">波長</b>と呼びます。すぐ上のつまみを動かすと、図の波長が変わります。'],
  ['同じずれでも、波長で変わる','道が違うと長さも違うので、波は<b class="amber">少しずつずれて</b>届きます。ずれの幅は、波長を変えても同じです。長い波にはわずかなずれなので、山はほぼそろいます。短い波には大きなずれなので、山と谷が混ざり、<b class="ice">足した波</b>は消えます。'],
  ['早い道のまわりは、そろう','いちばん早い道の近くでは、道を少し変えても、着く時間がほとんど同じです。ずれがほぼないので、<b class="amber">たくさんの波</b>の山がそろい、<b class="ice">足した波</b>が大きくなります。'],
  ['離れた道は、消し合う','離れた所では、道を少し変えるだけで、着く時間が大きく変わります。<b class="amber">波</b>の山と谷がばらばらに重なり、<b class="ice">足した波</b>はほとんど消えます。だから暗く描かれます。'],
  ['だから、一本に見える','波長が短いほど、わずかなずれでも消し合います。残るのは、いちばん早い道のまわりだけ。光が早い道を選んだように見えるのは、このためです。']]
};
function showNote(k){
 const list=notes[chapter];
 const opening=note===null;
 // The notes of the first and last scenes describe the opening arrangement.
 if(opening&&chapter!==1){a=b=null;center=[.5,.513];angle=-Math.atan(.135);n=1.6;test=null}
 note=k;tween=null;autoSet(false);travel=0;clock=0;
 $('#notes').hidden=false;$('.bar').hidden=autoButton.hidden=true;$('#noteInk').hidden=chapter===0?k!==2&&k!==3:chapter===1||(k!==1&&k!==2);$('#noteInk').className=chapter===0?'corner':'';
 $('#noteInk').ariaLabel=chapter===2?'波長を変えたときの波の重なり':k===2?'二つの道にかかる時間の比較':'境目を通る場所と、かかる時間のグラフ';
 $('#optical').hidden=chapter<2;
 $('#noteCount').textContent=(k+1)+' / '+list.length;$('#noteTitle').textContent=list[k][0];$('#noteText').innerHTML=list[k][1];
 $('#notePrev').disabled=k===0;$('#noteNext').textContent=k===list.length-1?'閉じる':'次へ';
 if(chapter===1){const z=duo(frame());spread=cl(max(.6,z.tie*1.12),z.low,z.high)}
 else if(chapter===2){
   raw=k===0;wave=[.08,.3,.04,.5,.5,.3][k];probe=null;probeAuto=k===3||k===4;sweep=(k===2||k===5)&&!reduced.matches;
   if(k===5&&reduced.matches)wave=1;
   $('#probeArea').hidden=!probeAuto
 }
 run(!reduced.matches);paint();
 if(opening)$('#noteNext').focus({preventScroll:true})
}
function closeNote(){
 if(note===null)return;
 note=null;probe=null;probeAuto=false;raw=false;sweep=false;$('#probeArea').hidden=true;
 $('#notes').hidden=true;$('.bar').hidden=false;autoButton.hidden=chapter===0;$('#optical').hidden=false;$('#noteInk').hidden=true;
 if(chapter===1)restartDuo();
 if(chapter===0){bet=null;travel=0;delete root.dataset.prediction;setHint(hints[0]);run(false)}
}
function endNote(){closeNote();controls();paint();$('#actions').lastElementChild?.focus({preventScroll:true})}
$('#noteClose').onclick=endNote;
$('#notePrev').onclick=()=>showNote(note-1);
$('#noteNext').onclick=()=>note===notes[chapter].length-1?endNote():showNote(note+1);
const distanceNow=()=>{const z=duo(frame()),d=z.D/z.tie/frame().W;return abs(d-1)<1e-6?2:d<1?0:1};
function label(txt,x,y,size,col,align='left'){
 c.font='500 '+size+'px "Helvetica Neue","Hiragino Kaku Gothic ProN","Yu Gothic",sans-serif';
 c.textAlign=align;c.textBaseline='middle';c.fillStyle=col;c.fillText(txt,x,y)
}
// Wavefronts reached after optical time t. The front above runs ahead along the
// seam and keeps shedding a slanted front into the slow side.
function crest(z,t,alpha,w){
 if(t<=0||alpha<=0)return;
 const {A,x,y,h,up}=z,critical=Math.asin(1/slow);
 c.lineWidth=w;c.save();c.beginPath();c.rect(A[0]-5e3,y,1e4,5e3);c.clip();
 c.globalAlpha=alpha*.8;c.strokeStyle=ice[1];c.beginPath();c.arc(...A,t/slow,0,T);c.stroke();c.restore();
 c.save();c.globalAlpha=alpha;c.strokeStyle='#fff0c9';c.beginPath();
 let begun=false;
 for(let i=-40;i<=40;i++){
   const angle=critical*sin(i/40*PI/2),left=t-slow*h/cos(angle);
   if(left<0)continue;
   const s=cl(slow*sin(angle),-1,1),q=[A[0]+h*Math.tan(angle)+left*s,y-left*sqrt(max(0,1-s*s))];
   begun?c.lineTo(...q):c.moveTo(...q);begun=true
 }
 c.stroke();
 const left=t-up;
 if(left>0)for(const side of [-1,1]){
   const lead=[A[0]+side*(x+left),y],foot=[A[0]+side*(x+left/slow/slow),y+left/slow*cos(critical)];
   const fade=c.createLinearGradient(...lead,...foot);
   fade.addColorStop(0,'#fff0c9');fade.addColorStop(.75,'#fff0c9b0');fade.addColorStop(1,'#fff0c900');
   line(lead,foot,fade,w)
 }
 c.restore()
}
// Light leaves the seam everywhere at one angle; a single ray meets the goal.
// Light that enters the fast side more steeply never comes back.
function spill(z,t,px){
 const {A,x,y,h,up,run}=z,critical=Math.asin(1/slow);
 c.save();c.lineWidth=max(1.2,1.1*px);
 for(const part of [.3,.55,.78]){
   const angle=critical*part,used=slow*h/cos(angle),q=[A[0]+h*Math.tan(angle),y],s=slow*sin(angle);
   c.globalAlpha=.42;line(A,along(A,q,cl(t/used)),milk,c.lineWidth);
   if(t>used)line(q,[q[0]+(t-used)*s,y-(t-used)*sqrt(1-s*s)],milk,c.lineWidth)
 }
 for(let i=0;i<=11;i++){
   const start=run*(i+.5)/11,left=t-up-start;
   if(left<=0)continue;
   const q=[A[0]+x+start,y],d=left/slow;
   c.globalAlpha=.5;line(q,[q[0]+d/slow,y+d*cos(critical)],milk,c.lineWidth)
 }
 c.restore()
}
function drawNote(z,t,px){
 const {A,B,x,y,h,up,run}=z,critical=Math.asin(1/slow),w=max(1.2,1.1*px);
 if(note===0){
   c.save();c.globalAlpha=.4;
   for(let i=0;i<16;i++){const a=T*(i+.5)/16;line(A,[A[0]+t/slow*cos(a),A[1]+t/slow*sin(a)],ice[0],w)}
   c.restore();
   if(t>slow*h*.35)label('波面',A[0]+t/slow+10*px,A[1],14*px,ice[0])
 }
 if(note===1&&t>up)label('先頭',A[0]+x+t-up+12*px,y-16*px,14*px,'#fff0c9');
 if(note===2){
   c.save();c.beginPath();c.rect(A[0]-5e3,y,1e4,5e3);c.clip();c.strokeStyle='#ffc76d';c.lineWidth=max(1.4,1.3*px);
   for(let i=0;i<=9;i++){
     const start=run*i/10,r=(t-up-start)/slow;if(r<=0)continue;
     c.globalAlpha=.85;c.beginPath();c.arc(A[0]+x+start,y,r,0,PI);c.stroke();dot([A[0]+x+start,y],3*px,'#ffe0a3')
   }
   c.restore()
 }
 if(note===3)spill(z,t,px)
}
function drawDuo(f){
 const {W,H,O,px}=f;
 if(tween){
   tween.t+=dt;spread=mix(tween.from,tween.to,smooth(tween.t/.95));
   if(tween.t>=.95){spread=tween.to;tween=null;restartDuo();controls()}
 }
 const z=duo(f),{A,B,h,y,D,low,high,tie,direct,detour,up,run:fastRun}=z;
 const ticks=$('#ticks'),layout=[tie,low,high].join(',');
 if(ticks.dataset.d!==layout||ticks.childElementCount===0){
   ticks.dataset.d=layout;ticks.replaceChildren();
   const mark=document.createElement('i');mark.style.left=100*(tie-low)/(high-low)+'%';ticks.append(mark)
 }
 slider((D/W-low)/(high-low),'同着になる距離の '+(D/W/tie).toFixed(2)+' 倍');
 // One clock and one time scale for every distance; the notes run slower.
 const longest=slow*high*W;
 speed=longest/(note===null?3.3:[11,9,9,6.5][note]);
 const last=max(direct.end,detour.end),first=min(direct.end,detour.end);
 const cycle=last+speed*3.1,old=travel;
 const [open,close]=note===null?[0,last]:[[0,slow*h],[slow*h*.55,up+fastRun*.5],[up,up+fastRun*.92],[0,detour.end]][note];
 if(note!==null&&!drag){
   travel=max(travel,open);
   // Hold the finished picture for a moment, then show it again.
   if(reduced.matches)travel=close;
   else{travel+=speed*dt;if(travel>close+speed*2)travel=open}
 }else if(!tween&&!drag)advance(first,last,cycle);
 if(old>travel&&auto&&!drag&&!tween){
   roundNo=(roundNo+1)%3;tween={t:0,from:spread,to:example(roundNo)}
 }
 const delta=detour.end-direct.end,even=abs(delta)<1e-5;
 if(note===null&&travel>=last&&!finished){
   finished=true;
   setHint(even?'ここが分かれ目。上り下りで損した時間と、速い側で得した時間が、ちょうど同じです。'
     :delta>0?'近いと、上り下りの手間を取り返せません。まっすぐ進むほうが先に着きます。'
     :'遠いと、速い側を長く走れます。上り下りの手間を取り返して、寄り道が先に着きます。')
 }
 surface({...f,C:[O[0],y],t:[1,0],v:[0,1],ends:[],span:W,P:x=>[O[0]+x,y]});
 const left=O[0]+W*.045,floorY=O[1]+H*.74,idle=tween||drag;
 // Ripples, one per equal interval of time, hold still once both have arrived.
 const t=idle?0:min(travel,close),beat=longest/18,rest=note===null&&travel>last?mix(1,.45,smooth((travel-last)/(speed*.5))):1;
 c.save();c.beginPath();c.rect(O[0]-W,O[1]-H,3*W,floorY-O[1]+H);c.clip();
 for(let k=6;k>=0;k--)crest(z,t-k*beat,rest*(k?.3*(1-k/7):.9),max(1,px*(k?1:1.7)));
 if(note!==null&&!idle)drawNote(z,t,px);
 c.restore();
 const w=max(2,1.7*px);
 for(const [r,col] of [[direct,ice[1]],[detour,milk]]){
   if(note!==null&&(note<3||r===direct))continue;
   c.save();c.globalAlpha=.34;stroke(r.points,col,max(1,px));
   if(t>0){c.globalAlpha=1;stroke(r.part(0,min(t,r.end)),col,w)}
   c.restore();
   if(!idle){pulse(r);arrival(r,B)}
 }
 ember(A,12,white);ember(B,drag?16:11,white);
 label('速い側',left,O[1]+H*.07,13*px,'#fff3d6');
 label('遅い側（速さは半分）',left,floorY-20*px,13*px,'#fff3d6');
 // The same two trips, straightened: length is time.
 c.fillStyle='#100c09';c.fillRect(O[0]-W,floorY,3*W,H);
 const x0=O[0]+W*.045+66*px,scaleT=(O[0]+W*.955-34*px-x0)/longest,rowY=k=>floorY+H*.26*(k?.74:.36);
 for(const [r,k,name,tint,parts] of [
   [direct,0,'まっすぐ',ice[1],[[0,direct.end,0]]],
   [detour,1,'寄り道',milk,[[0,up,0],[up,up+fastRun,1],[up+fastRun,detour.end,0]]]]){
   const yy=rowY(k),now=min(t,r.end);
   label(name,left,yy,13*px,tint);
   c.save();c.lineCap='butt';
   for(const [from,to,fast] of parts){
     const col=fast?'#ffe9b8':'#e07a20',at=u=>[x0+u*scaleT,yy];
     c.globalAlpha=.28;line(at(from),at(to),col,4*px);
     c.globalAlpha=1;if(now>from)line(at(from),at(min(now,to)),col,4*px)
   }
   c.restore();
   if(t>0)dot([x0+now*scaleT,yy],4.2*px,tint);
   if(t>0&&now>=r.end&&r.end<=first+1e-5)label(even?'同着':'先着',x0+r.end*scaleT+9*px,yy,12.5*px,tint)
 }
 if(idle)say('ゴールまでの距離を変えています');
 else if(travel<first)say('同時に出発');
 else if(even)say('同時に到着');
 else say(delta>0?'まっすぐが先着':'寄り道が先着')
}
function duoMove(p){
 const {f}=drag,z=duo(f);
 const r=cl(2*abs(p[0]-f.O[0]-f.W/2)/f.W,z.low,z.high);
 spread=abs(r-z.tie)*f.W<10*f.px?z.tie:r;
 restartDuo()
}
function noteScreen(){
 const screen=$('#noteInk'),wide=screen.clientWidth,high=screen.clientHeight;
 if(!wide)return null;
 const ratio=min(2,window.devicePixelRatio||1),w=round(wide*ratio),h=round(high*ratio);
 if(screen.width!==w||screen.height!==h){screen.width=w;screen.height=h}
 const ctx=screen.getContext('2d');ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,wide,high);
 const text=(s,x,y,col,align='left')=>{ctx.font='500 13px "Helvetica Neue","Hiragino Kaku Gothic ProN","Yu Gothic",sans-serif';ctx.textAlign=align;ctx.fillStyle=col;ctx.fillText(s,x,y)};
 return {ctx,wide,high,text}
}
// The notes of the first scene: the race taken apart, one idea at a time.
function drawRace(f){
 const {A,B,O,W,H,px,t,v,lo,span}=f,{fastest,straight,via}=paths(f);
 speed=305*cl(hypot(f.W,f.H)/1380,.85,1.55)*.62;
 const close=note<2?straight.end:max(straight.end,fastest.end);
 if(reduced.matches)travel=close;
 else if(!drag){travel+=speed*dt;if(travel>close+speed*1.6)travel=0}
 surface(f);
 label('速い側',O[0]+W*.6,O[1]+H*.1,13*px,'#fff3d6');label('遅い側',O[0]+W*.045,O[1]+H-122*px,13*px,'#fff3d6');
 const now=min(travel,close),w=max(2,1.8*px),beat=straight.end/15;
 const race=(r,prints)=>{
   const col=r===straight?ice[1]:milk;
   c.save();c.globalAlpha=.34;stroke(r.points,col,max(1,px));c.globalAlpha=1;
   if(now>0)stroke(r.part(0,min(now,r.end)),col,w);
   if(prints)for(let u=beat;u<=min(now,r.end)+1e-6;u+=beat)dot(r.at(u),3.4*px,col,'#2b1404',px*.8);
   c.restore();pulse(r);arrival(r,B)
 };
 if(note<3){race(straight,note>0);if(note===2)race(fastest,true)}
 if(note===2){
   const s=noteScreen();
   if(s){
     const {ctx,wide,text}=s,x0=78,k=(wide-x0-48)/straight.end;
     text('かかる時間',12,20,'#d8cdbc');
     [[straight,'まっすぐ',ice[1]],[fastest,'遠回り',milk]].forEach(([r,name,tint],i)=>{
       const y=44+i*26,mid=r.marks[1];text(name,12,y+4,tint);
       for(const [from,to,col] of [[0,mid,'#ffe9b8'],[mid,r.end,'#ef8a2c']]){
         ctx.fillStyle=col;ctx.globalAlpha=.28;ctx.fillRect(x0+from*k,y-3,(to-from)*k,6);ctx.globalAlpha=1;
         if(now>from)ctx.fillRect(x0+from*k,y-3,(min(now,to)-from)*k,6)
       }
       if(r===fastest&&now>=r.end)text('先着',x0+r.end*k+7,y+4,tint)
     })
   }
 }
 if(note===3){
   const best=(f.s(fastest.points[1])-lo)/span,left=.06,right=.94,u=reduced.matches?.3:.5-.44*cos(time*.75),r=via(lo+span*u,'#78f4ed',2.4,9,jade);
   c.save();c.globalAlpha=.75;stroke(fastest.points,milk,max(1,1.2*px));c.restore();
   stroke(r.points,jade[1],w);ember(r.points[1],9*px,jade);ember(fastest.points[1],6*px,white);
   const s=noteScreen();
   if(s){
     const {ctx,wide,high,text}=s,value=x=>via(lo+span*x).end,top=max(value(left),value(right)),low=fastest.end;
     const X=x=>14+(wide-28)*(x-left)/(right-left),Y=z=>high-13-(high-46)*(z-low)/(top-low);
     text('かかる時間',12,20,'#d8cdbc');
     ctx.beginPath();for(let i=0;i<=60;i++){const x=mix(left,right,i/60);ctx.lineTo(X(x),Y(value(x)))}
     ctx.strokeStyle='#ffc76d';ctx.lineWidth=2;ctx.stroke();
     for(const [x,z,col,size] of [[best,low,'#fffef2',4.5],[u,r.end,'#72ffd7',5.5]]){ctx.beginPath();ctx.arc(X(x),Y(z),size,0,T);ctx.fillStyle=col;ctx.fill()}
   }
 }
 if(note===4){
   const P=fastest.points[1],far=min(W,H)*.2,up=addV(P,v,-far*1.25),down=addV(P,v,far*1.25);
   race(fastest,false);
   c.save();c.setLineDash([5*px,5*px]);c.globalAlpha=.75;line(up,down,'#fffbef',px);c.setLineDash([]);
   for(const [end,axis,col] of [[A,up,'#ffe9b8'],[B,down,'#ffc76d']]){
     const from=atan2(axis[1]-P[1],axis[0]-P[0]),to=atan2(end[1]-P[1],end[0]-P[0]);
     let turn=mod(to-from+PI,T)-PI;
     c.globalAlpha=.42;c.beginPath();c.moveTo(...P);c.arc(...P,far*.62,from,from+turn,turn<0);c.closePath();c.fillStyle=col;c.fill();
     c.globalAlpha=1;const m=from+turn/2,q=addV(P,[cos(m),sin(m)],far*.62+17*px);
     label(end===A?'大きい角':'小さい角',q[0],q[1],13*px,'#fffbef',end===A?'right':'left')
   }
   c.restore()
 }
 ember(A,14,white);ember(B,11,white)
}
// A boundary integral, evaluated without the minimum-time solver.
// Equal-amplitude samples. The observation window is Hann tapered.
// Its width scales as sqrt(lambda * aperture), the Fresnel scale.
// Keep the optical distances, trigonometric tables and scratch arrays between frames.
// The integral still uses every one of the original samples and Hann weights.
function release(){
 // Give the pixels back at once; iOS otherwise keeps them until a later collection.
 for(const old of [plate,fog?.canvas])if(old)old.width=old.height=0;
 plate?.remove();fog=null;plate=null;plateKey='';fieldCache=bank=null}
let bank=null,plate=null,plateKey='',lastControl='',nextSweep=0;
function waveBank(f){
 const {A,B,lo,span,s,h}=f;
 const key=[...A,...B,...f.C,angle,n,span,f.px,f.W,f.H].join(',');
 if(bank?.key===key)return bank;
 const xa=(s(A)-lo)/span,xb=(s(B)-lo)/span,ha=h(A)/span,hb=h(B)/span;
 const na=ha>0?n:1,nb=hb>0?n:1;
 const path=u=>na*sqrt((u-xa)**2+ha*ha)+nb*sqrt((u-xb)**2+hb*hb);
 const ref=path(.5),M=cl(round(span/f.px*.68),288,596);
 const rays=seq(M+1,i=>{
   const u=i/M,p=f.P(lo+span*u),length=path(u)*span,first=dist(A,p)*na;
   return {p,u,length,first,x:0,y:0,m:0,
     dx:(p[0]-A[0])/max(first,1e-9),dy:(p[1]-A[1])/max(first,1e-9),
     ex:(B[0]-p[0])/max(length-first,1e-9),ey:(B[1]-p[1])/max(length-first,1e-9)}
 });
 if(!bank){
   const sine=new Float64Array(10241);
   for(let j=0;j<sine.length;j++)sine[j]=sin(T*j/8192);
   bank={sine,re:new Float64Array(29169),im:new Float64Array(29169),
     weights:new Float64Array(1025),lengths:new Float64Array(29169)}
 }
 Object.assign(bank,{key,na,nb,M,rays,path,ref,reflection:ha*hb>0,previousN:0});
 return bank
}
function interference(f,q){
 const g=waveBank(f),{re,im,weights,sine,rays,lengths,path,ref}=g;
 const rel=.30*Math.pow(.00048/.30,q),lambda=f.span*rel;
 const N=max(2048,Math.ceil(14/rel)),radius=max(4,round(.32*sqrt(rel)*N));
 if(g.previousN!==N){
   for(let j=0;j<=N;j++)lengths[j]=path(j/N)-ref;
   g.previousN=N
 }
 const k0=8192/rel;
 for(let j=0;j<=N;j++){
   const x=lengths[j]*k0,k=floor(x),i=k&8191,t=x-k;
   im[j]=sine[i]+t*(sine[i+1]-sine[i]);
   re[j]=sine[i+2048]+t*(sine[i+2049]-sine[i+2048])
 }
 if(g.radius!==radius){
   for(let i=-radius;i<=radius;i++)weights[i+radius]=.5+.5*cos(PI*i/radius)
 }
 function local(u,out={}){
   const k=round(u*N),l=max(0,k-radius),r=min(N,k+radius);
   let x=0,y=0,z=0;
   for(let j=l;j<=r;j++){
     const w=weights[j-k+radius];x+=re[j]*w;y+=im[j]*w;z+=w
   }
   out.x=x/z;out.y=y/z;out.m=sqrt(x*x+y*y)/z;
   if(out.u===undefined){out.k=k;out.l=l;out.r=r}
   return out
 }
 let peak=rays[0];
 for(let i=0;i<rays.length;i++){
   const r=rays[i];local(r.u,r);if(r.m>peak.m)peak=r
 }
 return Object.assign(g,{N,lambda,radius,local,peak})
}
function inspectWave(g,f){
 const {re,im,weights,radius,N}=g;
 // A fingertip can be wider than the last bright fringe.
 const peak=g.peak;
 const selected=peak.m>.4&&abs(probe-peak.u)*f.span<9*f.px?peak.u:probe;
 const {x,y,k,l,r,m}=g.local(selected);
 const p=f.P(f.lo+selected*f.span);
 stroke([f.A,p,f.B],'#99e6ffac',max(1.1*f.px,1.7));ember(p,8*f.px,ice);
 const screen=$('#phaseInk'),ctx=screen.getContext('2d'),W=screen.width,H=screen.height;
 ctx.clearRect(0,0,W,H);
 const phase=time*2.4;
 // Sum of a representative family of sinusoidal waves. The cyan trace
 // is the exact weighted mean over ALL samples, not a selected ray.
 function trace(a,b,color,w){
   ctx.beginPath();ctx.strokeStyle=color;ctx.lineWidth=w;
   const inc=T*2.35*6/W,cs=cos(inc),sn=sin(inc);
   let y0=b*cos(phase)-a*sin(phase),y1=a*cos(phase)+b*sin(phase);
   for(let i=0;i<=W;i+=6){
     ctx.lineTo(i,H*.5+H*.405*y0);
     const y2=y0*cs+y1*sn;y1=y1*cs-y0*sn;y0=y2
   }
   ctx.stroke()
 }
 for(let i=0;i<30;i++){
   const j=round(mix(l,r,(i+.5)/30));
   ctx.globalAlpha=.24*weights[j-k+radius];trace(re[j],im[j],'#ffcb72',1.65)
 }
 ctx.globalAlpha=1;trace(x,y,'#8eeaff',3.2);
 const message='重なり '+round(m*100)+'％\n'+(m>.78?'強め合う':m<.22?'打ち消し合う':'一部が残る');
 if($('#probeText').textContent!==message)$('#probeText').textContent=message
}
// Scrubbing the wavelength repaints this field on every frame. Hundreds of wide
// translucent strokes per repaint overloaded phones, so the light is computed per
// pixel in one reused buffer: the cost is the same at every wavelength.
let fog=null;
function fogBank(f,g){
 const cssW=art.clientWidth,cssH=art.clientHeight,key=[g.key,cssW,cssH].join('|');
 if(fog?.key===key)return fog;
 const fit=min(1,sqrt((cssW<660?9e4:24e4)/(cssW*cssH))),w=max(1,round(cssW*fit)),h=max(1,round(cssH*fit));
 if(!fog||fog.w!==w||fog.h!==h){
   if(fog)fog.canvas.width=fog.canvas.height=0;
   const canvas=layer(w,h),ctx=canvas.getContext('2d'),size=w*h;
   fog={canvas,ctx,w,h,image:ctx.createImageData(w,h),
     beams:seq(2,()=>({index:new Int16Array(size),gain:new Float32Array(size)}))}
 }
 fog.key=key;
 const {C,t,v,lo,span}=f,{M}=g;
 [f.A,f.B].forEach((S,k)=>{
   const {index,gain}=fog.beams[k],hs=f.h(S),ss=f.s(S);
   for(let j=0,o=0;j<h;j++){
     const y=((j+.5)*cssH/h-posY)/scale-C[1];
     for(let i=0;i<w;i++,o++){
       const x=((i+.5)*cssW/w-posX)/scale-C[0];
       // The ray from this end through the pixel, continued to the seam.
       const ratio=(x*v[0]+y*v[1])/hs,along=1-ratio;
       index[o]=-1;
       if(!(ratio>=0&&along>1e-4))continue;
       const s=ss+(x*t[0]+y*t[1]-ss)/along,at=round((s-lo)/span*M);
       if(at<0||at>M)continue;
       index[o]=at;gain[o]=min(400,hypot(s-ss,hs)/(along*abs(hs)))
     }
   }
 });
 return fog
}
function paintFog(f,g){
 const bank=fogBank(f,g),{w,h,image,beams}=bank,{rays,M}=g,{px,span}=f,data=image.data,spacing=span/M;
 const haze=(.043+.045*wave)*cl(1.7*spacing,px,4.5*px)/spacing,core=(.14+.30*wave)*max(.57*px,1.15)/(2*spacing);
 // Running totals: near a ball one pixel spans many samples, so average them all.
 const sum=new Float64Array(M+2),reach=.5*art.clientWidth/scale/w/spacing;
 for(let i=0;i<=M;i++){const e=raw?1:rays[i].m**2;sum[i+1]=sum[i]+(e<.002?0:e)}
 for(let o=0,q=0;o<w*h;o++,q+=4){
   let e=0;
   for(const {index,gain} of beams){
     const i=index[o];if(i<0)continue;
     const r=min(M,round(reach*gain[o])),l=max(0,i-r),n=min(M,i+r)+1;
     e+=(sum[n]-sum[l])/(n-l)*gain[o]
   }
   if(e<1e-6){data[q+3]=0;continue}
   const under=1-exp(-haze*e),over=1-exp(-core*e),low=under*(1-over),all=low+over;
   data[q]=255;data[q+1]=(176*low+245*over)/all;data[q+2]=(95*low+217*over)/all;data[q+3]=255*all
 }
 bank.ctx.putImageData(image,0,0);
 c.save();c.imageSmoothingEnabled=true;
 c.drawImage(bank.canvas,-posX/scale,-posY/scale,art.clientWidth/scale,art.clientHeight/scale);c.restore()
}
// One filled band whose width and brightness follow the envelope along the seam.
function band(f,g,half,opacity,color){
 const {rays,M}=g,{v}=f,shade=c.createLinearGradient(...rays[0].p,...rays[M].p),upper=[],lower=[];
 const stops=new Set(seq(65,i=>round(M*i/64)));if(!raw)for(let d=-6;d<=6;d++)stops.add(cl(rays.indexOf(g.peak)+d,0,M));
 for(const i of [...stops].sort((a,b)=>a-b)){
   const m=raw?1:rays[i].m,a=m<.06?0:cl(opacity(m)),r=half(m);
   shade.addColorStop(i/M,color+round(a*255).toString(16).padStart(2,'0'));
   upper.push(addV(rays[i].p,v,-r));lower.unshift(addV(rays[i].p,v,r))
 }
 stroke([...upper,...lower],null,0,true,shade)
}
function inkField(f,g){
 const {A,B,px,span}=f,{rays,M}=g,spacing=span/M;
 surface(f);
 paintFog(f,g);
 c.save();
 // A sparse fan of single paths, drawn as one stroke.
 c.globalAlpha=raw?.3:.046+.072*(1-wave);
 c.beginPath();c.strokeStyle='#ffcd82';c.lineWidth=max(.65*px,1);
 for(let i=0,back=max(1,round(M/(raw?48:96)));i<=M;i+=back){
   const p=rays[i].p;c.moveTo(A[0],A[1]);c.lineTo(p[0],p[1]);c.lineTo(B[0],B[1])
 }
 c.stroke();c.globalAlpha=1;
 const slim=raw?1e9:px+.5*cl(.45*sqrt(g.lambda*span),5*px,170*px);
 band(f,g,m=>min(slim,px*(3.5+6.5*m)),m=>1-exp(-.18*m*m*(1+px*(7+13*m)/spacing)),'#ffc36d');
 band(f,g,()=>max(px,1.25),m=>.62*m*m,milk);
 c.restore();
 if(!raw&&g.peak.m>.06){
   const center=g.peak.p,spread=cl(.45*sqrt(g.lambda*span),5*px,170*px);
   c.save();c.translate(...center);c.rotate(angle);c.scale(1,min(.5,11*px/spread));
   c.globalAlpha=g.peak.m*g.peak.m;
   glow([0,0],spread,'#fff7d9f0');glow([0,0],spread*.52,'#fffef5f8');c.restore()
 }
 ember(A,16,white);ember(B,14,white)
}
// The wave itself, at a fixed scale of length. Paths differ by the same amount
// at every wavelength; only the size of a wave next to that amount changes.
function drawLesson(){
 const s=noteScreen();if(!s)return;
 const {ctx,wide,high,text}=s;
 const gap=min(44,wide*.12),length=gap*9*Math.pow(.6/9,wave),count=9,x0=14,x1=wide-14;
 const curve=(y,size,delays,col,width,alpha)=>{
   ctx.beginPath();ctx.strokeStyle=col;ctx.lineWidth=width;ctx.globalAlpha=alpha;
   for(let x=x0;x<=x1;x+=1.5){let z=0;for(const d of delays)z+=cos(T*(x-x0-gap-d)/length);ctx.lineTo(x,y-size*z/delays.length)}
   ctx.stroke();ctx.globalAlpha=1
 };
 const span=(a,b,y,col)=>{ctx.strokeStyle=col;ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(a,y-5);ctx.lineTo(a,y+5);ctx.moveTo(a,y);ctx.lineTo(b,y);ctx.moveTo(b,y-5);ctx.lineTo(b,y+5);ctx.stroke()};
 if(note===1){
   curve(high*.62,high*.24,[0],'#8eeaff',2.6,1);
   const from=x0+gap,to=from+length;
   if(to<=x1){span(from,to,high*.22,'#ffc76d');to-from>54?text('波長',(from+to)/2,high*.22-8,'#ffc76d','center'):text('波長',to+9,high*.22+4,'#ffc76d')}
   else{span(from,x1,high*.22,'#ffc76d');text('波長',(from+x1)/2,high*.22-8,'#ffc76d','center')}
 }else{
   const delays=seq(count,i=>gap*i/(count-1)),row=high*.42,size=high*.17;
   ctx.fillStyle='#ffc76d22';ctx.fillRect(x0+gap,high*.17,gap,high*.45);
   for(const d of delays)curve(row,size,[d],'#ffc76d',1.2,.62);
   curve(high*.82,size,delays,'#8eeaff',2.8,1);
   span(x0+gap,x0+2*gap,high*.13,'#ffe0a3');
   text('ずれは、波 '+(gap/length).toFixed(1)+' 個分',x0+2*gap+10,high*.13+4,'#ffe0a3');
   text('足した波',x1,high*.7,'#8eeaff','right')
 }
}
function drawWaves(f){
 if(auto&&!drag){
   clock=mod(clock+dt,23);
   if(time>=nextSweep){
     nextSweep=time+.047;
     wave=.08+.92*(smooth((clock-1.2)/10.6)-smooth((clock-15.9)/6.2))
   }
 }
 if(sweep&&!drag){
   clock=mod(clock+dt,note===2?8.5:8);
   if(time>=nextSweep){nextSweep=time+.047;wave=note===2?.04+.96*(smooth((clock-1)/3)-smooth((clock-5.5)/2.5)):.3+.7*smooth(clock/5)}
 }
 if(probeAuto){
   const {fastest}=paths(f),near=(f.s(fastest.points[1])-f.lo)/f.span;
   probe=note===3?cl(near,.02,.98):near<.5?near+.24:near-.24
 }
 const {A,B,span,px}=f,q=round(wave*1000),geometry=waveBank(f);
 const key=geometry.key+'|'+q;
 if(fieldCache?.stamp!==key){
   fieldCache=interference(f,q/1000);fieldCache.stamp=key
 }
 const g=fieldCache,{rays,M,lambda}=g;
 if(lastControl!==key||rail.valueAsNumber!==q){
   slider(wave,'境界の長さの約 '+(lambda/span*100).toPrecision(2)+' パーセント');lastControl=key
 }
 const paintKey=key+'|'+raw+'|'+art.width+'|'+art.height+'|'+(drag?.kind==='spin'?drag.side:'');
 if(plateKey!==paintKey){
   if(!plate){
     plate=layer(art.width,art.height);
     plate.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
     plate.setAttribute('aria-hidden','true');art.before(plate)
   }
   if(plate.width!==art.width||plate.height!==art.height){plate.width=art.width;plate.height=art.height}
   const main=c;
   try{
     c=plate.getContext('2d');c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,plate.width,plate.height);
     c.setTransform(main.getTransform());c.lineCap=c.lineJoin='round';inkField(f,g);
     plateKey=paintKey
   }finally{c=main}
 }

 // Join neighbouring samples on each equal-time wavefront.
 // Short strokes preserve isolated contributions near the stationary path.
 const period=span*.32,offset=mod(time*.896,1)*period;
 c.save();c.strokeStyle='#fff3d0';c.lineWidth=px*(1.15+1.22*wave);
 let longest=0;
 for(const r of rays)longest=max(longest,r.length);
 for(let l=0,d=offset;l<18&&d<=longest;l++,d+=period){
   let level=0;
   for(let i=0;i<=M;i+=2){
     const r=rays[i],v=d>r.length?0:raw?8:round(8*r.m*r.m);
     if(!v&&!level)continue;
     const u=d-r.first;
     const x=u<=0?A[0]+r.dx*d:r.p[0]+r.ex*u;
     const y=u<=0?A[1]+r.dy*d:r.p[1]+r.ey*u;
     if(level&&d<=r.length)c.lineTo(x,y);
     if(v!==level){
       if(level)c.stroke();
       if(v){c.globalAlpha=(.62+.22*wave)*v/8;c.beginPath();c.moveTo(x,y);c.lineTo(x+.01,y)}
       level=v
     }
   }
   if(level)c.stroke()
 }
 c.restore();
 if(probe!=null)inspectWave(g,f);
 if(note===1||note===2)drawLesson();
 const m=raw?'全経路を同じ重みで表示':g.reflection?'同じ層の二点  ·  反射の道を観察中':wave<.29?'長い波  ·  広い範囲で強め合う':wave<.72?'波がずれた道から暗くなる':'短い波  ·  波がそろう道だけが明るい';
 say(m)
}

return {stage,release,current:()=>chapter,bounds(){let f=frame();return [f.O,[f.O[0]+f.W,f.O[1]+f.H]]},draw(){
 const f=frame(),{A,B}=f;
 if(chapter===1)return drawDuo(f);
 if(chapter===2)return drawWaves(f);
 if(note!==null)return drawRace(f);
 const {fastest,straight,chosen,candidates,same,edge,crossing}=paths(f);
 speed=305*cl(hypot(f.W,f.H)/1380,.85,1.55);
 const cycle=max(straight.end,fastest.end,chosen?.end??0,...candidates.map(r=>r.end))+speed*.30;
 advance(fastest.end,straight.end,cycle);
 duration=max(1,cycle-speed*.30);
 slider(travel/duration,'到着までの '+round(100*cl(travel/duration))+' パーセント');
 const ticks=$('#ticks'),layout='time'+fastest.end+'/'+straight.end+'/'+duration;
 if(ticks.dataset.d!==layout||!ticks.childElementCount){
   ticks.dataset.d=layout;ticks.replaceChildren();
   for(const r of [fastest,straight]){
     const mark=document.createElement('i');mark.style.left=100*r.end/duration+'%';
     mark.style.background=r===straight?'#8eeaff':'#fff4c4';ticks.append(mark)
   }
 }
 surface(f);
 for(let r of candidates){stroke(r.points,r.col,r.w);pulse(r)}
 if(chosen){stroke(chosen.points,chosen.col,chosen.w);ember(chosen.points[1],8,jade);pulse(chosen)}
 if(!same){c.setLineDash([7,7]);line(A,B,straight.col,straight.w);c.setLineDash([])}
 stroke(fastest.points,fastest.col,fastest.w);
 ember(A,drag?.kind==='start'?19:14,white);ember(B,drag?.kind==='finish'?18:11,white);
 pulse(fastest);arrival(fastest,B);
 if(!same){pulse(straight);arrival(straight,B)}
 const extra=r=>fastest.end>1e-6?max(0,(r.end/fastest.end-1)*100):0;
 const gap=extra(straight);
 const delay=r=>extra(r)<.05?'ほぼ同時':extra(r).toFixed(1)+'％ 遅れ';
 let msg;
 if(!bet&&travel===0)msg='青は近道、白は遠回り';
 else if(dist(A,B)<1e-5)msg='出発点と行き先が同じです';
 else if(same)msg=travel<fastest.end?'白と青は同じ道を進みます':'白と青が同時に到着';
 else if(travel<fastest.end)msg=travel>=fastest.end-46?'ゴール直前':'白と青が同時に出発';
 else if(travel<straight.end)msg='白が到着　青はまだ途中';
 else{
   msg=gap<.05?'白と青はほぼ同時に到着':'白が先着　青は '+delay(straight);
   if(bet&&bet!=='seen'){
     const right=bet==='white'&&gap>=.05;
     setHint((right?'予想どおり、遠回りした白が先でした。':'先に着いたのは、遠回りした白でした。')+'光の玉や境目を動かして、青が追いつく置き方を探せますか。');
     root.dataset.prediction=right?'right':'surprised';bet='seen'
   }
 }
 if(same&&bet==='seen'&&!drag&&travel>=fastest.end){
   setHint('同着です。近道がいちばん速くなるのは、光の玉と境目がどんな位置にあるときでしょう。');
   root.dataset.prediction='matched'
 }
 if(edge&&travel<fastest.end-46)msg='白は速い側へ寄り道しています';
 if(chosen&&fastest.end>1e-6)msg='直進は'+(same?'最速':delay(straight))+'　選んだ道は'+delay(chosen);
 if(drag?.moved)msg=({spin:'境目を回転',shift:'境目を移動',start:'出発点を移動',finish:'行き先を移動'})[drag.kind]??msg;
 say(msg)},
resume(){bet??='seen'},
buttons:()=>chapter===1?[
 ...['近く','同着','遠く'].map((name,i)=>{const k=[0,2,1][i];return [name,()=>choose(k),!tween&&distanceNow()===k]}),
 ['解説',()=>showNote(0)]
 ]:chapter===2?[
 ['速さの差 '+(n===1?'なし':n.toFixed(1)+'倍'),()=>{n=({1:1.3,1.3:1.6,1.6:2,2:1})[n]}],
 [raw?'干渉':'全経路',()=>{raw=!raw;autoSet(false)},raw],
 ['解説',()=>showNote(0)]
 ]:!bet?[
 ['青が先',()=>{bet='blue';travel=0;run(true)}],['白が先',()=>{bet='white';travel=0;run(true)}],['解説',()=>showNote(0)]
 ]:[['速さの差 '+(n===1?'なし':n.toFixed(1)+'倍'),()=>{n=({1:1.3,1.3:1.6,1.6:2,2:1})[n];travel=0;run(true)}],['もう一度',()=>{travel=0;run(true)}],['解説',()=>showNote(0)]],
grips(p){
 // In the second scene both balls move sideways only; the first scene's notes play by themselves.
 if(chapter===1||(chapter===0&&note!==null))return false;
 const f=frame(),{px,A,B,ends}=f;
 return min(dist(p,A),dist(p,B))<31*px||min(dist(p,ends[0]),dist(p,ends[1]))<30*px||(chapter===0&&abs(f.h(p))<13*px)
},
down(p){
 if(chapter===0&&note!==null)return;
 const f=frame(),{px,span,s,lo,h,A,B,mid,ends}=f;
 if(chapter===1){
   drag={f,p};autoSet(false);tween=null;run(true);duoMove(p);return
 }
 const da=dist(p,A),db=dist(p,B),edgeDist=min(dist(p,ends[0]),dist(p,ends[1]));
 const u=(s(p)-lo)/span,band=21*px;
 let kind,side=u<.5?0:1;
 if(min(da,db)<31*px&&min(da,db)<=edgeDist+7*px)kind=da<db?'start':'finish';
 else if(abs(h(p))<band&&(u<.24||u>.76))kind='spin';
 else if(abs(h(p))<band)kind='line';
 else kind='field';
 if(chapter===2&&kind==='line'){
   kind='probe';probe=cl(u);probeAuto=false;autoSet(false);$('#probeArea').hidden=false
 }
 drag={f,p,kind,side,angle,moved:false};
},
move(p){
 if(!drag)return;
 if(chapter===1){duoMove(p);return}
 if(drag.kind==='probe'){const f=drag.f;probe=cl((f.s(p)-f.lo)/f.span);return}
 const d=drag,f=d.f,{px,W,H,O,rel,t,v,P,lo,span,s,mid}=f;
 const dx=p[0]-d.p[0],dy=p[1]-d.p[1],du=proj(p,d.p,t),dv=proj(p,d.p,v);
 if(!d.moved&&hypot(dx,dy)<4*px)return;
 d.moved=true;
 if(d.kind==='line')d.kind=abs(du)>abs(dv)*1.15?'route':'shift';
 if(d.kind==='field')d.kind='shift';
 if(d.kind==='start'||d.kind==='finish'){
   let q=d.kind==='start'?f.A:f.B;
   const next=inside(f,[q[0]+dx,q[1]+dy]);
   if(d.kind==='start')a=next;else b=next
 }else if(d.kind==='route'){
   test=cl((s(p)-lo)/span,.005,.995)
 }else if(d.kind==='spin'){
   if(dist(p,mid)>16*px){
     angle=d.angle+atan2(p[1]-mid[1],p[0]-mid[0])-atan2(d.p[1]-mid[1],d.p[0]-mid[0]);
     center=rel(mid)
   }
 }else{
   // Move by the finger's displacement without snapping the seam to the finger.
   let inset=min(32*px,W*.14,H*.14);
   const reach=(W/2-inset)*abs(v[0])+(H/2-inset)*abs(v[1]);
   const dist0=proj(f.C,f.at([.5,.5]),v),k=cl((dist0+dv)/reach,-1,1);
   center=rel(f.at([.5+k*Math.sign(v[0])*(.5-inset/W),.5+k*Math.sign(v[1])*(.5-inset/H)]))
 }
},
up(p){
 if(!drag)return;
 if(chapter===1){drag=null;restartDuo();return}
 const {kind,f,moved}=drag;
 if(!moved&&p){
   if(kind==='field')b=inside(f,p);
   else if(chapter===2&&kind==='spin'){probe=cl((f.s(p)-f.lo)/f.span);probeAuto=false;autoSet(false);$('#probeArea').hidden=false}
   else if(kind==='line'||kind==='spin'){
     const u=cl((f.s(p)-f.lo)/f.span,.005,.995);
     test=test!==null&&abs(test-u)*f.span<20*f.px?null:u
   }
 }
 drag=null;if(!paused)travel=0
},
cancel(){drag=null}
}}
function fit(){
 const w=art.clientWidth,h=art.clientHeight;
 if(!w||!h)return;
 const ratio=min(window.devicePixelRatio||1,scene.current()===2?1.6:2.5);
 art.width=round(w*ratio);art.height=round(h*ratio);px=art.width/w;py=art.height/h;
 scale=w<660&&h/w>.8?min(w/996,h/610):min(w/1020,h/614);
 posX=w/2-500*scale;posY=h/2-300*scale;paint()
}
function paint(){
 waveDirty=false;
 c.setTransform(px,0,0,py,0,0);c.clearRect(0,0,art.clientWidth,art.clientHeight);
 c.save();c.translate(posX,posY);c.scale(scale,scale);c.lineCap='round';c.lineJoin='round';scene.draw();
 if(cursor){dot(cursor,11,null,accent,2);dot(cursor,4,ink)}
 c.restore();dt=0
}
function requestPaint(){if(scene.current()===2)waveDirty=true;else paint()}
function frames(t){
 if(waveDirty&&paused)paint();
 const delta=cl((t-lastFrame)/1000,0,.06);lastFrame=t;
 if(!paused&&onScreen&&!document.hidden){
  dt+=delta;
  if(waveDirty||t-lastPaint>=1000/60-.7){lastPaint=t;time+=dt;paint()}
 }
 requestAnimationFrame(frames)
}
function open(chapter=0){
 scene?.release();active=cursor=null;time=dt=0;delete root.dataset.prediction;
 scene=build();scene.stage(chapter);controls();fit()
}
function point(e){const b=art.getBoundingClientRect();return [(e.clientX-b.left-posX)/scale,(e.clientY-b.top-posY)/scale]}
// A finger that lands on a ball or a handle moves it. Anywhere else a vertical
// swipe scrolls the page; a tap or a sideways drag still reaches the picture.
let waiting=null;
function press(p){scene.down?.(p);controls();paint()}
art.onpointerdown=e=>{
 if(active!=null)return;
 cursor=null;active=e.pointerId;const p=point(e);
 if(e.pointerType==='touch'&&!scene.grips(p)){waiting={p,x:e.clientX,y:e.clientY};return}
 art.setPointerCapture(active);press(p)
};
art.addEventListener('touchstart',e=>{if(e.touches.length===1&&scene.grips(point(e.touches[0])))e.preventDefault()},{passive:false,signal:life.signal});
// iOS Safari can select nearby page text on a long press over the canvas.
document.addEventListener('selectstart',e=>{if(active!=null)e.preventDefault()},{signal:life.signal});
art.onpointermove=e=>{
 if(active!==e.pointerId)return;
 if(waiting){
   const dx=abs(e.clientX-waiting.x),dy=abs(e.clientY-waiting.y);
   if(max(dx,dy)<8)return;
   if(dy>=dx){waiting=null;active=null;return}
   art.setPointerCapture(active);press(waiting.p);waiting=null
 }
 scene.move?.(point(e));requestPaint()
};
art.onpointerup=art.onpointercancel=e=>{
 if(active!==e.pointerId)return;
 const cancelled=e.type==='pointercancel',held=waiting;waiting=null;
 if(held){if(cancelled){active=null;return}press(held.p)}
 if(cancelled&&scene.cancel)scene.cancel();else scene.up?.(point(e));
 active=null;controls();paint()
};
art.onkeydown=e=>{if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Enter'].includes(e.key))return;e.preventDefault();cursor??=[500,300];let step=e.shiftKey?5:24;if(e.key==='Enter'){if(active==='key'){scene.up?.(cursor);active=null}else{active='key';scene.down?.(cursor)}}else{let [low,high]=scene.bounds?.()??[[0,0],[1000,600]];cursor=[cl(cursor[0]+(e.key==='ArrowLeft'?-step:e.key==='ArrowRight'?step:0),low[0],high[0]),cl(cursor[1]+(e.key==='ArrowUp'?-step:e.key==='ArrowDown'?step:0),low[1],high[1])];if(active==='key')scene.move?.(cursor)}controls();paint()};
art.onblur=()=>{if(active==='key'){scene.up?.(cursor);active=null}cursor=null;paint()};
$('#play').onclick=()=>{if(paused)scene.resume?.();run(paused);controls();paint()};
$('#reset').onclick=()=>open(scene.current());

life.onEnd(()=>scene?.release());
open();
const observer=new ResizeObserver(fit);
observer.observe(art);life.onEnd(()=>observer.disconnect());
// Rest while the reader is further down the page.
const sight=new IntersectionObserver(entries=>{onScreen=entries[entries.length-1].isIntersecting});
sight.observe(art);life.onEnd(()=>sight.disconnect());
requestAnimationFrame(frames);
root.dataset.ready='true';
return {destroy(){life.end();root.replaceChildren();delete root.dataset.ready}};
}
