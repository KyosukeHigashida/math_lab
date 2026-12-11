import { bend, cis, cumulative, forward, frequencySamples, inverse, mul, periodic, scale, spectrumValue, tau } from './model.js';
import { arrow, clamp, dot, frameClock, interaction, label, line, mix, path, plane, point, smooth, tip } from './media/ink.js';

const periods=[12,24,48,96,192,Infinity];
const specimens=[['gaussian','ガウス'],['box','矩形'],['tent','三角形'],['modulated','変調ガウス']];
const spanF=4.75;
const ease=(t,a,b)=>smooth(clamp((t-a)/(b-a),0,1));
let unique=0;

export async function mount(root) {
  const abort=new AbortController(),{signal}=abort,reduced=matchMedia('(prefers-reduced-motion: reduce)');
  root.innerHTML=`<div class="f-controls f-modebar">
    <button data-scene="fields" aria-pressed="true">見渡す</button>
    <button data-scene="forward" aria-pressed="false">↓ 足す</button>
    <button data-scene="inverse" aria-pressed="false">↑ 戻す</button>
    <button class="end" data-reset aria-label="初期状態へ戻す">↺</button>
  </div>
  <svg class="f-canvas" tabindex="0" aria-label="位置と周波数の複素ベクトル。角括弧キーで対象を選択し、矢印キーで動かします。"><g></g></svg>
  <div class="f-controls f-modebar">
  <button data-expand aria-label="円周を広げる">広げる</button><button data-contract>狭める</button>
  <button data-play aria-label="経路の再生・停止">再生</button>
  <button data-spectrum aria-pressed="false" aria-label="密度と級数係数を切替">密度</button>
  </div>
  <div class="f-shelf" aria-label="函数の形を選ぶ"></div>
  <p class="f-readout" role="status"></p>
  <details class="f-secondary"><summary>設定と計測</summary><div class="f-controls">
    <label>周長 <select data-period>${periods.map((n,i)=>`<option value="${i}">${n===Infinity?'∞':n}</option>`).join('')}</select></label>
    <label>値の表示倍率 <select data-zoom><option value="1">1×</option><option value="2">2×</option><option value="4">4×</option></select></label>
  </div><p class="f-measure"></p></details>`;
  const get=s=>root.querySelector(s),svg=get('svg'),layer=get('svg g'),handles=[],clip='fourier-field-'+unique++;
  const clock=frameClock(draw,reduced);
  let width=850,height=620,index,displayPeriod,camera,params,scene,direction,coeff,xi,tracked,x,stage,zoom,active,calculation,gestureBefore,playing,scaling;
  const period=()=>periods[index];
  const nearest=(frequency,L)=>L===Infinity?frequency:Math.round(frequency*L/tau)*tau/L;
  function prepare(){
    const L=period();
    calculation=direction==='forward'?forward(nearest(xi,L),L,params):inverse(x,L,params);
    calculation.points=cumulative(calculation.terms);
  }
  function mark(){
    const L=period();
    root.dataset.period=L;root.dataset.width=params.width;root.dataset.kind=params.kind;
    root.dataset.density=String(!coeff||L===Infinity);root.dataset.direction=direction;root.dataset.scene=scene;
    root.dataset.spacing=String(tau/L);
    for(const b of root.querySelectorAll('[data-scene]'))b.setAttribute('aria-pressed',String(b.dataset.scene===scene));
    for(const b of root.querySelectorAll('[data-kind]'))b.setAttribute('aria-pressed',String(b.dataset.kind===params.kind));
    get('[data-spectrum]').textContent=coeff&&Number.isFinite(L)?'級数係数':'密度';
    get('[data-spectrum]').setAttribute('aria-pressed',String(coeff&&Number.isFinite(L)));
    get('[data-spectrum]').disabled=L===Infinity;
    get('[data-period]').value=index;
    get('[data-play]').style.visibility=scene==='fields'?'hidden':'visible';
    get('.f-readout').textContent=L===Infinity?'連続密度を有限の解像度で描いています。':'';
    const cutoff=calculation.cutoff,step=calculation.dx??calculation.step,z=calculation.points.at(-1);
    get('.f-measure').textContent=`周長 ${L} · Δξ ${(tau/L).toFixed(4)} · 窓 ±${cutoff.toFixed(1)} · 刻み ${step.toFixed(4)} · 終点 (${z[0].toFixed(3)}, ${z[1].toFixed(3)})`;
  }
  function settle(){prepare();mark();draw();}
  function stop(){clock.cancel();stage=3;playing=false;scaling=false;displayPeriod=period();camera=displayPeriod===12?0:1;}
  function cards(){
    get('.f-shelf').innerHTML=specimens.map(([id,name])=>{
      const parameter={kind:id,width:1.08,center:0,modulation:id==='modulated'?1.65:0};
      const field=Array.from({length:11},(_,j)=>arrow(point(5+j*6,20),periodic((j-5)*.42,Infinity,parameter),10,'ink')).join('');
      return `<button data-kind="${id}" aria-label="${name}"><svg viewBox="0 0 70 38" aria-hidden="true">${field}</svg></button>`;
    }).join('');
  }
  function reset(){
    index=0;stop();gestureBefore=null;params={kind:'gaussian',width:1.08,modulation:0,center:-.55};
    tracked=2;xi=tau/12*tracked;x=0;coeff=false;scene='fields';direction='forward';zoom=1;active='';
    get('[data-zoom]').value=1;cards();settle();
  }
  function setPeriod(target){
    target=clamp(target,0,periods.length-1);
    if(target===index)return;
    const source=displayPeriod, oldCamera=camera;
    index=target;playing=false;scaling=true;stage=3;
    const goal=period(), start=source===Infinity?384:source, end=goal===Infinity?384:goal;
    if(Number.isFinite(goal))xi=tau*tracked/goal;
    else if(Number.isFinite(source))xi=tau*tracked/source;
    prepare();mark();
    clock.start(1380,t=>{
      if(goal===12){displayPeriod=1/mix(1/start,1/end,ease(t,0,.74));camera=mix(oldCamera,0,ease(t,.77,1));}
      else {camera=mix(oldCamera,1,ease(t,0,.28));displayPeriod=1/mix(1/start,1/end,ease(t,.30,1));}
      if(t===1){displayPeriod=goal;scaling=false;}
    },settle);
  }
  root.addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b)return;
    if(b.hasAttribute('data-reset'))reset();
    if(b.hasAttribute('data-expand'))setPeriod(index+1);
    if(b.hasAttribute('data-contract'))setPeriod(index-1);
    if(b.hasAttribute('data-spectrum')){coeff=!coeff;mark();draw();}
    if(b.dataset.kind){stop();params.kind=b.dataset.kind;params.modulation=params.kind==='modulated'?1.65:0;settle();}
    if(b.dataset.scene){stop();scene=b.dataset.scene;if(scene!=='fields')direction=scene;settle();}
    if(b.hasAttribute('data-play')){
      if(playing&&clock.toggle())return;
      stop();scene=direction;playing=true;mark();
      clock.start(3560,t=>{stage=3*t;},()=>{playing=false;settle();});
    }
  },{signal});
  root.addEventListener('change',e=>{
    if(e.target.hasAttribute('data-period'))setPeriod(+e.target.value);
    if(e.target.hasAttribute('data-zoom')){zoom=+e.target.value;draw();}
  },{signal});
  function grip(id,p,kind='focus',extra={}){
    handles.push({id,p,edit:true,...extra});
    return dot(p,id===active?5:3.5,`handle ${kind}`)+dot(p,16,'grab',`data-handle="${id}"`);
  }
  function draw(){
    if(!params||width<=0)return;
    handles.length=0;
    const narrow=width<530, mid=width*.5, band=height*.67;
    const diameter=Math.min(width*.71,height*.45), spatialScale=diameter*Math.PI/12;
    const freqScale=width*.86/(2*spanF), fieldScale=(narrow?35:64)*zoom, spectralScale=(narrow?29:49)*zoom;
    const L=displayPeriod, periodForValues=L;
    const positionY=mix(53,131,camera);
    const px=x=>{
      const [u,v]=bend(x,L);
      return point(mid+spatialScale*u-camera*params.center*spatialScale*.18,positionY+spatialScale*v);
    };
    const fx=xi=>point(mid+freqScale*xi,band+30);
    const limit=Math.min(L/2,width*.49/spatialScale+Math.abs(params.center)*.2);
    const upperLimit=band-6;
    let ink=`<defs><clipPath id="${clip}"><rect width="${width}" height="${upperLimit}"/></clipPath></defs>`;
    if(scene==='fields'){
      const full=L<28;
      const points=Array.from({length:193},(_,j)=>px((2*j/192-1)*(full?L/2:limit)));
      ink+=`<g clip-path="url(#${clip})">`+path(points,'axis');
      const count=Math.floor(limit/.275);
      for(let j=-count;j<=count;j++){
        const x=j*.275,p=px(x),z=periodic(x,periodForValues,params);
        if(gestureBefore)ink+=arrow(p,periodic(x,L,gestureBefore),fieldScale,'ghost');
        ink+=dot(p,1)+arrow(p,z,fieldScale,'ink',`data-position="${j}" data-re="${z[0]}" data-im="${z[1]}"`);
      }
      if(full)ink+=dot(px(L/2),3,'handle gold','data-seam');
      ink+='</g>';
      const anchor=px(params.center), edge=px(params.center+params.width), end=px(Math.min(L/2,limit));
      const y1=Math.min(anchor.y+19,upperLimit-22),y2=Math.min(edge.y+19,upperLimit-22);
      ink+=line(anchor,point(anchor.x,y1),'trace')+line(edge,point(edge.x,y2),'trace');
      ink+=grip('center',point(anchor.x,y1),'ink',{initial:params.center,unit:spatialScale});
      ink+=grip('width',point(edge.x,y2),'gold',{initial:params.width,unit:spatialScale});
      const circumference=point(end.x,Math.min(end.y,upperLimit-18)+8);
      ink+=grip('period',circumference,'shift',{initial:index,unit:52});
      const mod=point(width*.88,Math.min(upperLimit-36,positionY+43));
      ink+=plane(mod,17)+arrow(mod,cis(params.modulation*.85),18,'scale');
      ink+=grip('modulation',tip(mod,cis(params.modulation*.85),18),'scale',{origin:mod});
      ink+=line(fx(-spanF),fx(spanF),'axis');
      for(let i=-4;i<=4;i+=2){
        const p=fx(i);ink+=line(point(p.x,p.y-3),point(p.x,p.y+3),'rule')+label(point(p.x,p.y+30),i,'micro','middle');
      }
      const samples=frequencySamples(L,spanF),dense=samples.length>160?' dense':'';
      for(const {k,xi} of samples){
        const p=fx(xi),z=spectrumValue(xi,L,params,coeff);
        if(gestureBefore)ink+=arrow(p,spectrumValue(xi,L,gestureBefore,coeff),spectralScale,'ghost'+dense);
        const focus=k!==null&&k===tracked;
        ink+=dot(p,focus?2:1)+arrow(p,z,spectralScale,(focus?'shift':'scale')+dense,`data-frequency="${xi}" data-k="${k??''}" data-re="${z[0]}" data-im="${z[1]}"`);
        if(focus)ink+=dot(tip(p,z,spectralScale),2.4,'handle shift','data-tracked');
      }
      ink+=grip('frequency',fx(Number.isFinite(L)?tau*tracked/L:xi),'shift',{unit:freqScale});
    }else{
      const isForward=direction==='forward', y=103;
      const source=x=>point(mid+x*(isForward?width*.40/Math.min(period()/2,8.5):freqScale),y);
      const visible=isForward?Math.min(period()/2,8.5):spanF;
      const terms=calculation.terms, chain=calculation.points;
      const levels=terms.flatMap((term,i)=>Math.abs(term.x)<=visible?[i]:[]);
      const take=Math.max(1,Math.ceil(levels.length/(narrow?26:44)));
      const q=Math.min(width*.62,380)/Math.max(1,...chain.map(z=>Math.hypot(...z)));
      const origin=point(width*.45,height*.64);
      ink+=plane(origin,22)+line(source(-visible),source(visible),'axis');
      const rotation=ease(stage,0,1),weight=ease(stage,1,1.43),travel=ease(stage,1.43,2);
      const progress=ease(stage,2,3);
      const showStep=isForward?nearest(xi,period()):x;
      for(let i=0;i<levels.length;i+=take){
        const j=levels[i],item=terms[j],p=source(item.x),t=tip(origin,chain[j],q);
        if(stage<2){
          const z=mul(item.z,cis((isForward?-1:1)*showStep*item.x*rotation));
          const anchor=point(mix(p.x,t.x,travel),mix(p.y,t.y,travel));
          ink+=arrow(p,item.z,27,'ghost')+arrow(anchor,z,mix(27,item.weight*q,weight),'shift','',travel>.99);
        }else ink+=arrow(p,item.z,27,'ink');
      }
      if(stage>=2){
        const at=Math.floor((chain.length-1)*progress);
        ink+=path(chain.slice(0,at+1).map(z=>tip(origin,z,q)),'axis accent');
        ink+=arrow(origin,chain[at],q,'scale','data-result',true);
      }
      ink+=label(point(width*.11,height-42),isForward?'重み Δx':'重み Δξ / 2π','micro');
      const p=point(mid+(isForward?nearest(xi,period())*freqScale:x*spatialScale),height-48);
      ink+=line(point(width*.22,p.y),point(width*.92,p.y),'rule')+
        grip(isForward?'frequency':'position',p,'shift',{unit:isForward?freqScale:spatialScale});
    }
    root.dataset.displayPeriod=L;
    root.dataset.motion=stage;root.dataset.camera=camera;root.dataset.spectrumScale=spectralScale;
    layer.innerHTML=ink;
  }
  interaction(svg,signal,handles,(h,p)=>{
    const delta=p.x-h.p.x;
    if(h.id==='period'){setPeriod(h.initial+Math.round((delta-(p.y-h.p.y))/h.unit));return;}
    if(h.id==='center')params.center=clamp(h.initial+delta/h.unit,-3.4,3.4);
    if(h.id==='width')params.width=clamp(h.initial+delta/h.unit,.42,2.25);
    if(h.id==='modulation')params.modulation=clamp(Math.atan2(h.origin.y-p.y,p.x-h.origin.x)/.85,-3.6,3.6);
    if(h.id==='frequency'){
      xi=clamp((p.x-width*.5)/h.unit,-4.2,4.2);
      if(Number.isFinite(period()))tracked=Math.round(xi*period()/tau);
    }
    if(h.id==='position')x=clamp((p.x-width*.5)/h.unit,-6,6);
    if(scene!=='fields')prepare();
    draw();
  },h=>{active=h.id;gestureBefore=null;settle();},h=>{
    active=h.id;
    if(h.id!=='period'&&!scaling)stop();
    if(['center','width','modulation'].includes(h.id))gestureBefore={...params};
  });
  const resize=new ResizeObserver(()=>{
    width=svg.clientWidth;height=svg.clientHeight;svg.setAttribute('viewBox',`0 0 ${width} ${height}`);draw();
  });
  resize.observe(svg);reset();root.dataset.ready='true';
  return {destroy(){abort.abort();resize.disconnect();clock.cancel();root.replaceChildren();}};
}
