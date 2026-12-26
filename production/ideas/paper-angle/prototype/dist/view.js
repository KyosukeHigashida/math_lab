'use strict';
const $=q=>document.querySelector(q),all=q=>[...document.querySelectorAll(q)];
const {tau,smooth,clamp,roll,shape,measure,phases}=Paper,cs=Math.cos,sn=Math.sin,abs=Math.abs;
const cv=$('canvas'),ctx=cv.getContext('2d',{willReadFrequently:true}),buffer=document.createElement('canvas'),bc=buffer.getContext('2d',{willReadFrequently:true});
let tipPhase=0,pickRadius,pickU,pin,space,chart,slide=0,bearing=.12,inkCurve,hingeTip;
let W,H,S,D,ox,oy,buf,Z,rgba,grain,clipW,clipH,originX,originY;
let ch=0,m=2,p=0,deg=75,r=.42,yaw=.48,elev=.86,playing=true,drag=null,requested=false,last=0,finished=false,active=true;
let reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
let pen,center,rim,patch,project,manual=false,shownAz=.48,shownEl=.86;
const duration=()=>[m?7400:3500,4600,5700][ch];
function resize(){
 W=cv.clientWidth;H=cv.clientHeight;if(!W||!H)return;
 D=Math.min(2.2,Math.max(1.2,devicePixelRatio),Math.max(1,740/Math.min(W,H)));
 cv.width=Math.round(W*D);cv.height=Math.round(H*D);
 W=cv.width;H=cv.height;ctx.lineJoin='round';ctx.lineCap='round';invalidate();
}
function allocate(){
 clipW=Math.min(W,Math.ceil(Math.min(W,H)*2.05));clipH=H;
 originX=(W-clipW)>>1;originY=0;
 if(buffer.width===clipW&&buffer.height===clipH&&buf)return;
 buffer.width=clipW;buffer.height=clipH;
 buf=bc.createImageData(clipW,clipH);rgba=buf.data;Z=new Float32Array(clipW*clipH);
 pickRadius=new Float32Array(Z.length);pickU=new Float32Array(Z.length);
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
let travel=0,redStart=0,ink=0,overlap=false,stitch=0,d=0,visibleArc=0;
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
   if(red&&overlap&&((x+y)%(10*D))<1.25*D)black+=.28;
   if(m&&seam<1.1)black=Math.max(black,.46*ink);
   if((stitch||ch===0&&m===2&&p>.254&&(red?a>tau+d/2:a<Math.PI))&&m&&!(red&&m===1)&&seam<4.6&&v>.04&&v<.99&&((v*inv)%8<1.5)){
    R=119;G=57;B=33;black=0;
   }
   if(tint>.55&&black>0)black*=-1.14;
   let factor=1-black;
   R=R*factor+patina;G=G*factor+patina;B=B*factor+patina;
   if(ch===2){pickRadius[j]=v;pickU[j]=a}
   let i=j*4;rgba[i]=R;rgba[i+1]=G;rgba[i+2]=B;rgba[i+3]=255;
  }
 }
}
function normal(x,y,z){
 let n=Math.hypot(x,y,z)||1;x/=n;y/=n;z/=n;
 let nx=x*cs(shownAz)-y*sn(shownAz),ny=x*sn(shownAz)+y*cs(shownAz);
 let light=-.57*nx-.39*ny+.72*z;
 return .59+.405*light+.10*z;
}
function surface(fn,lo,hi,red,offset=[0,0,0]){
 let n=Math.max(48,Math.ceil((hi-lo)*55)),prev;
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
const thread=$('#thread');
const measureAt=i=>Paper.disk(i,d,r,slide);
function reel(t){
 const box=cv.getBoundingClientRect(),bar=rows[m].children[1].getBoundingClientRect();
 const l=bar.width*chart.length/(tau*465/360);
 let path='';
 for(let i=0;i<=140;i++){
  let v=i/140,q=inkCurve(v),s=smooth(t,.19*v,.81+.19*v);
  let x=(1-s)*(box.left+q[0]/D)+s*(bar.left+l*v),y=(1-s)*(box.top+q[1]/D)+s*(bar.top+bar.height/2);
  path+=(i?'L':'M')+x.toFixed(1)+' '+y.toFixed(1)
 }
 thread.setAttribute('d',path);
}
function pixel(x,y){
 x=Math.round(x)-originX;y=Math.round(y);
 if(x<0||x>=clipW||y<0||y>=clipH)return -1;
 return y*clipW+x
}
function paperPoint(x,y){
 let i=pixel(x,y);
 if(i>=0&&Z[i]>-50)return [pickRadius[i],pickU[i]];
 return null
}
function fountain(curve,amount,scale=1){
 if(amount<=0)return;
 const n=420;
 let q=curve(0);
 ctx.save();ctx.lineCap='round';
 for(let i=1;i<=Math.ceil(amount*n);i++){
  let t=Math.min(i/n,amount),b=curve(t);
  const k=pixel(b[0],b[1]);
  if(k<0||Z[k]<b[2]+Math.max(.015,4/S)){
   let angle=Math.atan2(b[1]-q[1],b[0]-q[0]);
   let pressure=.96+.045*sn(19*tau*t)+.018*sn(117*tau*t);
   let width=(1.38+1.85*abs(sn(angle-.72)))*pressure*scale;
   line([q,b],'rgba(26,60,92,.15)',width+1.05);
   line([q,b],i%23<9?'#112f54':'#143a63',width);
   line([q,b],'rgba(52,99,139,.42)',width*.51)
  }
  q=b
 }
 ctx.restore()
}
function compass(get,lo,end){
 chart=measureAt(m);
 const T=chart.T;
 const u0=lo+T*bearing;
 const map=(radius,angle)=>get(radius,lo+((angle-lo)%T+T)%T);
 space={lo,T,u0};
 pin=map(slide,u0);
 inkCurve=fraction=>{const [v,angle]=chart.at((fraction+tipPhase)%1);return map(v,u0+angle)};
 const sweep=smooth(p,.01,.74);
 pen=inkCurve(sweep);
 fountain(inkCurve,sweep,S/D<190?.82:1);
 if(p>.77&&p<1)reel(smooth(p,.77,1));else thread.setAttribute('d','');
 // Show the thread on the developed sheet, including paths through the apex.
 const [endR,delta]=chart.at((sweep+tipPhase)%1);
 const radius=[];
 if(abs(delta)>Math.PI){
  radius.push(pin,center,pen)
 }else{
  const X=endR*cs(delta),Y=endR*sn(delta);
  for(let i=0;i<=40;i++){
   const x=slide+(X-slide)*i/40,y=Y*i/40;
   radius.push(map(Math.hypot(x,y),u0+Math.atan2(y,x)))
  }
 }
 line(radius,'#543b2477',2.3);line(radius,'#f9ce80',1.1);
 if(slide>.03&&m)dot(center,3.1,'#964024','#fff4d6',1.15);
 dot(pin,7.3,'#823119','#fff2c9',1.45);dot(pin,4.8,'#de6649','#893a25',1.1);dot([pin[0]-1.25*D,pin[1]-1.6*D],1.55,'#ffe1bc');
 dot(pen,5.5,'#ebbb67','#704619',1.45);dot(pen,3.4,'#153456','#ffe6a7',1.2)
}
function onPaper(x,y,kind){
 let z=paperPoint(x,y);
 if(!space||!z)return;
 if(kind==='pin'){
  tipPhase=0;let [v,u]=z;
  slide=Math.min(.86,v);
  if(slide<.045)slide=0;
  else bearing=((u-space.lo)/space.T+1)%1;
  r=Math.min(r,1-slide)
 }else{
  let delta=abs(z[1]-space.u0);
  delta=Math.min(delta,space.T-delta,Math.PI);
  r=clamp(Math.sqrt(Math.max(0,z[0]**2+slide**2-2*slide*z[0]*cs(delta))),.09,1-slide);
  let angle=z[1]-space.u0;
  angle-=space.T*Math.round(angle/space.T);
  const arc=Paper.disk(m,d,r,slide);
  const direction=Math.atan2(z[0]*sn(angle),z[0]*cs(angle)-slide);
  let dist=abs(angle)>Math.PI?Math.sign(angle)*(Math.PI*r+(abs(angle)-Math.PI)*Math.max(0,r-slide)):direction*r;
  if(slide===0){bearing=((z[1]-space.lo)/space.T+1)%1;tipPhase=0}
  else tipPhase=(1+dist/arc.length)%1
 }
 p=1;controls();invalidate()
}
function render(){
 if(ch!==2)thread.setAttribute('d','');
 if(!W||!H)return;
 ctx.clearRect(0,0,W,H);d=tau*deg/360;
 let stageP=ch===0&&m?clamp(p/.82):p;
 let {fold:f,out,ink:a,glass:g}=phases(ch,m,stageP);
 ink=a;overlap=ch===1&&m===2&&p>.18;
 let cut=m===1,add=m===2,curl=m===0;
 let orbit=ch===0?smooth(p,.78,1):ch===1?1-smooth(p,0,.64):0;
 let az=shownAz=manual?yaw:.48+(add?.87:0)*orbit;
 let el=shownEl=manual?elev:ch===2?1.13:.86-(add?.43:cut?.32:0)*orbit;
 let h=cut?Math.sqrt(1-(1-d/tau)**2)*f:0;
 let fn=shape(m,d,f),lo=cut?d/2:0,hi=cut?tau-d/2:tau;
 let end=hi+(add?d:0);redStart=cut?-d/2:tau;visibleArc=end-lo;
 let lift=ch===0?out:0;
 const hinged=add&&ch===0?Paper.insert(fn,d,stageP):null;
 let off=hinged?hinged.offset:[cut?(.67*lift+.23*f):0,0,cut?(.06*lift-h):0];
 let patchFn=cut?u=>[cs(u),sn(u),0]:hinged?hinged.patch:u=>fn(u-(tau+d));
 if(ch===1&&add)off[2]=.0001;
 const ca=cs(az),sa=sn(az),ce=cs(el),se=sn(el);
 let left=0,right=0,top=0,bottom=0;
 function bounds(x,y,z){
   const X=x*ca-y*sa,Y=(x*sa+y*ca)*se-z*ce;
   left=Math.min(left,X);right=Math.max(right,X);
   top=Math.min(top,Y);bottom=Math.max(bottom,Y)
 }
 for(let i=0;i<=96;i++){
   bounds(...fn(lo+(hi-lo)*i/96));
   if(ch===0&&m||add)bounds(...patchFn(redStart+d*i/96).map((v,j)=>v+off[j]))
 }
 if(ch===1){
   let gz=(curl?.65:add?.71:0)*f+.035+(1-smooth(p,.12,.95))*.23;
   left=-1.10;right=1.10;
   top=Math.min(top,-1.06*se-gz*ce);bottom=Math.max(bottom,1.06*se-gz*ce)
 }
 let pad=W/D<540&&H/D>300?23*D:0;
 S=Math.min(W/(ch===1?2.38:2.21), (H-pad)/(ch===1?2.42:2.03),.9*W/(right-left),.88*(H-pad)/(bottom-top));
 ox=W/2-S*(right+left)*.5;oy=(H+pad)/2-S*(bottom+top)*.5;
 allocate();Z.fill(-100);rgba.fill(0);
 project=(x,y,z)=>{let q=sa*x+ca*y;
 return [ox+S*(ca*x-sa*y),oy+S*(q*se-z*ce),z*se+q*ce]};
 center=project(0,0,0);
 travel=lo+visibleArc*smooth(p,.02,.78);
 stitch=ch===1?p<.1:ch===2||stageP>.969;
 let rad=cut?Math.sqrt(1-h*h):1;
 shadow(ox+.06*S,oy+S*(h*cs(el)+.10),S*(curl?1.05-.17*f:rad*1.2),S*(sn(el)*.9+.1)*rad,.55);
 if(curl)cylinder(f);else surface(fn,lo,hi,false);
 if(m&&(ch===0||add)){
   
   if(ch===0&&out>.02){
    let v=project(off[0]+.56,0,off[2]);
    shadow(v[0]+S*.035,v[1]+S*.09,S*.69,S*(.13+d*.22),.36*Math.min(1,out*4));
   }

   surface(patchFn,redStart,redStart+d,true,off);
   hingeTip=project(...patchFn(redStart).map((x,i)=>x+off[i]));
   patch=project(...patchFn(redStart+d/2).map((x,i)=>x*.64+off[i]));
 }
 bc.putImageData(buf,0,0);ctx.drawImage(buffer,originX,originY);
 function get(v,u){return project(...(curl?roll(1.56*f,v,u):fn(u).map(x=>v*x)))}
 rim=get(1,lo);pen=get(r,travel);
 if(ch===1&&g>0){
   ctx.save();ctx.globalAlpha=g*.82;glass((curl?.65:add?.71:0)*f+.035+(1-smooth(p,.12,.95))*.23);ctx.restore()
 }
 if(ch===2){
  compass(get,lo,end)
 }else if(m&&ch===0&&a>.05){
  ctx.save();ctx.globalAlpha=a;
  if(cut&&stageP<.12){
    let q=smooth(stageP,0,.12)*2;
    line([get(1,lo),get(1-clamp(q),lo)],'#a72c17',2);
    if(q>1)line([center,get(q-1,hi)],'#a72c17',2);
  }
  if(add){
   const attached=project(...patchFn(redStart+d).map((x,i)=>x+off[i]));
   const tip=project(...off);
   if(stageP<.31){
    line([center,get(1,lo)],'#a1381d',1.65);
    line([tip,attached],'#ffda94',1.65)
   }else if(stageP<.97){
    ctx.globalAlpha=1-smooth(stageP,.88,.97);
    line([tip,hingeTip],'#6e3e16',2.7);
    line([tip,hingeTip],'#ffda94',1.45);
    dot(hingeTip,5.6,'#ffce76','#743a20',1.5);
    if(stageP>.45)dot(get(1,hi),4.5,'#fff6df','#9f4226',1.5)
    ctx.globalAlpha=a
   }
  }
  for(let u of (add&&stageP>.30&&stageP<.97?[lo]:[lo,hi])){let pt=get(.985,u);dot(pt,4.3,'#b04a2e','#fff4d9',1.5)}
  ctx.restore();
 }
 if(ch===1&&p>.91&&m){
  const a=get(.57,cut?lo:tau),b=get(.57,cut?hi:end),v=cut?project(.56,0,0):get(.63,tau+d*.5);
  let label=cut?'隙間':'重なり';
  ctx.save();ctx.globalAlpha=smooth(p,.91,1);ctx.textAlign='center';ctx.font='500 '+Math.max(13,Math.min(16,S/D*.059))*D+'px sans-serif';
  let size=Math.max(13,Math.min(16,S/D*.059));
  ctx.fillStyle='#fff6df';ctx.strokeStyle='#613525';ctx.lineWidth=3*D;
  ctx.strokeText(label,v[0],v[1]+size*D*.36);ctx.fillText(label,v[0],v[1]+size*D*.36);ctx.restore()
 }
}
const nav=all('nav button'),modes=all('#modes button'),progress=$('#progress'),play=$('#play'),dialog=$('dialog');
function change(el,s){if(el.textContent!==s)el.textContent=s}
for(let i=0;i<3;i++)$('#compare').insertAdjacentHTML('beforeend','<div class="row"><span>'+['曲げる','切り取る','継ぎ足す'][i]+'</span><div><b><i></i><u></u></b></div><span></span><span></span></div>');
const rows=all('#compare .row').slice(1);
function update(){
 const flat=m===0,cut=m===1,done=p>=.999;
 let msg=ch===0?flat?(done?'丸めても、紙の量はそのまま。':'一枚の紙を、そっと丸める。'):cut?
 p<.33?'朱色の扇形を、一枚抜き取る。':p<.79?'切り口を寄せると、中心が立ち上がる。':'二つの切り口が、ぴたりと合った。':
 p<.27?'扇形の片側を、切れ目に貼る。':p<.37?'もう片方は、紙の上に余る。':p<.79?'余った一辺を押すと、紙が波打つ。':'一枚多い紙が、波をつくった。':
 ch===1?p<.14?flat?'机の上に、広げてみよう。':'縫い目をほどいて、広げてみよう。':p<.93?'一枚の円に戻るだろうか。':
 ['そのまま、平らに戻った。','抜き取った分だけ、隙間が残る。','継ぎ足した分だけ、紙が重なる。'][m]:
 p<.78?'紙に沿って、同じ距離を一周。':!m?'丸めても、一周の長さは同じ。':slide>=r?'頂点を囲まないと、平面と同じ。':cut?'頂点を囲むと、一周が短くなる。':'頂点を囲むと、一周が長くなる。';
 change($('#caption'),msg);change($('#hint'),ch===2?'朱の針で中心を、紺の点で半径を変える':ch===1?'下にドラッグして広げる　·　左右で回転':m===2?(p<.26?'朱色の紙を左へ　·　左右に回して観察':p>.8?'上に引いてほどく　·　左右で回転':'金の点を下に押す　·　左右で回転'):m?'上下で変形　·　左右で回転　·　朱色は抜き差し':'上下にドラッグして丸める　·　左右で回転');
 let title=ch===2?'半径 '+r.toFixed(2):m===0?'角度の合計 360°':(cut?'− ':'＋ ')+deg+'°';
 let sub=ch===2?'針の移動 '+slide.toFixed(2):m===0?'一枚の円盤':(cut?'切り取り':'継ぎ足し')+'後　'+(360+(cut?-deg:deg))+'°';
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
    let {length:l,area}=measureAt(i),b=row.querySelector('b');
    let t=i===m?smooth(p,.96,1):1;
    b.style.width=(100*l/(tau+105*tau/360)*t)+'%';
    row.querySelector('i').style.width=i===2?100*Math.max(0,l-tau*r)/l+'%':'0';
    row.querySelector('u').style.width=i===1?100*Math.max(0,tau*r-l)/l+'%':'0';
    change(row.children[2],l.toFixed(2));change(row.children[3],area.toFixed(2));
   })
 }
}
function controls(){
 nav.forEach((e,i)=>e.setAttribute('aria-pressed',ch===i));modes.forEach((e,i)=>e.setAttribute('aria-pressed',m===i));
 $('#compare').hidden=ch!==2;
 $('#extra').hidden=ch!==2;
 $('#recenter').disabled=slide===0;
 cv.setAttribute('aria-label',ch===2?'紙をタップして針を移す。W A S D で中心を移動、上下キーで半径を調節':'紙を上下にドラッグして変形。左右にドラッグして回転。矢印キーでも操作できます。');
 const measureMode=ch===2;
 change($('#start'),['円盤','立体','始点'][ch]);change($('#end'),[m?'貼り合わせる':'丸める','平面','一周'][ch]);
 $('#less').disabled=measureMode?r<=.09001:deg<=15;$('#more').disabled=measureMode?r>=.99999-slide:deg>=105;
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
function select(i,j){tipPhase=0;ch=i;m=j;drag=null;run()}
nav.forEach((b,i)=>b.onclick=()=>select(i,m));
modes.forEach((b,j)=>b.onclick=()=>select(ch,j));
play.onclick=()=>{if(playing)seek(p);else{if(p>=.999)p=0;run(false)}};
progress.oninput=()=>seek(progress.value/1000);
function amount(dir){
 if(ch===2){tipPhase=0;r=clamp(r+dir*.05,.09,1-slide);seek(1)}
 else{deg=clamp(deg+dir*15,15,105);if(p<.05&&!playing)seek(1)}
 controls();invalidate()
}
$('#less').onclick=()=>amount(-1);$('#more').onclick=()=>amount(1);
$('#recenter').onclick=()=>{slide=0;tipPhase=0;bearing=.12;seek(1);controls()};
$('#reset').onclick=()=>{slide=0;tipPhase=0;bearing=.12;deg=75;r=.42;manual=false;yaw=.48;elev=.86;select(0,2)};
let resume=false;
$('#read').onclick=()=>{resume=playing;seek(p);dialog.showModal()};
$('dialog button').onclick=()=>dialog.close();
dialog.onclick=e=>{if(e.target===dialog&&e.clientX<dialog.getBoundingClientRect().left)dialog.close()};
dialog.onclose=()=>{if(resume)run(false)};
function position(e){let b=cv.getBoundingClientRect();return [(e.clientX-b.left)*W/b.width,(e.clientY-b.top)*H/b.height]}
cv.onpointerdown=e=>{
 if(drag||e.button>0)return;
 let [x,y]=position(e);let dist=v=>Math.hypot(x-v[0],y-v[1])/D;
 drag={id:e.pointerId,x,y,yaw:shownAz,elev:shownEl,p,was:playing,kind:ch===2&&pin&&dist(pin)<25&&dist(pin)<=dist(pen)?'pin':ch===2&&pen&&dist(pen)<25?'measure':ch===0&&m===2&&patch&&(dist(patch)<Math.max(30,S/D*.42)||dist(hingeTip)<34)?'press':ch===0&&m===1&&patch&&dist(patch)<Math.max(25,S/D*.33)?'piece':null,scale:S};
 cv.setPointerCapture(e.pointerId);pause();invalidate()
};
cv.onpointermove=e=>{
 if(drag?.id!==e.pointerId)return;
 const [x,y]=position(e),dx=x-drag.x,dy=y-drag.y;
 if(!drag.kind&&Math.hypot(dx,dy)>D*3)drag.kind=abs(dx)>abs(dy)||ch===2?'rotate':'fold';
 if(drag.kind==='press'){
  let k=drag.p<.26?(-dx+.86*dy):dy-.12*dx;
  p=clamp(drag.p+k/(drag.scale*.96));
 }
 if(drag.kind==='rotate'){manual=true;yaw=drag.yaw+dx/drag.scale*1.65;elev=clamp(drag.elev-dy/drag.scale*.57,.19,1.53)}
 if(drag.kind==='piece'&&abs(dy)>1.7*abs(dx))drag.kind='fold';
 if(drag.kind==='piece'){
  let [az,el]=[drag.yaw,drag.elev];
  let along=(dx*cs(az)+dy*sn(az)*sn(el))/(cs(az)**2+(sn(az)*sn(el))**2);
  p=clamp(drag.p+((m===1?1:-1)*along*.8-dy*.24*(m===2?1:0))/drag.scale);
 }
 if(drag.kind==='fold')p=clamp(drag.p+((ch===1||m===2)?dy:-dy)/(drag.scale*1.1));
 if(drag.kind==='measure'||drag.kind==='pin')onPaper(x,y,drag.kind);
 invalidate()
};
function release(e){
 if(drag?.id!==e.pointerId)return;
 let a=drag;drag=null;
 if(e.type==='pointerup'&&ch===2&&!a.kind&&paperPoint(a.x,a.y)){onPaper(a.x,a.y,'pin');return}
 if(e.type==='pointerup'&&(!a.kind||['piece','press'].includes(a.kind)&&p===a.p)&&!a.was)play.click();
 else if(a.was&&a.kind==='rotate')run(false);
 invalidate()
}
cv.onpointerup=cv.onpointercancel=cv.onlostpointercapture=release;
cv.onkeydown=e=>{
 if(ch===2&&['w','s','a','d'].includes(e.key)){
  e.preventDefault();
  tipPhase=0;if(e.key==='w'||e.key==='s')slide=clamp(slide+(e.key==='w'?.04:-.04),0,.86);
  else bearing=(bearing+(e.key==='a'?-.025:.025)+1)%1;
  r=Math.min(r,1-slide);seek(1);controls();return
 }
 if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown',' '].includes(e.key))return;e.preventDefault();
 if(e.key===' ')play.click();
 else if(e.key==='ArrowLeft'||e.key==='ArrowRight'){manual=true;elev=shownEl;yaw=shownAz+(e.key==='ArrowRight'?.13:-.13)}
 else if(ch===2)amount(e.key==='ArrowUp'?1:-1);
 else seek(p+(e.key==='ArrowUp'?1:-1)*(ch===1||m===2?-.05:.05));invalidate()
};
function visible(){active=!document.hidden;last=0;if(active)invalidate()}
document.addEventListener('visibilitychange',visible);
new ResizeObserver(resize).observe(cv);
resize();run();
