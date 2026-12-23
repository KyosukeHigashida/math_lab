import {splitting} from './splitting.js'
import {section,fiberCoordinates,unit} from './model.js'
import {unfold,sliceView,pairView,chooseSlice,sectionExample,pickArc} from './atlas.js'
import {pi,tau,rad,sin,cos,sqrt,hypot,atan2,abs,asin,clamp,wrap,angle,dot,add,mul,base,lift,project,inverse,hopf,fiber,onRing,toPhase,cut,frame} from './model.js'
import {white,mint,gold,violet,css,color,clear,point,path,renderer} from './render.js'
const $=id=>document.getElementById(id),one=s=>document.querySelector(s)
const mesh=$('mesh'),front=$('front'),globe=$('globe')
let drawMesh
function startRenderer(){
 try{drawMesh=renderer(mesh)}catch(e){
 const next=mesh.cloneNode();mesh.replaceWith(next)
 const orig=next.getContext.bind(next);next.getContext=(type,opts)=>type==='2d'?orig(type,opts):null
 drawMesh=renderer(next)
 }}
startRenderer()
mesh.addEventListener('webglcontextrestored',()=>{startRenderer();dirty=true})
const icons={
 play:'<path fill="currentColor" stroke="none" d="M7 4l13 8-13 8z"/>',
 pause:'<path stroke-width="3" d="M8 6v12M16 6v12"/>',
 reset:'<path d="M3 4v6h6M3.5 10a8.8 8.8 0 1 1 1 7"/>',
 focus:'<path d="M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5"/>',
 close:'<path d="M5 5l14 14M5 19L19 5"/>',
 plus:'<circle cx="10" cy="10" r="6.8"/><path d="M15 15l6 6M7 10h6m-3-3v6"/>',
 minus:'<circle cx="10" cy="10" r="6.8"/><path d="M15 15l6 6M7 10h6"/>',
 book:'<path d="M2 5q5-2 10 1 5-3 10-1v14q-5-2-10 1-5-3-10-1zM12 6v14"/>',
 drag:'<ellipse cx="12" cy="12" rx="10" ry="5" transform="rotate(-32 12 12)"/><ellipse cx="12" cy="12" rx="5" ry="10" transform="rotate(-32 12 12)"/>'}
const icon=i=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[i]+'</svg>'
const button=(id,i,label,fn)=>{let b=$(id);b.innerHTML=icon(i);b.title=label;b.setAttribute('aria-label',label);b.onclick=fn}
const scenes=[
 ['輪の束','HOPF FIBRATION','ホップファイブレーション','いま見えているのは、地図の一本の緯線から生まれた輪の束。','ドラッグで回転　·　輪に触れて選択','輪に触れると、地図で対応する点が光ります。<strong>白い点</strong>を上下に動かすと、束ごと姿が変わります。'],
 ['一本の輪','THE FIBER','一周しても、動かない点','光を動かすと二本の針が一緒に回ります。地図の点はどうでしょう。','橙が一周の出発点　·　光をドラッグ','<em>左の針だけ</em>を回そう。二本の長さで緯度が、向きの差で経度が決まります。'],
 ['二本の絡み','HOPF LINK','輪と輪のあいだ','水色の輪に膜を張ろう。橙の輪は膜を何回貫くでしょう。','ドラッグで回転　·　輪をタップして選択','地図の<em>水色</em>と<b>橙色</b>の点を動かせます。二点を近づけても、絡みはほどけるでしょうか。'],
 ['輪を織る','FROM CIRCLES TO A TORUS','点を並べ、輪を織る','一本の緯線をたどると、ドーナツの表面が見えてきます。','ドラッグで回転　·　輪に触れて選択','つまみを動かすと、点の数だけ輪が増えます。<em>層を重ねる</em>と、別の緯度の面も現れます。'],
 ['空間を探る','INVERSE IMAGE','ここを通る輪は？','方眼は、輪のある空間に差し込んだ一枚の平面です。','方眼の中で点を移動　·　外側で回転','方眼のどこに触れても、そこを通る輪は一本。<b>中心軸</b>に点を置くと、何が起こるでしょう。'],
 ['立体射影','STEREOGRAPHIC PROJECTION','直線に見える輪','ここまで見た立体は、三次元球面を私たちの空間に写した姿です。','ドラッグで回転　·　拡大縮小で遠くを見る','<b>南極へ</b>近づくと、橙の輪はどこまで広がるでしょう。水色の輪は北極のものです。'],
 ['三次元球面','THE THREE-SPHERE','三次元球面を切る','ふつうの球面を切ると、切り口は円。次元を一つ上げると？','断面をタップして点を選択　·　ドラッグで回転',''],
 ['二つのトーラス','','','','','']
]
const stages=['bundle','fiber','link','torus','space','projection','s3','swap']
let atlas,atlasGeo,transfer
const mapTitle=one('.mapHead'),mapLabel=globe.getAttribute('aria-label'),sceneLabel=front.getAttribute('aria-label')
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
let s,mode=0,run=!reduced,focus=false,dirty=true,time=0,last=0,lastDraw=0,drag=null,mapDrag=null,
 rings=[],cam,W,H,scale,depth,G,active,probe,marker,motion,transition,labels=[]
