import { arc, cis, difference, harmonic, integralPath, sample, scale, sub, tau, mul, value, weightedPath } from './model.js';
import { arrow, clamp, dot, frameClock, interaction, label, line, mix, path, plane, point, smooth, tip } from './media/ink.js';

const densities=[8,16,32,64,128,256,Infinity];
const modes=[['density','標本を足す'],['seam','縫い目'],['integral','係数の道'],['shift','微小な移動']];
const freq=Array.from({length:13},(_,j)=>j-6);
export async function mount(root) {
  const abort=new AbortController(),{signal}=abort,reduced=matchMedia('(prefers-reduced-motion: reduce)');
  root.style.setProperty('--f-height','466px');
  root.innerHTML=`<div class="f-controls">
    ${modes.map(([id,name])=>`<button type="button" data-mode="${id}" aria-pressed="${id==='density'}">${name}</button>`).join('')}
    <button type="button" class="end" data-reset aria-label="初期状態へ戻す">↺</button>
  </div><div class="f-controls">
    <button data-fewer aria-label="標本を減らす">−</button><button data-more aria-label="標本を増やす">＋</button>
    <label>周波数 <select data-k>${freq.map(k=>`<option value="${k}">${k}</option>`).join('')}</select></label>
    <label data-parameter>部分和 <select data-cut><option value="0">0</option><option value="1">±1</option><option value="2">±2</option><option value="4">±4</option></select></label>
    <button data-angle data-parameter-shift hidden aria-pressed="false">移動角を選ぶ</button>
    <button data-bend aria-pressed="true">線分へ</button><button data-play aria-label="再生・停止">再生</button>
  </div>
  <svg class="f-canvas" tabindex="0" aria-label="複素ベクトルの場と累積積分の道。矢印キーでつまみを調整、角括弧で対象を選択。"><g></g></svg>
  <p class="f-readout" role="status"></p>`;
  const get=s=>root.querySelector(s),svg=get('svg'),layer=get('svg g'),status=get('.f-readout');
  const handles=[],clock=frameClock(draw,reduced);
  let width=780,mode='density',index=0,oldIndex=0,densityMix=1,k=2,partial=2,alpha=2.25,shape=1,closed=true,stage=3,active='',angle=.54,usesAngle=false;
  const n=()=>densities[index];
  const h=()=>Number.isFinite(n())?tau/n():0;
  function mark(){
    root.dataset.mode=mode;root.dataset.size=String(n());root.dataset.step=String(stage);
    const endpoint=Number.isFinite(n())?weightedPath(n(),k).points.at(-1):integralPath(tau,k);
    const nLabel=n()===Infinity?'連続式の描画':`${n()} 標本`;
    const seam=Math.hypot(...sub(cis(tau*alpha),[1,0]));
    status.textContent={
      density:`周期 2π  ·  ${nLabel}  ·  k = ${k}${n()>=128?'  ·  密な矢印は一部を表示':''}`,
      seam:`周期 2π  ·  周波数 ${alpha.toFixed(2)}  ·  ${seam<1e-10?'端の値が一致':'端の値が異なる'}`,
      integral:`${nLabel}  ·  終点 (${endpoint[0].toFixed(4)}, ${endpoint[1].toFixed(4)})`,
      shift:`移動角 ${(usesAngle?angle:h()).toFixed(3)}  ·  h = ${h().toFixed(4)}  ·  差分の極限は −ik`
    }[mode];
    for(const b of root.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',String(mode===b.dataset.mode));
    get('[data-bend]').textContent=closed?'線分へ':'円周へ';
    get('[data-bend]').setAttribute('aria-pressed',String(closed));
    get('[data-parameter]').hidden=mode!=='integral';
    get('[data-angle]').hidden=mode!=='shift';
    get('[data-angle]').setAttribute('aria-pressed',String(usesAngle));
  }
  function stop(){clock.cancel();densityMix=1;stage=3;}
  function reset(){stop();mode='density';index=0;oldIndex=0;k=2;partial=2;alpha=2.25;usesAngle=false;angle=.54;shape=1;closed=true;get('[data-k]').value=k;get('[data-cut]').value=partial;mark();draw();}
  function density(next){
    next=clamp(next,0,densities.length-1);
    if(index===next)return;
    oldIndex=index;index=next;stage=3;mark();
    clock.start(760,t=>{densityMix=smooth(t);});
  }
  function play(){
    if(mode==='density'){density((index+1)%densities.length);return;}
    if(mode==='seam'){closed=!closed;const from=shape;mark();clock.start(800,t=>{shape=mix(from,Number(closed),smooth(t));});return;}
    if(stage<3&&clock.toggle())return;
    densityMix=1;
    clock.start(2700,t=>{stage=t*3;},mark);
  }
  root.addEventListener('click',e=>{
    const b=e.target.closest('button');
    if(!b)return;
    if(b.hasAttribute('data-reset'))reset();
    if(b.dataset.mode){stop();mode=b.dataset.mode;mark();draw();}
    if(b.hasAttribute('data-bend')){
      const from=shape;closed=!closed;mark();clock.start(850,t=>{shape=mix(from,Number(closed),smooth(t));});
    }
    if(b.hasAttribute('data-more'))density(index+1);
    if(b.hasAttribute('data-fewer'))density(index-1);
    if(b.hasAttribute('data-play'))play();
    if(b.hasAttribute('data-angle')){usesAngle=!usesAngle;stop();mark();draw();}
  },{signal});
  root.addEventListener('change',e=>{
    if(e.target.hasAttribute('data-k')){k=+e.target.value;alpha=k;}
    if(e.target.hasAttribute('data-cut'))partial=+e.target.value;
    stop();mark();draw();
  },{signal});
  const tIn=(t,from,to)=>smooth(clamp((t-from)/(to-from),0,1));
  function markHandle(id,p,z=null,s=1){
    handles.push({id,p,s,edit:true});
    return dot(p,id===active?6:4.5,'handle shift')+dot(p,14,'grab',`data-handle="${id}"`);
  }
  function draw(){
    handles.length=0;
    const m=width<460?17:31,length=Math.min(width-2*m-24,650);
    const geom=t=>{
      const [x,y]=arc(t-.5,tau*shape,length);
      return point(width*.50+x,53+y);
    };
    const topBound=geom(0);
    let ink=path(Array.from({length:161},(_,j)=>geom(j/160)),'axis accent');
    ink+=label(point(m,21),mode==='integral'?'周期函数と部分和':mode==='seam'?'端を同じ位置へ':'固定した周期 2π','caption');
    const displayN=Number.isFinite(n())?n():256, previous=Number.isFinite(densities[oldIndex])?densities[oldIndex]:256;
    const count=Math.max(displayN,previous), useOld=count!==displayN;
    const fieldScale=mode==='integral'?23:24, dense=count>=96;
    const samples=mode==='seam'?Array.from({length:65},(_,j)=>({theta:j*tau/64,z:cis(alpha*j*tau/64)})):sample(count,k);
    const tipsTexture=[];
    samples.forEach(({theta,z},j)=>{
      const fraction=theta/tau,p=geom(fraction);
      const hidden=mode!=='seam'&&dense&&j%Math.max(1,count/32)!==0;
      const existing=mode==='seam'||j%(count/Math.min(displayN,previous))===0;
      const opacity=existing?1:(useOld?1-densityMix:densityMix);
      const zv=mode==='integral'?value(theta):z;
      tipsTexture.push(tip(p,zv,fieldScale));
      if(hidden||(!existing&&opacity<.005))return;
      if(mode==='seam'&&shape>.999999&&j===64&&Math.hypot(...sub(z,[1,0]))<1e-10)return;
      if(j%Math.max(1,count/16)===0||mode==='seam'&&j===64)ink+=dot(p,1.5,'origin');
      let q=p;
      if(mode==='shift'){
        const amount=tIn(stage,0,1)*(usesAngle?angle:h());
        q=geom(((fraction+amount/tau)%1+1)%1);
        ink+=arrow(p,zv,fieldScale,'ghost');
      }
      ink+=arrow(q,zv,fieldScale,mode==='seam'&&j===64?'scale':'ink',
        `data-sample="${fraction}" data-re="${zv[0]}" data-im="${zv[1]}" opacity="${opacity}"`);
      if(mode==='integral')ink+=arrow(p,value(theta,partial),fieldScale,'shift');
    });
    if(dense&&mode!=='seam')ink+=path([...tipsTexture,tip(geom(1),mode==='integral'?value(tau):harmonic(k,tau),fieldScale)],'axis');
    if(mode==='seam'&&shape>.999){
      const difference=sub(cis(tau*alpha),[1,0]);
      if(Math.hypot(...difference)>1e-10)ink+=arrow(tip(topBound,[1,0],fieldScale),difference,fieldScale,'gold difference','data-seam-difference');
    }
    const seamRadius=38, row=349;
    ink+=line(point(m,280),point(width-m,280),'rule');
    if(mode==='density'){
      const a=point(m+14,355),b=point(width-m-14,355);
      const rail=i=>point(mix(a.x,b.x,i/(densities.length-1)),355);
      ink+=label(point(m,307),'同じ円周の上に点を増やす','caption')+line(a,b,'axis');
      densities.forEach((value,i)=>{const p=rail(i);ink+=dot(p,2,'origin')+label(point(p.x,383),value===Infinity?'∞':value,'micro','middle');});
      ink+=markHandle('density',rail(index));
    }
    if(mode==='seam'){
      const p=point(width*.26,row),q=point(width*.74,row),end=cis(tau*alpha);
      ink+=plane(p,seamRadius)+plane(q,seamRadius)+dot(p,31,'axis');
      ink+=label(point(p.x,308),'周波数を動かす','caption','middle')+label(point(q.x,308),'同じ場所の端の値','caption','middle');
      const dx=clamp(alpha,-6,6)*5;
      ink+=line(point(p.x-30,row),point(p.x+30,row),'axis accent')+markHandle('alpha',point(p.x+dx,row));
      ink+=arrow(q,[1,0],29,'ink')+arrow(q,end,29,'scale');
      const d=sub(end,[1,0]);
      if(Math.hypot(...d)>1e-10)ink+=arrow(tip(q,[1,0],29),d,29,'gold difference');
      else ink+=dot(tip(q,[1,0],29),4,'handle shift');
      ink+=label(point(q.x,419),Math.hypot(...d)<1e-10?'一致':'差を残す','micro','middle');
    }
    if(mode==='integral'){
      const analytic=Array.from({length:169},(_,j)=>integralPath(tau*j/168,k));
      const sampled=Number.isFinite(n())?weightedPath(n(),k):null;
      const p=point(width*.32,382), s=Math.min(width*.40,255);
      const map=z=>tip(p,z,s), full=sampled?.points??analytic;
      const weight=tIn(stage,1,1.46);
      const travel=tIn(stage,1.46,2);
      const rotation=tIn(stage,0,1);
      const gain=tIn(stage,2,3);
      const end=map(full.at(-1));
      ink+=label(point(m,303),'回転・重み・累積','caption');
      ink+=plane(p,24)+path(analytic.map(map),'trace');
      if(stage>=2){
        ink+=path(full.map(map),'axis accent')+arrow(p,full.at(-1),s,'scale','data-coefficient');
        ink+=dot(end,3,'handle scale');
      }else{
        const detail=Number.isFinite(n())?Math.min(n(),24):24;
        for(let j=0;j<detail;j++){
          const fraction=j/detail,theta=tau*fraction,base=geom(fraction);
          const raw=sampled?.contributions[Math.floor(fraction*n())]??null;
          const rotated=raw??mul(value(theta),harmonic(-k,theta));
          const z=stage<1?value(theta):rotated;
          const origin=map(full[Math.floor(fraction*(full.length-1))]);
          const source=point(mix(base.x,origin.x,travel),mix(base.y,origin.y,travel));
          const phase=-k*theta*rotation;
          const v=stage<1?[z[0]*Math.cos(phase)-z[1]*Math.sin(phase),z[0]*Math.sin(phase)+z[1]*Math.cos(phase)]:z;
          ink+=arrow(source,v,mix(fieldScale,s/(Number.isFinite(n())?n():detail),weight),'shift');
        }
      }
      if(stage>=2&&gain<1)ink+=dot(end,3+3*(1-gain),'handle scale');
      ink+=label(point(m,448),'破線は解析積分 · 実線は標本の折線','micro');
    }
    if(mode==='shift'){
      const p=point(width*.25,row+19),q=point(width*.73,row+19);
      const delta=h(),now=cis(-k*delta);
      const d=difference(k,delta);
      const s=Math.min(12,51/Math.max(1,Math.abs(k)));
      const factor=tIn(stage,2,3), t=tIn(stage,1,2);
      const shown=-k*(usesAngle?angle:delta)*tIn(stage,0,1);
      ink+=label(point(p.x,310),'移動の倍率','caption','middle')+label(point(q.x,310),'差を間隔で割る','caption','middle');
      ink+=plane(p,32)+plane(q,Math.max(33,s*Math.abs(k)))+dot(p,27,'axis');
      ink+=arrow(p,[1,0],27,'ghost')+arrow(p,cis(shown),27,'shift');
      if(usesAngle){
        const control=point(p.x,429);
        ink+=line(point(control.x-28,control.y),point(control.x+28,control.y),'axis');
        ink+=markHandle('angle',point(control.x+14*angle,control.y));
        ink+=label(point(p.x,454),'移動角','micro','middle');
      }
      if(t>0)ink+=arrow(tip(p,[1,0],27),sub(now,[1,0]),27,'gold difference','data-step-difference');
      if(factor>0)ink+=arrow(q,scale(d,factor),s,'scale','data-difference-limit');
      else if(t>0)ink+=arrow(q,sub(now,[1,0]),s,'gold');
      ink+=dot(tip(q,[0,-k],s),3.8,'handle shift');
      ink+=label(point(q.x,448),'輪は極限 −ik','micro','middle');
    }
    layer.innerHTML=ink;
  }
  interaction(svg,signal,handles,(handle,p)=>{
    if(handle.id==='angle'){angle=clamp((p.x-width*.25)/14,-2,2);draw();}
    if(handle.id==='alpha'){alpha=clamp((p.x-width*.26)/5,-6,6);draw();}
    if(handle.id==='density')density(Math.round((p.x-(width<460?31:45))/(width-2*(width<460?31:45))*(densities.length-1)));
  },handle=>{active=handle.id;mark();draw();},handle=>{active=handle.id;if(handle.id==='alpha')stop();});
  const resize=new ResizeObserver(()=>{
    width=svg.clientWidth;svg.setAttribute('viewBox',`0 0 ${width} ${svg.clientHeight}`);draw();
  });
  resize.observe(svg);reset();
  root.dataset.ready='true';
  return {destroy(){abort.abort();clock.cancel();resize.disconnect();root.replaceChildren();}};
}
