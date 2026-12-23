let sheenTile;
function refraction(){
 if(sheenTile)return sheenTile;
 const tile=document.createElement('canvas'),w=512,h=24;
 tile.width=2*w;tile.height=h;
 const c=tile.getContext('2d'),img=c.createImageData(w,h);
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const u=i*2*Math.PI/w,v=(j+.5)/h,idx=4*(j*w+i);
  const r=u+.022*Math.sin(u*7+v*3)+.013*Math.sin(11*u-v*4)+.009*Math.sin(5*v+2*u);
  const a=Math.sin(6*r+v*2)+.58*Math.sin(11*r-3*v)+.36*Math.sin(17*r+4*v);
  const fold=Math.sin(7*v+Math.sin(5*r)*1.5+Math.sin(8*r-2*v)+.4*Math.sin(19*r));
  const m=.54*a+.19*fold+.65*Math.pow(.5+.5*fold,8)-.2;
  const bright=m>0;
  img.data[idx]=bright?215:11;img.data[idx+1]=bright?252:86;img.data[idx+2]=bright?244:103;
  img.data[idx+3]=Math.min(153,Math.abs(m)*127)*Math.min(1,12*v,12*(1-v));
 }
 c.putImageData(img,0,0);c.putImageData(img,w,0);
 return sheenTile=tile;
}
'use strict';
const $=id=>document.getElementById(id), clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)), move=(x,y,d)=>Math.abs(y-x)<=d?y:x+Math.sign(y-x)*d, bit=v=>v?1:0;
const lake='#74c2c3',inkBlack='#101f22',rust='#d37e54',brass='#b79a69',paper='#eadcc0',wall='#415558',voidPipe='#0e2024',iron='#74847e';
const S=(name,attrs={},body='')=>'<'+name+' '+Object.entries(attrs).map(([k,v])=>k+'="'+String(v).replaceAll('&','&amp;').replaceAll('"','&quot;')+'"').join(' ')+'>'+body+'</'+name+'>';
const path=(d,stroke,width,extra={})=>S('path',{d,fill:'none',stroke,'stroke-width':width,'stroke-linecap':'round','stroke-linejoin':'round',...extra});
const rect=(x,y,w,h,fill,stroke='none',sw=1,rx=0,extra={})=>S('rect',{x,y,width:w,height:h,fill,stroke,'stroke-width':sw,rx,...extra});
const circ=(x,y,r,fill,stroke='none',sw=1,extra={})=>S('circle',{cx:x,cy:y,r,fill,stroke,'stroke-width':sw,...extra});
const T=(x,y,t,size=17,fill=paper,extra={})=>S('text',{x,y,fill,'font-size':size,'font-family':'Georgia,Yu Mincho,serif','text-anchor':'middle',...extra},String(t));
const G=(x,y,c,attrs={})=>S('g',{transform:'translate('+x+' '+y+')',...attrs},c);
const rr=(x,y,w,h)=>rect(x,y,w,h,'#16282a','#9b8564',1.5,4);
const Wire=(d,w=11)=>path(d,inkBlack,w+6)+path(d,wall,w+3)+path(d,voidPipe,w);
const catchArt=(x,y,w=39)=>G(x,y,S('path',{d:'M'+(-w/2)+' 0h'+w+'l-4 7h-'+(w-8)+'Z',fill:'#304849'})+path('M'+(-w/2)+' 0h'+w,brass,1.5)+S('ellipse',{cx:0,cy:0,rx:w*.47,ry:1.7,fill:inkBlack}));
function round(points,r=12){let d='M'+points[0].join(' ');for(let i=1;i<points.length-1;i++){const a=points[i-1],b=points[i],c=points[i+1],l1=Math.hypot(b[0]-a[0],b[1]-a[1]),l2=Math.hypot(c[0]-b[0],c[1]-b[1]),k=Math.min(r,l1/2,l2/2);if(!k)continue;const u=[b[0]+(a[0]-b[0])*k/l1,b[1]+(a[1]-b[1])*k/l1],v=[b[0]+(c[0]-b[0])*k/l2,b[1]+(c[1]-b[1])*k/l2];d+='L'+u.join(' ')+'Q'+b.join(' ')+' '+v.join(' ')}return d+'L'+points.at(-1).join(' ')}
const D=round;
const attr=(el,key,value)=>{if(el&&el.getAttribute(key)!==String(value))el.setAttribute(key,String(value));};
let scene=null,cur=0,slow=false,raf=0,last=0,clock=0,paused=false;
/* The physical structure is the exhibit; no black-box "logic" blocks. */
const modes=[
 ['自己保持','一度だけ始めた流れが、自分を保つ。','起動レバーを押し、弁の穴と右から戻る細い水路を見てください。','通常閉の弁を水圧で開きます。起動側の水がピストンを押し下げ、主水路の穴が一致すると水が通ります。その出力が逆止弁を通り、同じピストンを押し続けます。起動を止めても保持し、主給水を一時的に遮断すると圧力室から排水されて閉じます。これは OR 型の自己保持（給水中に保持する1ビット記憶）です。'],
 ['二つのNAND','二つの弁の組が互いを支える。','「1を書く」「0を書く」を押して、どちらの水が相手の弁を閉じるか見てください。','NANDは二つの通常開弁の並列です。二つとも押されると出力が止まります。二組の出力を互いの片方の弁へ戻すと、Q=¬(S̅∧Q̅), Q̅=¬(R̅∧Q) になります。書き込みには負論理入力の一時遮断を使います。両入力を同時に遮断する不定状態を作らない操作としています。'],
 ['貯水','流れが消えても水位が残る。','槽に水を書き込み、読出しの蛇口を開けてください。','槽の水は給水なしで保持されます。槽底の圧力が密閉された制御室を押し、独立した読み出し水路を開きます。記憶槽の水と読出しの水は混ざらず、読んでも記憶は減りません。底の排水弁を開いたときだけ記憶を消します。'],
 ['文字盤','文字そのものを水で記す。','七つの細い槽に触れて、水で数字や形を描いてください。','各槽には独立した給水口と排水口があります。満水になれば給水を閉じ、保持します。消去すると水は下の排水受けへ流れます。ここでは数字を電子的に表示したり、二進数から文字へ変換する見えない回路を置いたりしません。'],
 ['記録盤','行と列で一つの槽を選ぶ。','行と列のレバーを一つずつ選び、給水してください。','給水はまず行の弁を通り、それから列の弁を通ります。同じ列の二つの弁は一本の共通の操作軸で連動します。行と列の両方が開いた一つの槽だけが満たされます。記録は水位から直接読めます。槽の排水口に触れると消去できます。'],
 ['数え機','水を受けるたび、傾きが変わる。','一杯分の水を送り、左右に傾く二つの受け皿を見てください。','二つの受け皿がシーソー状の双安定機構に固定されています。高い皿に一定量の水が溜まると重みで傾きが反転します。片方の皿の排水だけが次の段に届き、もう片方は排水されるため、次の桁は2回に一度反転します。傾きが保持される理想的な双安定支持を仮定します。'],
 ['水の時計','満たす、流す、また満たす。','水面がサイフォンの頂上に届く瞬間を見てください。','流入によって水位が上昇すると、サイフォンの管に水が満ちて急速に排水が始まります。入口が露出すると空気が入り、排水が止まります。一定量の排水を受け皿が受け、傾きの反転を数えます。実際の流量と圧力を解くものではなく、開始・終了水位と容積の理想化です。'],
 ['水の行列','記憶を、そのまま隣へ流す。','左端の記録を選び、一歩進めてください。','四つの槽を少しずつ低く並べます。最も下流の槽を先に排水し、その隣から順に水を受け渡せば混ざることはありません。最後に新しい入力を入れます。シフトレジスタを、記憶した水そのものの移動として構成した模型です。'],
 ['水の鍵','四つの穴が揃ったときだけ水が届く。','四つのレバーを動かし、最後の排水口まで水を通してください。','四つの二位置スライド弁を直列に並べています。それぞれの弁には片方の位置にだけ開く穴があります。各レバーが対応する位置にあるときにのみ開通します。以前の順序認識回路の代わりに、構造がその場で見える組合せ鍵としました。'],
];
class Scene{
 constructor(w,h){this.w=w;this.h=h;this.layers=['','','','',''];this.front='';this.pipes=[];this.tanks=[];this.parts=[];this.controls=[];this.falls=[];this.handlers={};this.id=0;this.stageTime=0;this.busy=false;this.status='';this.result='';this.mountDone=false;}
 add(s){this.front+=s;return this;}
 text(x,y,t,size=17,c=paper,e={}){return this.add(T(x,y,t,size,c,e))}
 dynamicText(x,y,t,size=19,c=paper){const id='label'+this.id++;this.add(T(x,y,t,size,c,{id}));return {id,set:v=>{const el=$(id);if(el&&el.textContent!==String(v))el.textContent=String(v)}}}
 act(key,fn){this.handlers[key]=fn;return key}
 hit(x,y,w,h,key,label,art){this.add(G(x,y,art+rect(-w/2,-h/2,w,h,'transparent','transparent',1,5,{class:'hit'}),{role:'button',tabindex:0,'aria-label':label,'data-act':key,class:'click'}));}
 lever(x,y,key,label,active,fn){const id='lv'+this.id++;this.act(key,fn);
  const art=rect(-47,-17,32,34,'#243b3d','#647574',1,4)+rect(-43,-10,25,20,lake,'none',0,2)+path('M-17 0H-10',lake,7)+circ(0,0,17,'#384546',brass,1.4)+circ(0,0,12,inkBlack)+S('g',{id},path('M-12 0H12',lake,7)+path('M7 -7L25 -25',inkBlack,9)+path('M7 -7L25 -25',brass,5)+circ(25,-25,10,rust,inkBlack,1.5)+circ(25,-25,3.4,'#9b4d33'))+T(0,35,label,15);
  this.hit(x,y,90,91,key,label||key,art);this.parts.push(()=>{const el=$(id);if(el)el.setAttribute('transform','rotate('+(active()?0:83)+')')});}
 pipe(d,on,opt={}){const id='p'+this.id++,w=opt.w||11,p={id,d,on,blocked:opt.blocked||(()=>false),w,spans:[],v:0,out:false,full:false,phase:0,len:1,initial:opt.initial||false,bridges:opt.bridge||false,velocity:opt.velocity||470};this.pipes.push(p);const add=opt.bridge?3:0; if(opt.bridge){this.layers[4]+=Wire(d,w)+path(d,lake,w-2,{id,pathLength:1000,opacity:0});}else{this.layers[0]+=path(d,inkBlack,w+6);this.layers[1]+=path(d,wall,w+3);this.layers[2]+=path(d,voidPipe,w);this.layers[3]+=path(d,lake,w-2,{id,pathLength:1000,opacity:0})}if(opt.initial){p.spans=[[0,1]];p.v=1;p.out=true;p.full=true}return p}
 // open run ends in a visible lower receiving cup. Water leaves only at this nozzle.
 drain(x,y,source,w=7,h=30){const p=this.pipe('M'+x+' '+y+'v'+18,source,{w});this.falls.push({p,x,y:y+18,w:w-1,h});this.add(catchArt(x,y+18+h,Math.max(27,w*3.7)));return p}
 fall(x,y,h,w,source){const p={out:source};this.falls.push({p,x,y,w,h});this.add(catchArt(x,y+h,w*4));}
 tank(x,y,w,h,value=0,label='',opts={}){const id='t'+this.id++,t={id,x,y,w,h,v:value,target:value,rate:opts.rate||1.45,active:false,manual:false,fill:null,drain:null};this.tanks.push(t);this.add(rr(x,y,w,h)+rect(x+3,y+h-3,w-6,0,lake,'none',0,0,{id})+rect(x+3,y+3,w-6,h-6,'none','#66817c',.65,2)+path('M'+(x-2)+' '+(y+1)+'h'+(w+4),brass,3)+path('M'+(x-2)+' '+(y+h-1)+'h'+(w+4),brass,3));if(label)this.text(x+w/2,y-12,label,16);return t}
 valve(x,y,name,position,scale=1,flow=()=>false,pilot=()=>false){let id='v'+this.id++,bore=id+'b',ch=id+'c';const art=rect(-15,-37,30,74,'#1c3436','#8f846a',1,3)+rect(-12,-35,24,19,'#243b3d')+rect(-12,19,24,15,'#1a3032')+rect(-11,-34,22,10,lake,'none',0,0,{id:ch,opacity:0})+path('M-15 -37H15 M-15 37H15',brass,3)+path('M0 -34L-7 -30L7 -26L-7 -22L7 -18L-7 -14L0 -10','#cdb990',1.4)+path('M-15 0H15',lake,8,{id:bore,opacity:0})+S('g',{id},rect(-10,-24,20,19,iron,inkBlack,1,1)+rect(-10,5,20,24,iron,inkBlack,1,1)+rect(-10,5,20,4,brass,inkBlack,.7,1));
 this.add(G(x,y,S('g',{transform:'scale('+scale+')'},art)));if(name)this.text(x,y+48*scale,name,13,'#bda982');this.parts.push(()=>{const el=$(id);if(el)el.setAttribute('transform','translate(0 '+(-position()*15)+')');$(bore)?.setAttribute('opacity',flow()&&position()<.52?1:0);$(ch)?.setAttribute('opacity',pilot()?1:0)})}
 tankDrain(t,h=12,offset=0){const x=t.x+t.w/2+offset,y=t.y+t.h;this.add(path('M'+x+' '+y+'v5',wall,6)+path('M'+(x-4)+' '+(y+4)+'h8',brass,2));this.fall(x,y+6,h,4,()=>t.v>t.target+.003);}

