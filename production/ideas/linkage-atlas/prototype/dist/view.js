import {guides} from './pentagon.js'
import {orbit} from './orbit.js'
import {sculpture} from './sculpture.js'
import {inkLinks,moveJoint} from './links.js'
import {supports,openFold,finishFold} from './fold.js'
import {tau,clamp,polar,add,sub,norm,dist,scale,lerp,angle,presets,analyze,arms,chain,five,project} from './model.js'
import {layout} from './layout.js'
const $=s=>document.querySelector(s),left=$('#left'),right=$('#right')
const ivory='#e3e6d9',teal='#8ed9cc',red='#ff815e',ground='#102933',grey='#99b7ba',gold='#f6cc8c'
const letters='●▲■★◆'
const icons=['M3 16L15 3 34 13 22 27Z','M3 21L14 4 34 19','M3 24L14 4 34 24Z','M3 14L16 2 34 14 21 27Z M3 14L19 11 34 14','M2 21L12 5 24 23 35 8','M4 12L20 2 34 13 26 26 9 24Z']
$('nav').innerHTML=presets.map(([name],i)=>'<button><svg aria-hidden="true" viewBox="0 0 37 30"><path d="'+icons[i]+'"/></svg>'+name+'</button>').join('')
const tabs=[...document.querySelectorAll('nav button')]
let miniatures=[], mapTrail=[],seam=0, picked=null,locking=null
let index,mode,l,g,k,t,dir,u,v,xy,phase,playing=false,drag=null,hover=-1,edges,names,pt,screen,toScreen,toWorld,points,tiles,torus,trail=[],last=0,activeEdge=-1,unfold=false
const examples=[[44,27,31,30],[44,27,41,30],[44,27,45,30],[34,34,34,34]]
const range=n=>Array.from({length:n},(_,i)=>i),avg=p=>scale(p.reduce(add,[0,0]),1/p.length)

