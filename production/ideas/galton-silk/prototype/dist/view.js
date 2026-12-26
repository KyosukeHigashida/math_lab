'use strict'
const $=q=>document.querySelector(q), $$=q=>Array.from(document.querySelectorAll(q))
const cv=$('#board'),ctx=cv.getContext('2d'), tabs=$$('nav button'), panels=$$('section')
const gold='#f3c477',mint='#8ce6d3',white='#f6f6e9',dim='#b0d1c9'
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
const titles=['どんな山が<br>できるだろう？','同じ箱に着く道は<br>何通り？','どこまで細かく<br>できるだろう？','山の形を決める<br>二つの数']
const mottos=['A little prediction','Paths & coins','More rows, finer steps','Location & scale']
let W,H,D,mid,dx,dy,topY,gate,base,bh,pinR,ballR,mode=0,paused=reduced,clock=0
let bin=10,path=route(toBin(bin)),net=edges(bin),phase=reduced?1.95:1.25,showNumbers=false
let bits=[1,0,1,0,0,1,1,0,1,0],coinTime=2.6
let guess=Array(11).fill(0),prediction=[],started=false,showTheory=false,target=0,launched=0,arrived=0,counts=Array(11).fill(0),active=[],budget=0
let showLine=false,growing=false,stepClock=0,showMachine=false,mu=0,sd=1
let pointer=null,coinDrag=null,cache=null,dirty=true,stamp=0
const laws=Array.from({length:9},(_,i)=>distribution(4<<i))
const ideal=Array.from({length:11},(_,i)=>choose(10,i))
const pegs=Array.from({length:10},(_,i)=>Array.from({length:i+1},(_,j)=>choose(i,j)))
function sprite(colors){
 const c=document.createElement('canvas');c.width=c.height=96
 const g=c.getContext('2d'),f=g.createRadialGradient(32,26,1,47,48,47)
 colors.forEach(([x,color])=>f.addColorStop(x,color))
 g.fillStyle=f;g.beginPath();g.arc(48,48,47,0,7);g.fill()
 return c
}
const brass=sprite([[0,'#fffad4'],[.24,'#ffe9a7'],[.44,'#efbd6a'],[.8,'#ae6626'],[.93,'#744120'],[1,'#fdce75']])
const pearl=sprite([[0,'white'],[.26,'#f4ffff'],[.55,'#bef0e7'],[.84,'#529e9d'],[.93,'#45827f'],[1,'#ddfffc']])
const sun=sprite([[0,'#fff'],[.3,'#fffadd'],[.73,'#fbc06c'],[1,'#ffc97a']])
function dot(x,y,r,c){ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.fill()}
function gem(x,y,r,s=pearl){ctx.drawImage(s,x-r,y-r,2*r,2*r)}
function stroke(c,w=1){ctx.strokeStyle=c;ctx.lineWidth=w;ctx.stroke()}
function line(x,y,u,v,c,w=1){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);stroke(c,w)}
function label(s,x,y,color=dim,size=13,align='center',family='sans-serif'){
 ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillStyle=color;ctx.font=size+'px '+family;ctx.fillText(s,x,y)
}
function resize(){
 W=cv.clientWidth;H=cv.clientHeight;D=Math.min(devicePixelRatio||1,2)
 cv.width=W*D;cv.height=H*D;ctx.setTransform(D,0,0,D,0,0);ctx.lineJoin=ctx.lineCap='round'
 mid=W*.5;dx=(W-8)/11;topY=.105*H;gate=.55*H;dy=(gate-topY)/10
 base=H-36;bh=base-gate;pinR=Math.min(dx*.107,dy*.19);ballR=pinR*1.56
 cache=null;dirty=true;draw()
}
const node=(r,j)=>[mid+(j-r*.5)*dx,topY+r*dy]
const binX=k=>mid+(k-5)*dx
function boardBase(){
 // Static slots sit beneath the animated paths.
 if(!cache){
   const c=document.createElement('canvas');c.width=cv.width;c.height=cv.height
   const g=c.getContext('2d');g.scale(D,D)
   const grd=g.createLinearGradient(0,gate,0,base)
   grd.addColorStop(0,'#061e2000');grd.addColorStop(1,'#00121377')
   for(let i=0;i<=11;i++){
    let x=binX(i)-dx/2
    if(i<11){g.fillStyle=grd;g.fillRect(x,gate,dx,bh)}
    g.strokeStyle='#bde3d843';g.lineWidth=1;g.beginPath();g.moveTo(x,gate+2);g.lineTo(x,base);g.stroke()
    g.fillStyle='#cccb9a89';g.beginPath();g.arc(x,gate+2,1.45,0,7);g.fill()
   }
   // Long, tapered hopper.
   for(const side of [-1,1]){
    const x=mid+side*ballR*1.25
    g.beginPath();g.moveTo(mid+side*dx*.64,3);g.quadraticCurveTo(x,topY*.2,x,topY*.52);g.lineTo(x,topY*.63)
    g.strokeStyle='#eab96e';g.lineWidth=1.8;g.stroke()
   }
   for(let j=0;j<2;j++)g.drawImage(pearl,mid-ballR,topY*.55-ballR*(1+2.1*j),ballR*2,ballR*2)
   cache=c
 }
 ctx.drawImage(cache,0,0,W,H)
 line(4,base,W-4,base,'#e7d3a3aa',1.2)
}
function curveEdge(r,j,b){
 const [x,y]=node(r,j),[u,v]=node(r+1,j+b),offset=pinR+ballR
 ctx.moveTo(x,y-offset);ctx.quadraticCurveTo((x+u)/2,y-offset-dy*.29,u,v-offset)
}
function network(){
 for(const [r,j,b,w] of net){
   ctx.beginPath();curveEdge(r,j,b)
   stroke('rgba(250,194,100,'+(.24+.48*Math.sqrt(w))+')',1+pinR*.63*Math.sqrt(w))
 }
}
function pins(numbers=false){
 for(let r=0;r<10;r++)for(let j=0;j<=r;j++){
  const [x,y]=node(r,j)
  if(numbers){dot(x,y,Math.min(dx*.37,dy*.47),'#0d3938');label(pegs[r][j],x,y,gold,Math.min(15,dy*.68,dx*.4),'center','Georgia')}
  else{dot(x,y+1,pinR+1,'#021e1c');gem(x,y,pinR,brass)}
 }
}
function cases(){
 for(let k=0;k<11;k++){
  const x=binX(k),on=bin===k&&(!started||mode===1)
  if(on){ctx.fillStyle='#ffcf811a';ctx.fillRect(x-dx*.5,gate,dx,bh);line(x-dx*.49,base,x+dx*.49,base,gold,2.2)}
  const s=mode===0&&started?counts[k]:mode===1&&showNumbers?choose(10,k):k
  label(s,x,base+17,on?gold:dim,Math.min(dx*.44,16),'center','Georgia')
 }
}
function pos(path,t){
 const off=pinR+ballR
 if(t<0)return [mid,topY-off+Math.max(-1,t)*topY*.55]
 if(t>=10)return [binX(path[10]),gate-off+(bh+off)*Math.min(1,(t-10)**2)]
 let i=Math.floor(t),s=t-i,[x,y]=node(i,path[i])
 return [x+(path[i+1]-path[i]-.5)*dx*s,y-off+dy*(s*s-.58*s*(1-s))]
}
function track(path,t){
 ctx.beginPath()
 for(let i=0;i<Math.min(10,Math.floor(t));i++)curveEdge(i,path[i],path[i+1]-path[i])
 if(t>=0&&t<10){
  const i=Math.floor(t),s=t-i,[x,y]=node(i,path[i])
  ctx.moveTo(x,y-pinR-ballR);ctx.quadraticCurveTo(x+(path[i+1]-path[i]-.5)*dx*s/2,y-pinR-ballR-dy*.29*s,...pos(path,t))
 }
 if(t>=10){ctx.moveTo(...pos(path,10));ctx.lineTo(binX(path[10]),Math.min(base-ballR,pos(path,t)[1]))}
 ctx.shadowBlur=8;ctx.shadowColor='#e99539';stroke(gold,2.4);ctx.shadowBlur=0
 const [x,y]=pos(path,t)
 ctx.shadowColor='#ffce6a';ctx.shadowBlur=13;gem(x,Math.min(base-ballR,y),ballR,sun);ctx.shadowBlur=0
}
function slots(){
 boardBase()
 const editing=mode===0&&!started
 if(editing||mode===1&&showNumbers)network()
 pins(mode===1&&showNumbers)
 cases()
 if(!started||mode===1){
   const t=mode===1?coinTime:phase
   if(mode===0||!showNumbers)track(path,Math.min(11,t*6.3-.4))
   if(mode===1&&showNumbers){
    const y=gate+bh*.41
    ctx.fillStyle='#092f30';ctx.fillRect(mid-74,y-17,148,60);label(choose(10,bin)+' 通り',mid,y,gold,Math.min(21,bh*.2),'center','Georgia,serif')
    label('全 1,024 通りのうち',mid,y+25,dim,13)
   }
   if(editing){
    if(!guess.some(Boolean)){
      const y=gate+bh*.54
      ctx.setLineDash([2,5]);line(4,y,mid-63,y,'#bedfd95c');line(mid+63,y,W-4,y,'#bedfd95c');ctx.setLineDash([])
      label('ここに山を描く',mid,y,'#aed1c9',14)
    }
   }
 }else piles()
 if(!mode){
  const data=started?prediction:guess
  if(data.some(Boolean))outline(data,gold,2.3)
  if(showTheory&&started)outline(ideal,mint,1.9,true)
 }
}
function outline(data,color,width,dashed=false){
 if(dashed)ctx.setLineDash([6,4])
 ctx.beginPath();for(let k=0;k<=10;k++){
  const x=binX(k),y=base-bh*Math.min(1,data[k]/scale())
  if(k===0)ctx.moveTo(x,y);else ctx.lineTo(x,y)
 }
 stroke("#053335d9",width+2.7);stroke(color,width);ctx.setLineDash([])
 data.forEach((v,k)=>{const y=base-bh*Math.min(1,v/scale());dot(binX(k),y,2.5,color);if(v>scale())label('▲',binX(k),y-9,color,12)})
}
function scale(){return started?Math.max(288,...counts.map(x=>x*1024/target)):288}
function grid(){
 const cap=scale()*target/1024
 const across=Math.ceil(Math.sqrt(cap*(dx-4)/bh))
 return [across,(dx-4)/across,bh/Math.ceil(cap/across)]
}
function pileXY(k,i,[a,w,h]){
 return [binX(k)-dx/2+2+w*(.5+i%a),base-(Math.floor(i/a)+.5)*h]
}
function piles(){
 const g=grid(),rad=Math.min(g[1],g[2])*.49
 for(let k=0;k<11;k++)for(let i=0;i<counts[k];i++)gem(...pileXY(k,i,g),rad)
 for(const ball of active){
   const t=ball.t
   let [x,y]=pos(ball.path,t)
   if(t>=10){
     const [u,v]=pileXY(ball.k,ball.index,g),s=(t-10)**2
     x=x+(u-x)*s;y=(gate-pinR-ballR)*(1-s)+v*s
   }
   gem(x,y,rad+(ballR*.75-rad)*clamp(10.8-t,0,1))
 }
}
const axisX=z=>mid+z*W/10.8
let pegCache
function plot(){
 const normal=mode===3, m=normal?mu:0,s=normal?sd:1, law=normal?laws[4]:laws[+$('#depth').value],n=law.length-1
 const unit=W/10.8,step=s/Math.sqrt(n),cx=axisX(m),height=H*(normal?1.12:1.15),root=Math.sqrt(n)
 const yOf=x=>base-height*phi(x,m,s)
 const board=!normal||showMachine
 if(board){
  const limit=base-height*.41/s-6,dh=(limit-22)/n
  ctx.save();ctx.beginPath();ctx.rect(0,0,W,H);ctx.clip()
  // Show all pins within the viewing window, merging subpixel rows.
  let stride=Math.max(1,Math.ceil(3/dh))
  const key=[W,H,D,n,m,s].join('/')
  if(!pegCache||pegCache.key!==key){
  const img=document.createElement('canvas')
  img.width=cv.width;img.height=cv.height
  const g=img.getContext('2d');g.scale(D,D)
  g.fillStyle='#e3bd7890'
  for(let r=0;r<n;r+=stride){
    const left=Math.max(0,Math.ceil((r-cx/(step*unit))/2))
    const right=Math.min(r,Math.floor((r+(W-cx)/(step*unit))/2))
    for(let j=left;j<=right;j++){
     const x=cx+(2*j-r)*unit*step,y=22+r*dh
     if(n<=16){const a=Math.min(5,dh*.26);g.drawImage(brass,x-a,y-a,a*2,a*2)}
     else{const a=clamp(dh*.27,.52,1.8);g.fillRect(x-a,y-a,a*2,a*2)}
    }
  }
  pegCache={key,img}
  }
  ctx.drawImage(pegCache.img,0,0,W,H)
  if(stride>1)label('中央部・釘は間引き表示',W-4,12,dim,12,'right')
  {
   const t=(clock*.5)%1
   for(let j=0;j<6;j++){
    let f=(t+j/6)%1,level=Math.min(f/.8,.99999999)*n,i=Math.floor(level),frac=level-i
    const path=examples[normal?4:+$('#depth').value][j],z=(2*(path[i]+(path[i+1]-path[i])*frac)-level)*step
    const x=cx+z*unit
    const rad=clamp(1.45+dh*.17,1.75,5)
    const contact=base-law[path[n]]*height/(2*step)
    const y=22+level*dh+Math.max(0,(f-.8)*5)**2*(contact-limit)
    gem(x,y-rad,rad)
   }
  }
  ctx.restore()
  const width=2*unit*step
  for(let j=0;j<=n;j++){
    const x=cx+(2*j-n)*step*unit,h=law[j]/(2*step)*height
    if(x<-width||x>W+width||h<.02)continue
    const fill=ctx.createLinearGradient(0,base-h,0,base)
    fill.addColorStop(0,'#a9e8d7cc');fill.addColorStop(1,'#47a7a448')
    ctx.fillStyle=fill;ctx.fillRect(x-width*.48,base-h,.96*width,h)
    line(x-width*.48,base-h,x+width*.48,base-h,mint,1.2)
   }
 }
 for(let i=-5;i<=5;i++){
  let x=axisX(i)
  line(x,base,x,base+5,'#a2cebfaa')
  label(i,x,base+19,dim,14,'center','Georgia')
 }
 line(0,base,W,base,'#94c9b999')
 if(normal||showLine){
  ctx.beginPath();ctx.moveTo(0,base)
  for(let i=0;i<=W;i++)ctx.lineTo(i,yOf((i-mid)/unit))
  ctx.lineTo(W,base)
  if(!board){const g=ctx.createLinearGradient(0,yOf(m),0,base);g.addColorStop(0,'#edc1817a');g.addColorStop(1,'#df9e4a05');ctx.fillStyle=g;ctx.fill()}
  stroke(gold,2.4)
 }
 if(normal){
   for(let j=-1;j<=1;j++){
    let z=m+j*s,x=axisX(z),y=yOf(z)
    ctx.setLineDash([3,4]);line(x,base,x,y,j?mint:gold);ctx.setLineDash([])
    dot(x,y,10,j?'#99eddb39':'#ffd19155');gem(x,y,6,j?pearl:sun)
   }
   if(!board){
    label('平均',cx,yOf(m)-26,gold,15)
    const y=yOf(m+s)+20
    line(cx-s*unit,y,cx+s*unit,y,mint)
    label('幅',cx+s*unit+16,y,mint,13)
   }
 }
}
const examples=laws.map(l=>Array.from({length:6},()=>route(toss(l.length-1))))
function draw(){ctx.clearRect(0,0,W,H);if(mode<2)slots();else plot();dirty=false}
function status(){
 let lead, title=titles[mode]
 if(mode===0){
   if(started){
    title=prediction.some(Boolean)?'予想と、<br>どこが違った？':'どの箱に<br>集まった？'
    lead=(prediction.some(Boolean)?'金の線があなたの予想。':'')+'箱の下の数字は、そこに入った球の数。'+(showTheory?'緑の破線は道の数から求めた割合。':'')
   }else{
    let k=bin
    lead=k===0?'左端に届くには、10回とも左へ。真ん中の箱をタップすると？':k===10?'右端に届くには、10回とも右へ。真ん中の箱をタップすると？':k===5?'右に5回、左に5回。順番が違っても真ん中に着く。では、その間の箱は？':'右に'+k+'回、左に'+(10-k)+'回。端と真ん中の間に、どれくらいの球が集まるだろう？'
   }
 }else if(mode===1){
   lead=showNumbers?'右へ'+bin+'回の箱には、'+choose(10,bin)+'通りの道が集まる。釘の数字は上からそこまでの道の数。':'表は右、裏は左。コインを押して裏返すか、別のコインまで滑らせて順番を交換しよう。'
 }else if(mode===2){
   lead='釘を4倍に増やすたび、一歩の幅を半分に。道を数えてできる二項分布の山は、どんな曲線に近づく？'
 }else{
   lead=showMachine?'平均と広がりを合わせた64段の盤。頂点や両肩を動かすと、投入口と釘の間隔が変わる。':'頂点を左右に、両肩を外や内に引いてみよう。山を横に広げると、高さはどうなる？'
 }
 $('#lead').textContent=lead;$('h1').innerHTML=title;$('#eyebrow').textContent=mottos[mode]
 $('#prediction').hidden=started;$('#experiment').hidden=!started
 $('#next').hidden=mode===3||(mode===0&&(!started||arrived!==target))
 $('#next').textContent=['なぜこの形に？','もっと段を増やす','正規分布に触れる'][mode]||''
 $('#pascal').setAttribute('aria-pressed',showNumbers);$('#pascal').textContent=showNumbers?'一粒に戻る':'道を数える'
 $('#overlay').setAttribute('aria-pressed',showTheory)
 $('#line').setAttribute('aria-pressed',showLine)
 $('#machine').textContent=showMachine?'釘を隠す':'釘を戻す'
 $('#motion').hidden=mode===3&&!showMachine
 $('#more').textContent=arrived===target?(target>=4096?'もう一度':'＋1,024粒'):paused?'続ける':'一時停止'
 $('#motion').setAttribute('aria-label',paused?'動かす':'一時停止')
 $('#motion').innerHTML='<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor">'+(paused?'<path d="M6 3L21 12L6 21Z"/>':'<path d="M6 4h4v16H6zM14 4h4v16h-4z"/>')+'</svg>'
 $('#motion').hidden=mode===0&&started||mode===3&&!showMachine||mode===1&&(showNumbers||coinTime>=2.1)
 cv.setAttribute('aria-label',mode<2?mode===0&&started?'左から '+counts.join('、')+' 粒':'右に'+bin+'回の箱。'+(mode===0&&!started?'左右キーで箱を選び、上下キーで山を描く。':'左右キーで道を選ぶ。'):mode===2?'標準化した二項分布。左右キーで段数を変更。':'正規分布。左右キーで平均、上下キーで幅を変更。')
 dirty=true
}
function inspect(k,manual=true){
 bin=k;phase=paused?2.2:0;net=edges(k)
 if(mode===1){bits=toBin(k);syncCoins(true)}
 else path=route(toBin(k))
 if(manual) status()
}
function syncCoins(instant){
 path=route(bits);bin=path[10];net=edges(bin);coinTime=instant||paused?2.2:0
 $$('#coins button').forEach((b,i)=>{b.firstChild.textContent=bits[i]?'表':'裏';b.classList.toggle('heads',!!bits[i]);b.setAttribute('aria-label',(i+1)+'枚目、'+b.textContent)})
 reveal();status()
}
function reveal(){
 $$('#coins button').forEach((b,i)=>b.classList.toggle('future',!showNumbers&&coinTime*6.3-.4<i))
}
function setMode(m){
 pointer=null;coinDrag=null;mode=m
 tabs.forEach((b,i)=>b.setAttribute('aria-current',i===m));panels.forEach((p,i)=>p.hidden=i!==m)
 if(m===1)syncCoins(true)
 if(m===0)inspect(previewBin)
 cv.style.touchAction=m===0&&started?'pan-y':'none'
 status();resize()
}
let previewBin=10
function runBatch(){
 if(target>=4096){arrived=launched=target=0;counts.fill(0)}
 started=true;target+=1024;paused=false;prediction=normalized(guess);budget=0
 cv.style.touchAction='pan-y'
 if(reduced){while(launched<target){counts[route(toss())[10]]++;launched++}arrived=target;paused=true}
 status();updateCount()
}
function updateCount(){$('#total').textContent=arrived.toLocaleString('en-US')+' / '+target.toLocaleString('en-US')+' 粒'}
function rain(dt){
 budget+=dt*135
 while(budget>=1&&launched<target){
  let p=route(toss()),k=p[10]
  active.push({path:p,k,t:-.4-budget*.009,index:counts[k]+active.filter(a=>a.k===k).length})
  launched++;budget--
 }
 for(const a of active)a.t+=dt*12
 while(active.length&&active[0].t>=11){counts[active.shift().k]++;arrived++}
 updateCount()
 if(arrived===target){status()}
}
function depth(){
 let i=+$('#depth').value
 $('#n').textContent=(4<<i).toLocaleString('en-US')+' 段'
 if(i===8){showLine=true;growing=false}
 $('#grow').textContent=growing?'止める':i===8?'4段に戻す':'段を増やす'
 $('#line').setAttribute('aria-pressed',showLine);dirty=true
}
function vars(){
 mu=+$('#mu').value;sd=+$('#sd').value
 $('#mv').textContent=mu.toFixed(2);$('#sv').textContent=sd.toFixed(2);dirty=true
}
document.addEventListener('visibilitychange',()=>{stamp=performance.now()})
function frame(now){
 const dt=Math.min(1.1,(now-stamp)/1000);stamp=now
 if(!paused&&!document.hidden&&!$('dialog').open){
  clock+=dt
  if(mode===0){
   if(!started){
    phase+=dt
    if(phase>2.55){phase=0;path=route(toBin(bin))}
    dirty=true
   }else if(arrived<target){for(let t=dt;t>0;t-=.04)if(arrived<target)rain(Math.min(.04,t));dirty=true}
  }else if(mode===1&&!showNumbers&&coinTime<2.1){
   coinTime+=dt;reveal();if(coinTime>=2.1)status();dirty=true
  }else if(mode===2||mode===3&&showMachine){
   if(mode===2&&growing&&(stepClock+=dt)>.87){stepClock=0;$('#depth').stepUp();depth()}
   dirty=true
  }
 }
 if(dirty)draw()
 requestAnimationFrame(frame)
}
function pick(e){
 const r=cv.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top
 return {x,y,k:clamp(Math.round((x-mid)/dx)+5,0,10)}
}
function move(e,first=false){
 if(!pointer||pointer.id!==e.pointerId)return
 const {x,y,k}=pick(e)
 if(pointer.action==='pending'){
  if(Math.hypot(pointer.x-x,pointer.y-y)<4)return
  pointer.action='paint';guess[pointer.k]=pointer.h;previewBin=pointer.previous;inspect(previewBin)
 }
 if(pointer.action==='paint'){
  const val=288*clamp((base-y)/bh,0,1),a=pointer.k??k,h=pointer.h??val
  for(let i=Math.min(k,a);i<=Math.max(k,a);i++)guess[i]=a===k?val:h+(val-h)*(i-a)/(k-a)
  pointer.k=k;pointer.h=val
 }else if(pointer.action==='select'){
  if(first||bin!==k){if(!mode)previewBin=k;inspect(k)}
 }else if(pointer.action==='mean'){
  $('#mu').value=(x-mid)*10.8/W;vars()
 }else if(pointer.action==='spread'){
  $('#sd').value=Math.abs((x-mid)*10.8/W-mu);vars()
 }else if(pointer.action==='depth'){
  $('#depth').value=Math.round(8*clamp(x/W,0,1));growing=false;depth()
 }
 draw()
}
cv.onpointerdown=e=>{
 if(pointer||!e.isPrimary||e.button!==0||mode===0&&started)return
 const {x,y}=pick(e)
 const action=mode===0&&y>=gate-6&&y<base-5?'pending':mode<2?'select':mode===2?'depth':Math.abs(x-axisX(mu))<sd*W/21.6?'mean':'spread'
 pointer={id:e.pointerId,action,x,y,k:pick(e).k,h:288*clamp((base-y)/bh,0,1)}
 cv.setPointerCapture(e.pointerId)
 if(action==='pending'){pointer.previous=previewBin;previewBin=pointer.k;inspect(previewBin);draw()}
 else move(e,true)
}
cv.onpointermove=e=>move(e)
cv.onlostpointercapture=cv.onpointercancel=cv.onpointerup=e=>{if(e.pointerId===pointer?.id)pointer=null}
cv.onkeydown=e=>{
 if(!e.key.startsWith('Arrow'))return
 e.preventDefault()
 const x=Number(e.key==='ArrowRight')-Number(e.key==='ArrowLeft'),y=Number(e.key==='ArrowUp')-Number(e.key==='ArrowDown')
 if(mode<2){
  if(!mode&&started)return
  if(x){inspect(clamp(bin+x,0,10));if(!mode)previewBin=bin}
  if(!mode&&y)guess[bin]=clamp(guess[bin]+y*12,0,288)
 }else if(mode===2){$('#depth').value=+$('#depth').value+x+y;growing=false;depth()}
 else{$('#mu').value=mu+x*.1;$('#sd').value=sd+y*.05;vars()}
 draw()
}
function flip(i,j=i){
 if(i===j)bits[i]=1-bits[i];else [bits[i],bits[j]]=[bits[j],bits[i]]
 showNumbers=false;syncCoins(true);draw()
}
for(let i=0;i<10;i++){
 let b=document.createElement('button');b.innerHTML='<span></span>';$('#coins').append(b)
 b.onpointerdown=e=>{if(!e.isPrimary||coinDrag)return;coinDrag={i,id:e.pointerId};b.setPointerCapture(e.pointerId);b.classList.add('selected')}
 const index=e=>{const r=$('#coins').getBoundingClientRect();return clamp(Math.floor(10*(e.clientX-r.left)/r.width),0,9)}
 b.onpointermove=e=>{if(coinDrag?.id===e.pointerId)$$('#coins button').forEach((a,j)=>a.classList.toggle('selected',j===i||j===index(e)))}
 b.onlostpointercapture=b.onpointercancel=()=>{coinDrag=null;$$('#coins button').forEach(a=>a.classList.remove('selected'))}
 b.onpointerup=e=>{if(coinDrag?.id===e.pointerId){flip(i,index(e));b.onpointercancel()}}
 b.onclick=e=>{if(!e.detail)flip(i)}
}
tabs.forEach((b,i)=>b.onclick=()=>setMode(i))
$('#motion').onclick=()=>{paused=!paused;status()}
$('#about').onclick=()=>$('dialog').showModal()
$('#drop').onclick=runBatch
$('#more').onclick=()=>{if(arrived===target)runBatch();else{paused=!paused;status()}}
$('#clear').onclick=()=>{guess.fill(0);dirty=true}
$('#reset').onclick=()=>{
 started=showTheory=false;arrived=launched=target=0;paused=reduced
 counts.fill(0);active=[];guess.fill(0);setMode(0)
}
$('#overlay').onclick=()=>{showTheory=!showTheory;status()}
$('#next').onclick=()=>setMode(mode+1)
$('#toss').onclick=()=>{bits=toss();showNumbers=false;paused=reduced;syncCoins(false)}
$('#pascal').onclick=()=>{showNumbers=!showNumbers;coinTime=2.2;reveal();status()}
$('#depth').oninput=()=>{growing=false;depth()}
$('#grow').onclick=()=>{
 if(+$('#depth').value===8){$('#depth').value=0;showLine=false}
 else if(growing)growing=false
 else{growing=!reduced;paused=reduced;stepClock=0;$('#depth').stepUp()}
 depth();status()
}
$('#line').onclick=()=>{showLine=!showLine;$('#line').setAttribute('aria-pressed',showLine);dirty=true}
$('#mu').oninput=$('#sd').oninput=vars
$('#machine').onclick=()=>{showMachine=!showMachine;status()}
$('#unit').onclick=()=>{$('#sd').value=1;$('#mu').value=0;vars()}
vars();depth();syncCoins(true);setMode(0);phase=reduced?2.2:1.26
new ResizeObserver(resize).observe(cv)
$('#fail').remove()
requestAnimationFrame(frame)