const defaults=()=>({l:10*rad,p:-.56,t:-.7,n:76,l2:25*rad,p2:2.3,sel:0,disk:false,zoom:1,yaw:-.29,pitch:.58,roll:.31,mapyaw:1.57,span:1,layer:false,x:.85,y:-.24,z:0,follow:false})
const solids=splitting({setRun,redraw:()=>{dirty=true},getState:()=>s,advance:()=>scene(0),reduced})
const tabs=scenes.map((item,i)=>{
 let b=document.createElement('button');b.textContent=item[0];one('nav').append(b)
 b.onclick=()=>{if(i!==mode)scene(i);else if(mode===6)changeAtlas(!atlas);else if(mode===7)solids.enter(!s.cycles)};return b
})
function setRun(x){run=x;button('play',x?'pause':'play',x?'アニメーションを停止':'アニメーションを再生',()=>setRun(!run));dirty=true}
function setFocus(){
 focus=!focus;document.body.classList.toggle('focused',focus)
 button('focus',focus?'close':'focus',focus?'鑑賞を終える':'立体だけを見る',setFocus)
 window.scrollTo(0,0);dirty=true
}
button('reset','reset','この場面を初期状態に戻す',()=>scene(mode,true))
button('focus','focus','立体だけを見る',setFocus)
button('plus','plus','拡大',()=>zoom(1.2));button('minus','minus','縮小',()=>zoom(1/1.2))
function zoom(f){s.zoom=clamp(s.zoom*f,mode===7?.46:mode===6?.55:.08,mode===7&&s.cycles?1.1:mode===6&&atlas?1.11:6);dirty=true}
$('read').innerHTML=icon('book')+'解説を読む'
$('read').onclick=()=>{
 const tgt=$(['notes','needlesNote','linkNote','torusNote','spaceNote','projectionNote','totalNote',mode===7&&s.cycles?'cyclesNote':'swapNote'][mode])
 tgt.scrollIntoView({behavior:reduced?'instant':'smooth'})
 $('floatBack').hidden=false
}
window.addEventListener('scroll',()=>{$('floatBack').hidden=scrollY<innerHeight*.65},{passive:true})
$('floatBack').onclick=()=>window.scrollTo({top:0,behavior:reduced?'instant':'smooth'})
$('back').onclick=()=>window.scrollTo({top:0,behavior:reduced?'instant':'smooth'})
$('next').onclick=()=>scene((mode+1)%scenes.length)
function range(k,title,min,max,step=1){
 return '<label>'+title+'<input type="range" id="'+k+'" min="'+min+'" max="'+max+'" step="'+step+'" aria-label="'+title+'"><output id="'+k+'Out" for="'+k+'"></output></label>'
}
function choices(...pairs){return '<div class="choices">'+pairs.map(([id,name])=>'<button id="'+id+'">'+name+'</button>').join('')+'</div>'}
const lat=(lo=-65,hi=72)=>range('l','緯度',lo,hi)
const dial='<canvas id="needles" tabindex="0" aria-label="左の針と右の針。左右キーで共通回転、上下キーで左だけ回転"></canvas>'
function scene(i,reset=false,target){
 transfer=null
 const wasAtlas=atlas,showCycles=i===7&&(target??(reset&&s?.cycles))
 if(!reset||target!==undefined)atlas=target??(i===6&&mode===5)
 const hash=showCycles?'#cycles':i===6&&atlas?'#balls':'#'+stages[i]
 if(location.hash!==hash)history.replaceState(null,'',hash)
 document.body.classList.toggle('total',i===6)
 document.body.classList.toggle('solids',i===7)
 $('splitTabs').hidden=true
 $('toTori').hidden=i!==6
 $('toTori').onclick=()=>scene(7)
 $('atlasTabs').hidden=true
 $('next').onclick=()=>scene((mode+1)%scenes.length)
 mapTitle.innerHTML='<span>球面の地図</span><span class="math">S²</span>'
 globe.setAttribute('aria-label',mapLabel);front.setAttribute('aria-label',sceneLabel)
 const old=s,prev=mode
 transition=i===1&&prev===0&&!reset&&!reduced&&old?{start:performance.now(),amount:0,initial:scale,others:rings.filter(r=>!r.chosen),yaw:old.yaw,pitch:old.pitch}:null
 mode=i;s=defaults();motion=null;drag=null;mapDrag=null;dirty=true
 if(old&&!reset){
 if(prev===6&&old.direction&&!wasAtlas)Object.assign(old,fiberCoordinates(section(sin(old.elevation),old.direction)))
 s.p=old.sel?old.p2:old.p;s.l=clamp(old.sel?old.l2:old.l,-65*rad,72*rad)
 s.t=old.t;s.mapyaw=old.mapyaw
 if([0,1,3].includes(prev)&&[0,1,3].includes(i)){s.yaw=old.yaw;s.pitch=old.pitch;s.roll=old.roll}
 }
 if(i===1&&!transition){s.yaw=s.p-.60;s.pitch=.61}
 if(i===2){
 s.l=clamp(s.l,-.64,.82);s.p2=s.p+2.45;s.l2=-.12;s.pitch=.57;s.yaw=s.p-.10;s.roll=.14;s.mapyaw=s.p+pi/2+1.225
 }
 if(i===3){s.span=1;if(!reset&&!reduced&&run){motion={type:'weave',ms:6200}}}
 if(i===4){s.pitch=.68;s.yaw=.4;s.roll=0;probeUpdate()}
 if(i===5){
 s.l=(prev===4||prev===6)&&old&&!reset?clamp(old.l,-pi/2,75*rad):-.30
 if((prev!==4&&prev!==6)||reset)s.p=-.6
 s.pitch=.36;s.yaw=0;s.roll=0
 }
 if(i===6){
 atlasGeo=null
 s.zoom=1;s.roll=-.18;s.pitch=.38;s.field=true
 if(old&&!reset){
 s.l=old.sel?old.l2:old.l
 s.p=old.sel?old.p2:old.p
 s.t=old.t
 }
 s.yaw=s.p-.78
 setSectionFromPoint()
 }
 let [name,en,title,lead,cue,hint]=scenes[i]
 tabs.forEach((b,j)=>{if(i===j)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current')})
 const nav=one('nav');nav.scrollLeft=tabs[i].offsetLeft-nav.offsetLeft-nav.clientWidth*.5+tabs[i].offsetWidth*.5
 $('eyebrow').textContent=en;one('h1').textContent=title;$('lead').textContent=lead
 $('cue').innerHTML=icon('drag')+cue;$('hint').innerHTML=hint
 $('next').textContent=['一本を取り出す','二本を比べる','輪を織る','空間を探る','投影を見る','元の輪を追う','輪の束に戻る'][i]
 if(i===7){
 $('status').textContent=''
 labels=[];solids.enter(showCycles)
 setRun(reset?!reduced:run)
 window.scrollTo(0,0)
 return
 }
 $('dynamic').innerHTML=[
 lat()+range('n','輪の数',6,144),
 dial+range('t','一周',0,360),
 choices(['disk','膜を張る'],['exchange','もう一方を選ぶ'])+'<div class="number" id="linkInfo"></div>',
 range('span','緯線をたどる',1,72)+choices(['weave','一本から織る'],['layer','層を重ねる']),
 range('z','高さ',-2,2,.01)+choices(['axis','中心軸に置く'],['free','別の点へ']),
 lat(-90,75)+choices(['south','南極へ'],['equator','赤道へ'])+'<div id="radius" class="number"></div>',
 ''
 ][i]
 if(i===6)atlasUI()
 labels=i===6?[]:[...one('.controls').querySelectorAll('input')]
 for(const el of labels)el.oninput=()=>{
 const k=el.id;transition=null;motion=null;dirty=true
 if(k==='span'&&s.origin!=null&&wrap(s.p-s.origin)*72/tau>+el.value-.5)s.p=s.origin
 s[k]=+el.value*(['l','t'].includes(k)?rad:1)
 if(k==='t')setRun(false)
 if(k==='z')probeUpdate()
 sync()
 }
 $('status').textContent=''
 if(i===1)wireDial($('needles'),false)
 if(i===2){
 $('disk').onclick=()=>{s.disk=!s.disk;sync();dirty=true}
 $('exchange').onclick=()=>{s.sel=1-s.sel;centerMap();sync();dirty=true}
 }
 if(i===3){
 $('weave').onclick=()=>{s.layer=false;s.origin=s.p;s.span=1;motion={type:'weave',ms:6200};setRun(true);sync()}
 $('layer').onclick=()=>{s.layer=!s.layer;if(s.layer){s.l=clamp(s.l,-.60,.69);motion=null}dirty=true;sync()}
 }
 if(i===4){
 $('axis').onclick=()=>{s.x=s.y=0;probeUpdate();dirty=true}
 $('free').onclick=()=>{s.x=3*Math.random()-1.5;s.y=3*Math.random()-1.5;probeUpdate();dirty=true}
 }
 if(i===5){
 for(const [key,to] of [['south',-pi/2],['equator',0]])$(key).onclick=()=>{
 motion={type:'l',from:s.l,to,ms:reduced?1:2600};setRun(true)
 }}
 centerMap();setRun(reset?!reduced:run);sync()
 if(window.scrollY>0)window.scrollTo(0,0)
}
function centerv(){return s.sel?[s.l2,s.p2]:[s.l,s.p]}
function centerMap(){
 const [l,p]=centerv()
 if(mode===2){
  const d=angle(s.p2-s.p)
  s.mapyaw=s.p+pi/2+d*.5
 }else if(abs(angle(p+pi/2-s.mapyaw))>1.36)s.mapyaw=p+pi/2-Math.sign(angle(p+pi/2-s.mapyaw))*.86
}
function sync(){
 for(const el of labels){
 let k=el.id,v=k==='t'?(s.t===tau?360:wrap(s.t)/rad):k==='l'?s.l/rad:s[k]
 el.value=v;paintSlider(el)
 $(k+'Out').textContent=k==='z'?v.toFixed(2):Math.round(v)+(['l','t'].includes(k)?'°':'')
 }
 if(mode===2){
 $('disk').textContent=s.disk?'膜を外す':'膜を張る';$('disk').setAttribute('aria-pressed',s.disk)
 $('linkInfo').innerHTML=s.disk?'膜を貫く点<span>'+(cut(fiber(s.l,s.p),fiber(s.l2,s.p2))?'1 か所':'判定中')+'</span>':'選択中'+(s.sel?'<b>橙の輪</b>':'<em>水色の輪</em>')
 }
 if(mode===6){atlasSync();return}
 if(mode===3){
 const msg=s.layer?'三本の緯線に対応する、三つの面です。つまみで中央の層の輪を増減できます。':scenes[3][5]
 if($('hint').innerHTML!==msg)$('hint').innerHTML=msg
 $('layer').setAttribute('aria-pressed',s.layer);$('layer').textContent=s.layer?'一層に戻す':'層を重ねる'}
 if(mode===5){
 const f=fiber(s.l,s.p)
 const hint=f.line?'投影の起点を通る輪です。その一点だけが無限遠に移り、残りが直線に見えます。':scenes[5][5]
 if($('hint').innerHTML!==hint)$('hint').innerHTML=hint
 $('radius').innerHTML='投影後の半径<span>'+(f.line?'直線':f.r.toFixed(2))+'</span>'
 }
}
function paintSlider(el){el.style.setProperty('--fill',100*(el.value-el.min)/(el.max-el.min)+'%')}
function probeUpdate(){
 probe=[s.x,s.y,s.z]
 const q=inverse(probe),[a,b,z]=hopf(q)
 s.l=atan2(z,hypot(a,b));s.p=atan2(b,a);s.t=atan2(q[3],q[2])
 if(hypot(q[2],q[3])<1e-8){s.p=atan2(q[1],q[0]);s.t=0}
 centerMap()
}
function selectBase(l,p){
 let lo=mode===6?-90:mode===5?-90:mode===2?-57:mode===3&&s.layer?-34:-65,hi=mode===6?90:mode===5?75:mode===3&&s.layer?39:72
 l=clamp(l,lo*rad,hi*rad)
 if(mode===6&&abs(l)>88*rad)l=Math.sign(l)*pi/2
 if(mode===5&&l<-88*rad)l=-pi/2
 if(mode===2){
 let other=base(...(s.sel?[s.l,s.p]:[s.l2,s.p2]))
 if(dot(base(l,p),other)>.998)return
 }
 if(mode===4){
 const q=project(lift(l,p,s.t))
 if(!q)return
 if(q.some(x=>abs(x)>2))Object.assign(q,project(lift(l,p,-pi/2)))
 ;[s.x,s.y,s.z]=q;probeUpdate()
 }else if(s.sel){s.p2=p;s.l2=l}else{if(mode===3)s.origin=p;s.p=p;s.l=l}
 dirty=true;sync()
}
function screen(x){let q=cam.apply(x);return [W/2+q[0]*scale,H/2-q[1]*scale,q[2]*scale]}
function makeRings(){
 let list=[]
 function put(l,p,col,width,light=1,chosen=false){
 const f=fiber(l,p),r={f,col,width,light,chosen}
 if(chosen)active=r
 list.push(r)
 }
 let thin=clamp(Math.min(W,H)/440,.73,1.25),thick=thin*3.1
 if(mode===0||mode===3){
 let total=mode===0?s.n:72,n=mode===0?s.n:s.span
 let width=thin*clamp(1.52-(total-40)*.006,.68,1.48)
 for(let i=0;i<n;i++){let p=(mode===3?s.origin??s.p:s.p)+tau*i/total;if(abs(angle(p-s.p))>1e-6)put(s.l,p,color(p),width)}
 if(mode===3&&s.layer)for(let j of [-1,1])for(let i=0;i<total;i+=2){
 let p=s.p+tau*i/total;put(s.l+j*.46,p,j===1?mint:violet,width*.88,.72)
 }
 put(s.l,s.p,white,n===1?thick:width*1.7,1.32,true)
 }else if(mode===2){
 put(s.l,s.p,mint,thick,1.28,!s.sel);put(s.l2,s.p2,gold,thick,1.28,!!s.sel)
 }else{
 if(mode===5)put(pi/2,0,mint,thin*1.9,1.1)
 if(transition&&transition.amount<.66){
 let t=transition.amount/.66
 for(let r of transition.others)put(r.f.l,r.f.p,r.col,r.width*(1-t),1-t)
 }
 put(s.l,s.p,mode===1?transition?add(white,add(mint,white,-1),transition.amount):mint:gold,thick,1.28,true)
 }
 return list
}
function fitScene(){
 cam=frame(s.yaw,s.pitch,s.roll)
 rings=makeRings()
 let size=1
 for(const {f} of rings)if(!f.line)size=Math.max(size,f.r*(1+f.s))
 let large=mode===0||mode===3
 let ratio=sqrt(sin(s.pitch)**2+cos(s.pitch)**2*sin(s.roll)**2)
 let f=active.f
 if(large){
 const R=f=>f.r*(1+f.s),extent=f=>f.r*(1+f.s*ratio)
 let outer=s.layer?fiber(s.l-.46,s.p):f
 scale=.465*Math.min(W/R(outer),H/extent(outer))
 }else if(mode===4)scale=.46*Math.min(W,H)/3.08
 else if(mode===5)scale=.43*Math.min(W,H)/2.43
 else{
 let x=0,y=0
 for(let {f} of transition?[active]:rings){
 let o=cam.apply(f.o),u=cam.apply(f.u),v=cam.apply(f.v)
 x=Math.max(x,abs(o[0])+f.r*hypot(u[0],v[0]));y=Math.max(y,abs(o[1])+f.r*hypot(u[1],v[1]))
 }
 scale=.43*Math.min(W/Math.max(1,x),H/Math.max(1,y))
 }
 scale*=s.zoom;if(transition)scale=transition.initial+(scale-transition.initial)*transition.amount;depth=scale*(mode>=4?3:size)
 for(let r of rings)if(!r.f.line){
 let {o,u,v,r:radius}=r.f
 r.o=mul(cam.apply(o),scale);r.u=mul(cam.apply(u),scale*radius);r.v=mul(cam.apply(v),scale*radius)
 }
}
const loop=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(tau*i/n))
function halo(ctx,x,y,col,r=5){
 point(ctx,x,y,r+2.1,[8,15,24]);point(ctx,x,y,r,col,1,r*5);point(ctx,x,y,r*.52,white)
}
function disk(ctx){
 let A=rings[0].f,B=rings[1].f
 let pts=loop(180,a=>screen(onRing(A,a)))
 path(ctx,pts,css(mint,.15),1,true)
 for(let i=1;i<5;i++)path(ctx,loop(130,a=>screen(add(A.o,add(mul(A.u,cos(a)),A.v,sin(a)),A.r*i/5))),css(mint,.24),.72)
 // Mask the part behind the translucent membrane; the near arc keeps its warm hue.
 ctx.save();ctx.beginPath()
 for(const [x,y] of pts)ctx.lineTo(x,y)
 ctx.clip()
 const side=dot(A.n,cam.z)
 let prev=onRing(B,0)
 for(let i=1;i<=320;i++){
 let b=onRing(B,i*tau/320)
 if(dot(A.n,b)*side<0)path(ctx,[screen(prev),screen(b)],css([9,49,60],.61),rings[1].width*2.2)
 prev=b
 }
 ctx.restore()
 let q=cut(A,B)
 if(!q)return
 let x=screen(q)
 halo(ctx,...x.slice(0,2),gold,6)
 ctx.strokeStyle=css(white,.85);ctx.lineWidth=1.2;ctx.beginPath();ctx.arc(x[0],x[1],12,0,tau);ctx.stroke()
}
function grid(ctx){
 const pts=[[-2,-2],[2,-2],[2,2],[-2,2],[-2,-2]].map(([x,y])=>screen([x,y,s.z]))
 path(ctx,pts,css(mint,.06),1,true);path(ctx,pts,css(mint,.45))
 for(let i=-7;i<=7;i++)for(let j=0;j<2;j++){
 path(ctx,[-2,2].map(a=>screen(j?[a,i/4,s.z]:[i/4,a,s.z])),css(mint,i===0?.47:.18),i===0?1.2:.77)
 }
 path(ctx,[screen([0,0,-4]),screen([0,0,4])],css(white,.29))
}
function largeCircle(ctx,f){
 // Around the finite vertex, compute the offset with a half-angle to avoid cancellation.
 let reach=3*hypot(W,H)/scale
 if(f.line){path(ctx,[-1,1].map(k=>screen([0,0,reach*k])),css(gold),4);return}
 const n=500,delta=Math.min(pi,2*Math.asin(Math.min(1,reach*f.c/2)))
 let pts=Array.from({length:n+1},(_,i)=>{
 let t=(2*i/n-1)*delta
 return screen(add(mul(f.u,sin(t)/f.c),f.v,(2*sin(t/2)**2/f.c-f.c/(1+f.s))))
 })
 path(ctx,pts,css(gold),4)
}
function render(){
 const {w,h,ctx}=clear(front);W=w;H=h
 if(!w||!h)return
 if(mode===7){solids.render(ctx,w,h,time,focus);return}
 if(mode===6){
 cam=frame(s.yaw,s.pitch,s.roll)
 if(transfer){
 const u=clamp((performance.now()-transfer.start)/1640,0,1)
 const p=clamp((u-.34)/.65,0,1)
 s.yaw=transfer.startYaw+transfer.turn*p*p*(3-2*p)
 cam=frame(s.yaw,s.pitch,s.roll)
 if(u>=1)transfer=null
 else unfold(ctx,W,H,s,cam,transfer.toPair?u:1-u)
 }
 if(!transfer)atlasGeo=atlas?pairView(ctx,W,H,s,cam):sliceView(ctx,W,H,s,cam)
 if(!focus){
 if(atlas){
 rings=[{chosen:true,col:white,f:{l:s.l,p:s.p}}]
 if(s.field)for(let k=0;k<(W<545?22:38);k++){
 const p=s.p+tau*(k+.45)/(W<545?22:38)
 rings.push({f:{l:abs(s.l)>1.25?.15:s.l,p},col:color(p)})
 }
 drawGlobe()
 }else{
 let {ctx:c,w:gw,h:gh}=clear(globe)
 if(gw&&gh){G=sphere(c,gw/2,gh/2,Math.min(gw,gh)*.42,.48,.28,false);sectionExample(c,G,sin(s.elevation))}
 }
 }
 return
 }
 fitScene()
 drawMesh(rings.filter(r=>!r.f.line&&r.f.r<=12),W,H,depth,time*.63)
 if(mode===4)grid(ctx)
 if(mode===1){
 const inkDark=[8,16,27]
 for(let i=0;i<48;i++){
 let q=screen(project(lift(s.l,s.p,tau*i/48)))
 if(i%12===0)point(ctx,q[0],q[1],4.7,inkDark)
 point(ctx,q[0],q[1],i%12===0?3.1:1.15,i===0?gold:white,i%12===0?.98:.52)
 }
 }
 if(mode===2&&s.disk)disk(ctx)
 if(active.f.line||active.f.r>12)largeCircle(ctx,active.f)
 if((mode===0||mode===3)&&rings.length>2){
 const f=active.f,pts=loop(210,a=>screen(onRing(f,a)))
 path(ctx,pts,css(white,.56),1.25)
 }
 const {l,p}=active.f
 const q=mode===4?probe:project(lift(l,p,s.t))
 marker=q?screen(q):null
 if(marker&&marker[0]>-20&&marker[0]<w+20&&marker[1]>-20&&marker[1]<h+20){
 if(mode===1||mode===0||mode===3){
 for(let i=24;i>=1;i--){
 let pos=screen(project(lift(l,p,s.t-i*.009)))
 point(ctx,pos[0],pos[1],2.4*(1-i/28),white,.53*(1-i/25))
 }}
 if(!(mode===2&&s.disk))halo(ctx,marker[0],marker[1],mode===4?gold:active.col,mode===1||mode===4?6:4.3)
 }
 const status=active.f.line?'南極の輪　·　両端は無限遠でつながる':mode===5&&(!marker||marker[0]<0||marker[1]<0||marker[0]>w||marker[1]>h)?'光は画面の外を移動中':''
 if($('status').textContent!==status)$('status').textContent=status
 if(!focus){drawGlobe();if(mode===1)drawDials($('needles'),s.l,s.p,s.t,false)}
}
function sphere(ctx,x,y,r,yaw,pitch,detail=true){
 let rot=frame(yaw,pitch),pos=q=>{let [a,b,c]=rot.apply(q);return [x+a*r,y-b*r,c]}
 let g=ctx.createRadialGradient(x-.41*r,y-.56*r,0,x,y,r)
 g.addColorStop(0,'#243a4e');g.addColorStop(.67,'#132234');g.addColorStop(.94,'#0c1725');g.addColorStop(1,'#1d3449')
 ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fillStyle=g;ctx.fill()
 ctx.save();ctx.clip()
 for(let j=0;j<2;j++){
 let n=detail?12:6
 for(let i=0;i<n;i++){
 let p=i*pi/n
 let arc=loop(100,a=>pos([cos(a)*cos(p),cos(a)*sin(p),sin(a)]))
 let parts=[arc];if(i>0)parts.push(loop(100,a=>pos(base(p-pi/2,a))))
 for(let line of parts){
 ctx.beginPath();let down=false
 for(let [u,v,z] of line){if(j?z>=-.01:z<0){if(down)ctx.lineTo(u,v);else ctx.moveTo(u,v);down=true}else down=false}
 ctx.lineWidth=j?.86:.6;ctx.strokeStyle=j?'#9fc8e056':'#8cd1ff18';ctx.stroke()
 }}
 }
 ctx.restore()
 ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.strokeStyle='#b6daec85';ctx.lineWidth=1.05;ctx.stroke()
 return {pos,x,y,r,rot}
}
function drawGlobe(){
 const {ctx,w,h}=clear(globe);if(w<1||h<1)return
 let r=Math.min(w*.433,h*.43)
 G=sphere(ctx,w/2,h/2,r,s.mapyaw,mode===2?.04:.27)
 const {x,y,pos}=G
 for(let j of [-1,1]){
 let [u,v]=pos([0,0,j])
 point(ctx,u,v,1.75,white,.75)
 }
 if(transition)for(let row of transition.others){let pt=pos(base(row.f.l,row.f.p));point(ctx,pt[0],pt[1],1.7,row.col,1-transition.amount)}
 if(mode===6&&s.field){
 for(let row of rings.slice(1)){const [x,y,z]=pos(base(row.f.l,row.f.p));point(ctx,x,y,z>0?1.8:1.2,row.col,z>0?1:.5)}
 }
 if(mode===0||mode===3){
 const N=mode===0?s.n:72,n=mode===0?N:s.span
 for(const j of (s.layer?[-1,1,0]:[0])){
 let l=s.l+j*.46
 for(let i=0;i<144;i++){
 let a=(s.origin??s.p)+tau*i/144,b=(s.origin??s.p)+tau*(i+1)/144
 let q=pos(base(l,a)),t=pos(base(l,b))
 path(ctx,[q,t],css(j?j>0?mint:violet:color(a),(q[2]>0?.82:.31)*(j||i/144<n/N?1:.25)),j?1:1.65)
 }}
 for(const row of rings){let q=pos(base(row.f.l,row.f.p))
 point(ctx,q[0],q[1],q[2]>=0?clamp(r*.017,1.15,2.1):1.1,row.col,q[2]>=0?1:.48)}
 }
 if(mode===5){
 let q=pos(base(-pi/2,0));point(ctx,q[0],q[1],3.8,gold,.9)
 path(ctx,Array.from({length:101},(_,i)=>pos(base(-pi/2+pi*i/100,s.p))),css(gold,.48),1.4)
 }
 for(let row of rings.filter(row=>row.chosen||mode===2||mode===5).sort((a,b)=>a.chosen-b.chosen)){
 let [u,v,z]=pos(base(row.f.l,row.f.p))
 let col=row.col
 let size=clamp(r*.054,4.4,7)
 if(row.chosen){
 ctx.beginPath();ctx.arc(u,v,size+5.5,0,tau);ctx.strokeStyle=css(col,.75);ctx.lineWidth=1
 if(z<0)ctx.setLineDash([2,3]);ctx.stroke();ctx.setLineDash([])
 }
 halo(ctx,u,v,col,size)
 }
}
function drawDials(canvas,l,p,t,lesson){
 const {ctx,w,h}=clear(canvas),r=Math.min(h*.36,w/(lesson?7.45:4.9))
 if(!r)return
 const centers=lesson?[w*.154,w*.484]:[w*.25,w*.75],y=h*.431
 canvas.geo={centers,y,r}
 for(let i=0;i<2;i++){
 let x=centers[i],a=i?t:t+p,k=i?sin(pi/4-l/2):cos(pi/4-l/2),col=i?gold:mint
 ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.lineWidth=1;ctx.strokeStyle=css(white,.29);ctx.stroke()
 for(let j=0;j<12;j++){
 let u=cos(j*tau/12),v=sin(j*tau/12)
 path(ctx,[[x+u*r,y+v*r],[x+u*r*.91,y+v*r*.91]],css(white,.33))
 }
 if(!lesson){
 ctx.beginPath()
 const origin=i?0:p
 ctx.arc(x,y,r*.86,-origin,-origin-wrap(t),true)
 ctx.strokeStyle=css(col,.53);ctx.lineWidth=1.8;ctx.stroke()
 }
 let pt=[x+cos(a)*r*k,y-sin(a)*r*k]
 path(ctx,[[x,y],pt],css(col),2.4)
 point(ctx,x,y,2,white);point(ctx,...pt,4.2,col,1,12)
 ctx.font='13px system-ui';ctx.textAlign='center';ctx.fillStyle=css(col);ctx.fillText(i?'右の針':'左の針',x,y+r+17)
 }
 if(lesson){
 let X=w*.83,mini=sphere(ctx,X,y,r,pi/2,.23,false)
 let q=mini.pos(base(l,p));halo(ctx,q[0],q[1],white,4.6)
 ctx.fillStyle='#c9d7e4';ctx.fillText(q[2]>=0?'地図':'地図の裏側',X,y+r+17)
 }
}
function tick(now){
 let dt=clamp((now-last)/1000,0,mode===7?.22:.06);last=now
 if(transfer)dirty=true
 const moving=run&&!transfer&&!drag&&!mapDrag&&!document.hidden&&window.scrollY<innerHeight
 if(mode===7)solids.update(dt,moving)
 if(moving){
 time+=dt
 if(mode===6){
 if(atlas)s.t=angle(s.t+dt*.56*(1-.54*Math.exp(-48*sin(s.t)**2)))
 else{
 s.elevation+=s.sweep*dt*.36
 if(abs(s.elevation)>=pi/2){s.elevation=Math.sign(s.elevation)*pi/2;s.sweep*=-1}
 s.yaw+=dt*.095
 }
 atlasSync()
 }else if(mode!==4)s.t=angle(s.t+dt*(mode===1?.68:.46))
 if(mode===0||mode===3)s.yaw+=dt*.093
 if(mode===4)s.yaw+=dt*.043
 if(mode===2)s.yaw+=dt*.104
 if(mode===1&&!focus){let t=Math.round(wrap(s.t)/rad);if(+$('t').value!==t)sync()}
 dirty=true
 }
 if(transition){
 const t=clamp((now-transition.start)/1520,0,1)
 const b=clamp((t-.36)/.64,0,1),v=b*b*(3-2*b)
 s.yaw=transition.yaw+angle(s.p-.60-transition.yaw)*v
 s.pitch=transition.pitch+(.61-transition.pitch)*v
 transition.amount=t*t*(3-2*t);dirty=true
 if(t===1)transition=null
 }
 if(motion&&moving){
 motion.elapsed=(motion.elapsed||0)+dt*1000
 const u=clamp(motion.elapsed/motion.ms,0,1)
 if(motion.type==='weave')s.span=1+Math.round(71*u)
 else s.l=motion.from+(motion.to-motion.from)*u*u*(3-2*u)
 if(u===1)motion=null
 dirty=true;sync()
 }
 if(dirty&&(!moving||now-lastDraw>15)){render();dirty=false;lastDraw=now}
 requestAnimationFrame(tick)
}
const coords=(el,e)=>{let b=el.getBoundingClientRect();return [e.clientX-b.left,e.clientY-b.top]}
function pointer(el,down,move,end){
 let id=null
 el.onpointerdown=e=>{
 if(id!=null||e.button>0)return
 id=e.pointerId;el.setPointerCapture(id);down(...coords(el,e),e)
 }
 el.onpointermove=e=>{if(id===e.pointerId)move(...coords(el,e),e)}
 el.onlostpointercapture=e=>{if(id===e.pointerId){id=null;end?.()}}
}
function distPt(p,x,y){return p?hypot(p[0]-x,p[1]-y):1e5}
function nearest(x,y,only=false){
 let best={d:Infinity,z:-Infinity},n=only?224:88
 for(const r of rings){
 if(only&&!r.chosen||r.f.line)continue
 let p=screen(onRing(r.f,0))
 for(let i=1;i<=n;i++){
 let q=screen(onRing(r.f,i*tau/n)),u=q[0]-p[0],v=q[1]-p[1],l=clamp(((x-p[0])*u+(y-p[1])*v)/(u*u+v*v||1),0,1)
 let d=hypot(p[0]+l*u-x,p[1]+l*v-y),z=p[2]+l*(q[2]-p[2])
 if(d<best.d-.7||abs(d-best.d)<.7&&z>best.z)best={d,z,r,a:(i-1+l)*tau/n}
 p=q
 }}
 return best
}
function probeAt(x,y,force=false){
 let q=add(mul(cam.x,(x-W/2)/scale),cam.y,(H/2-y)/scale)
 q=add(q,cam.z,(s.z-q[2])/cam.z[2])
 if(!force&&Math.max(abs(q[0]),abs(q[1]))>2.04)return false
 ;[s.x,s.y]=q.map(u=>clamp(abs(u)<.025?0:u,-2,2));probeUpdate();dirty=true;return true
}
pointer(front,(x,y)=>{
 transition=null;drag={x,y,yaw:s.yaw,pitch:s.pitch,action:'view',moved:false}
 if(transfer){transfer=null;render()}
 if(mode===6&&atlasGeo){
 if(!atlas&&y>atlasGeo.Y-H*.077){drag.action='sweep';dragHeight(x)}
 else if(atlas){
 const hit=pickArc(atlasGeo,x,y,s.t)
 if(hit&&hit.d<15){drag.action='walk';s.t=hit.t;setRun(false);atlasSync()}
 }
 }
 if(mode===4&&probeAt(x,y))drag.action='probe'
 if(mode===1&&(distPt(marker,x,y)<24||nearest(x,y,true).d<14)){
 drag.action='phase';setRun(false)
 let hit=nearest(x,y,true);if(hit.r)s.t=toPhase(hit.r.f,hit.a);sync()
 }
 dirty=true
},(x,y)=>{
 if(!drag)return
 let a=x-drag.x,b=y-drag.y
 if(hypot(a,b)>4)drag.moved=true
 if(drag.action==='view'){
 s.yaw=drag.yaw-a*.009;s.pitch=clamp(drag.pitch+b*.008,mode===4?.23:-1.52,1.52)
 }else if(drag.action==='phase'){
 let hit=nearest(x,y,true)
 if(hit.r)s.t=toPhase(hit.r.f,hit.a)
 sync()
 }else if(drag.action==='walk'){
 const hit=pickArc(atlasGeo,x,y,s.t)
 if(hit)s.t=hit.t
 atlasSync()
 }else if(drag.action==='sweep')dragHeight(x)
 else probeAt(x,y,true)
 dirty=true
},()=>{
 if(!drag)return
 if(!drag.moved&&mode===6&&!atlas&&drag.action==='view'&&atlasGeo&&hypot(drag.x-atlasGeo.x,drag.y-atlasGeo.y)<atlasGeo.r+8){
 s.direction=chooseSlice(atlasGeo,drag.x,drag.y);setRun(false);atlasSync()
 }
 if(!drag.moved&&drag.action==='view'&&[0,2,3].includes(mode)){
 let hit=nearest(drag.x,drag.y)
 if(hit.d<18){
 if(mode===2)s.sel=hit.r===rings[0]?0:1
 else{
 if(mode===3&&s.span<72){motion=null}
 if(mode===3)s.origin??=s.p
 s.p=hit.r.f.p
 if(s.layer&&abs(s.l-hit.r.f.l)>.001){s.layer=false;s.origin=s.p}
 s.l=hit.r.f.l
 }
 s.t=toPhase(hit.r.f,hit.a);centerMap();sync()
 }}
 drag=null;dirty=true
})
front.onwheel=e=>{if(e.ctrlKey||e.metaKey){e.preventDefault();zoom(Math.exp(-e.deltaY*.007))}}
function fromMap(x,y){
 let a=(x-G.x)/G.r,b=(G.y-y)/G.r,k=hypot(a,b)
 if(k>1){a/=k;b/=k}
 let q=add(add(mul(G.rot.x,a),G.rot.y,b),G.rot.z,sqrt(Math.max(0,1-a*a-b*b)))
 return [asin(clamp(q[2],-1,1)),atan2(q[1],q[0])]
}
pointer(globe,(x,y)=>{
 if(mode===7){mapDrag={solid:true};solids.probe(x,y,true);return}
 if(!G)return
 transfer=null
 if(mode===6&&!atlas){
 mapDrag={slice:true};globeHeight(y);return
 }
 transition=null;motion=null
 if(mode===2){
 let d=rings.map(r=>distPt(G.pos(base(r.f.l,r.f.p)),x,y))
 if(Math.min(...d)<26)s.sel=d[0]<=d[1]?0:1
 }
 let [l,p]=centerv(),u=G.pos(base(l,p)),near=distPt(u,x,y)<25
 mapDrag={x,y,l,p,rel:near&&u[2]<.23,dx:near?u[0]-x:0,dy:near?u[1]-y:0}
 if(!near){
 let [nl,np]=fromMap(x,y)
 if(mode===0||mode===3){
 let hits=rings.map(r=>({r,d:distPt(G.pos(base(r.f.l,r.f.p)),x,y)})).sort((a,b)=>a.d-b.d)
 if(hits.length&&hits[0].d<Math.min(11,G.r*.12)&&!s.layer){
 let f=hits[0].r.f;nl=f.l;np=f.p
 }}
 selectBase(nl,np)
 }
 sync();dirty=true
},(x,y)=>{
 if(!mapDrag)return
 let m=mapDrag
 if(m.solid){solids.probe(x,y,false);return}
 if(m.slice){globeHeight(y);return}
 if(mode===5&&y>G.y+.95*G.r){selectBase(-pi/2,s.p);return}
 if(m.rel)selectBase(m.l+(m.y-y)*1.6/G.r,m.p+(x-m.x)*2/G.r)
 else selectBase(...fromMap(x+m.dx,y+m.dy))
},()=>{mapDrag=null;centerMap();dirty=true})
const dirs={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}
function keys(el,fn){el.onkeydown=e=>{if(dirs[e.key]){e.preventDefault();fn(...dirs[e.key]);dirty=true}}}
keys(front,(x,y)=>{
 if(mode===7){solids.step(x,y);return}
 if(mode===4){s.x=clamp(s.x+x*.1,-2,2);s.y=clamp(s.y+y*.1,-2,2);probeUpdate()}
 else{s.yaw+=.095*x;s.pitch=clamp(s.pitch+.095*y,-1.52,1.52)}
})
keys(globe,(x,y)=>{if(mode===7){solids.step(x||y,0);return}if(mode===6&&!atlas){changeHeight(sin(s.elevation)+(x+y)*.04);return}motion=null;let [l,p]=centerv();selectBase(l+y*rad*4,p+x*rad*4);centerMap()})
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&focus)setFocus()
 if(['INPUT','BUTTON','SUMMARY'].includes(e.target.tagName)||e.ctrlKey||e.metaKey)return
 if(e.key==='+'||e.key==='=')zoom(1.2)
 if(e.key==='-')zoom(1/1.2)
 if(e.key===' '&&window.scrollY<innerHeight*.5){e.preventDefault();setRun(!run)}
})
let lesson={l:18*rad,p:-.68,t:1.1}
function updateLesson(){
 drawDials($('lesson'),lesson.l,lesson.p,lesson.t,true)
 const q=lift(lesson.l,lesson.p,lesson.t)
 $('components').innerHTML=q.map((x,j)=>'<span><small>'+['左の横','左の縦','右の横','右の縦'][j]+'</small>'+(abs(x)<.005?'0.00':x.toFixed(2))+'</span>').join('')
}
$('inspect').onclick=()=>{
 if(dialMove)cancelAnimationFrame(dialMove)
 scene(6,true,false)
 atlas=false;Object.assign(s,lesson)
 s.yaw=s.p-.78;setSectionFromPoint()
 atlasUI();atlasSync();setRun(false);dirty=true
 history.replaceState(null,'','#s3')
}
function wireDial(el,isLesson){
 let index=0
 function turn(x,y){
 let v=isLesson?lesson:s,{centers,y:cy}=el.geo
 let a=atan2(cy-y,x-centers[index])
 if(index===0)v.p=angle(a-v.t)
 else{v.p=angle(v.p+v.t-a);v.t=a}
 if(isLesson)updateLesson();else{centerMap();sync();dirty=true}
 }
 pointer(el,(x,y)=>{if(!isLesson){transition=null;setRun(false)}else if(dialMove)cancelAnimationFrame(dialMove);index=x<(el.geo.centers[0]+el.geo.centers[1])/2?0:1;turn(x,y)},turn)
 keys(el,(x,y)=>{let v=isLesson?lesson:s;v.t+=x*.12;v.p+=y*.12;if(isLesson)updateLesson();else{setRun(false);centerMap();sync()}})
}
wireDial($('lesson'),true)
$('weight').oninput=()=>{lesson.l=+$('weight').value*rad;paintSlider($('weight'));updateLesson()}
let dialMove=null
for(let id of ['both','single'])$(id).onclick=()=>{
 if(dialMove)cancelAnimationFrame(dialMove)
 let old=lesson,begin=performance.now()
 function move(now){
 let a=clamp((now-begin)/(reduced?1:1900),0,1)*pi*.8
 lesson={l:lesson.l,p:old.p+(id==='single'?a:0),t:old.t+(id==='both'?a:0)}
 updateLesson();if(a<pi*.8)dialMove=requestAnimationFrame(move);else dialMove=null
 }
 dialMove=requestAnimationFrame(move)
}
function ray(){
 let el=$('ray'),{ctx,w,h}=clear(el);ctx.font='14px system-ui';let x=w/2,y=h*.5,r=Math.min(h*.38,w*.21)
 el.geo={x,y,r}
 let a=+$('rayAngle').value*rad,A=[x,y-r],B=[x+r*cos(a),y-r*sin(a)]
 ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.lineWidth=1.4;ctx.strokeStyle=css(mint,.7);ctx.stroke()
 path(ctx,[[0,y],[w,y]],css(white,.48))
 if(abs(sin(a)-1)>1e-7){
 let X=x+r*cos(a)/(1-sin(a))
 path(ctx,[A,[x+2*(X-x),y+r]],css(gold,.85),1.4)
 if(X>5&&X<w-5)halo(ctx,X,y,gold,5)
 else{ctx.fillStyle=css(gold);ctx.textAlign=X<x?'left':'right';ctx.fillText('画面の外',X<x?5:w-5,y-12)}
 }else{ctx.fillStyle=css(gold);ctx.fillText('投影できない点',x+12,y-r+6)}
 point(ctx,...A,4,mint);halo(ctx,...B,white,5)
}
function rayDrag(x,y){
 let o=$('ray').geo;let k=$('rayAngle')
 k.value=Math.round(atan2(o.y-y,x-o.x)/rad);paintSlider(k);ray()
}
$('rayAngle').oninput=()=>{paintSlider($('rayAngle'));ray()}
pointer($('ray'),rayDrag,rayDrag);keys($('ray'),(x,y)=>{$('rayAngle').value=+$('rayAngle').value+(x+y)*3;$('rayAngle').oninput()})
function seam(){
 const el=$('seam'),k=$('longitude'),{w,h,ctx}=clear(el)
 if(w<1)return
 const r=Math.min(w*.192,h*.35),y=h*.43,x=w*.248,u=w*.751,a=+k.value*rad
 el.geo={x,y,u}
 $('degrees').textContent=k.value+'°';paintSlider(k)
 sphere(ctx,x,y,r,0,pi/2,false)
 function arc(cx,offset,c,alpha){
 ctx.beginPath();ctx.arc(cx,y,r,offset,offset-a,true);ctx.strokeStyle=css(c,alpha);ctx.lineWidth=3;ctx.stroke()
 }
 ctx.beginPath();ctx.arc(u,y,r,0,tau);ctx.strokeStyle=css(white,.38);ctx.lineWidth=1.4;ctx.stroke()
 arc(x,0,white,.68);arc(u,-pi/2,gold,.84)
 halo(ctx,x+r*cos(a),y-r*sin(a),white,4.5)
 halo(ctx,u,y-r,mint,6.4);halo(ctx,u-r*sin(a),y-r*cos(a),gold,4.1)
 ctx.font='14px system-ui';ctx.fillStyle=css(white,.84);ctx.textAlign='center'
 ctx.fillText('赤道',x,y+r+25);ctx.fillText('出発点のずれ',u,y+r+25)
}
function seamDrag(x,y){
 let {x:left,y:cy,u}=$('seam').geo
 let a=x<(left+u)/2?atan2(cy-y,x-left):atan2(cy-y,x-u)-pi/2
 $('longitude').value=Math.round(wrap(a)/rad);seam()
}
$('longitude').oninput=seam
pointer($('seam'),seamDrag,seamDrag)
keys($('seam'),(x,y)=>{$('longitude').value=+$('longitude').value+(x+y)*5;seam()})
one('details').addEventListener('toggle',seam)
function layout(){dirty=true;updateLesson();ray();if(one('details').open)seam()}
new ResizeObserver(layout).observe(front);new ResizeObserver(layout).observe(globe)
window.addEventListener('resize',layout)
paintSlider($('weight'));paintSlider($('rayAngle'))
function enter(){
 const hash=location.hash.slice(1)
 scene(hash==='cycles'?7:hash==='balls'?6:Math.max(0,stages.indexOf(hash)),false,hash==='balls'||hash==='cycles')
}
window.addEventListener('hashchange',enter)
enter();layout();requestAnimationFrame(tick)