const saved=new Map()
function setup(i,restore=false){
 index=i;mode=presets[i][1];l=presets[i][2].slice();unfold=false
 tabs.forEach((b,j)=>b.setAttribute('aria-pressed',i===j))
 const prior=restore?saved.get(i):null
 if(prior)l=prior.lengths.slice()
 init(prior)
 run(!restore&&!matchMedia('(prefers-reduced-motion:reduce)').matches)
}
function init(prior){
 cancelSpin()
 k=prior?.k??(mode==='five'?1:mode==='chain'?0:2)
 t=.58;dir=1;phase=0;u=prior?.u??-1.15;v=prior?.v??1.41
 hover=activeEdge=-1;xy=prior?.xy??null;locking=null;drag=null
 rebuild();controls();draw()
}
function rebuild(){
 g=analyze(mode,l);if(g.type==='points'&&locking?.extent)g.extent=locking.extent;trail=[];mapTrail=[];seam=0;picked=null
 if(g.type==='graph'){k=k>=g.edges.length?k%g.n:k;layout(g,right.clientWidth,right.clientHeight)}
 if(g.type==='points'&&!g.points.includes(k))k=g.points.reduce((best,i)=>((k&i)===i?i:best),0)
 if(g.type==='poly'){xy=xy?project(g.poly,xy):avg(g.poly);phase=0}
 const m=Math.floor(l.length/2)
 if(mode==='arms'||mode==='brace'){
  names=letters.slice(0,m+2).split('')
  edges=range(m).flatMap(i=>[[0,i+2],[i+2,1]])
  if(mode==='brace')edges.push([0,1])
 }else{names=letters.slice(0,mode==='chain'?4:5).split('');edges=range(l.length).map(i=>[i,(i+1)%names.length])}
 $('#explore').hidden=!supports(g)&&mode!=='chain'
 $('#explore span').textContent=mode==='chain'?'トーラスを開く':'曲面を開く'
 right.classList.toggle('wide',mode==='chain'||mode==='five')
 $('#assemble').hidden=mode!=='five'
 $('#assemble span').textContent=supports(g)?'貼り合わせ':'種数4の例を見る'
 $('#feature').hidden=mode==='five'||mode==='chain'
 $('#desc').textContent=mode==='brace'&&l.length>3?'両端を固定した腕':presets[index][0]
 $('#desc').title=l.length+' 本の棒'
 $('#type').textContent=g.title
 const isStatic=['points','line','limit','empty'].includes(g.type)
 left.style.touchAction=isStatic?'auto':'none'
 for(const canvas of [left,right])canvas.style.cursor=isStatic?'default':'grab'
 right.style.touchAction=['limit','empty','line'].includes(g.type)?'auto':'none'
 $('#guide').textContent=(g.type==='graph'&&g.m===1&&g.lo===0?'2本の棒を重ねたところも、まっすぐ伸ばしたところも通り抜けられます。片方を一周させると、同じ形に戻ります。':g.info)+(g.type==='graph'&&g.m===2&&g.lo>0&&g.edges[0].ring?' 輪の中の小さな図は、● と ▲ の間隔を今と同じにしたときの折れ方です。':'')
 $('#more').textContent=mode==='chain'?'展開図の正方形で左右の辺を貼ると筒になり、さらに上下の辺を貼るとトーラスになります。':mode==='five'?'五角形に対角線を2本引くと、三角形が三つできます。対角線の長さをそろえても、三角形をどちらに折るかで形が変わります。辺で三角形が平らになった瞬間に、折る向きを入れ替えられます。':'● と ▲ の間を結ぶ2本の棒を、ひと組の腕と呼びます。両端の距離が同じでも、関節が上にある形と下にある形が作れます。棒が一直線になると、この区別が消えます。'+(mode==='brace'?'ここでは ● と ▲ の間にも棒を入れ、距離を固定しました。':'距離を少しずつ変えて、折れ方ごとに道を描き、同じ形になるところをつなぐと、配置の地図ができます。')
 $('#motionNote').hidden=$('#gluingNote').hidden=!supports(g)
 $('#specific').textContent=mode==='five'?'五角形を8枚から組み立てる':mode==='chain'?'二つの円の積':'どの道をつなぐのか'
 $('#proof').textContent=mode==='five'?'横軸は ●■、縦軸は ●★ の長さです。各三角形の三角不等式で切り取られる多角形を、三つの三角形の向きに応じて8枚用意します。青緑は ●▲■、朱は ●■★、金色は ●★◆ がつぶれる辺です。対応する向きだけが逆の面と貼り合わせます。頂点では、同時につぶれた三角形すべてについて向きを同一視します。'+(g.poly?'この例のオイラー標数は '+g.chi+' です。'+(g.singular?'三つが同時につぶれる点で、面が滑らかにつながりません。':'各面を折り返しのたびに逆向きに取れるので、向き付け可能です。各連結成分の種数は '+g.genus+' です。'):''):mode==='chain'?'第1の棒を固定すると、残る2本の絶対角は独立に円周上を動きます。したがって空間は二つの円の直積です。トーラスの淡い緑の線は ▲■ だけを、金色の線は ■★ だけを回したときの道です。':'それぞれの腕について、両端の距離の最小値は2本の長さの差の絶対値、最大値は和です。全ての腕に共通する範囲を取り、上下の選択の組ごとにその区間を1本用意します。端で一直線になる腕だけは、上下を区別せずに端点を貼ります。'+(g.lo===0?'両端が重なる場合は例外で、最初の棒を水平に置きます。腕が二つあれば、もう一方の向きは円周全体を動けます。':'')+(g.nodes?' この例では区間が '+g.edges.length+' 本、貼り合わせた後の頂点が '+g.nodes.length+' 個、連結成分が '+g.components.length+' 個です。':'')
 $('#play').disabled=isStatic;$('#play').style.opacity=isStatic?.4:1
 if(isStatic)run(false)
 document.querySelectorAll('#examples button').forEach((b,i)=>b.setAttribute('aria-pressed',l.join()==examples[i].join()))
}
function button(parent,label,fn,pressed){
 const b=document.createElement('button');b.textContent=label;b.onclick=fn;if(pressed!==undefined)b.setAttribute('aria-pressed',pressed);$(parent).append(b)
}
function controls(){
 $('#examples').replaceChildren();$('#modify').replaceChildren()
 if(mode==='arms'&&l.length===4){
  const glyphs=['<circle cx="13" cy="8" r="6.6"/>','<circle cx="7" cy="8" r="6"/><circle cx="19" cy="8" r="6"/>','<circle cx="6" cy="8" r="5"/><circle cx="20" cy="8" r="5"/>','<path d="M2 8L13 1L24 8L13 15Z"/>']
  ;['一つの輪','分岐','二つの輪','ひし形'].forEach((s,i)=>{
   button('#examples',s,()=>{
    const was=playing
    l=examples[i].slice();if(k>=4)k%=4
    rebuild();controls();draw();run(was)
   },l.join()==examples[i].join())
   $('#examples').lastChild.insertAdjacentHTML('afterbegin','<svg viewBox="0 0 26 16" aria-hidden="true">'+glyphs[i]+'</svg>')
  })
 }
 if(mode==='chain')button('#modify',unfold?'立体図に戻す':'展開図を見る',()=>{unfold=!unfold;rebuild();controls();draw()})
 if(mode==='arms'||mode==='brace'){
  if(mode==='arms'&&l.length<6)button('#modify','＋ 腕を加える',()=>{l.push(...(l.length===2?[30,34]:[22,39]));index=l.length===4?0:3;tabs.forEach((b,i)=>b.setAttribute('aria-pressed',index===i));init()})
  if(mode==='arms'&&l.length>2)button('#modify','腕を外す',()=>{l.splice(-2);index=l.length===4?0:1;tabs.forEach((b,i)=>b.setAttribute('aria-pressed',index===i));init()})
  button('#modify',mode==='arms'?'●▲ に棒を足す':'●▲ の棒を外す',()=>{
   if(mode==='arms'){
    locking={t,k,dir,extent:g.lo>0?g.extent:null};mode='brace'
    const d=pt?dist(pt[0],pt[1]):40
    l.push(clamp(Math.round(d),1,120))
   }else{
    mode='arms';const d=l.pop(),z=analyze(mode,l)
    if(locking){k=locking.k;dir=locking.dir;t=locking.t}
    if(z.type==='graph'&&(!locking||Math.abs(dist(...arms(l,z,k%z.n,t).slice(0,2))-d)>.51)){
     t=Math.acos(clamp(1-2*(d-z.lo)/(z.hi-z.lo),-1,1))/Math.PI
    }
    locking=null
   }
   if(l.length===2||l.length===3){
    index=l.length-1
    tabs.forEach((b,i)=>b.setAttribute('aria-pressed',index===i))
   }
   rebuild();controls();draw()
  })
 }
 const s=$('#sliders');s.replaceChildren();s.style.setProperty('--n',l.length)
 edges.forEach(([a,b],i)=>{
  let lab=document.createElement('label'),max=mode==='brace'&&i===l.length-1?120:60,min=max===120?1:10
  const name=names[a]+names[b]
  lab.innerHTML='<span class="lab">'+names[a]+'<i></i>'+names[b]+'<output></output></span><input type="range" min="'+min+'" max="'+max+'" value="'+l[i]+'" aria-label="棒 '+name+' の長さ">'
  const input=lab.querySelector('input')
  function update(){lab.style.setProperty('--val',100*(l[i]-min)/(max-min)+'%');lab.querySelector('output').textContent=(l[i]/10).toFixed(1);input.setAttribute('aria-valuetext',(l[i]/10).toFixed(1))}
  input.oninput=()=>{run(false);if(locking)locking.extent=null;l[i]=+input.value;update();rebuild();draw()}
  lab.onpointerenter=input.onfocus=()=>{activeEdge=i;draw()};lab.onpointerleave=input.onblur=()=>{activeEdge=-1;draw()};update();s.append(lab)
 })
}
function run(flag){
 playing=flag&&!$('#play').disabled
 $('#play').innerHTML=playing?'<svg viewBox="0 0 20 20"><path d="M7 5V15 M13 5V15" stroke-width="3"/></svg>一時停止':'<svg viewBox="0 0 20 20"><path fill="currentColor" d="M6 4L16 10 6 16Z"/></svg>再生'
}
function pose(){
 if(g.type==='graph'||g.type==='points')return arms(l,g,k,t)
 if(mode==='chain')return chain(l,u,v)
 if(g.type==='poly')return five(l,xy,k)
 if(g.type==='line'){const M=Math.max(...l);let x=0;return l.map(a=>{let p=[x,0];x+=a===M?a:-a;return p})}
}
let ctx,W,H,S
function begin(canvas){
 const dpr=Math.min(devicePixelRatio||1,2)
 W=canvas.clientWidth;H=canvas.clientHeight;S=clamp(Math.min(W/450,H/340),.72,1.3)
 if(canvas.width!==Math.round(W*dpr)||canvas.height!==Math.round(H*dpr)){canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr)}
 ctx=canvas.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,W,H);ctx.lineCap='round';ctx.lineJoin='round'
}
function path(arr,col,width=1,alpha=1,dash=[],fill=null){
 ctx.globalAlpha=alpha;ctx.strokeStyle=col;ctx.lineWidth=width;ctx.setLineDash(dash);ctx.beginPath()
 arr.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y))
 if(fill){ctx.fillStyle=fill;ctx.fill()}if(width)ctx.stroke()
 ctx.globalAlpha=1;ctx.setLineDash([])
}
function dot([x,y],r,fill,col,width=1,alpha=1){
 ctx.globalAlpha=alpha;ctx.beginPath();ctx.arc(x,y,r,0,tau)
 if(fill){ctx.fillStyle=fill;ctx.fill()}if(col){ctx.strokeStyle=col;ctx.lineWidth=width;ctx.stroke()}ctx.globalAlpha=1
}
function txt(p,s,color=ivory,size=16,italic=true){
 ctx.fillStyle=color;ctx.font=(italic?'italic ':'')+size+'px '+(italic?'Georgia,serif':'sans-serif');ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(s,...p)
}
function marker(p){
 const r=Math.max(6,7.7*S),glow=ctx.createRadialGradient(...p,0,...p,r*2)
 glow.addColorStop(0,'#ff844d');glow.addColorStop(.47,'#ff643879');glow.addColorStop(1,'#fe572800')
 dot(p,2*r,glow)
 const fill=ctx.createRadialGradient(...p,0,...p,r)
 fill.addColorStop(0,'#ff9763');fill.addColorStop(.78,'#fe461c');fill.addColorStop(1,'#ffce92')
 dot(p,r,fill,'#ffe0a3',1)
}
function fit(){
 let all=[],ghost=[]
 if(g.extent)all=g.extent
 else if(g.type==='graph'){
  for(let z=0;z<g.edges.length;z++)for(let j=0;j<=32;j++)all.push(...arms(l,g,z,j/32))

 }else if(g.type==='points'){all=g.points.flatMap(i=>arms(l,g,i,0))}
 else if(mode==='chain'){
  const r=l[1]+l[2];all=[[-Math.max(0,r-l[0]),-r],[l[0]+r,r],[0,0]]
 }else if(g.type==='poly'){
  let r=Math.max(l[0],l[4],l[2]),x=Math.max(r,...g.poly.map(p=>p[0]),...g.poly.map(p=>p[1]));all=[[-r,-r],[x,r]]
 }else all=pt
 if(g.type==='graph')for(let j=0;j<=36;j++)ghost.push(arms(l,g,k,j/36))
 if(!g.extent)g.extent=all
 const X=all.map(p=>p[0]),Y=all.map(p=>p[1]),xmin=Math.min(...X),xmax=Math.max(...X),ymin=Math.min(...Y),ymax=Math.max(...Y)
 const center=[(xmax+xmin)/2,(ymax+ymin)/2]
 let ratio=Math.min((W-60*S)/(xmax-xmin||1),(H-57*S)/(ymax-ymin||1))
 const hold=drag?.canvas===left&&g.camera
 if(hold){ratio=hold.ratio;center.splice(0,2,...hold.center)}
 if(g.type==='poly'||mode==='chain'){
   const padding=Math.max(24,29*S),maxX=Math.max(...pt.map(a=>a[0])),minX=Math.min(...pt.map(a=>a[0])),maxY=Math.max(...pt.map(a=>a[1])),minY=Math.min(...pt.map(a=>a[1]))
   let cap=Math.min((W-2*padding)/(maxX-minX||1),(H-2*padding)/(maxY-minY||1))
   ratio=Math.min(cap,hold?ratio:ratio*1.55)
   center[0]=clamp(center[0],maxX-(W/2-padding)/ratio,minX+(W/2-padding)/ratio)
   center[1]=clamp(center[1],maxY-(H/2-padding)/ratio,minY+(H/2-padding)/ratio)
 }
 g.camera={center,ratio}
 toScreen=p=>add([W/2,H/2],scale(sub(p,center),ratio));toWorld=p=>add(center,scale(sub(p,[W/2,H/2]),1/ratio))
 return ghost.map(arr=>arr.map(toScreen))
}
function movable(i){
 if(!pt||!i||['line','points'].includes(g.type))return false
 if(g.type==='torus')return i>1
 if(g.type==='graph'&&!g.lo)return i!==2&&(i!==1||k<g.n||t===0||t===1)
 return true
}
function fans(ghost){
 const base=screen[0]
 for(let i=0;i<g.m;i++){
  const ink=[teal,gold,'#9ec3da'][i],track=ghost.map(q=>q[i+2])
  if(g.lo>0){
   const flip=track.map(([x,y])=>[x,2*base[1]-y])
   path(flip,ink,1,.31,[1,4])

   for(const p of [ghost[0][1],ghost.at(-1)[1]])path([add(p,[0,-5]),add(p,[0,5])],grey,1,.65)
  }
  const weight=.24+.76*clamp(Math.min(t,1-t)*8)
  path([base,...track,base],ink,0,.049*weight,[],ink)
  ghost.forEach((q,j)=>{
   const a=1-Math.abs(t-j/36)
   path([q[0],q[i+2],q[1]],ink,.67,weight*(.035+.105*a*a))
  })
  path(track,ink,1.2,.62*weight)
 }
 if(g.lo>0)path([toScreen([g.lo,0]),toScreen([g.hi,0])],grey,1.1,.52,[2,4])
 path(screen.slice(0,2),ivory,1.2,.6,[5,5])
}
function mechanism(){
 begin(left);pt=pose()
 if(!pt){screen=[];txt([W/2,H/2],g.type==='empty'?'棒が届きません':'この長さでは図を描けません',ivory,15,false);return}
 const ghost=fit();screen=pt.map(toScreen)
 if(g.type==='graph')fans(ghost)
 else if(g.type==='poly'){
  guides(ctx,screen,null,-1,W)
  for(const [i,bit,col] of [[1,1,teal],[2,2,red],[3,4,gold]]){
   if(seam&bit)path([screen[0],screen[i],screen[i+1],screen[0]],col,10*S,.16)
  }
 }else if(mode==='chain'){
  guides(ctx,screen,[u,v],drag?.joint??hover,W)
 }
 if(mode==='chain'||g.type==='poly'){
  let p=pt[mode==='chain'?3:4];if(!trail.length||dist(trail.at(-1),p)>.25)trail.push(p)
  if(trail.length>110)trail.shift()
  for(let i=1;i<trail.length;i++)path([toScreen(trail[i-1]),toScreen(trail[i])],red,1.25,i/trail.length*.42)
 }
 inkLinks(ctx,screen,edges,S,movable,i=>hover===i||drag?.joint===i,activeEdge)

}
function mini(f,cur){
 if(!f.ring||g.m>2||!g.lo)return
 const {center:o,r}=f.ring
 const many=f.p.c.edges.length>2&&g.components.length===1&&!g.branch
 const p=lerp(o,f.at(.5),many?.61:.46)
 const shape=arms(l,g,f.k,t),mid=avg(shape),size=r*(many?.256:.335)
 const factor=size/Math.max(...shape.map(q=>dist(q,mid))),z=shape.map(q=>add(p,scale(sub(q,mid),factor)))
 if(cur||picked===f.k){
  dot(p,size*1.29,teal,null,0,.064)
  if(picked===f.k)dot(p,size*1.29,null,teal,1,.5)
 }
 edges.forEach(([a,b],j)=>path([z[a],z[b]],ivory,Math.max(1.45,(cur?2.35:1.75)*S),cur||picked===f.k?1:.65))
 z.forEach(q=>dot(q,Math.max(1.3,1.7*S),ivory))
 miniatures.push({p,size:Math.max(17,size*1.22),k:f.k})
}
function graph(){
 const e=g.edges[k],pos=e.at(t)
 miniatures=[]
 for(const c of g.components)if(c.circle){
  let [o,r]=c.circle,n=r<100?60:120
  for(let j=0;j<n;j++){
   const a=tau*j/n
   path([add(o,polar(a,r+5*S)),add(o,polar(a,r+(j%5?8:13)*S))],grey,.86,j%5?.49:.9)
  }
 }
 g.edges.forEach(f=>{
  const line=range(97).map(i=>f.at(i/96)),cur=f===e
  const color=f.extra?gold:(f.k&1)?teal:ivory
  if(cur||picked===f.k)path(line,color,8*S,.065)
  path(line,color,(cur||picked===f.k?3.15:2.05)*S,cur||g.components.length===1?1:.68)
  mini(f,cur)
 })
 if(mapTrail.length&&dist(pos,mapTrail.at(-1))>26*S)mapTrail=[]
 if(!mapTrail.length||dist(mapTrail.at(-1),pos)>1.25*S)mapTrail.push(pos)
 if(mapTrail.length>43)mapTrail.shift()
 for(let j=1;j<mapTrail.length;j++)path([mapTrail[j-1],mapTrail[j]],red,2.95*S,j/mapTrail.length*.93)
 g.nodes.forEach(n=>{
  const branch=n.edges.length>2
  if(branch)dot(n.pos,11*S,ground,ivory,.85,.62)
  dot(n.pos,(branch?7:5.3)*S,ground,ivory,1.75)
  if(branch)dot(n.pos,2.7*S,ivory)
 })
 marker(pos)
}
function mapPoints(){
 points=(g.points||[0]).map((z,j,ar)=>{
  const cols=Math.min(4,ar.length),rows=Math.ceil(ar.length/cols),w=W/cols,h=H/rows
  const o=[(j%cols+.5)*w,(Math.floor(j/cols)+.5)*h]
  if(g.points&&ar.length>1){
   const shape=arms(l,g,z,0),mid=avg(shape),factor=Math.min(w*.32,h*.21)/Math.max(...shape.map(q=>dist(q,mid)))
   let a=shape.map(q=>add([o[0],o[1]-h*.12],scale(sub(q,mid),factor)))
   edges.forEach(([p,q],i)=>path([a[p],a[q]],ivory,2.7*S))
   a.forEach(q=>dot(q,3,ground,ivory,1));o[1]+=h*.21
  }
  if(z===k||!g.points)marker(o);else dot(o,6*S,ivory)
  return o
 })
}
function donut(){
 const O=[W/2,H/2],r=Math.min(W/3.2,H/2.35)
 torus=[]
 if(unfold){
  let len=Math.min(W,H)*.77
  const uv=(x,y)=>add(O,[(x-.5)*len,(y-.5)*len])
  for(let j=0;j<=12;j++){
   path([uv(j/12,0),uv(j/12,1)],teal,j%12?1:3,j%12?.18:.85)
   path([uv(0,j/12),uv(1,j/12)],gold,j%12?1:3,j%12?.18:.85)
  }
  const a=(u/tau%1+1)%1,b=(v/tau%1+1)%1
  path([uv(a,0),uv(a,1)],teal,1.8);path([uv(0,b),uv(1,b)],gold,1.8);marker(uv(a,b))
  txt(add(uv(.5,1),[0,16]),'▲■',teal,15);txt(add(uv(0,.5),[-20,0]),'■★',gold,15)
  torus.flatpoint=p=>[clamp((p[0]-O[0])/len+.5)*tau,clamp((p[1]-O[1])/len+.5)*tau];return
 }
 }
