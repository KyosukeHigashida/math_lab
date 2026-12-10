import { bend, cis, cumulative, density, forward, grid, inverse, mul, periodic, scale, tau } from './model.js';
import { arrow, clamp, dot, frameClock, interaction, label, line, mix, path, plane, point, smooth, tip } from './media/ink.js';

const periods=[12,24,48,96,192,Infinity];
const shapes=[['gaussian','ガウス'],['box','矩形'],['tent','三角形'],['modulated','変調ガウス']];
const spanX=8.5,spanF=4.75;
export async function mount(root) {
  const abort=new AbortController(),{signal}=abort,reduced=matchMedia('(prefers-reduced-motion: reduce)');
  root.style.setProperty('--f-height','496px');
  root.innerHTML=`<div class="f-controls">
    <label>函数 <select data-shape>${shapes.map(([id,name])=>`<option value="${id}">${name}</option>`).join('')}</select></label>
    <label>周長 <select data-period>${periods.map((n,i)=>`<option value="${i}">${n===Infinity?'∞':n}</option>`).join('')}</select></label>
    <button data-spectrum aria-pressed="false">密度</button>
    <button class="end" data-reset aria-label="初期状態へ戻す">↺</button>
  </div><div class="f-controls">
    <button data-direction="forward" aria-pressed="true">変換</button>
    <button data-direction="inverse" aria-pressed="false">逆変換</button>
    <button data-play aria-label="再生・停止">再生</button>
  </div>
  <svg class="f-canvas" tabindex="0" aria-label="位置と周波数の複素ベクトル。矢印キーでつまみを調整し、角括弧で対象を選びます。"><g></g></svg>
  <p class="f-readout" role="status"></p>`;
  const get=s=>root.querySelector(s),svg=get('svg'),layer=get('svg g'),message=get('.f-readout'),handles=[];
  const clock=frameClock(draw,reduced);
  let width=820,index=0,fromPeriod=12,displayPeriod=12,gridFade=1,params,direction='forward',coeff=false,xi=1.05,x=0,stage=3,active='',calculation,gestureBefore;
  const period=()=>periods[index],nearest=(xi,L)=>L===Infinity?xi:Math.round(xi*L/tau)*tau/L;
  function prepare(){
    const L=period();
    calculation=direction==='forward'?forward(nearest(xi,L),L,params):inverse(x,L,params);
    calculation.points=cumulative(calculation.terms);
  }
  const complex=z=>`(${z[0].toFixed(3)}, ${z[1].toFixed(3)})`;
  function mark(){
    prepare();
    root.dataset.period=String(period());root.dataset.width=String(params.width);root.dataset.kind=params.kind;
    root.dataset.density=String(!coeff||period()===Infinity);root.dataset.direction=direction;
    root.dataset.spacing=String(tau/period());root.dataset.step=String(stage);
    const L=period(), dx=calculation.dx??calculation.step;
    const sample=direction==='forward'?`ξ = ${nearest(xi,L).toFixed(2)}`:`x = ${x.toFixed(2)}`;
    message.textContent=`${L===Infinity?'連続式の描画':`周長 ${L} · Δξ = ${(tau/L).toFixed(3)}`} · ${sample} · ${direction==='forward'?'最大 Δx':'刻み'} ${dx.toFixed(3)} · 窓 ±${calculation.cutoff.toFixed(1)} · 終点 ${complex(calculation.points.at(-1))}`;
    get('[data-spectrum]').textContent=coeff&&L!==Infinity?'級数係数':'密度';
    get('[data-spectrum]').setAttribute('aria-pressed',String(coeff&&L!==Infinity));
    get('[data-spectrum]').disabled=L===Infinity;
    for(const b of root.querySelectorAll('[data-direction]'))b.setAttribute('aria-pressed',String(b.dataset.direction===direction));
  }
  function stop(){clock.cancel();stage=3;displayPeriod=fromPeriod=period();gridFade=1;}
  function reset(){
    index=0;stop();gestureBefore=null;params={kind:'gaussian',width:1.08,modulation:0,center:0};xi=tau/12*2;x=0;coeff=false;direction='forward';
    get('[data-period]').value=index;get('[data-shape]').value=params.kind;
    mark();draw();
  }
  function setPeriod(target){
    if(target===index)return;
    const a=displayPeriod;fromPeriod=period();index=target;get('[data-period]').value=index;
    gridFade=0;stage=3;mark();
    clock.start(1060,t=>{
      displayPeriod=1/mix(1/a,1/period(),smooth(t));
      gridFade=smooth(t);
    });
  }
  root.addEventListener('click',e=>{
    const b=e.target.closest('button');
    if(!b)return;
    if(b.hasAttribute('data-reset'))reset();
    if(b.hasAttribute('data-spectrum')){stop();coeff=!coeff;mark();draw();}
    if(b.dataset.direction){stop();direction=b.dataset.direction;mark();draw();}
    if(b.hasAttribute('data-play')){
      if(stage<3&&clock.toggle())return;
      stop();
      clock.start(3200,t=>{stage=t*3;},mark);
    }
  },{signal});
  root.addEventListener('change',e=>{
    if(e.target.hasAttribute('data-period'))setPeriod(+e.target.value);
    if(e.target.hasAttribute('data-shape')){
      stop();params.kind=e.target.value;params.modulation=params.kind==='modulated'?1.65:0;mark();draw();
    }
  },{signal});
  function handle(id,p,kind='shift'){
    handles.push({id,p,edit:true});
    return dot(p,id===active?6:4.5,`handle ${kind}`)+dot(p,14,'grab',`data-handle="${id}"`);
  }
  function draw(){
    if(!params)return;
    handles.length=0;
    const m=width<460?16:33, s=(width-2*m)/(2*spanX), fs=(width-2*m)/(2*spanF);
    const L=period(), c=displayPeriod, positionY=57, spectrumY=278;
    const px=x=>{
      const [u,v]=bend(x,c);
      return point(width*.5+u*s*.87,positionY+v*s*.87);
    };
    const freq=xi=>point(width*.5+xi*fs,spectrumY);
    const limit=Math.min(spanX,c/2);
    const spatialPeriod=gridFade<.999?fromPeriod:L;
    const xs=Array.from({length:129},(_,j)=>(2*j/128-1)*limit);
    let ink=label(point(m,22),L===Infinity?'直線上の函数':'周期化した函数','caption')+path(xs.map(px),'axis accent');
    const fieldStep=.42, fieldScale=width<460?26:37, count=Math.floor(limit/fieldStep);
    const spatial=[];
    for(let j=-count;j<=count;j++){
      const x=j*fieldStep,p=px(x),z=periodic(x,spatialPeriod,params);
      spatial.push(tip(p,z,fieldScale));
      if(gestureBefore)ink+=arrow(p,periodic(x,spatialPeriod,gestureBefore),fieldScale,'ghost');
      ink+=dot(p,1.1,'origin')+arrow(p,z,fieldScale,'ink',`data-position="${j}" data-re="${z[0]}" data-im="${z[1]}"`);
    }
    if(params.kind!=='box')ink+=path(spatial,'rule');
    const center=px(params.center), edge=px(params.center+params.width);
    const parameterY=200;
    const linear=x=>width*.5+x*s;
    ink+=line(point(m,parameterY),point(width-m,parameterY),'rule');
    ink+=line(center,point(linear(params.center),parameterY),'trace')+line(edge,point(linear(params.center+params.width),parameterY-21),'trace');
    ink+=handle('center',point(linear(params.center),parameterY),'ink');
    ink+=handle('width',point(linear(params.center+params.width),parameterY-21),'gold');
    const osc=point(width-m-23,152);
    const angle=params.modulation*.85;
    ink+=plane(osc,18)+dot(osc,15,'axis')+arrow(osc,cis(angle),15,'scale')+handle('modulation',tip(osc,cis(angle),15),'scale');
    ink+=label(point(osc.x,179),'変調','micro','middle');
    ink+=label(point(m,188),'位置・幅','micro');
    const rail=point(m+24,151);
    ink+=line(point(rail.x-14,rail.y),point(rail.x+30,rail.y),'rule')+
      handle('period',point(rail.x+6*index,rail.y),'shift')+label(point(rail.x+7,178),'周長','micro','middle');
    ink+=label(point(m,234),coeff&&Number.isFinite(L)?'級数係数 cₖ':'スペクトル密度','caption');
    ink+=line(freq(-spanF),freq(spanF),'rule');
    for(let j=-4;j<=4;j+=2) {
      const p=freq(j);
      ink+=line(point(p.x,p.y-3),point(p.x,p.y+3),'axis')+label(point(p.x,p.y+25),j,'micro','middle');
    }
    const ratiosFrom=grid(fromPeriod,spanF),ratiosTo=grid(L,spanF);
    function spectrum(points,spacing,opacity,period){
      if(opacity<.01)return '';
      const sCoeff=coeff&&Number.isFinite(period)?period:1;
      const amplitude=coeff&&Number.isFinite(period)?100:11;
      const stride=Math.max(1,Math.ceil(5/Math.max(1,spacing*fs)));
      let field='';
      const track=[];
      for(const [j,frequency] of points.entries()){
        const p=freq(frequency),z=scale(density(frequency,params),1/sCoeff);
        track.push(tip(p,z,amplitude));
        if(j%stride===0){
          if(gestureBefore)field+=arrow(p,scale(density(frequency,gestureBefore),1/sCoeff),amplitude,'ghost');
          field+=arrow(p,z,amplitude,'shift',`data-frequency="${frequency}" opacity="${opacity}"`);
        }
      }
      return field+(spacing*fs<6?path(track,'axis accent'):'');
    }
    ink+=spectrum(ratiosFrom.points,ratiosFrom.step,1-gridFade,fromPeriod);
    ink+=spectrum(ratiosTo.points,ratiosTo.step,gridFade,L);
    const target=direction==='forward'?freq(nearest(xi,L)):point(linear(x),200);
    ink+=handle(direction==='forward'?'frequency':'position',target,'scale');
    ink+=line(point(m,321),point(width-m,321),'rule');
    ink+=label(point(m,344),direction==='forward'?'旋回して足した変換の道':'重み付きの逆変換','caption');
    const chain=calculation.points;
    const extrema=chain.reduce((a,z)=>[Math.min(a[0],z[0]),Math.max(a[1],z[0]),Math.min(a[2],z[1]),Math.max(a[3],z[1])],[0,0,0,0]);
    const q=Math.min(66,(width-2*m-30)/(extrema[1]-extrema[0]+.5),78/(extrema[3]-extrema[2]+.4));
    const origin=point(width*.5-q*(extrema[1]+extrema[0])/2,423+q*(extrema[2]+extrema[3])/2);
    ink+=plane(origin,15);
    const completed=stage>=2;
    const rotation=smooth(clamp(stage,0,1));
    const weight=smooth(clamp((stage-1)/.46,0,1)),travel=smooth(clamp((stage-1.46)/.54,0,1));
    const accumulation=smooth(clamp(stage-2,0,1));
    if(completed){
      const drawn=Math.max(1,Math.floor((chain.length-1)*accumulation));
      ink+=path(chain.slice(0,drawn+1).map(z=>tip(origin,z,q)),'axis accent');
      const end=chain[drawn];
      ink+=arrow(origin,end,q,'scale','data-result')+dot(tip(origin,end,q),3,'handle scale');
    }else{
      const terms=calculation.terms, visible=direction==='forward'?limit:spanF;
      const indices=terms.flatMap((term,j)=>Math.abs(term.x)<=visible?[j]:[]);
      const stride=Math.max(1,Math.ceil(indices.length/35));
      for(let i=0;i<indices.length;i+=stride){
        const j=indices[i],term=terms[j];
        const p=direction==='forward'?px(term.x):freq(term.x);
        const angle=(direction==='forward'?-nearest(xi,L)*term.x:x*term.x)*rotation;
        const z=mul(term.z,cis(angle));
        const endpoint=tip(origin,chain[j],q);
        const base=point(mix(p.x,endpoint.x,travel),mix(p.y,endpoint.y,travel));
        ink+=arrow(p,term.z,14,'ghost');
        ink+=arrow(base,z,mix(14,q*term.weight,weight),'gold');
      }
    }
    ink+=label(point(m,483),direction==='forward'?'重み Δx':'重み Δξ/(2π)','micro');
    layer.innerHTML=ink;
  }
  interaction(svg,signal,handles,(handle,p)=>{
    const m=width<460?16:33,s=(width-2*m)/(2*spanX),fs=(width-2*m)/(2*spanF);
    const value=(p.x-width*.5)/s;
    if(handle.id==='center')params.center=clamp(value,-3.4,3.4);
    if(handle.id==='width')params.width=clamp(value-params.center,.42,2.25);
    if(handle.id==='period'){setPeriod(clamp(Math.round((p.x-(m+24))/6),0,periods.length-1));return;}
    if(handle.id==='modulation')params.modulation=clamp(Math.atan2(152-p.y,p.x-(width-m-23))/.85,-3.6,3.6);
    if(handle.id==='frequency')xi=clamp((p.x-width*.5)/fs,-4.2,4.2);
    if(handle.id==='position')x=clamp(value,-spanX,spanX);
    prepare();draw();
  },handle=>{active=handle.id;gestureBefore=null;mark();draw();},handle=>{
    active=handle.id;
    if(handle.id!=='period')stop();
    if(['center','width','modulation'].includes(handle.id))gestureBefore={...params};
  });
  const resize=new ResizeObserver(()=>{
    width=svg.clientWidth;svg.setAttribute('viewBox',`0 0 ${width} ${svg.clientHeight}`);draw();
  });
  resize.observe(svg);reset();root.dataset.ready='true';
  return {destroy(){abort.abort();clock.cancel();resize.disconnect();root.replaceChildren();}};
}
