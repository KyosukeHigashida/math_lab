import {orbit} from './orbit.js'
import {pentagon} from './pentagon.js'
import {moveJoint} from './links.js'
import {angle,add,sub,project,lerp} from './model.js'
import {sculpture} from './sculpture.js'
import {supports} from './fold-model.js'
export {supports}
const $=id=>document.getElementById(id)
const dialog=$('theater'),canvas=$('shell'),slider=$('position'),play=$('motion'),stitches=$('stitches')
const chapters=[
 [0,'8枚の展開図','対角線2本の長さを決めても、三つの三角形の向きは最大8通り。'],
 [.145,'同じ辺を向かい合わせる','金色の三辺では中央の三角形 ●■★ が一直線になります。'],
 [.275,'2枚ずつ、三辺でつなぐ','中央の三角形だけが逆向きの2枚を貼ります。各組に三つずつ、口が開きます。'],
 [.411,'内側の口を半回転させる','口をひねると、中央で貼り合う辺が隣同士になります。'],
 [.578,'外側の口をつないで輪にする','外側が一周しても、中央にはまだ四つの口が残ります。'],
 [.731,'中央の四つの口を閉じる','それぞれの口の縁を半分ずつ、隣り合う二つの口に貼ります。'],
 [.884,'四つの穴、ひと続きの曲面','頂点14個、辺28本、面8枚。オイラー標数は 14 − 28 ＋ 8 ＝ −6。種数は4です。']
]
let t=0,yaw=0,pitch=0,paint,drag,playing=false,last=0,idx=-1,raf=0,show=true
const duration=24500
const partner=$('partner'),front=$('front'),wander=$('wander')
let ring,g,l,k,xy,link,notify,joint,turn=0,walk=0,changed=false
function running(on){
 wander.querySelector('span').textContent=on?'一時停止':'自動再生'
 wander.setAttribute('aria-pressed',on)
}
function magnify(large){
 dialog.classList.toggle('large',large)
 const b=$('enlarge'),label=large?'縮小':'拡大'
 b.setAttribute('aria-pressed',large)
 b.title='曲面を'+label;b.setAttribute('aria-label',b.title)
 b.querySelector('span').textContent=label
}
function tools(){
 if(!paint)return
 front.hidden=t!==1||!!paint.marker.clear
 canvas.setAttribute('aria-label',t===1?'曲面に触れて点を移動。余白をドラッグして回転。':'貼り合わせの立体図。ドラッグか矢印キーで回転、スペースで再生と停止')
}
// Accumulate every orbit increment, but submit only the latest pose per frame.
let spinFrame=0
function queueSpin(){
 if(spinFrame)return
 spinFrame=requestAnimationFrame(()=>{
  spinFrame=0
  if(!drag?.spin||!paint||!dialog.open)return
  paint(t,yaw,pitch,show,true,dialog.classList.contains('large'),true)
 })
}
function cancelSpin(){
 if(spinFrame)cancelAnimationFrame(spinFrame)
 spinFrame=0
}
function refresh(fast=false){
 cancelSpin()
 if(!paint)return
 const live=t===1,entering=idx!==chapters.length
 const i=live?chapters.length:chapters.reduce((v,ch,i)=>ch[0]<=t?i:v,0)
 if(i!==idx){
  idx=i;dialog.classList.toggle('live',live)
  $('linkName').textContent=ring?'三節の鎖':'五角形'
  $('surfaceName').textContent=ring?'トーラス':'種数 4 の曲面'
  $('foldTitle').textContent=live?(ring?'三節の鎖とトーラス':'五角形と種数4の曲面'):chapters[i][1]
  $('foldText').textContent=live?'':chapters[i][2]
  const stage=[...dialog.querySelectorAll('[data-moment]')].filter(b=>Number(b.dataset.moment)<=t).at(-1)
  for(const b of dialog.querySelectorAll('[data-moment]'))b.setAttribute('aria-current',b===stage?'step':'false')
 }
 slider.value=Math.round(t*1000);slider.style.setProperty('--val',t*100+'%')
 slider.setAttribute('aria-valuetext',$('foldTitle').textContent)
 const num=t<.405?0:t<.72?12:t<.883?20:28
 $('pairs').textContent=num+' / 28 組'
 play.textContent=playing?'一時停止':'再生'
 paint(t,yaw,pitch,show,fast,live&&dialog.classList.contains("large"))
 if(live)link.draw(k,xy,joint?.j,!entering,show)
 tools()
}
function frame(now){
 if(!playing||!dialog.open)return
 if(last)t=Math.min(1,t+Math.min(now-last,80)/duration)
 last=now
 if(t===1)playing=false
 refresh(playing)
 if(playing)raf=requestAnimationFrame(frame)
}
function stop(){
 cancelSpin()
 cancelAnimationFrame(raf);cancelAnimationFrame(turn);cancelAnimationFrame(walk)
 walk=turn=last=0;playing=false;running(false);play.textContent='再生'
}
function start(){
 stop();playing=true;play.textContent='一時停止';raf=requestAnimationFrame(frame)
}
function seek(at){
 stop();t=at;drag=joint=null
 if(t===0){yaw=pitch=paint.roll=0;magnify(false)}
 refresh()
}
// Flush the current shape synchronously. Switching keeps the same modal,
// backdrop and focus context, even while a film or a camera turn is running.
export function finishFold(){
 stop()
 const commit=notify
 paint=link=notify=drag=joint=null
 if(changed)commit?.(k,xy)
 changed=false
}
export function openFold(model,sheet,point,lengths,live=false,onChange){
 ring=model.type==='torus'
 if(!ring&&!supports(model))return
 $('toRing').setAttribute('aria-pressed',ring)
 $('toFive').setAttribute('aria-pressed',!ring)
 $('toRing').disabled=ring;$('toFive').disabled=!ring
 $('backFold').hidden=ring
 stitches.querySelector('span').textContent=ring?'角度の線':'縫い目'
 partner.setAttribute('aria-label',ring?'三節の鎖。金色の四角と星を動かす。矢印キーで角度を調整':'五角形。金色の関節を動かす。矢印キーで対角線を調整')
 magnify(false)
 g=model;k=sheet;xy=point;l=lengths;notify=onChange;changed=false
 paint=sculpture(canvas,g,k,xy);link=pentagon(partner,l,ring)
 idx=-1;yaw=0;pitch=ring?.34:0;show=true
 stitches.setAttribute('aria-pressed','true')
 if(!dialog.open){
  document.documentElement.classList.add('movie')
  dialog.showModal()
 }
 dialog.focus({preventScroll:true})
 seek(live?1:0)
 if(live&&!paint.marker.clear){[yaw,pitch]=paint.reveal(yaw,pitch);refresh()}
 if(!live&&!matchMedia('(prefers-reduced-motion: reduce)').matches)start()
}
function move(next){
 if(!next)return
 changed=true;k=next.k;xy=ring?next.xy:project(g.poly,next.xy)
 paint.update(k,xy,next.ids?next:null)
 link.draw(k,xy,joint?.j,!!joint,show);tools()
 if(!drag&&!turn&&!paint.marker.clear)bringForward()
}
play.onclick=()=>playing?seek(t):start()
slider.oninput=()=>{stop();t=+slider.value/1000;refresh(true)}
slider.onchange=()=>refresh()
stitches.onclick=()=>{show=!show;stitches.setAttribute('aria-pressed',show);refresh()}
$('exit').onclick=()=>dialog.close()
dialog.onclose=()=>{
 if(dialog.open)return
 document.documentElement.classList.remove('movie')
 finishFold()
}
$('resetView').onclick=()=>{stop();yaw=0;pitch=ring?.34:0;paint.roll=ring?.36:0;refresh()}
$('enlarge').onclick=()=>{
 magnify(!dialog.classList.contains('large'))
 refresh()
}
$('backFold').onclick=()=>{seek(0);start()}
for(const b of dialog.querySelectorAll('[data-moment]'))b.onclick=()=>seek(+b.dataset.moment)
front.onclick=()=>{stop();bringForward()}
function bringForward(){
 const [a,b]=paint.reveal(yaw,pitch),x=yaw,y=pitch,begin=performance.now()
 if(a===x&&b===y)return
 const animate=now=>{
  const f=matchMedia('(prefers-reduced-motion: reduce)').matches?1:Math.min(1,(now-begin)/380)
  const s=f*f*(3-2*f)
  yaw=x+s*(a-x);pitch=y+s*(b-y);refresh(f<1)
  if(f<1)turn=requestAnimationFrame(animate)
  else{turn=0;if((walk||joint)&&!paint.marker.clear&&(a!==x||b!==y))bringForward()}
 }
 turn=requestAnimationFrame(animate)
}
wander.onclick=()=>{
 if(walk){stop();return}
 stop();running(true)
 let pos=0,origin=xy,prev=-1,sheet=k
 const center=ring?null:scaleCenter(g.poly)
 function auto(now){
  if(last)pos+=Math.min(65,now-last)/3250
  last=now
  if(ring){
   move({k:0,xy:add(origin,[pos*1.35,pos*2.05])})
   walk=requestAnimationFrame(auto);return
  }
  const n=Math.floor(pos),u=pos-n
  if(n!==prev){
   if(prev>=0){origin=center;sheet=k}
   prev=n
  }
  const i=(2+3*n)%7,side=lerp(g.poly[i],g.poly[(i+1)%7],.5)
  const h=Math.sin(Math.PI*u)**2
  move({k:u<.5?sheet:sheet^g.sides[i],xy:lerp(u<.5?origin:center,side,h)})
  walk=requestAnimationFrame(auto)
 }
 walk=requestAnimationFrame(auto)
}
function scaleCenter(poly){return [0,1].map(i=>poly.reduce((s,p)=>s+p[i],0)/poly.length)}
function local(el,e){const b=el.getBoundingClientRect();return [e.clientX-b.left,e.clientY-b.top]}
canvas.onpointerdown=e=>{
 if(e.button!==0||drag||joint)return
 const interrupted=!!turn
 stop()
 if(interrupted)refresh()
 const p=local(canvas,e)
 const {hit,spin,offset}=t===1?paint.contact(...p,6):{spin:true}
 drag={id:e.pointerId,p,yaw,pitch,spin,offset}
 canvas.setPointerCapture(e.pointerId)
 if(hit)move(hit)
}
canvas.onpointermove=e=>{
 const p=local(canvas,e)
 if(!drag){
  canvas.style.cursor=t===1&&paint.pick(...p)?'crosshair':'grab';return
 }
 if(e.pointerId!==drag.id)return
 if(drag.spin){
  const [dx,dy]=sub(p,drag.p)
  if(t===1){
   const [x,y]=paint.marker.portrait?[-dy,dx]:[dx,dy]
   ;[yaw,pitch,paint.roll]=orbit(yaw,pitch,paint.roll,x*.009,y*.009)
   drag.p=p
  }else{
   yaw=drag.yaw+dx*.009;pitch=drag.pitch+dy*.009
  }
  queueSpin()
 }else{
  const q=add(p,drag.offset)
  move(paint.slide(...q))
 }
}
canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
 if(drag?.id!==e.pointerId)return
 const rotated=drag.spin
 drag=null
 if(rotated)refresh()
}
partner.onpointerdown=e=>{
 if(drag||joint||e.button!==0)return
 const p=local(partner,e),j=link.hit(p)
 if(j<1)return
 stop();joint={id:e.pointerId,j,offset:sub(link.point(j),p)}
 partner.setPointerCapture(e.pointerId);link.draw(k,xy,j,true,show)
 if(ring){paint.joint=j;paint.update(k,xy)}
}
partner.onpointermove=e=>{
 const p=local(partner,e)
 if(!joint){partner.style.cursor=link.hit(p)>0?'grab':'default';return}
 if(e.pointerId!==joint.id)return
 const target=add(p,joint.offset)
 if(ring){
  const next=xy.slice()
  next[joint.j-2]=angle(sub(target,link.point(joint.j-1)))
  move({k:0,xy:next})
 }else move(moveJoint(l,g,k,xy,joint.j,link.world(target)))
}
partner.onpointerup=partner.onpointercancel=partner.onlostpointercapture=e=>{
 if(joint?.id!==e.pointerId)return
 joint=null;if(link)link.draw(k,xy,-1,true,show)
 if(ring&&paint){paint.joint=-1;paint.update(k,xy)}
}
for(const el of [canvas,partner])el.onkeydown=e=>{
 if(e.key===' '){e.preventDefault();if(t===1)wander.click();else play.click();return}
 if(!e.key.startsWith('Arrow'))return
 e.preventDefault();stop()
 const x=Number(e.key==='ArrowRight')-Number(e.key==='ArrowLeft'),y=Number(e.key==='ArrowUp')-Number(e.key==='ArrowDown')
 if(el===partner)move({k,xy:add(xy,ring?[x*.08,y*.08]:[x,y])})
 else if(t===1){
  ;[yaw,pitch,paint.roll]=orbit(yaw,pitch,paint.roll,x*.15,-y*.15)
  refresh()
 }else{yaw+=x*.15;pitch-=y*.15;refresh()}
}
window.addEventListener('resize',()=>{if(dialog.open)refresh()})