function ringView(rotating=false){
 const size=right.clientWidth+'x'+right.clientHeight
 if(!g.renderer){
  g.renderer=sculpture(right,g,0,[u,v])
  g.yaw=0;g.pitch=.34
 }
 const render=g.renderer
 render.joint=drag?.canvas===left?drag.joint:-1
 if(g.turn&&(drag?.canvas===right||!playing)){
  g.turn=null;g.spin=true
 }
 if(g.turn){
  const {time,a,b,x,y}=g.turn
  const f=clamp((performance.now()-time)/380),s=f*f*(3-2*f)
  g.yaw=x+s*(a-x);g.pitch=y+s*(b-y)
  g.spin=true
  if(f===1)g.turn=null
 }
 if(g.size!==size||g.spin){
  if(g.ready)render.setPoint(0,[u,v])
  render(1,g.yaw,g.pitch,true,!!drag?.spin||!!g.turn,false,rotating)
  g.size=size;g.spin=false
 }else render.update(0,[u,v])
 if(!g.turn&&!render.marker.clear&&drag?.canvas!==right&&(playing||drag?.canvas===left||!g.ready||g.follow)){
  const [a,b]=render.reveal(g.yaw,g.pitch)
  if(playing&&g.ready)g.turn={time:performance.now(),a,b,x:g.yaw,y:g.pitch}
  else{g.yaw=a;g.pitch=b;render(1,a,b,true,false)}
 }
 g.ready=true;g.follow=false
}
function nearSide(a,b,p){
 const v=sub(b,a),w=sub(p,a)
 const t=clamp((v[0]*w[0]+v[1]*w[1])/(norm(v)**2||1))
 return lerp(a,b,t)
}
function snapSheet(tile,p){
 const raw=tile.inv(p),q=project(g.poly,raw)
 let best=q,d=Math.min(8,Math.max(3,right.clientWidth/58))
 for(const [j,a] of g.poly.entries()){
  const b=g.poly[(j+1)%g.poly.length],foot=nearSide(a,b,q),r=dist(tile.at(foot),tile.at(q))
  if(r<d){d=r;best=foot}
 }
 return best
}
function seamsAtPoint(){
 if(g.type!=='poly')return 0
 let bits=0
 g.poly.forEach((p,i)=>{
  const q=g.poly[(i+1)%g.poly.length]
  if(dist(xy,nearSide(p,q,xy))<1e-5)bits|=g.sides[i]
  if(dist(p,xy)<1e-6)bits|=g.vertices[i]
 })
 return bits
}
function sheets(){
 const center=avg(g.poly),w=W/4,h=Math.min(H/2,w*1.18),r=Math.min(w*.431,h*.437)/Math.max(...g.poly.map(p=>Math.max(...sub(p,center).map(Math.abs))))
 const seams=[teal,red,'',gold]
 tiles=range(8).map(i=>{
  const pair=[0,4,5,1].indexOf(i&5)
  const o=[((pair===1||pair===2?2:0)+(i&2?1:0)+.5)*w,H/2+(pair<2?-.5:.5)*h]
  return {at:([x,y])=>add(o,[(x-center[0])*r,(center[1]-y)*r]),inv:([x,y])=>add(center,[(x-o[0])/r,(o[1]-y)/r])}
 })
 const touching=seam
 tiles.forEach(({at},i)=>{
  const ps=g.poly.map(at),on=((i^k)&~touching)===0
  const [x,y]=at(center),r=Math.min(w,h)*.47
  const fill=ctx.createLinearGradient(x-r*.55,y-r,x+r*.35,y+r)
  fill.addColorStop(0,on?'#f1dfaf':i&2?'#91b6a8':'#80a7a0')
  fill.addColorStop(.24,on?'#7fc4b5':i&2?'#427b7e':'#39686c')
  fill.addColorStop(.53,on?'#438d8c':i&2?'#244b57':'#1e444c')
  fill.addColorStop(1,on?'#1f515c':'#102c39')
  path(ps,ivory,0,1,[],fill)
  ps.forEach((p,j)=>{
   const q=ps[(j+1)%ps.length],m=g.sides[j]
   const hit=on&&(touching&m)&&dist(nearSide(p,q,at(xy)),at(xy))<.01
   path([p,q],seams[m-1],hit?4:on?1.95:1.3,on?1:.81)
   dot(p,1.35*S,ivory)
  })
  if(!on){
   const pose=five(l,center,i),mid=avg(pose),rc=Math.min(w,h)*.144/Math.max(...pose.map(q=>dist(q,mid)))
   const z=pose.map(q=>add(at(center),scale(sub(q,mid),rc)))
   if(Math.min(...ps.map((p,j)=>{const q=ps[(j+1)%ps.length],a=sub(at(center),p),b=sub(q,p);return Math.abs(a[0]*b[1]-a[1]*b[0])/norm(b)}))>Math.min(w,h)*.15){
    edges.forEach(([a,b],j)=>path([z[a],z[b]],ivory,1.45,.92))
    z.forEach(q=>dot(q,1.4,gold))
   }
  }
  if(on&&i!==k)dot(at(xy),6*S,ground,red,2)
 })
 if(touching){
  const origin=tiles[k].at(xy)
  for(const bit of [1,2,4])if(touching&bit){
   const target=tiles[k^bit].at(xy),col=seams[bit-1]
   const mid=add(lerp(origin,target,.5),polar(angle(sub(target,origin))+Math.PI/2,(bit===4?w:h)*.21))
   const arc=range(35).map(j=>lerp(lerp(origin,mid,j/34),lerp(mid,target,j/34),j/34))
   path(arc,ground,4,.94);path(arc,col,1.8,.94,[4,4]);dot(target,8*S,ground,col,2);dot(target,3*S,red)
  }
 }
 marker(tiles[k].at(xy))
}
function draw(){
 seam=seamsAtPoint()
 mechanism()
 if(g.type==="torus"&&!unfold)return ringView()
 begin(right)
 if(g.type==='graph')graph()
 else if(g.type==='points'||g.type==='line')mapPoints()
 else if(g.type==='torus')donut()
 else if(g.type==='poly')sheets()
 else{const lines=g.info.split('。').filter(Boolean);lines.forEach((s,i)=>{
   const n=Math.max(1,Math.floor((W-20)/14));for(let j=0;j<s.length;j+=n)txt([W/2,H/2+(i-.5)*47+j/n*21],s.slice(j,j+n),ivory,14,false)
  })}
}
function step(delta){
 if(g.type==='graph'){
  t+=delta*dir
  if(t>=1||t<=0){
   let high=t>=1,cur=g.edges[k],v=high?cur.q:cur.p
   const next=v.edges[(v.edges.indexOf(cur)+1)%v.edges.length]
   let rem=high?t-1:-t;dir=(next.p===v?1:-1)*Math.sign(delta);k=next.k;t=next.p===v?rem:1-rem
  }
 }else if(mode==='chain'){u+=delta*2.1;v+=delta*3.4}
 else if(g.type==='poly'){
  phase+=delta*.88
  const i=Math.floor(phase)%g.poly.length,a=lerp(g.poly[i],g.poly[(i+1)%g.poly.length],.5)
  if(!g.start)g.start=xy
  if(phase%1>=.5&&!g.crossed){g.crossed=true;k^=g.sides[i]}
  if(phase%1<.5&&g.crossed){g.crossed=false}
  const travel=clamp(Math.min(phase%1,1-phase%1)/.425)
  xy=lerp(g.start,a,(1-Math.cos(travel*Math.PI))*.5)
 }
}
function frame(now){
 if(playing&& !document.hidden){step(Math.min((now-last)/1000,.04)/4.3);draw()}
 last=now;requestAnimationFrame(frame)
}
function nearest(arr,fn){
 let d=Infinity,id=-1;arr.forEach((q,i)=>{const a=fn(q,i);if(a<d){d=a;id=i}})
 return id
}
function chooseEdge(p,world,j){
 let min=Infinity,choice
 for(const e of g.edges){
  if(world&&e.k!==k){
   const cur=g.edges[k],side=t<.5?cur.p:cur.q
   if(t>.085&&t<.915||e.p!==side&&e.q!==side)continue
  }
  for(let i=0;i<=320;i++){
   const s=i/320,q=world?toScreen(arms(l,g,e.k,s)[j]):e.at(s)
   let d=dist(p,q)+(k!==e.k?(world?1.5:.36):0)+(world?Math.abs(t-s)*.8:0)
   if(d<min){min=d;choice=[e.k,s]}
  }
 }
 if(choice){
  const [next,frac]=choice
  if(next!==k)dir=frac>.5?-1:1
  else if(Math.abs(frac-t)>.001)dir=frac>t?1:-1
  k=next;t=frac
 }
}
function hitJoint(p){
 let j=nearest(screen,q=>dist(p,q))
 if(!movable(j)&&dist(screen[j],p)<15&&!screen.some((q,i)=>movable(i)&&dist(q,p)<12))return -1
 j=nearest(screen,(q,i)=>movable(i)?dist(p,q):Infinity)
 return j>=0&&dist(screen[j],p)<Math.max(33,S*26)?j:-1
}
const hitMini=p=>g.type==='graph'?miniatures.find(o=>dist(o.p,p)<o.size):null
function cancelSpin(){
 if(drag?.frame)cancelAnimationFrame(drag.frame)
}
function pointer(canvas,ev,start){
 const b=canvas.getBoundingClientRect(),p=[ev.clientX-b.left,ev.clientY-b.top],world=canvas===left
 if(!pt)return
 if(start){
  if(drag||ev.button!==0)return
  const joint=world?hitJoint(p):-1
  if(world&&joint<0)return
  run(false);canvas.setPointerCapture(ev.pointerId)
  const thumb=world?null:hitMini(p)
  drag={canvas,joint,id:ev.pointerId,offset:world?sub(screen[joint],p):[0,0],start:p,thumb}
  if(thumb){k=thumb.k;mapTrail=[];draw();return}
  if(world){draw();return}
 }
 if(!drag||drag.canvas!==canvas||drag.id!==ev.pointerId)return
 if(drag.thumb&&dist(p,drag.start)<drag.thumb.size)return
 let j=drag.joint
 if(world){p[0]+=drag.offset[0];p[1]+=drag.offset[1]}
 if(g.type==='graph')chooseEdge(p,world,j)
 if(!world&&g.type==='points'){
  k=g.points[nearest(points,q=>dist(q,p))]
  if(locking)locking.k=k
 }
 if(mode==='chain'){
  if(world){if(j===2)u=angle(sub(p,screen[1]));else v=angle(sub(p,screen[2]))}
  else if(unfold)[u,v]=torus.flatpoint(p)
  else{
   const render=g.renderer
   if(start){
    const contact=render.contact(...p)
    drag.spin=contact.spin;drag.offset=contact.offset;drag.last=p
    trail=[]
    if(contact.hit){
     ;[u,v]=contact.hit.xy
     draw()
    }
    return
   }
   if(drag.spin){
    const [dx,dy]=sub(p,drag.last)
    ;[g.yaw,g.pitch,render.roll]=orbit(g.yaw,g.pitch,render.roll,dx*.009,dy*.009)
    drag.last=p
    if(!drag.frame){
     const active=drag,model=g
     drag.frame=requestAnimationFrame(()=>{
      active.frame=0
      if(drag!==active||g!==model||unfold)return
      g.spin=true
      ringView(true)
     })
    }
    return
   }else{
    const hit=render.slide(...add(p,drag.offset))
    if(hit)[u,v]=hit.xy
   }
  }
 }
 if(g.type==='poly'){
  if(!world){
   let prev=k;if(start)k=nearest(tiles,z=>dist(z.at(project(g.poly,z.inv(p))),p))
   xy=snapSheet(tiles[k],p);if(prev!==k)trail=[]
  }else{
   const next=moveJoint(l,g,k,xy,j,toWorld(p))
   k=next.k;xy=next.xy
  }
  phase=0;g.start=xy;g.crossed=false
 }
 draw()
}
for(const c of [left,right]){
 c.onpointerdown=e=>pointer(c,e,true)
 c.onpointermove=e=>{
  if(drag)pointer(c,e,false)
  else if(c===left&&pt){
   const p=[e.offsetX,e.offsetY],h=hitJoint(p)
   c.style.cursor=h>=0?'grab':'default'
   if(hover!==h){hover=h;draw()}
  }
  else if(c===right&&pt){
   const h=hitMini([e.offsetX,e.offsetY])?.k??null
   c.style.cursor=h!==null||g.type==='points'?'pointer':'grab'
   if(h!==picked){picked=h;draw()}
  }
 }
 c.onlostpointercapture=c.onpointercancel=c.onpointerup=e=>{if(drag&&drag.id===e.pointerId){if(drag.spin){cancelSpin();g.spin=true}drag=null;hover=-1;picked=null;draw()}}
 c.onpointerleave=()=>{if(drag?.spin)return;hover=-1;picked=null;draw()}
 c.onkeydown=e=>{
  if(!['ArrowLeft','ArrowRight','ArrowDown','ArrowUp',' '].includes(e.key))return
  e.preventDefault();run(false)
  const s=e.key==='ArrowLeft'||e.key==='ArrowDown'?-1:1,x=e.key==='ArrowLeft'||e.key==='ArrowRight'
  if(g.type==='graph'){
   if(x)step(s*.018)
   else k=(k+s+g.edges.length)%g.edges.length
  }else if(g.type==='points'){k=g.points[(g.points.indexOf(k)+s+g.points.length)%g.points.length];if(locking)locking.k=k}
  else if(mode==='chain'){if(x)u+=s*.08;else v+=s*.08;g.follow=true}
  else if(g.type==='poly'){
   if(e.key===' '){k=(k+1)%8;trail=[]}
   else xy=project(g.poly,add(xy,x?[s,0]:[0,s]))
   phase=0;g.start=xy;g.crossed=false
  }
  draw()
 }
}
tabs.forEach((b,i)=>b.onclick=()=>{if(index!==i)setup(i)})
$('#play').onclick=()=>run(!playing)
$('#reset').onclick=()=>setup(index)
$('#read').onclick=()=>{$('#math').open=true;$('#story').scrollIntoView({behavior:'smooth'})}
window.onresize=()=>{mapTrail=[];if(g.type==='graph')layout(g,right.clientWidth,right.clientHeight);draw()}
function assemble(live=false){
 run(false)
 if(live&&mode==='chain'){
  openFold(g,0,[u,v],l,true,(_sheet,point)=>{[u,v]=point;g.follow=true})
 }else if(supports(g)){
  openFold(g,k,xy,l,live,(sheet,point)=>{
   k=sheet;xy=point;g.start=xy;phase=0;g.crossed=false;trail=[]
  })
 }else{
  const lengths=presets[5][2],sample=analyze('five',lengths)
  openFold(sample,1,avg(sample.poly),lengths,live)
 }
}
$('#assemble').onclick=$('#feature').onclick=()=>assemble()
$('#explore').onclick=()=>assemble(true)
const theater=$('#theater')
theater.addEventListener('close',()=>{
 if(theater.open)return
 draw()
 if(direct)history.replaceState(history.state,'',location.pathname+location.search)
})
function switchTo(i){
 finishFold()
 if(mode==='chain'||supports(g))saved.set(index,{lengths:l.slice(),k,xy,u,v})
 setup(i,true)
 assemble(true)
}
$('#toFive').onclick=()=>switchTo(5)
$('#toRing').onclick=()=>switchTo(4)

// The ordinary URL and #atlas start in the six-link atlas.
const direct=document.documentElement.classList.contains('opening-surface')
setup(location.hash==='#torus'?4:5)
if(direct){
 assemble(location.hash!=='#fold')
 document.documentElement.classList.remove('opening-surface')
}
requestAnimationFrame(frame)
