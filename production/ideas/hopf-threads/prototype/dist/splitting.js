import {pi,tau,sin,cos,abs,sqrt,hypot,add,mul,clamp,frame,base,project} from './model.js'
import {white,violet,css,clear,point,path} from './render.js'
import {spin,coreSection,projectedFiber,sideAt,sliceProbe,cycleData,cycleChart,ease,motionState} from './heegaard.js'

const ink=[6,13,23],fog=[161,181,204],pearl=[188,204,241],coral=[255,156,89],sea=[67,243,222]
const mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t)
const lerp=(a,b,t)=>a+(b-a)*t
const sample=(n,fun)=>Array.from({length:n+1},(_,i)=>fun(tau*i/n))
function label(ctx,x,y,txt,col=white,size=14){
 ctx.save();ctx.textAlign='center';ctx.textBaseline='middle'
 ctx.font='500 '+size+'px system-ui, sans-serif';ctx.fillStyle=css(col)
 ctx.shadowColor='#050c16';ctx.shadowBlur=6;ctx.fillText(txt,x,y);ctx.restore()
}
function marker(ctx,p,c,r=4){
 if(!p||abs(p[0])+abs(p[1])>10000)return
 const [x,y]=p;point(ctx,x,y,r+1.7,ink);point(ctx,x,y,r,c,1,r*4.7);point(ctx,x,y,r*.48,white)
}
function ring(ctx,x,y,r,c,w=1){
 ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.lineWidth=w;ctx.strokeStyle=c;ctx.stroke()
}
// The two large core circles are sampled about their closest point. A line is
// clipped as a line, so there is never an artificial chord through infinity.
function core(l,p,theta){
 const f=projectedFiber(l,p,theta)
 const bound=13
 if(f.line)return Array.from({length:101},(_,i)=>[0,0,(i/50-1)*bound])
 const A=2*Math.asin(Math.min(1,bound*f.c/2))
 const m=A===pi?220:168
 return Array.from({length:m+1},(_,i)=>{
 const a=A*(2*i/m-1)
 return add(mul(f.u,sin(a)/f.c),f.v,2*sin(a/2)**2/f.c-f.c/(1+f.s))
 })
}
// Depth buckets allow transparent wirework without rebuilding meshes on the GPU.
function stage(ctx,x,y,k,cam,radius,sortCores=false){
 const P=([a,b,c])=>[x+k*(a*cam.x[0]+b*cam.x[1]+c*cam.x[2]),y-k*(a*cam.y[0]+b*cam.y[1]+c*cam.y[2]),a*cam.z[0]+b*cam.z[1]+c*cam.z[2]]
 const groups=Array.from({length:14},()=>[])
 const accents=[]
 function curve(q,c,w,alpha=1,accent=false){
 // Keep the two cores in depth order at their crossings.
 if(accent){
 const pts=q.map(P)
 if(!sortCores){accents.push({pts,c,w,alpha,z:0});return}
 let band,part
 for(let i=1;i<pts.length;i++){
 const a=pts[i-1],b=pts[i],z=Math.round((a[2]+b[2])*6)
 if(z!==band){band=z;part=[a];accents.push({pts:part,c,w,alpha,z})}
 part.push(b)
 }
 return
 }
 let last=null,prev=-1,line
 for(const p of q){
 const next=P(p)
 if(last){
 const depth=clamp(Math.round(6.5+2.3*(last[2]+next[2])/radius),0,13)
 if(depth!==prev){
 line=[last];groups[depth].push({line,c,w,alpha});prev=depth
 }
 line.push(next)
 }
 last=next
 }}
 function paint(){
 ctx.lineCap='round';ctx.lineJoin='round'
 for(let i=0;i<groups.length;i++){
 const d=i/13
 for(let {line,c,w,alpha} of groups[i]){
 ctx.beginPath()
 for(const p of line)ctx.lineTo(p[0],p[1])
 ctx.strokeStyle=css(mul(c,.70+.42*d),alpha*(.46+.54*d))
 ctx.lineWidth=w*(.84+.27*d);ctx.stroke()
 }}
 accents.sort((a,b)=>a.z-b.z)
 for(let {pts,c,w,alpha} of accents){
 ctx.lineCap='butt'
 path(ctx,pts,css(ink,.85*alpha),w+2.4)
 ctx.lineCap='round'
 path(ctx,pts,css(c,alpha),w)
 }
 }
 return {P,curve,paint}
}
function paintSeam(ctx,P,pts,c,w){
 const projected=pts.map(P)
 path(ctx,projected,css(c,.18),w*2.5)
 path(ctx,projected,css(c,.39),w*.53)
}
function corePoint(north,t,theta){
 return project(spin(north?[cos(t),sin(t),0,0]:[0,0,cos(t),sin(t)],theta))
}
function swapScene(ctx,w,h,s,t){
 const theta=pi*.5*s.value,sm=w<540,k=Math.min(w/5.55,h/3.95)*s.zoom
 const cam=frame(s.yaw,s.pitch,s.roll)
 const world=stage(ctx,w/2,h/2,k,cam,2.7,true)
 const {curve,paint,P}=world
 const count=sm?34:52,thick=clamp(Math.min(w,h)/410,.74,1.2)
 const north=core(pi/2,0,theta),south=core(-pi/2,0,theta)
 const inside=mix(sea,coral,ease((s.value-.23)/.54))
 // Stereographic images of Hopf fibers are circles for every projection angle.
 const shade=mix(pearl,inside,.40)
 for(let i=0;i<count;i++){
 let p=tau*i/count
 let f=core(0,p,theta)
 curve(f,mix(shade,violet,.38*(1+cos(p+.74))),thick*1.12,.97)
 }
 if(s.amount>0){
 for(let sign of [-1,1])for(let j=0;j<3;j++){
 let u=clamp(3*s.amount-j,0,1)
 if(!u)continue
 let l=sign*(pi/2-(j+u)*pi*.132)
 for(let i=0;i<12;i++){
 const p=(i+.31*j)*tau/12
 curve(core(l,p,theta),sign>0?sea:coral,thick*.93,.51*u)
 }
 }}
 if(s.probe){
 const [x,y]=s.probe
 const {l,p}=sliceProbe(x,y,theta)
 curve(core(l,p,theta),white,thick*2.3,1,true)
 }
 for(const [pts,col] of [[north,sea],[south,coral]]){
 curve(pts,col,thick*4,1,true)
 }
 paint()
 paintSeam(ctx,P,north,sea,thick*3.1);paintSeam(ctx,P,south,coral,thick*3.1)
 for(const n of [true,false]){
 const q=corePoint(n,t*.59+(n?.9:2.92),theta)
 if(q&&hypot(...q)<10)marker(ctx,P(q),n?sea:coral,sm?3.6:5)
 }
 if(s.probe)marker(ctx,P([0,...s.probe]),white,sm?4.1:5.7)
}
// A true section through X=0. Every pixel is assigned according to h₃ in S³.
let buffer,lastKey
function sectionMap(canvas,s){
 let {ctx,w,h}=clear(canvas)
 if(!w||!h)return
 const theta=s.value*pi/2,k=Math.min(w,h)/5.72
 const size=Math.round(Math.min(w,h)*1.24)
 const key=size+'_'+Math.round(1200*s.value)
 if(lastKey!==key){
 if(!buffer)buffer=document.createElement('canvas')
 buffer.width=size;buffer.height=size
 const b=buffer.getContext('2d'),im=b.createImageData(size,size),data=im.data
 const sc=5.72/size
 const A=cos(theta*2),B=sin(theta*2)
 for(let j=0;j<size;j++){
 let z=(size/2-j-.5)*sc,z2=z*z
 for(let i=0;i<size;i++){
 let y=(i+.5-size/2)*sc,r2=y*y+z2,d=r2-1
 let g=sideAt(y,z,A,B,d)
 let dist=abs(g)/(hypot(4*A*y*(2-d)+4*B*(d+2*y*y),-4*A*z*(2+d)+8*B*y*z)+.00001)
 const col=g>0?sea:coral,offset=(j*size+i)*4
 const x=clamp(1-r2*.022,.32,1),edge=clamp(1.6-dist/sc,0,1)
 const alpha=clamp((2.85-sqrt(r2))*14,0,1)
 const v=g/((1+r2)*(1+r2)),stripes=.08*(.5+.5*cos(12*pi*v))**6
 for(let a=0;a<3;a++)data[offset+a]=lerp(col[a]*(.2+.19*abs(v)+stripes)*x+ink[a],white[a],edge*.91)
 data[offset+3]=255*alpha
 }}
 b.putImageData(im,0,0)
 lastKey=key
 }
 const X=w/2,Y=h/2,L=Math.min(w,h)/2
 ctx.drawImage(buffer,X-L,Y-L,2*L,2*L)
 ring(ctx,X,Y,k*2.85,css(fog,.47),1)
 ctx.save();ctx.beginPath();ctx.arc(X,Y,k*2.85,0,tau);ctx.clip()
 for(const n of [true,false]){
 const col=n?sea:coral
 const intersections=coreSection(theta,n)
 if(intersections===null){
 path(ctx,[[X,0],[X,h]],css(ink,.84),4.3)
 path(ctx,[[X,0],[X,h]],css(col),2.2)
 }else for(const r of intersections)if(abs(r)<3)marker(ctx,[X+k*r,Y],col,L>86?4.4:3.1)
 }
 if(s.probe)marker(ctx,[X+k*s.probe[0],Y-k*s.probe[1]],white,4.2)
 ctx.restore()
 return {X,Y,k}
}
function parallel(ctx,w,h,s,t){
 const isPhone=w<530,cy=h*.443
 const d=Math.min(w*.253,h*.48),k=Math.min(w*.093,h*.156)*s.zoom
 const scale=clamp(Math.min(w/720,h/440),.68,1.32)
 const camera=frame(s.yaw,s.pitch,s.roll)
 const turn=s.turn
 const m=s.value
 for(let j=0;j<2;j++){
 const isN=!j,x=w*.5+(isN?-1:1)*d
 const chart=cycleChart(m,isN)
 const shape=isN?chart:(a,b)=>chart(b,a)
 const longCol=isN?sea:coral,shortCol=isN?coral:sea
 const {curve,paint,P}=stage(ctx,x,cy,k,camera,1.94)
 const n=isPhone?18:28
 const alpha=turn,beta=turn
 for(let i=0;i<n;i++){
 let a=i*tau/n
 const grad=.15+.46*(1+cos(a))*.5
 if(m<.999){
 curve(sample(80,t=>shape(t,a)),mix(pearl,longCol,grad),.87*scale,(.55-.20*m)*clamp((1-m)*9,0,1))
 curve(sample(64,t=>shape(a,t)),mix(pearl,shortCol,grad),.87*scale,.77*clamp((1-m)*10,0,1))
 }}
 let big=sample(145,a=>shape(a,beta)),small=sample(110,b=>shape(alpha,b))
 curve(big,longCol,scale*3.55,1,true)
 if(m<.996)curve(small,shortCol,scale*3.55,1,true)
 if(s.diagonal&&m<1)curve(sample(210,a=>shape(alpha+a,beta+a)),white,scale*2.3,clamp((1-m)*9,0,1),true)
 paint()
 const u=(t*.92)%tau
 const bigDot=P(shape(alpha+u,beta)),smallDot=P(shape(alpha,beta+u))
 marker(ctx,bigDot,longCol,scale*4.4);marker(ctx,smallDot,shortCol,scale*4.4)
 if(s.diagonal&&m<.98)marker(ctx,P(shape(alpha+u,beta+u)),white,scale*4.1)
 const name=isN?'北極へ':'南極へ',side=isN?'β':'α'
 const y=Math.min(h*.34,d*.94),fs=isPhone?13:16
 const title=m===1?name.slice(0,2):name
 label(ctx,x,Math.max(13,cy-y-18),title+'  ·  '+(m===1?side+' が一点に':m===0?'赤道':side+' が縮む'),pearl,fs)
 // True orbit radii in S³. Keep these independent of chart distortion and zoom.
 const {a,b}=cycleData(m,isN)
 const R=Math.min(28,h*.061,d*.18),Y=h-Math.max(R+5,h*.094)
 for(const [angle,r,c,dir] of [['α',a,sea,-1],['β',b,coral,1]]){
 const X=x+dir*Math.min(62,d*.395)
 ring(ctx,X,Y,R,css(c,.22),.85)
 if(r>.005)ring(ctx,X,Y,R*r,css(c,.95),1.6)
 const dot=[X+R*r*cos(turn+u),Y-R*r*sin(turn+u)]
 path(ctx,[[X,Y],dot],css(c,.77),1.3)
 point(ctx,...dot,isPhone?2.5:3.3,c,1,8)
 label(ctx,X-R-(isPhone?9:14),Y,angle,c,fs)
 }
 }
}
function parallelMap(canvas,s){
 const {ctx,w,h}=clear(canvas)
 if(!w||!h)return
 const R=Math.min(w,h)*.423,X=w*.50,Y=h*.50,rot=frame(.32,.26),a=s.value*pi/2
 const P=(lat,p)=>{let [u,v,z]=rot.apply(base(lat,p));return [X+R*u,Y-R*v,z]}
 const grad=ctx.createLinearGradient(0,Y-R,0,Y+R)
 grad.addColorStop(0,'#164a4d');grad.addColorStop(.5,'#142638');grad.addColorStop(1,'#653e31')
 ctx.beginPath();ctx.arc(X,Y,R,0,tau);ctx.fillStyle=grad;ctx.fill();ctx.strokeStyle=css(pearl,.43);ctx.stroke()
 for(let i=0;i<10;i++){
 path(ctx,sample(72,b=>P(b,pi*i/10)),css(pearl,.18),.75)
 if(i>0)path(ctx,sample(72,b=>P(i*pi/10-pi/2,b)),css(pearl,.19),.75)
 }
 ctx.setLineDash([2,3]);path(ctx,sample(100,p=>P(0,p)),css(white,.76),1);ctx.setLineDash([])
 for(let j of [1,-1]){
 const col=j>0?sea:coral,l=j*a
 const pts=sample(100,p=>P(l,p))
 if(a>.0001){path(ctx,pts,css(col,.48),1.55);path(ctx,sample(50,p=>P(l,p/2+pi+.32)),css(col),2.3)}
 else path(ctx,pts,css(white),2.1)
 marker(ctx,P(l,1.5*pi+.32),a===0?white:col,R>80?5:3.9)
 }
 return {X,Y,R}
}

