'use strict';
const $=q=>document.querySelector(q),all=q=>[...document.querySelectorAll(q)];
const {tau,smooth,clamp,roll,shape,measure,phases}=Paper,cs=Math.cos,sn=Math.sin,abs=Math.abs;
const cv=$('canvas'),ctx=cv.getContext('2d'),buffer=document.createElement('canvas'),bc=buffer.getContext('2d');
let W,H,S,D,ox,oy,buf,Z,rgba,grain,clipW,clipH,originX,originY;
let ch=0,m=1,p=0,deg=75,r=.75,yaw=.64,elev=.78,playing=true,drag=null,requested=false,last=0,finished=false,active=true;
let reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
let pen,center,rim,patch,pick,project,settled=false;
const duration=()=>[m?6100:3500,4600,4700][ch];
function resize(){
 W=cv.clientWidth;H=cv.clientHeight;if(!W||!H)return;
 D=Math.min(2.5,Math.max(1.35,devicePixelRatio),Math.sqrt(2100000/(W*H)));
 cv.width=Math.round(W*D);cv.height=Math.round(H*D);
 W=cv.width;H=cv.height;ctx.lineJoin='round';ctx.lineCap='round';invalidate();
}
function allocate(){
 clipW=Math.min(W,Math.ceil(S*3.35));clipH=H;
 originX=(W-clipW)>>1;originY=0;
 if(buffer.width===clipW&&buffer.height===clipH&&buf)return;
 buffer.width=clipW;buffer.height=clipH;
 buf=bc.createImageData(clipW,clipH);rgba=buf.data;Z=new Float32Array(clipW*clipH);
 grain=new Int8Array(Z.length);
 let seed=1;for(let i=0;i<grain.length;i++){seed=(Math.imul(seed,1664525)+1013904223)|0;grain[i]=seed>>28}
}
function line(points,color,w=1,closed=false,fill=''){
 ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));if(closed)ctx.closePath();
 if(fill){ctx.fillStyle=fill;ctx.fill()}if(w){ctx.strokeStyle=color;ctx.lineWidth=w*D;ctx.stroke()}
}
function dot(a,size,fill,stroke='',strokeWidth=1){
 ctx.beginPath();ctx.arc(a[0],a[1],size*D,0,tau);ctx.fillStyle=fill;ctx.fill();
 if(stroke){ctx.lineWidth=strokeWidth*D;ctx.strokeStyle=stroke;ctx.stroke()}
}
function shadow(x,y,a,b,opacity){
 ctx.save();ctx.translate(x,y);ctx.scale(a,b);
 let g=ctx.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,'rgba(0,12,16,'+opacity+')');g.addColorStop(.62,'rgba(0,12,16,'+opacity*.49+')');g.addColorStop(1,'rgba(0,12,16,0)');
 ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore()
}
// Orthographic scan conversion. Raster attributes are depth, r, r*u and light.
// A shared depth buffer also handles the overlapping paper in the unfolding.
let gauge=0,travel=0,redStart=0,ink=0,overlap=false,stitch=0,d=0,visibleArc=0;
function tri(A,B,C,red){
 let a=A,b=B,c=C,h;
 if(a[1]>b[1]){h=a;a=b;b=h}if(b[1]>c[1]){h=b;b=c;c=h}if(a[1]>b[1]){h=a;a=b;b=h}
 let dy=c[1]-a[1],e=b[1]-a[1],dx=c[0]-a[0],k=b[0]-a[0],det=k*dy-dx*e;
 if(abs(det)<.000001)return;
 let dz=((b[2]-a[2])*dy-(c[2]-a[2])*e)/det,dr=((b[3]-a[3])*dy-(c[3]-a[3])*e)/det,
 du=((b[4]-a[4])*dy-(c[4]-a[4])*e)/det,dl=((b[5]-a[5])*dy-(c[5]-a[5])*e)/det;
 let end=Math.min(clipH,Math.ceil(c[1])),inv=S/D;
 for(let y=Math.max(0,Math.ceil(a[1]));y<end;y++){
  let t=(y-a[1])/dy,left=a[0]+dx*t,right=y<b[1]?a[0]+k*(y-a[1])/e:b[0]+(c[0]-b[0])*(y-b[1])/(dy-e);
  let x=Math.max(originX,Math.ceil(Math.min(left,right))),stop=Math.min(originX+clipW,Math.ceil(Math.max(left,right)));
  let z=a[2]+(c[2]-a[2])*t+dz*(x-left),v=a[3]+(c[3]-a[3])*t+dr*(x-left),
  u=a[4]+(c[4]-a[4])*t+du*(x-left),l=a[5]+(c[5]-a[5])*t+dl*(x-left);
  for(let j=y*clipW+x-originX;x<stop;x++,j++,z+=dz,v+=dr,u+=du,l+=dl){
   if(Z[j]>z)continue;
   Z[j]=z;
   let a=v>.00001?u/v:0,q=a*36/tau,spoke=abs(q-Math.round(q))*v*tau/36*inv,
   ring=abs(v*8-Math.round(v*8))*inv/8,edge=(1-v)*inv,
   axis=red?Math.min(a-redStart,redStart+d-a):Math.min(a-(m===1?d/2:0),(m===1?tau-d/2:tau)-a);
   let seam=abs(axis)*inv*v,patina=grain[j]*.71,
   shade=l*(.953+.056*v),tint=red?ink:0;
   let R=(255-18*tint)*shade,G=(246-154*tint)*shade,B=(218-164*tint)*shade;
   let black=0;
   if(ring<1)black=(1-ring)*.34;
   if(spoke<.89)black=Math.max(black,(1-spoke/.89)*.26);
   if(v>.94&&v<.983&&abs(q*5-Math.round(q*5))*inv*tau/180<.39&&(v>.966||spoke<.8))black=.46;
   if(edge<1.45)black=edge<.7?-.08:.45;
   if(abs(edge-inv*.018)<.55)black=.41;
   if(red&&overlap&&((x+y)%(10*D))<1.25*D)black+=.17;
   if(m&&seam<1.1)black=Math.max(black,.46*ink);
   if(stitch&&m&&seam<4.6&&v>.04&&v<.99&&((v*inv)%8<1.5)){
    R=119;G=57;B=33;black=0;
   }
   if(tint>.55&&black>0)black*=-.79;
   let factor=1-black;
   R=R*factor+patina;G=G*factor+patina;B=B*factor+patina;
   if(ch===2){
    if(v<r&&a<=travel){R*=.985;G*=.925;B*=.79}
    let cord=abs(v-r)*inv;
    if((a<=travel&&cord<2.3)||abs(a-travel)*v*inv<1.4&&v<=r){
     if(cord>1.55&&v>r){R=120;G=71;B=21}
     else{R=cord<.72?255:191;G=cord<.72?216:109;B=cord<.72?108:16}
    }
   }
   let i=j*4;rgba[i]=R;rgba[i+1]=G;rgba[i+2]=B;rgba[i+3]=255;
  }
 }
}
function normal(x,y,z){
 let n=Math.hypot(x,y,z)||1;x/=n;y/=n;z/=n;
 let nx=x*cs(yaw)-y*sn(yaw),ny=x*sn(yaw)+y*cs(yaw);
 let light=-.57*nx-.39*ny+.72*z;
 return .67+.38*light+.095*z;
}
function surface(fn,lo,hi,red,offset=[0,0,0]){
 let n=Math.max(48,Math.ceil((hi-lo)*55)),prev,prevO;
 const pt=(v,u)=>{let w=fn(u);return [v*w[0]+offset[0],v*w[1]+offset[1],v*w[2]+offset[2]]};
 let points=[];
 for(let i=0;i<=n;i++){
  let u=lo+(hi-lo)*i/n,a=fn(u),b=fn(u+.0005);
  let L=normal(a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]);
  let v=project(...pt(1,u));v.push(1,u,L);points.push(v);
  if(prev){let o=project(...offset);o.push(0,0,(L+prev[5])/2);
    tri(o,prev,v,red)}
  prev=v;
 }
 return points
}
function cylinder(f){
 let n=200,k=36,prev;
 for(let i=0;i<=n;i++){
   let row=[],u=i*tau/n;
   for(let j=0;j<=k;j++){
    let v=j/k,t=1.56*f*v*cs(u),l=normal(-sn(t),0,cs(t));
    let a=project(...roll(1.56*f,v,u));a.push(v,v*u,l);row.push(a);
    if(i&&j){tri(prev[j-1],row[j-1],a,0);tri(prev[j-1],a,prev[j],0)}
   }prev=row;
 }
}
function glass(z){
 let pts=[[-1.06,-1.06],[1.06,-1.06],[1.06,1.06],[-1.06,1.06]].map(([x,y])=>[ox+x*S,oy+S*(y*sn(elev)-z*cs(elev))]);
 const g=ctx.createLinearGradient(pts[0][0],pts[0][1],pts[2][0],pts[2][1]);
 g.addColorStop(0,'#ebfffe38');g.addColorStop(.35,'#d3ffff09');g.addColorStop(.67,'#d3ffff0a');g.addColorStop(1,'#ebfffe39');
 line(pts,'#cef9ee92',1,true,g);line(pts.slice(2).map(([x,y])=>[x,y+3*D]),'#8dc7c998',1.7)
}
function render(){
 if(!W||!H)return;
 ctx.clearRect(0,0,W,H);d=tau*deg/360;
 let {fold:f,out,ink:a,glass:g}=phases(ch,m,p);
 ink=a;overlap=ch===1&&m===2&&p>.18;
 let az=yaw,el=elev;
 let cut=m===1,add=m===2,curl=m===0;
 let widen=ch===0&&m?1:0;
 S=Math.min(W/(widen?2.98:2.32),H/(ch===1?2.56:2.18));
 allocate();Z.fill(-100);rgba.fill(0);
 let h=cut?Math.sqrt(1-(1-d/tau)**2)*f:0;
 let shift=ch===0&&m?.32:0;
 ox=W/2-S*shift*cs(az);oy=H*.50+S*(cs(el)*(curl?.26*f:h*.52)-shift*sn(az)*sn(el));
 project=(x,y,z)=>{let q=sn(az)*x+cs(az)*y;
 return [ox+S*(cs(az)*x-sn(az)*y),oy+S*(q*sn(el)-z*cs(el)),z*sn(el)+q*cs(el)]};
 center=project(0,0,0);
 let fn=shape(m,d,f),lo=cut?d/2:0,hi=cut?tau-d/2:tau;
 let end=hi+(add?d:0);redStart=cut?-d/2:tau;visibleArc=end-lo;
 travel=lo+visibleArc*smooth(p,.02,.78);
 stitch=ch===1?p<.1:ch===2||p>.96;
 let rad=cut?Math.sqrt(1-h*h):1;
 shadow(ox+.06*S,oy+S*(h*cs(el)+.145),S*(curl?1.05-.17*f:rad*1.2),S*(sn(el)*.9+.1)*rad,.55);
 if(curl)cylinder(f);else surface(fn,lo,hi,false);
 if(m&&(ch===0||add)){
   let lift=ch===0?out:0;
   let off=[(cut?.54:.82)*lift,0,(cut?.075:.17)*lift+(add?.0003:0)];
   if(ch===0&&out>.02){
    let v=project(off[0]+.56,0,0);
    shadow(v[0]+S*.035,v[1]+S*.09,S*.69,S*(.13+d*.22),.36*Math.min(1,out*4));
   }
   let patchFn=cut?u=>[cs(u),sn(u),0]:fn;
   surface(patchFn,redStart,redStart+d,true,off);
   patch=project(...patchFn(redStart+d/2).map((x,i)=>x*.64+off[i]));
 }
 bc.putImageData(buf,0,0);ctx.drawImage(buffer,originX,originY);
 function get(v,u){return project(...(curl?roll(1.56*f,v,u):fn(u).map(x=>v*x)))}
 rim=get(1,lo);pen=get(r,travel);
 if(ch===1&&g>0){
   ctx.save();ctx.globalAlpha=g*.82;glass((curl?.65:add?.71:0)*f+.035+(1-smooth(p,.12,.95))*.23);ctx.restore()
 }
 if(ch===2){
  dot(center,4,'#88581f','#ffeeaa',1.6);dot(pen,6,'#fff1bd','#91561e',2);dot(pen,2.5,'#c06c22');
 }else if(m&&ch===0&&a>.05){
  ctx.save();ctx.globalAlpha=a;
  for(let u of [lo,hi]){let pt=get(.985,u);dot(pt,4.3,'#b04a2e','#fff4d9',1.5)}
  ctx.restore();
 }
 if(ch===1&&p>.91&&m){
  const a=get(.57,cut?lo:tau),b=get(.57,cut?hi:end),v=cut?project(.56,0,0):get(.63,tau+d*.5);
  let label=cut?'隙間':'重なり';
  ctx.save();ctx.globalAlpha=smooth(p,.91,1);ctx.textAlign='center';ctx.font='500 '+Math.max(13,Math.min(16,S/D*.059))*D+'px sans-serif';
  ctx.fillStyle=cut?'#fff0cb':'#562715';ctx.fillText(label,v[0],v[1]+5*D);ctx.restore()
 }
}
const nav=all('nav button'),modes=all('#modes button'),progress=$('#progress'),play=$('#play'),dialog=$('dialog');
function change(el,s){if(el.textContent!==s)el.textContent=s}
for(let i=0;i<3;i++)$('#compare').insertAdjacentHTML('beforeend','<div class="row"><span>'+['曲げる','切り取る','継ぎ足す'][i]+'</span><div><b><i></i><u></u></b></div><span></span><span></span></div>');
const rows=all('#compare .row').slice(1);
function update(){
 const flat=m===0,cut=m===1,done=p>=.999;
 let msg=ch===0?flat?(done?'丸めても、紙の量はそのまま。':'一枚の紙を、そっと丸める。'):cut?
 p<.4?'朱色の扇形を、一枚抜き取る。':p<.96?'切り口を寄せると、中心が立ち上がる。':'二つの切り口が、ぴたりと合った。':
 p<.57?'切れ目を開くと、紙が波打つ。':p<.96?'開いたところに、もう一枚。':'一枚多い紙が、波をつくった。':
 ch===1?p<.14?flat?'机の上に、広げてみよう。':'縫い目をほどいて、広げてみよう。':p<.93?'一枚の円に戻るだろうか。':
 ['そのまま、平らに戻った。','抜き取った分だけ、隙間が残る。','継ぎ足した分だけ、紙が重なる。'][m]:
 p<.78?'同じ半径で、一周の長さを比べる。':['丸めても、一周の長さは同じ。','扇形の弧の分だけ、短くなる。','扇形の弧の分だけ、長くなる。'][m];
 change($('#caption'),msg);change($('#hint'),ch===2?'金の点を動かして半径を変える　·　左右で回転':ch===1?'上下にドラッグして広げる　·　左右で回転':'上下にドラッグして往復　·　左右で回転');
 let title=ch===2?'半径 '+r.toFixed(2):m===0?'角度の合計 360°':(cut?'− ':'＋ ')+deg+'°';
 let sub=ch===2?'中心から糸の先まで':m===0?'一枚の円盤':(cut?'切り取り':'継ぎ足し')+'後　'+(360+(cut?-deg:deg))+'°';
 const info=$('#info');if(info.dataset.label!==title+sub){info.dataset.label=title+sub;info.innerHTML=title+'<small>'+sub+'</small>'}
 let icon=playing?'一時停止':done?'もう一度':'再生';
 if(play.title!==icon){
   play.title=icon;play.setAttribute('aria-label',icon);play.innerHTML='<svg viewBox="0 0 24 24">'+(playing?'<path d="M8 5v14M16 5v14" stroke-width="3"/>':done?'<path d="M4 4v7h7M4 11a8 8 0 1 1 2 7" stroke-width="2"/>':'<path d="M6 4L20 12L6 20Z" fill="currentColor"/>')+'</svg>';
 }
 progress.value=Math.round(p*1000);progress.style.setProperty('--t',p*100+'%');
 if(ch===2){
   const d=deg*tau/360;
   rows.forEach((row,i)=>{
    row.classList.toggle('hot',i===m);
    let [l,area]=measure(i,d,r),b=row.querySelector('b');
    let t=smooth(p,.78,1);
    b.style.width=(100*l/(tau+105*tau/360)*t)+'%';
    row.querySelector('i').style.width=i===2?100*d/(tau+d)+'%':'0';
    row.querySelector('u').style.width=i===1?100*d/(tau-d)+'%':'0';
    change(row.children[2],l.toFixed(2));change(row.children[3],area.toFixed(2));
   })
 }
}
function controls(){
 nav.forEach((e,i)=>e.setAttribute('aria-pressed',ch===i));modes.forEach((e,i)=>e.setAttribute('aria-pressed',m===i));
 $('#compare').hidden=ch!==2;
 const measureMode=ch===2;
 change($('#start'),['円盤','立体','始点'][ch]);change($('#end'),[m?'貼り合わせる':'丸める','平面','一周'][ch]);
 $('#less').disabled=measureMode?r<=.2:deg<=15;$('#more').disabled=measureMode?r>=1:deg>=105;
 change($('#amount span'),measureMode?'半径':m?'扇形':'円盤');
 change($('output'),measureMode?r.toFixed(2):m?deg+'°':'360°');
 for(let b of [$('#less'),$('#more')])b.style.visibility=m||measureMode?'visible':'hidden';
}
function invalidate(){if(!requested&&active){requested=true;requestAnimationFrame(frame)}}
function frame(now){
 requested=false;if(!active)return;
 if(playing){
   if(last)p=clamp(p+Math.min(80,now-last)/duration());
   if(p>=1)playing=false;
   last=now;
 }
 render();update();
 if(playing)invalidate();
}
function run(fromStart=true){
 if(fromStart)p=reduced?1:0;
 playing=!reduced||!fromStart;last=0;controls();invalidate()
}
function pause(){playing=false;last=0}
function seek(v){pause();p=clamp(v);invalidate()}
function select(i,j){ch=i;m=j;drag=null;run()}
nav.forEach((b,i)=>b.onclick=()=>select(i,m));
modes.forEach((b,j)=>b.onclick=()=>select(ch,j));
play.onclick=()=>{if(playing)seek(p);else{if(p>=.999)p=0;run(false)}};
progress.oninput=()=>seek(progress.value/1000);
function amount(dir){
 if(ch===2){r=+clamp(r+dir*.05,.2,1).toFixed(2);seek(1)}
 else{deg=clamp(deg+dir*15,15,105);if(p<.05&&!playing)seek(1)}
 controls();invalidate()
}
$('#less').onclick=()=>amount(-1);$('#more').onclick=()=>amount(1);
$('#reset').onclick=()=>{deg=75;r=.75;yaw=.64;elev=.78;select(0,1)};
let resume=false;
$('#read').onclick=()=>{resume=playing;seek(p);dialog.showModal()};
$('dialog button').onclick=()=>dialog.close();
dialog.onclick=e=>{if(e.target===dialog&&e.clientX<dialog.getBoundingClientRect().left)dialog.close()};
dialog.onclose=()=>{if(resume)run(false)};
function position(e){let b=cv.getBoundingClientRect();return [(e.clientX-b.left)*W/b.width,(e.clientY-b.top)*H/b.height]}
cv.onpointerdown=e=>{
 if(drag||e.button>0)return;
 let [x,y]=position(e);let dist=v=>Math.hypot(x-v[0],y-v[1])/D;
 drag={id:e.pointerId,x,y,yaw,elev,p,was:playing,kind:ch===2&&pen&&dist(pen)<30?'measure':null};
 cv.setPointerCapture(e.pointerId);pause();invalidate()
};
cv.onpointermove=e=>{
 if(drag?.id!==e.pointerId)return;
 const [x,y]=position(e),dx=x-drag.x,dy=y-drag.y;
 if(!drag.kind&&Math.hypot(dx,dy)>D*3)drag.kind=abs(dx)>abs(dy)||ch===2?'rotate':'fold';
 if(drag.kind==='rotate'){yaw=drag.yaw+dx/S*1.65;elev=clamp(drag.elev-dy/S*.57,.19,1.53)}
 if(drag.kind==='fold')p=clamp(drag.p+(ch===1?dy:-dy)/(S*1.1));
 if(drag.kind==='measure'){
  let d=tau*deg/360,u=(m===1?d/2:0)+measure(m,d,1)[0]*smooth(p,.02,.78);
  let a=shape(m,d,1),best=Infinity;
  for(let k=20;k<=100;k++){
   let v=k/100,t=project(...(m?a(u).map(w=>v*w):roll(1.56,v,u)));
   let f=(x-t[0])**2+(y-t[1])**2;if(f<best){best=f;r=v}
  }
  controls()
 }
 invalidate()
};
function release(e){
 if(drag?.id!==e.pointerId)return;
 let a=drag;drag=null;
 if(e.type==='pointerup'&&!a.kind&&!a.was)play.click();
 else if(a.was&&a.kind==='rotate')run(false);
 invalidate()
}
cv.onpointerup=cv.onpointercancel=cv.onlostpointercapture=release;
cv.onkeydown=e=>{
 if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown',' '].includes(e.key))return;e.preventDefault();
 if(e.key===' ')play.click();
 else if(e.key==='ArrowLeft'||e.key==='ArrowRight')yaw+=e.key==='ArrowRight'?.13:-.13;
 else if(ch===2)amount(e.key==='ArrowUp'?1:-1);
 else seek(p+(e.key==='ArrowUp'?1:-1)*(ch===1?-.05:.05));invalidate()
};
function visible(){active=!document.hidden;last=0;if(active)invalidate()}
document.addEventListener('visibilitychange',visible);
new ResizeObserver(resize).observe(cv);
resize();run();