 control(label,fn,opt={}){this.controls.push({label,fn,...opt});return this}
 mount(){const s=this;const html=S('svg',{class:'hydro water',viewBox:'0 0 '+this.w+' '+this.h,role:'group','aria-label':modes[cur][0],'xmlns':'http://www.w3.org/2000/svg'},rect(1,1,this.w-2,this.h-2,'#18292b','#655940',2,10)+rect(9,9,this.w-18,this.h-18,'none','#535747',1,6)+this.layers.join('')+this.front);
 $('diagram').innerHTML='<div class="liquidFrame">'+html+'<canvas class="liquidSkin" aria-hidden="true"></canvas></div>';this.svg=$('diagram').querySelector('svg');this.canvas=$('diagram').querySelector('canvas');this.scale=Math.min(1.3,window.devicePixelRatio||1);this.canvas.width=Math.round(this.w*this.scale);this.canvas.height=Math.round(this.h*this.scale);this.ctx=this.canvas.getContext('2d');this.tile=refraction();
 for(const p of this.pipes){const el=$(p.id);p.el=el;p.len=el.getTotalLength();p.strips=[];let n=Math.ceil(p.len/6),a=el.getPointAtLength(0);for(let i=1;i<=n;i++){let b=el.getPointAtLength(p.len*i/n),s0=p.len*(i-1)/n,s1=p.len*i/n,dx=(b.x-a.x)/(s1-s0),dy=(b.y-a.y)/(s1-s0),prev=p.strips.at(-1);if(prev&&Math.abs(dx-prev.dx)+Math.abs(dy-prev.dy)<.004&&s1-prev.s0<200)prev.s1=s1;else p.strips.push({x:a.x,y:a.y,dx,dy,s0,s1});a=b}}
 this.svg.addEventListener('click',e=>{const btn=e.target.closest('[data-act]');if(btn&&!btn.hasAttribute('aria-disabled'))this.handlers[btn.dataset.act]?.()});this.svg.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){const btn=e.target.closest('[data-act]');if(btn){e.preventDefault();this.handlers[btn.dataset.act]?.()}}});
 $('control').innerHTML='';this.controls.forEach((c,i)=>{if(c.select){const el=document.createElement('select');el.setAttribute('aria-label',c.label);c.select.forEach((z,j)=>el.append(new Option(z,j)));el.onchange=()=>c.fn(+el.value);$('control').append(el);c.el=el}else{const el=document.createElement('button');el.textContent=c.label;el.onclick=()=>c.fn();$('control').append(el);c.el=el}});
 this.mountDone=true;this.paint(0);this.afterMount?.();}
 step(dt){this.stageTime+=dt;this.logic?.(dt);
 for(const p of this.pipes){const on=!!p.on(),blocked=!!p.blocked(),speed=dt*Math.min(15,p.velocity/Math.max(15,p.len));const a=p.spans,attached=on&&a.length&&a[0][0]===0;
 if(blocked){let stop=1;for(let i=a.length-1;i>=0;i--){const z=a[i],d=Math.min(speed,Math.max(0,stop-z[1]));if(i||!on||z[0]>0)z[0]+=d;z[1]=Math.min(stop,z[1]+speed);if(i+1<a.length&&z[1]>=stop-1e-6){z[1]=a[i+1][1];a.splice(i+1,1)}stop=z[0]}if(on&&stop>0){if(a.length&&stop<=speed)a[0][0]=0;else a.unshift([0,Math.min(1,speed)])}}
 else{for(let i=a.length-1;i>=0;i--){if(i!==0||!attached)a[i][0]+=speed;a[i][1]=Math.min(1,a[i][1]+speed);if(a[i][0]>=1)a.splice(i,1)}if(on&&!attached)a.unshift([0,Math.min(1,speed)])}
 p.v=a.length?a.at(-1)[1]:0;p.full=a.length===1&&a[0][0]===0&&a[0][1]>.999;p.out=p.v>.999&&!blocked;p.moving=a.length>0&&(!blocked||!p.full)}
 for(const t of this.tanks){const target=t.fill? (t.fill()?1:t.drain?.()?0:t.v) :t.target;t.v=move(t.v,clamp(target),dt*t.rate);t.active=Math.abs(target-t.v)>.001;}
 this.post?.(dt);}
 paint(dt){const ctx=this.ctx,sc=this.scale;if(!ctx)return;ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,this.canvas.width,this.canvas.height);
 for(const p of this.pipes){const a=p.spans;if(!p.el)continue;attr(p.el,'opacity',a.length?1:0);if(a.length){const lengths=[];for(let i=0;i<a.length;i++)lengths.push((a[i][1]-a[i][0])*1000,i+1===a.length?1100:(a[i+1][0]-a[i][1])*1000);attr(p.el,'stroke-dashoffset',-1000*a[0][0]);attr(p.el,'stroke-dasharray',lengths.join(' '))}
 if(!p.moving||!a.length)continue;p.phase=(p.phase+dt*(p.w<8?56:83))%512;
 for(const [u,v] of a){const lo=u*p.len,hi=v*p.len;for(const r of p.strips){if(r.s1<=lo||r.s0>=hi)continue;const x=Math.max(lo,r.s0),n=Math.min(hi,r.s1)-x;if(n<=0)continue;ctx.setTransform(sc*r.dx,sc*r.dy,-sc*r.dy,sc*r.dx,sc*r.x,sc*r.y);ctx.drawImage(this.tile,((x-p.phase)%512+512)%512,0,n,24,x-r.s0,-(p.w-2)/2,n+.2,p.w-2)}}}
 ctx.setTransform(sc,0,0,sc,0,0);
 for(const t of this.tanks){const el=$(t.id);if(!el)continue;const h=(t.h-6)*clamp(t.v);el.setAttribute('y',t.y+t.h-3-h);el.setAttribute('height',h);if(t.active&&h>.5){ctx.save();ctx.beginPath();ctx.rect(t.x+3,t.y+t.h-3-h,t.w-6,h);ctx.clip();ctx.globalAlpha=.65;ctx.drawImage(this.tile,((clock*90)%512+512)%512,0,Math.min(500,t.w),24,t.x+3,t.y+t.h-3-h,t.w-6,Math.min(h,13));ctx.restore()}}
 for(const f of this.falls){let on=typeof f.p.out==='function'?f.p.out():f.p.out;f.q=move(f.q||0,on?1:0,dt*5);if(f.q<.001)continue;const start=on?0:(1-f.q)*f.h,end=on?f.q*f.h:f.h;
 ctx.save();ctx.translate(f.x,f.y);ctx.fillStyle=lake;ctx.beginPath();for(let side=-1;side<=1;side+=2){for(let j=0;j<=8;j++){const q=side<0?j/8:1-j/8,y=start+(end-start)*q,r=f.w*(.5-.18*y/f.h+.04*Math.sin(clock*20-y*.16));if(side<0&&!j)ctx.moveTo(side*r,y);else ctx.lineTo(side*r,y)}}ctx.closePath();ctx.fill();ctx.globalAlpha=f.q;ctx.strokeStyle='#bce7d9';ctx.lineWidth=1;ctx.beginPath();ctx.ellipse(0,f.h,3+Math.sin(clock*11)*1.3,.9,0,0,Math.PI*2);ctx.stroke();ctx.restore();}
 for(const f of this.parts)f();
 for(const c of this.controls){if(c.pressed)c.el.setAttribute('aria-pressed',String(!!c.pressed()));if(c.disabled)c.el.disabled=!!c.disabled()}
 if($('message').textContent!==this.status)$('message').textContent=this.status;if($('result').textContent!==String(this.result))$('result').textContent=this.result;
 }
}
function tick(t){raf=requestAnimationFrame(tick);if(document.hidden){last=0;return}if(last&&t-last<30)return;const dt=Math.min(.9,last?(t-last)/1000:.016)*(slow?.38:1);last=t;clock+=dt;let remaining=dt;while(remaining>1e-6){const d=Math.min(.025,remaining);scene?.step(d);remaining-=d;}scene?.paint(dt);}