const $=id=>document.getElementById(id)
const get=sel=>document.querySelector(sel)
function write(el,str){
 if(el.innerHTML!==str)el.innerHTML=str
}
const timeAt=(v,cyc)=>{
 const fraction=z=>Math.acos(1-2*clamp(z,0,1))/pi
 return 1.3+(cyc?fraction(v)*5.4:v<=.5?fraction(2*v)*3.15:4.45+fraction(2*v-1)*3.15)
}
export function splitting({setRun,redraw,getState,advance,reduced}){
 let s,geo,anim
 function enter(cycles){
 s=getState()
 Object.assign(s,{cycles,clock:0,value:0,turn:.46,amount:0,show:false,probe:null,diagonal:false,yaw:cycles ? -.097 : .68,pitch:cycles?.58:.55,roll:cycles?.04:.24,zoom:1})
 anim=null;geo=null
 history.replaceState(null,'',cycles?'#cycles':'#swap')
 $('atlasTabs').hidden=true
 $('splitTabs').hidden=false
 $('swapTab').setAttribute('aria-pressed',!cycles);$('cyclesTab').setAttribute('aria-pressed',cycles)
 $('swapTab').onclick=()=>{if(s.cycles)enter(false)}
 $('cyclesTab').onclick=()=>{if(!s.cycles)enter(true)}
 $('eyebrow').textContent=cycles?'HEEGAARD SPLITTING  /  CYCLES':'HEEGAARD SPLITTING  /  PROJECTION'
 get('h1').textContent=cycles?'どちらの輪が、点になる？':'内と外が入れ替わる'
 $('lead').innerHTML=cycles?'同じ赤道のトーラスを両側から見て、左は北極へ、右は南極へ近づけます。':'<em>北半球</em>と<b>南半球</b>に対応する二つのソリッドトーラス。太い線はそれぞれの芯です。'
 get('.mapHead').innerHTML=cycles?'<span>二つの緯線</span><span class="math">S²</span>':'<span>中心を通る断面</span><span class="math">X = 0</span>'
 $('globe').setAttribute('aria-label',cycles?'球面を上下にドラッグして緯線を動かす':'断面に触れて、そこを通る輪を表示する')
 $('front').setAttribute('aria-label',cycles?'北と南のトーラス。ドラッグで回転、左右キーで緯度を調整':'二つのソリッドトーラス。ドラッグで回転、左右キーで投影点を調整')
 $('cue').innerHTML=cycles?'下の円は投影前の大きさ':'ドラッグで回転　·　断面で輪を選択'
 $('dynamic').innerHTML='<div id="pairRead"></div><label class="axis"><input type="range" min="0" max="1000" step="1" id="position" aria-label="'+(cycles?'赤道からの距離':'投影点の移動')+'"></label><div id="positions">'+(cycles?['赤道','途中','両極']:['南極','赤道','北極']).map(n=>'<button>'+n+'</button>').join('')+'</div><div class="choices"><button id="perform">'+(cycles?'極まで縮める':'入れ替える')+'</button><button id="trace">'+(cycles?'ホップの輪':'層を重ねる')+'</button></div>'
 $('position').oninput=e=>manual(+e.target.value/1000)
 ;[...$('positions').children].forEach((el,j)=>el.onclick=()=>travel(j*.5,false))
 $('perform').onclick=()=>travel(s.value<.5?1:0,true)
 $('trace').onclick=()=>{
 if(cycles)s.diagonal=!s.diagonal
 else{s.show=!s.show;if(reduced)s.amount=s.show?1:0}
 refresh();redraw()
 }
 $('next').textContent=cycles?'輪の束に戻る':'潰れる向きを見る'
 $('next').onclick=()=>{if(cycles)advance();else{enter(true);setRun(!reduced)}window.scrollTo(0,0)}
 refresh();redraw()
 }
 function manual(v){
 v=clamp(v,0,1)
 if(abs(v-.5)<.009)v=.5
 s.value=v;s.clock=timeAt(v,s.cycles);anim=null;setRun(false);refresh();redraw()
 }
 function travel(v,explicit){
 if((reduced&&!explicit)||abs(s.value-v)<.00001){manual(v);return}
 const pass=!s.cycles&&explicit&&(v-.5)*(s.value-.5)<0
 anim={a:s.value,b:v,dt:0,pass,length:(explicit?5.8:1.45)*abs(v-s.value)+.26}
 setRun(true)
 }
 function refresh(){
 const v=s.value,cy=s.cycles
 const el=$('position')
 el.value=Math.round(v*1000)
 el.style.setProperty('--fill',100*v+'%')
 const text=cy?Math.round(90*v)+'°':Math.round(v*180-90)+'°'
 if(el.getAttribute('aria-valuetext')!==text)el.setAttribute('aria-valuetext',text)
 const origin=v===0,mid=v===.5,end=v===1
 let desc,legend
 if(cy){
 desc=s.diagonal?'白は二本の針を一緒に回した輪。極では芯と重なります。':
 end?'北極には<em>α</em>、南極には<b>β</b>が残り、もう一方は点に。':
 '<em>α は左の針</em>、<b>β は右の針</b>。同じ色の輪を左右で比べてみよう。'
 legend='<span>北緯・南緯</span><strong>'+text+'</strong>'
 }else{
 desc=s.probe?'白い点を通る輪を表示中。もう一度触れると消えます。':
 mid?'投影点が境界に乗る瞬間。両方の色が無限遠へ続きます。':
 '投影点を動かそう。その点を含む側が外へ広がります。'
 legend=mid?'<span>投影点</span><strong>境界の上</strong>':v<.5?'<em>内　北側</em><b>外　南側</b>':'<b>内　南側</b><em>外　北側</em>'
 }
 write($('hint'),desc);write($('pairRead'),legend)
 const tr=cy?s.diagonal:s.show,trace=$('trace')
 if(trace.getAttribute('aria-pressed')!==String(tr))trace.setAttribute('aria-pressed',tr)
 write(trace,cy?(tr?'白い輪を隠す':'ホップの輪'):(tr?'層を隠す':'層を重ねる'))
 write($('perform'),cy?(v>=.5?'赤道に戻す':'極まで縮める'):'入れ替える')
 ;[...$('positions').children].forEach((e,j)=>{const on=[origin,mid,end][j];if(on!==e.classList.contains('here'))e.classList.toggle('here',on)})
 }
 function update(dt,moving){
 if(!s.cycles&&s.amount!==(s.show?1:0)){
 s.amount=clamp(s.amount+(s.show?1:-1)*dt*.78,0,1);redraw()
 }
 if(!moving)return
 if(anim){
 anim.dt+=dt
 const a=anim,progress=clamp(a.dt/a.length,0,1)
 if(a.pass){
 const split=.82*abs(.5-a.a)/abs(a.b-a.a)
 s.value=progress<split?lerp(a.a,.5,ease(progress/split)):
 progress<=split+.18?.5:lerp(.5,a.b,ease((progress-split-.18)/(.82-split)))
 }else s.value=lerp(a.a,a.b,ease(progress))
 if(progress===1){manual(a.b);return}
 }else{
 s.clock+=dt;s.value=motionState(s.clock,s.cycles)
 }
 refresh()
 }
 function render(ctx,w,h,t,focus){
 if(s.cycles)parallel(ctx,w,h,s,t)
 else swapScene(ctx,w,h,s,t)
 if(!focus)geo=s.cycles?parallelMap($('globe'),s):sectionMap($('globe'),s)
 }
 function probe(x,y,first){
 if(!geo)return
 const dx=x-geo.X,dy=y-geo.Y
 if(s.cycles){manual(Math.asin(clamp(abs(dy)/(geo.R*cos(.26)),0,1))*2/pi);return}
 const a=dx/geo.k,b=-dy/geo.k
 if(hypot(a,b)>2.85||first&&s.probe&&hypot(a-s.probe[0],b-s.probe[1])*geo.k<13)s.probe=null
 else s.probe=[a,b]
 setRun(false);refresh();redraw()
 }
 function step(x,y){
 if(x)manual(s.value+x*.025)
 if(y){s.pitch=clamp(s.pitch+y*.095,-1.48,1.48);redraw()}
 }
 return {enter,render,update,probe,step}
}