function setSectionFromPoint(){
 const q=lift(s.l,s.p,s.t)
 s.elevation=asin(clamp(q[3],-1,1))
 s.sweep=cos(s.t)<0?-1:1
 s.direction=hypot(...q.slice(0,3))>1e-8?unit(q.slice(0,3)):[0,0,1]
}
function changeAtlas(twin){
 if(atlas===twin)return
 if(twin){
 const q=section(sin(s.elevation),s.direction)
 Object.assign(s,fiberCoordinates(q))
 centerMap()
 }else setSectionFromPoint()
 const arcView=frame(s.yaw,s.pitch,s.roll)
 const lens=abs(dot(arcView.z,[-sin(pi/4-s.l/2)*cos(s.p),-sin(pi/4-s.l/2)*sin(s.p),cos(pi/4-s.l/2)]))
 let turn=0
 if(twin&&lens<.41&&s.l> -1.46){
 const a=angle(s.p-.88-s.yaw),b=angle(s.p+.88-s.yaw)
 turn=s.pitch>.12?a:s.pitch<-.12?b:abs(a)<abs(b)?a:b
 }
 transfer=reduced?null:{toPair:twin,start:performance.now(),startYaw:s.yaw,turn}
 if(reduced)s.yaw+=turn
 s.zoom=1;atlas=twin;drag=mapDrag=atlasGeo=null
 history.replaceState(null,'',atlas?'#balls':'#s3')
 atlasUI();atlasSync();dirty=true
}
function atlasUI(){
 document.body.classList.toggle('pair',!!atlas)
 one('h1').textContent=atlas?'二つの球で、一つの輪を追う':'三次元球面を切る'
 $('lead').textContent=atlas?'二つの球の表面は、同じ位置どうしがつながっています。A は A、B は B と同じ点です。':'ふつうの球面を切ると円が現れます。三次元球面を切ると何が現れるでしょう。'
 $('cue').innerHTML=icon('drag')+(atlas?'白線をなぞる　·　余白で回転':'断面で点を選択　·　下の列で高さを調整')
 $('eyebrow').textContent=atlas?'THE THREE-SPHERE  /  TWO HALVES':'THE THREE-SPHERE  /  SECTIONS'
 mapTitle.innerHTML=atlas?'<span>球面の地図</span><span class="math">S²</span>':'<span>比較用の球面</span><span class="math">S²</span>'
 globe.setAttribute('aria-label',atlas?mapLabel:'通常の球面を切る高さ。上下にドラッグ、または矢印キーで変更')
 front.setAttribute('aria-label',atlas?'三次元球面の二つの半分。同じ記号を通って一周します。矢印で回転':'三次元球面の切り口。タップで点を選択、矢印で回転')
 $('dynamic').innerHTML=(atlas?
 range('walk','一周',0,360)+choices(['field','一本だけ'],['special','南極の輪']):
 range('height4','高さ',-1,1,.01))+'<div class="number" id="track"></div>'
 const k=atlas?'walk':'height4',el=$(k)
 el.oninput=()=>{
 transfer=null
 if(atlas){s.t=+el.value*rad;setRun(false);atlasSync();dirty=true}
 else changeHeight(+el.value)
 }
 if(atlas){
 $('field').onclick=()=>{s.field=!s.field;atlasSync();dirty=true}
 $('special').onclick=()=>{
 transfer=null
 const south=s.l< -pi/2+1e-8
 s.l=south?.18:-pi/2
 if(south)s.p=s.yaw-.72
 s.t=0;centerMap();atlasSync();setRun(!reduced)
 }
 }
 $('status').textContent=''
 $('next').textContent=atlas?'断面に戻る':'この点の輪を追う'
 $('next').onclick=()=>{if(!atlas&&!reduced)setRun(true);changeAtlas(!atlas);window.scrollTo(0,0)}
 $('atlasTabs').hidden=false
 $('cutView').setAttribute('aria-pressed',!atlas);$('pairView').setAttribute('aria-pressed',atlas)
 $('cutView').onclick=()=>changeAtlas(false);$('pairView').onclick=()=>changeAtlas(true)
}
function atlasSync(){
 const k=atlas?'walk':'height4',el=$(k)
 if(!el)return
 const v=atlas?lift(s.l,s.p,s.t)[3]:sin(s.elevation)
 const value=atlas?Math.round((s.t===tau?tau:wrap(s.t))/rad):v.toFixed(2)
 const title=atlas?value+'°':Number(value).toFixed(2)
 if($(k+'Out').textContent!==title){
 el.value=value;paintSlider(el);$(k+'Out').textContent=title
 }
 let msg,info
 if(atlas){
 let south=s.l< -pi/2+1e-8,north=s.l>pi/2-1e-8
 const fc=s.field?'一本だけ':'束を表示',sc=south?'別の輪':'南極の輪'
 if($('field').textContent!==fc)$('field').textContent=fc
 if($('special').textContent!==sc)$('special').textContent=sc
 msg=north?'北極の輪はすべて貼り合わせの面にあります。同じ輪を二度描いています。':
 south?'直線に見えた輪です。右の球の中心が、投影すると無限遠になる一点です。':
 '白い光を追いましょう。片方の球で表面に着くと、もう片方の球の同じ場所に続きます。'
 const place=north?'共通の表面':abs(sin(s.t))<.027?(cos(s.t)>0?'境目 A':'境目 B'):v<0?'左の球':'右の球'
 info='<span>'+place+'</span><span>高さ　'+(abs(v)<.005?'0.00':v.toFixed(2))+'</span>'
 }else{
 msg='切り口は、普通の球面では円、三次元球面では球面です。<em>高さ</em>を端まで動かすと、どちらも点になります。'
 info='切り口の半径<span>'+(abs(v)>1-1e-9?'0　・　点':sqrt(Math.max(0,1-v*v)).toFixed(2))+'</span>'
 }
 if($('hint').innerHTML!==msg)$('hint').innerHTML=msg
 if($('track').innerHTML!==info)$('track').innerHTML=info
}
function changeHeight(v){
 setRun(false);s.elevation=asin(clamp(abs(v)<.012?0:v,-1,1));atlasSync();dirty=true
}
function dragHeight(x){changeHeight((x-atlasGeo.x)/atlasGeo.L)}
function globeHeight(y){changeHeight((G.y-y)/(G.r*cos(.28)))}