function common(name,handler,pressed){scene.control(name,handler,{pressed})}
function initial(p,yes){if(yes){p.spans=[[0,1]];p.v=1;p.out=p.full=true;}}
function pulsePipe(s,points,on,w=9,opt={}){return s.pipe(D(points),on,{w,...opt})}
function bitTank(s,x,y,val,label,w=52,h=78){return s.tank(x,y,w,h,val,label)}
function setT(t,v){t.target=v}
function setTankSignal(s,t,p){t.fill=()=>p.out;t.drain=()=>false;}
// A pressure-driven slide valve, drawn in section. Its aperture is displaced
// WITH the spool, not drawn as a symbolic open/closed mark. The upper chamber
// fills and pushes the piston down; the lower spring returns it.
function cutValve(s,x,y,pos,{normallyOpen=false,scale=1,inlet=()=>false,wet=()=>false,label='',angle=0,reverse=false}={}){
 const id='cut'+s.id++,slide=id+'s',ch=id+'c',spring=id+'r',bore=id+'b',left=id+'l';
 const openAt=normallyOpen?0:1,slot0=normallyOpen?0:-23;
 const spool= S('path',{d:'M-18 -41H18V42H-18Z M-18 '+(slot0-6)+'H18V'+(slot0+6)+'H-18Z',fill:iron,stroke:inkBlack,'stroke-width':1.2,'fill-rule':'evenodd'});
 const art=rect(-29,-76,58,154,'#162a2d','#8f846a',1.7,5)+rect(-25,-71,50,119,'#213739','#667d77',.7,2)+
 rect(-24,-70,48,0,lake,'none',0,0,{id:ch})+path('M-33 0H33',voidPipe,15)+path(reverse?'M32 0H17':'M-32 0H-17',lake,11,{id:left,opacity:0})+
 path('M-32 0H32',lake,11,{id:bore,opacity:0})+
 S('g',{id:slide},spool+rect(-23,-44,46,8,brass,inkBlack,1,2)+rect(-3,42,6,8,iron))+
 S('path',{id:spring,d:'M0 44L0 72',fill:'none',stroke:'#cdb990','stroke-width':2,'stroke-linejoin':'round'})+
 path('M-29 -76H29 M-29 78H29',brass,3.2)+path('M0 -86V-76',wall,12);
 s.add(G(x,y,S('g',{transform:'rotate('+angle+') scale('+scale+')'},art)));
 if(label)s.text(x,y+102*scale,label,15,'#d5bc88');
 s.parts.push(()=>{const p=clamp(pos()),dy=23*p,open=Math.abs(p-openAt)<.2;
 attr($(slide),'transform','translate(0 '+dy+')');attr($(ch),'height',wet()?Math.max(1,26+dy):Math.max(0,(26+dy)*p));attr($(bore),'opacity',open&&inlet()?1:0);attr($(left),'opacity',inlet()?1:0);
 let y0=50+dy,y1=73,ds=Math.max(.2,(y1-y0)/7),d='M0 '+y0;for(let k=1;k<7;k++)d+='L'+(k%2?9:-9)+' '+(y0+k*ds);d+='L0 '+y1;attr($(spring),'d',d);});
 return {isOpen:()=>Math.abs(pos()-openAt)<.2,port:33*scale,pilot:86*scale}
}
// One-way ball check, allowing flow only toward the marked outlet by lifting
// the ball off its conical seat. It is isolated from the main hydraulic model
// by the same one-way pipe relation.
function checkValve(s,x,y,angle,flow){const id='ck'+s.id++;const body=rect(-24,-13,48,26,'#20383a','#826e4c',1.3,3)+path('M-24 0H24',voidPipe,11)+path('M-9 -10L-2 -5M-9 10L-2 5',brass,2)+S('g',{id},circ(0,0,6,iron,inkBlack,1));s.add(G(x,y,S('g',{transform:'rotate('+angle+')'},body)));s.parts.push(()=>attr($(id),'transform','translate('+(flow()?10:0)+' 0)'))}
// A source whose lever and pipe are separate from the visible actuator.
function startPort(s,x,y,key,label,on,fn){s.lever(x,y,key,label,on,fn);return [x+14,y]}
function nozzle(s,x,y,source,{h=33,w=9,label=''}={}){const p=s.pipe(D([[x,y],[x,y+15]]),source,{w});s.fall(x,y+15,h,w-1,()=>p.out);if(label)s.text(x,y+h+40,label,15,'#c5ac7f');return p}
function tube(s,pts,on,opts={}){return s.pipe(D(pts),on,{w:11,...opts})}
function setFull(p){p.spans=[[0,1]];p.v=p.full=1;p.out=true}
function drive(s,p,src,dt,rate=3){return move(p,bit(src),dt*rate)}
function hold(){
 const s=new Scene(850,490),m={start:0,reset:0,pressure:0,power:true};
 const go=()=>{if(m.reset>0)return;m.start=2.8};
 const reset=()=>{m.start=0;m.reset=3.3};
 const supply=()=>m.power&&m.reset<=0;
 startPort(s,105,144,'start','起動',()=>m.start>0,go);
 startPort(s,105,298,'reset','主給水',supply,reset);
 const prime=tube(s,[[119,144],[273,144],[273,182],[393,182]],()=>m.start>0,{w:9});
 checkValve(s,220,144,0,()=>prime.v>.45);
 let fb;
 const pilot=tube(s,[[393,182],[393,202],[425,202],[425,211]],()=>prime.out||fb?.out,{w:10});
 const main=tube(s,[[119,298],[392,298]],supply,{blocked:()=>m.pressure<.8,initial:true,w:15});
 // The central slide's chamber is directly above the pipe.
 const out=tube(s,[[458,298],[658,298]],()=>main.out&&m.pressure>.8,{w:15});
 const exit=tube(s,[[658,298],[744,298],[744,386]],()=>out.out,{w:12});s.fall(744,386,40,11,()=>exit.out);s.text(744,454,'排水',17);
 fb=tube(s,[[658,298],[658,104],[508,104],[508,182],[393,182]],()=>out.out,{w:9});
 checkValve(s,572,104,180,()=>fb.out);s.text(608,77,'戻り水路',20);
 const bleed=tube(s,[[425,202],[487,202],[487,252]],()=>pilot.out||m.pressure>.04,{w:6});s.fall(487,252,20,4,()=>bleed.out);
 cutValve(s,425,298,()=>m.pressure,{scale:1,inlet:()=>main.v>.99,wet:()=>pilot.out||m.pressure>.04,label:'水圧で動く弁'});
 s.text(264,273,'主水路',18);s.text(256,118,'逆止弁',14,'#c5ac7f');
 s.text(530,244,'圧力を抜く口',14,'#c5ac7f');
 s.logic=dt=>{m.start=Math.max(0,m.start-dt);m.reset=Math.max(0,m.reset-dt);m.pressure=drive(s,m.pressure,pilot.out,dt,2.9)};
 s.post=()=>{s.result=out.out?'流れあり　1':'流れなし　0';s.status=m.reset>0?'主給水を遮断中':m.start>0?'起動の水が弁を押します':out.out?'起動の水なしで流れが続いています':'起動のレバーを押してみてください'};
 s.control('起動',go,{pressed:()=>m.start>0,disabled:()=>m.reset>0}).control('消去（主給水を一瞬止める）',reset,{pressed:()=>m.reset>0});s.model={m,out,prime,pilot,fb,go,reset};return s;
}
function nandLatch(){
 const s=new Scene(940,590),m={write:null,until:0,p:[[1,1],[0,1]]};let F0,F1;
 const pulse=k=>{m.write=k;m.until=s.stageTime+5.0};
 const ws=()=>m.write!==0,wr=()=>m.write!==1,sc=.73,cy=255,ports=33*sc,pil=86*sc;
 s.text(470,45,'主給水',18);s.add(rect(434,61,72,23,lake,brass,1.7,3));
 const header=tube(s,[[470,84],[470,105]],()=>true,{w:14,initial:true});
 const channels=[[185,355],[585,755]],joins=[270,670],outs=[],inputControls=[];
 let sa=startPort(s,75,255,'write1','1を書く',ws,()=>pulse(0));
 // mirrored control lever to the right: its nozzle enters from the right.
 s.lever(865,255,'write0','0を書く',wr,()=>pulse(1));
 const sbar=tube(s,[[89,255],[185-pil,255]],ws,{w:9,initial:true});
 const rbar=tube(s,[[850,255],[755+pil,255]],wr,{w:9,initial:true});
 // The two outer pipes have independently visible supply; the four branches
 // open only if their actual actuator aperture aligns.
 channels.forEach((xs,k)=>{
  const branches=[];const yy=k===0?124:145;
  for(let j=0;j<2;j++){
   const x=xs[j],pidx=k===0?j:j;const pos=()=>m.p[k][pidx];
   const isOuter=k===0?j===0:j===1,ctrl=()=>isOuter?(k===0?sbar.out:rbar.out):(k===0?F1?.out:F0?.out);
   const feed=tube(s,[[470,105],[470,yy],[x,yy],[x,cy-ports]],()=>header.out,{w:13,blocked:()=>pos()>.2,initial:true});
   // Independent downward branches combine only at the bottom.
   const lower=tube(s,[[x,cy+ports],[x,355],[joins[k],355]],()=>feed.out&&pos()<.2,{w:13,initial:k===1&&j===0});
   branches.push(lower);
   const angle=j===0?-90:90;
   cutValve(s,x,cy,pos,{normallyOpen:true,scale:sc,inlet:()=>feed.v>.99,wet:ctrl,angle,reverse:angle===-90});
   const Px=x+(j===0?-pil:pil),bleedX=Px+(j===0?-15:15);
   const bleed=tube(s,[[Px,cy],[bleedX,cy],[bleedX,cy+27]],()=>ctrl()||pos()>.04,{w:4,initial:k===0||j===1});s.fall(bleedX,cy+27,15,3,()=>bleed.out);
  }
  const out=tube(s,[[joins[k],355],[joins[k],407]],()=>branches.some(p=>p.out),{w:13,initial:k===1});
  outs.push(out);const drain=tube(s,[[joins[k],407],[joins[k],486]],()=>out.out,{w:12,initial:k===1});s.fall(joins[k],486,30,10,()=>drain.out);
  s.text(joins[k],193,'NAND',19,'#d6c096');s.text(joins[k]-47,465,k?'Q̅':'Q',25);
 });
 // Clear solitary overpass between the two cross-coupled pressure pipes.
 F0=tube(s,[[270,407],[472,407],[472,255],[585-pil,255]],()=>outs[0].out,{w:8,initial:false});
 const cx=438,high=394,low=420;
 const f1d='M670 407L670 447Q670 457 660 457L448 457Q438 457 438 447L438 '+low+'C421 '+low+' 421 '+high+' 438 '+high+'L438 267Q438 255 426 255L'+(355+pil)+' 255';
 F1=s.pipe(f1d,()=>outs[1].out,{w:8,initial:true,bridge:true});
 s.text(470,558,'互いの出力が相手の弁を押す',15,'#bfa882');
 const q0=s.dynamicText(270,551,'0',28),q1=s.dynamicText(670,551,'1',28);
 s.logic=dt=>{if(m.write!==null&&s.stageTime>=m.until)m.write=null;const a=[[sbar.out,F1.out],[F0.out,rbar.out]];for(let i=0;i<2;i++)for(let j=0;j<2;j++)m.p[i][j]=drive(s,m.p[i][j],a[i][j],dt,3.5)};
 s.post=()=>{const a=bit(outs[0].out),b=bit(outs[1].out);q0.set(a);q1.set(b);s.result='Q '+a+'　Q̅ '+b;s.status=m.write!==null?'入力の水を一時的に止めています':a!==b?'入力は元に戻り、片方だけが流れ続けます':'帰還中…'};
 s.control('1を書く',()=>pulse(0),{pressed:()=>m.write===0}).control('0を書く',()=>pulse(1),{pressed:()=>m.write===1});s.model={m,outs,pulse};return s
}
function reservoir(){
 const s=new Scene(820,490),m={writing:false,reading:false,erasing:false,p:0};
 const t=s.tank(265,106,153,247,0,'',{rate:.63});
 const write=()=>{m.writing=!m.writing;if(m.writing)m.erasing=false},erase=()=>{m.erasing=!m.erasing;if(m.erasing)m.writing=false},read=()=>m.reading=!m.reading;
 startPort(s,104,77,'write','書込',()=>m.writing,write);
 startPort(s,104,305,'read','読出',()=>m.reading,read);
 const input=tube(s,[[118,77],[341,77],[341,99]],()=>m.writing&&!m.erasing,{w:12});fallInto(s,341,99,7,9,()=>input.out&&t.v<.999);s.text(341,134,'記憶槽',18);
 const drainCtrl=()=>m.erasing;
 const dg=manualGate(s,386,390,'erase','消去',()=>bit(m.erasing),erase,1,.64);
 const outlet=tube(s,[[341,353],[341,390],[368,390]],()=>t.v>.001,{w:11,blocked:()=>!dg.open()});dg.wet=()=>outlet.v>.99;
 const drain=tube(s,[[404,390],[444,390],[444,427]],()=>outlet.out&&dg.open(),{w:11});s.fall(444,427,27,9,()=>drain.out);
 t.fill=()=>input.out&&!m.erasing;t.drain=()=>outlet.out&&m.erasing;
 const pilot=tube(s,[[418,334],[512,334],[512,228],[606,228],[606,219]],()=>false,{w:9,blocked:()=>true});
 // Hydrostatic pressure in a sealed control branch: no steady flow.
 const readin=tube(s,[[118,305],[190,305],[190,468],[553,468],[553,305],[573,305]],()=>m.reading,{w:13,blocked:()=>m.p<.8});
 const readout=tube(s,[[639,305],[744,305],[744,387]],()=>readin.out&&m.p>.8,{w:13});
 s.fall(744,387,40,11,()=>readout.out);s.text(737,452,'読み出し水',16);
 cutValve(s,606,305,()=>m.p,{inlet:()=>readin.v>.99,wet:()=>m.p>0,label:'独立した弁'});
 s.text(500,198,'槽の水圧',19);s.text(227,449,'別の水源',15,'#c5ac7f');
 s.logic=dt=>{for(const f of s.motions||[])f(dt);const target=clamp((t.v-.48)/.24);m.p=move(m.p,target,dt*2.1);if(t.v>.999&&m.writing)m.writing=false;if(t.v<.001&&m.erasing&&outlet.out)m.erasing=false};
 s.post=()=>{const level=clamp((t.v-.03)/.52);pilot.spans=level>0?[[0,level]]:[];pilot.v=level;pilot.full=level>=.999;pilot.out=pilot.full;pilot.moving=false;
 s.result=t.v>.8?'記憶 1':'記憶 0';s.status=m.writing?'記憶槽を満たす':m.erasing?'記憶の水を排水する':m.reading&&readout.out?'読み出しの水が通っても記憶槽は減らない':'水は槽に残ります'};
 s.control('書込',write,{pressed:()=>m.writing}).control('読出',read,{pressed:()=>m.reading}).control('消去',erase,{pressed:()=>m.erasing});s.model={m,t,readout};return s
}
// Manual two-position slide with the aperture cut into the plate; a lever
// moves the solid plate itself. The only open position is "match".
function manualGate(s,x,y,key,label,get,set,match=1,scale=1){
 const id='gate'+s.id++,slot=id+'s',water=id+'w',lit=id+'l';
 const slotY=match===1?-17:0;
 const art=rect(-24,-43,48,87,'#192c2e',brass,1.5,4)+path('M-28 0H28',voidPipe,13)+path('M-28 0H28',lake,9,{id:water,opacity:0})+
 S('g',{id:slot},S('path',{d:'M-13 -28H13V23H-13Z M-13 '+(slotY-5)+'H13V'+(slotY+5)+'H-13Z',fill:iron,stroke:inkBlack,'stroke-width':1.1,'fill-rule':'evenodd'})+path('M0 -28V-45',brass,5)+rect(-13,-50,26,10,rust,inkBlack,1,3))+
 path('M-24 -43H24 M-24 44H24',brass,2)+T(0,66,label,16);
 const st={pos:get(),open:()=>Math.abs(st.pos-match)<.13,wet:()=>false};
 s.act(key,set);s.hit(x,y,75*scale,115*scale,key,label||key,S('g',{transform:'scale('+scale+')'},art));s.motions??=[];s.motions.push(dt=>st.pos=move(st.pos,get(),dt*4.8));
 s.parts.push(()=>{attr($(slot),'transform','translate(0 '+(17*st.pos)+')');attr($(water),'opacity',st.open()&&st.wet()?1:0)});
 return st;
}
function withMotions(s,fn){s.logic=dt=>{for(const f of s.motions||[])f(dt);fn?.(dt)}}
function fallInto(s,x,y,h,w,on){s.falls.push({p:{out:on},x,y,h,w})}
function glyph(){
 const s=new Scene(760,570),m={mode:Array(7).fill(0)},tanks=[],feeds=[],drains=[];
 const segs=[[308,99,144,25],[462,137,25,109],[462,292,25,109],[308,414,144,25],[273,292,25,109],[273,137,25,109],[308,256,144,25]];
 s.text(380,46,'給水',17);
 s.add(rect(357,57,46,23,lake,brass,1,3));
 // Feed header remains wet but branch taps are individually operated.
 const l=tube(s,[[380,80],[124,80],[124,461]],()=>true,{initial:true,blocked:()=>true,w:12});
 const r=tube(s,[[380,80],[632,80],[632,461]],()=>true,{initial:true,blocked:()=>true,w:12});
 const toggle=i=>{m.mode[i]=m.mode[i]===1||tanks[i].v>.05?2:1};
 segs.forEach(([x,y,w,h],i)=>{
  const t=s.tank(x,y,w,h,0,'',{rate:.9});tanks.push(t);
  const right=i===1||i===2,from=right?632:124,gy=y+h/2,gx=right?555:204,dest=right?x+w:x;
  // Short inline cock. It operates the branch, not the displayed symbol.
  const g=manualGate(s,gx,gy,'glyph'+i,'',()=>bit(m.mode[i]===1),()=>toggle(i),1,.53);
  const p=tube(s,[[from,gy],[gx+(right?15:-15),gy]],()=>true,{initial:true,blocked:()=>!g.open(),w:8});
  const q=tube(s,[[gx+(right?-15:15),gy],[dest,gy]],()=>p.out&&g.open()&&m.mode[i]===1,{w:8});g.wet=()=>p.v>.99;
  feeds.push(q);
  const ox=x+w/2,oy=y+h;const drain=tube(s,[[ox,oy],[ox,oy+8]],()=>m.mode[i]===2&&t.v>.001,{w:5});drains.push(drain);
  fallInto(s,ox,oy+8,11,4,()=>drain.out);
  s.add(catchArt(ox,oy+19,19));
  t.fill=()=>q.out&&m.mode[i]===1;t.drain=()=>drain.out&&m.mode[i]===2;
  s.act('seg'+i,()=>toggle(i));s.hit(x+w/2,y+h/2,w+12,h+10,'seg'+i,'水の画 '+(i+1), '');
 });
 withMotions(s,()=>{for(let i=0;i<7;i++){if(m.mode[i]===1&&tanks[i].v>.999)m.mode[i]=0;if(m.mode[i]===2&&tanks[i].v<.001)m.mode[i]=0}});
 s.post=()=>{s.result=tanks.filter(t=>t.v>.95).length+' / 7';s.status=m.mode.includes(1)?'水が文字の一画を満たしています':m.mode.includes(2)?'一画を排水しています':'触れて書き、もう一度触れて消す'};
 s.control('全消去',()=>m.mode.fill(2));s.model={m,tanks,toggle};return s
}
function records(){
 const s=new Scene(900,610),m={row:0,col:0,fill:false,erase:[false,false,false,false]},cells=[],feed=[],colGates=[],rowGates=[];
 s.text(103,46,'給水',18);s.add(rect(81,58,44,25,lake,brass,1.5,3));
 const header=tube(s,[[103,83],[103,147]],()=>m.fill,{w:13});const header2=tube(s,[[103,147],[103,381]],()=>header.out,{w:13,blocked:()=>m.row!==1});
 const rowY=[147,381],colX=[420,680];
 rowY.forEach((y,r)=>{
  const g=manualGate(s,186,y,'row'+r,'行 '+(r+1),()=>bit(m.row===r),()=>{if(!m.fill)m.row=r},1,.75);rowGates.push(g);
  const a=tube(s,[[103,y],[165,y]],()=>r===0?header.out:header2.out,{w:11,blocked:()=>!g.open()});g.wet=()=>a.v>.99;
  const b=tube(s,[[207,y],[283,y]],()=>a.out&&g.open(),{w:11});
  colX.forEach((x,c)=>{
   const idx=r*2+c,yy=y+(c===0?-50:73);
   const g2=manualGate(s,x-94,yy,'col'+idx,'',()=>bit(m.col===c),()=>{if(!m.fill)m.col=c},1,.68);colGates.push(g2);
   const p=tube(s,[[283,y],[283,yy],[x-113,yy]],()=>b.out,{w:10,blocked:()=>!g2.open()});g2.wet=()=>p.v>.99;
   const q=tube(s,[[x-75,yy],[x,yy],[x,yy+19]],()=>p.out&&g2.open(),{w:10});feed[idx]=q;
   const t=s.tank(x-39,yy+28,78,62,0,'',{rate:.88});cells[idx]=t;fallInto(s,x,yy+19,9,7,()=>q.out&&m.fill&&t.v<.999);
   const d=tube(s,[[x,yy+90],[x,yy+100]],()=>m.erase[idx]&&t.v>.001,{w:7});s.fall(x,yy+100,15,5,()=>d.out);
   t.fill=()=>q.out&&m.fill&&!m.erase[idx];t.drain=()=>d.out&&m.erase[idx];
   s.act('erase'+idx,()=>{if(!m.fill)m.erase[idx]=!m.erase[idx]});
   s.hit(x,yy+59,82,67,'erase'+idx,'槽 '+(r+1)+'-'+(c+1)+' の排水','');
  });
 });
 // Thin mechanical link visibly connects each pair of column slide handles.
 colX.forEach((x,c)=>{const id='rod'+c,y0=rowY[0]+(c===0?-50:73)-49*.68,y1=rowY[1]+(c===0?-50:73)-49*.68,xx=x-94;
 s.add(S('g',{id},path('M'+xx+' '+y0+'h-21V'+y1+'h21',inkBlack,5)+path('M'+xx+' '+y0+'h-21V'+y1+'h21',brass,2.4)+circ(xx,y0,3,brass)+circ(xx,y1,3,brass)));
 s.parts.push(()=>attr($(id),'transform','translate(0 '+(17*.68*colGates[c].pos)+')'));
 s.text(x-60,62,'列 '+(c+1),18);});
 withMotions(s,()=>{if(m.fill&&cells[m.row*2+m.col].v>.998){cells[m.row*2+m.col].v=1;m.fill=false;}cells.forEach((t,i)=>{if(m.erase[i]&&t.v<.001)m.erase[i]=false})});
 const sel=(k,i)=>{if(!m.fill)m[k]=i};
 s.control('行1',()=>sel('row',0),{pressed:()=>m.row===0,disabled:()=>m.fill}).control('行2',()=>sel('row',1),{pressed:()=>m.row===1,disabled:()=>m.fill}).control('列1',()=>sel('col',0),{pressed:()=>m.col===0,disabled:()=>m.fill}).control('列2',()=>sel('col',1),{pressed:()=>m.col===1,disabled:()=>m.fill}).control('給水',()=>{if(!m.erase.some(Boolean)&&cells[m.row*2+m.col].v<.999)m.fill=!m.fill},{pressed:()=>m.fill}).control('全消去',()=>{if(!m.fill)m.erase.fill(true)},{disabled:()=>m.fill});
 s.post=()=>{s.result='行 '+(m.row+1)+'／列 '+(m.col+1);s.status=m.fill?'二つの弁が開いた槽へ給水中':m.erase.some(Boolean)?'排水中':'槽に触れると、その記録だけ消去'};
 s.model={m,cells};return s
}
function lock(){
 const s=new Scene(850,355),m={v:[0,0,0,0]},pattern=[1,0,1,1];
 s.add(rect(29,141,54,80,'#223b3d',brass,1.4,4)+rect(34,146,44,70,lake));s.text(57,125,'給水',17);
 let prev=null;const gates=[],xs=[180,330,480,630];
 xs.forEach((x,i)=>{const g=manualGate(s,x,181,'k'+i,String(i+1),()=>m.v[i],()=>{m.v[i]^=1},pattern[i],1.25);gates.push(g);
 const last=prev,src=last?()=>last.out&&gates[i-1].open():()=>true,p=tube(s,[[i===0?83:xs[i-1]+35,181],[x-35,181]],src,{w:14,blocked:()=>!g.open(),initial:i===0});g.wet=()=>p.v>.99;prev=p});
 const p=prev,last=tube(s,[[665,181],[795,181],[795,259]],()=>p.out&&gates[3].open(),{w:14});s.fall(795,259,44,11,()=>last.out);
 withMotions(s);s.post=()=>{s.result=last.out?'開通':'閉鎖';s.status=last.out?'全部の穴が揃いました':'途中の弁の穴と水の先端を見てください'};
 s.control('初期化',()=>m.v.fill(0));s.model={m,last};return s
}
function shift(){
 const s=new Scene(920,460),m={input:1,phase:-1,time:0,amount:0,sent:0,arrived:0},tanks=[],runs=[];
 for(let i=0;i<4;i++){const x=145+i*188,y=69+i*80;tanks.push(s.tank(x,y,97,64,[1,0,1,0][i],'',{rate:1}));s.text(x-15,y+32,String(i+1),19);}
 const ins=tube(s,[[46,45],[193,45],[193,62]],()=>m.phase===4&&m.input===1,{w:12});fallInto(s,193,62,7,10,()=>ins.out);
 const feed=()=>{if(m.phase<0){m.phase=3;m.time=0;m.amount=tanks[3].v;m.sent=0;m.arrived=0}};
 for(let i=0;i<4;i++){const t=tanks[i],x=t.x+t.w/2,y=t.y+t.h,active=()=>m.phase===i&&m.sent<m.amount-.0001,p=tube(s,i<3?[[x,y],[x,y+9],[tanks[i+1].x+tanks[i+1].w/2,y+9]]:[[x,y],[x,y+53]],active,{w:11,velocity:300});runs.push(p);if(i<3)fallInto(s,tanks[i+1].x+tanks[i+1].w/2,y+9,7,8,()=>p.out);
 if(i===3)s.fall(x,y+53,21,8,()=>p.out);
 // The mechanical tap is shown opening on each current transfer.
 const id='dr'+i;s.add(G(x,y+8,circ(0,0,12,'#314344',brass,1.3)+S('g',{id},path('M-9 0H9',lake,5)+path('M0 0L15 -15',brass,4)+circ(15,-15,5,rust))));
 s.parts.push(()=>attr($(id),'transform','rotate('+(active()?90:0)+')'));
 }
 withMotions(s,dt=>{if(m.phase<0)return;
 const i=m.phase;m.time+=dt;
 if(i===4){if(m.input===0){m.phase=-1;return}if(ins.out){tanks[0].v=Math.min(1,tanks[0].v+dt*1.1);tanks[0].target=tanks[0].v;if(tanks[0].v>.999)m.phase=-1}return}
 const t=tanks[i],p=runs[i],q=Math.min(t.v,dt*1.1);t.v-=q;t.target=t.v;m.sent+=q;
 if(p.out&&i<3){let a=Math.min(m.sent-m.arrived,dt*1.1);tanks[i+1].v+=a;tanks[i+1].target=tanks[i+1].v;m.arrived+=a}
 // Account for the small amount remaining in the tube before closing.
 if(m.sent>=m.amount-.001&&(!p.spans.length||m.time>3)){if(i<3){tanks[i+1].v=clamp(tanks[i+1].v+m.amount-m.arrived);tanks[i+1].target=tanks[i+1].v}m.phase=i===0?4:i-1;m.time=0;m.sent=m.arrived=0;m.amount=m.phase===4?1:tanks[m.phase].v}
 });
 s.control('入力 0',()=>{if(m.phase<0)m.input=0},{pressed:()=>m.input===0,disabled:()=>m.phase>=0}).control('入力 1',()=>{if(m.phase<0)m.input=1},{pressed:()=>m.input===1,disabled:()=>m.phase>=0}).control('一歩進める',feed,{disabled:()=>m.phase>=0});
 s.post=()=>{s.result=tanks.map(t=>bit(t.v>.5)).join('　');s.status=m.phase<0?'水そのものが一つ右の槽へ移る':m.phase===4?'新しい入力を左端に書いています':(m.phase+1)+' 番目の槽から先に排水しています'};
 s.model={m,tanks,feed};return s
}
function counter(clockMode=false){
 const s=new Scene(940,550),m={pulse:0,run:clockMode,count:0,siphon:false},stages=[],n=clockMode?2:3;
 const xs=clockMode?[400,716]:[180,465,750],ys=clockMode?[352,467]:[175,305,435];
 const inlet=clockMode?null:tube(s,[[48,41],[180,41],[180,98]],()=>m.pulse>0,{w:12});
 let clockIn,syphon,t;if(!clockMode){s.add(rect(17,28,32,26,lake,brass,1,3));s.text(50,20,'給水',14)}
 if(clockMode){
  s.add(rect(58,20,63,22,lake,brass,1,4));s.text(89,16,'給水',17);
  clockIn=tube(s,[[89,42],[89,62]],()=>m.run,{w:10});fallInto(s,89,62,8,8,()=>clockIn.out);
  t=s.tank(37,70,109,143,0,'',{rate:1});
  syphon=tube(s,[[146,207],[161,207],[161,83],[205,83],[205,260]],()=>m.siphon,{w:11,velocity:950});
  const flow=tube(s,[[205,260],[205,275],[400,275]],()=>syphon.out,{w:11});
  s.text(224,65,'サイフォン',18);s.add(path('M146 83H160',brass,1.5));
  m.clockFlow=flow;
 }
 const pour=(i)=>stages[i]?.phase==='spill'&&stages[i].side===1;
 const waste=(i)=>stages[i]?.phase==='spill'&&stages[i].side===0;
 for(let i=0;i<n;i++){
  const x=xs[i],y=ys[i],id='rock'+i,water=[id+'a',id+'b'],ch=id+'c',beamR=67,cupW=54,cupH=37,theta=16;
  const a={x,y,angle:theta,side:0,high:0,phase:'idle',value:0,via:null,seen:false,bit:0,time:0};stages.push(a);
  const cups=[-beamR,beamR].map((cx,j)=>rect(cx-cupW/2,-57,cupW,cupH,'#263c3c',brass,1.5,3)+rect(cx-cupW/2+3,-23,cupW-6,0,lake,'none',0,0,{id:water[j]})+path('M'+(cx-cupW/2-3)+' -57H'+(cx+cupW/2+3),brass,2.5)+path('M'+cx+' -20V-11',wall,8)+path('M'+(cx-6)+' -11h12',brass,2)).join('');
  s.add(G(x,y,path('M-93 25l12 -8 12 8 M69 25l12 -8 12 8',brass,2,{fill:'#334140'})+path('M-23 24L0 -2L23 24Z',brass,2,{fill:'#334140'})+path('M-31 26H31',brass,3)+S('g',{id},path('M-82 -8H82',inkBlack,13)+path('M-82 -8H82',brass,7)+cups+circ(0,-8,7,iron,inkBlack,1))+circ(0,0,8,brass,inkBlack,1.5)));
  // Upper diverter is linked to the rocker by the visible central rod.
  const fy=y-77;
  s.add(G(x,fy,circ(0,0,10,'#203638',brass,1.5)+S('g',{id:ch},path('M0 0L-58 11',wall,12)+path('M0 0L-58 11',voidPipe,8)+path('M0 0L-58 11',lake,5,{id:ch+'w',opacity:0}))+path('M0 11V34',brass,2.2)));
  // The incoming water falls into whichever pan the diverter selects.
  fallInto(s,x-58,fy+11,13,5,()=>a.phase==='fill'&&a.side===0);
  fallInto(s,x+58,fy+11,13,5,()=>a.phase==='fill'&&a.side===1);
  const bx=x-68,rx=x+68,by=y+8;
  s.add(catchArt(bx,by+20,32));fallInto(s,bx,by,20,7,()=>waste(i));
  if(i+1<n){
    s.add(catchArt(rx,by+17,32));fallInto(s,rx,by,17,7,()=>pour(i));
    a.carry=tube(s,[[rx,by+24],[rx,ys[i+1]-92],[xs[i+1],ys[i+1]-92],[xs[i+1],ys[i+1]-77]],()=>pour(i),{w:10,velocity:310});
  }else{s.add(catchArt(rx,by+20,32));fallInto(s,rx,by,20,7,()=>pour(i));}
  s.text(x,y+55,'桁 '+(i+1),16,'#c6ad83');const lab=s.dynamicText(x,y+80,'0',24,paper);
  s.parts.push(()=>{attr($(id),'transform','rotate('+a.angle+')');attr($(ch),'transform','scale('+(a.high===0?1:-1)+' 1)');attr($(ch+'w'),'opacity',a.phase==='fill'?1:0);
   for(let j=0;j<2;j++){let h=cupH-7;h*=a.side===j?a.value:0;attr($(water[j]),'height',h);attr($(water[j]),'y',-23-h)}
   lab.set(a.bit);
  });
 }
 const busy=()=>stages.some(a=>a.phase!=='idle'||a.carry?.spans.length)||m.pulse>0||!!inlet?.spans.length;
 const send=()=>{if(!busy())m.pulse=1.35};
 const reset=()=>{if(busy())return;for(const a of stages){a.bit=0;a.angle=16;a.high=0;a.side=0;a.phase='idle';a.value=0;a.seen=false}m.count=0};
 s.logic=dt=>{
  m.pulse=Math.max(0,m.pulse-dt);
  if(clockMode){
   if(!m.siphon){if(clockIn.out)t.v=clamp(t.v+dt*.24);if(t.v>.91)m.siphon=true;}
   else if(syphon.out){t.v=Math.max(.045,t.v-dt*.57+(clockIn.out?dt*.08:0));if(t.v<.05)m.siphon=false}
   t.target=t.v;
  }
  for(let i=0;i<n;i++){
   const a=stages[i],source=i===0?(clockMode?m.clockFlow.out:inlet.out):stages[i-1].carry.out;
   if(!source)a.seen=false;
   if(source&&!a.seen&&a.phase==='idle'){a.seen=true;a.side=a.high;a.phase='fill';a.value=0;a.time=0}
   if(a.phase==='fill'){a.value=Math.min(1,a.value+dt*1.33);if(a.value>=1){a.phase='tip';a.time=0}}
   else if(a.phase==='tip'){a.angle=move(a.angle,a.side===0?-16:16,dt*85);if(a.angle===(a.side===0?-16:16)){a.high=1-a.side;a.bit=a.high;a.phase='spill';a.time=0;if(i===0)m.count++}}
   else if(a.phase==='spill'){a.value=Math.max(0,a.value-dt*1.2);if(a.value<.001){a.phase='idle';a.value=0}}
  }
 };
 s.control(clockMode?'給水を止める／再開':'水を一杯送る',clockMode?()=>m.run=!m.run:send,{pressed:()=>clockMode?m.run:m.pulse>0,disabled:()=>!clockMode&&busy()});
 if(!clockMode)s.control('初期化',reset,{disabled:busy});
 s.post=()=>{if(clockMode&&!m.siphon){const f=clamp((15+125*t.v)/Math.max(140,syphon.len),0,.46);syphon.spans=f>.01?[[0,f]]:[];syphon.v=f;syphon.full=syphon.out=false;syphon.moving=false;}s.result=clockMode?'排水 '+m.count+' 回':stages.slice().reverse().map(a=>a.bit).join('')+'　('+stages.reduce((v,a,i)=>v+a.bit*(1<<i),0)+')';s.status=clockMode?(m.siphon?'サイフォンが満ち、一気に排水する':'一定の水位までゆっくり貯まる'):busy()?'高い皿に水が溜まると重みで傾きが反転します':'同じ傾きが水なしでも残る'};
 s.model={m,stages,send,busy};return s;
}
// This exhibit keeps mechanisms with directly inspectable causal structure.
// The instruction interpreter and abstract sorting network are not displayed.
const cache=[];const builders=[hold,nandLatch,reservoir,glyph,records,()=>counter(false),()=>counter(true),shift,lock];
const nav=$('nav');for(let i=0;i<modes.length;i++){let b=document.createElement('button');b.textContent=modes[i][0];b.onclick=()=>mount(i);nav.append(b)}
function mount(i){cur=i;for(let j=0;j<modes.length;j++){nav.children[j].classList.toggle('active',j===i);nav.children[j].setAttribute('aria-selected',String(j===i))}
 $('title').textContent=modes[i][0];$('intro').textContent=modes[i][2];$('guide').innerHTML='<details><summary>機構と数学</summary><p>'+modes[i][3]+'</p><p>水圧と流れの伝播を理想化した原理模型です。実機の圧力・摩擦・流量を解くシミュレーターではありません。</p></details>';
 scene=cache[i]||(cache[i]=builders[i]());window.__scene=scene;scene.mount();scene.post?.(0);scene.paint(0);last=0;document.body.classList.remove('zoom-memory');$('zoom').setAttribute('aria-pressed','false');}
$('slow').onclick=()=>{slow=!slow;$('slow').setAttribute('aria-pressed',String(slow))};
$('zoom').onclick=()=>{const z=document.body.classList.toggle('zoom-memory');$('zoom').setAttribute('aria-pressed',String(z))};
document.addEventListener('visibilitychange',()=>{last=0});mount(0);raf=requestAnimationFrame(tick);
