import { contemplation } from './media/contemplation.js';
import { arc, cis, differenceFrame, harmonic, integralPath, mul, spectrum, sub, tau, value, weightedPath } from './model.js';
import { arrow, clamp, dot, frameClock, interaction, label, line, mix, path, plane, point, smooth, tip } from './media/ink.js';

const densities=[8,16,32,64,128,256,512,Infinity];
const modes=[['density','埋める'],['seam','つなぐ'],['integral','足す'],['shift','ずらす'],['difference','少しずらす'],['spectrum','極限を見る']];
const frequencies=Array.from({length:13},(_,j)=>j-6);
const count=n=>Number.isFinite(n)?n:1024;
const phase=(t,a,b)=>smooth(clamp((t-a)/(b-a),0,1));
const turn=t=>((t%1)+1)%1;

export async function mount(root) {
  const abort=new AbortController(),{signal}=abort,reduced=matchMedia('(prefers-reduced-motion: reduce)');
  root.innerHTML=`<div class="f-controls f-modebar">
    ${modes.slice(0,4).map(([id,name])=>`<button data-mode="${id}" aria-pressed="${id==='density'}">${name}</button>`).join('')}
    <button class="end" data-watch aria-pressed="false">鑑賞 <span aria-hidden="true">▷</span></button>
    <button data-reset aria-label="初期状態へ戻す">↺</button>
  </div>
  <svg class="f-canvas" tabindex="0" aria-label="複素ベクトル場。角括弧で対象を選択、矢印キーで調整します。"><g></g></svg>
  <div class="f-controls f-modebar">
    <button data-more aria-label="標本を増やす">＋</button><button data-fewer aria-label="標本を減らす">−</button>
    <button data-bend aria-pressed="true">伸ばす</button><button data-play aria-label="操作の再生・停止">再生</button>
    ${modes.slice(4).map(([id,name])=>`<button data-mode="${id}" data-motion-choice aria-pressed="false">${name}</button>`).join('')}
  </div>
  <p class="f-readout" role="status"></p>
  <details class="f-secondary"><summary>設定と計測</summary><div class="f-controls">
    <label>回転数 <select data-k>${frequencies.map(k=>`<option>${k}</option>`).join('')}</select></label>
  </div><p class="f-measure"></p></details>`;
  const get=s=>root.querySelector(s),svg=get('svg'),layer=get('svg g'),status=get('.f-readout'),handles=[];
  let width=850,height=606,mode,index,previous,visibility,k,partial,alpha,angle,beta,camera,round,stage,playing,selected='',displayH,continuousH=false;
  const clock=frameClock(draw,reduced);
  const n=()=>densities[index],h=()=>tau/n();
  function mark(){
    root.dataset.mode=mode;root.dataset.size=n();root.dataset.step=String(stage);
    const quantity=mode==='shift'?angle:h();
    root.dataset.angle=String(quantity);
    root.dataset.curve=String(beta/tau);
    const seam=Math.hypot(...sub(cis(tau*alpha),[1,0]));
    const result=mode==='integral'?(n()===Infinity?integralPath(tau,k):weightedPath(n(),k).points.at(-1)):null;
    status.textContent=n()===Infinity?'∞ では、連続な波を画面の解像度に合わせて描きます。':'';
    const samples = n()===Infinity?'連続':`${n()} 点`;
    get('.f-measure').textContent=mode==='integral'?`終点 (${result[0].toFixed(4)}, ${result[1].toFixed(4)}) · ${samples}`
      :mode==='shift'?`移動角 ${angle.toFixed(4)} rad`:mode==='spectrum'&&(root.dataset.tourStage||continuousH)?'連続な差分幅 h · 0 ≤ h ≤ 2π / 8':mode==='seam'
      ?`回転数 ${alpha.toFixed(3)} · 端の差 ${seam.toPrecision(3)}`:n()===Infinity?`周期 2π · ${samples} · h → 0`:`周期 2π · ${samples} · h = ${h().toFixed(5)}`;
    for(const b of root.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',String(b.dataset.mode===mode));
    const motionMode=['shift','difference','spectrum'].includes(mode);
    for(const button of root.querySelectorAll('[data-motion-choice]'))
      if(!root.dataset.tourStage)button.style.visibility=motionMode?'visible':'hidden';
    if(!root.dataset.tourStage)get('[data-play]').style.visibility=['density','seam','spectrum'].includes(mode)?'hidden':'visible';
    get('[data-bend]').setAttribute('aria-pressed',String(round));
    get('[data-bend]').textContent=round?'伸ばす':'曲げる';
  }
  function settled(){mark();draw();}
  function cancel(){clock.cancel();stage=3;visibility=1;previous=index;playing=false;displayH=h();continuousH=false;}
  function reset(){
    index=0;cancel();mode='density';previous=0;k=2;partial=2;alpha=2.25;angle=.48;
    beta=tau;camera=1;round=true;selected='';get('[data-k]').value=k;settled();
  }
  function changeDensity(next){
    next=clamp(next,0,densities.length-1);
    if(next===index)return;
    const from=displayH;
    cancel();previous=index;index=next;mark();
    clock.start(620,t=>{visibility=smooth(t);displayH=mix(from,h(),visibility);},settled);
  }
  function fold(){
    const b=beta,c=camera;cancel();round=!round;mark();
    clock.start(1260,t=>{
      beta=mix(b,round?tau:0,round?phase(t,0,.64):phase(t,.35,1));
      camera=mix(c,Number(round),round?phase(t,.66,1):phase(t,0,.33));
    },settled);
  }
  function play(){
    if(playing&&clock.toggle())return;
    if(mode==='density'||mode==='spectrum'){changeDensity((index+1)%densities.length);return;}
    if(mode==='seam'){fold();return;}
    cancel();playing=true;
    clock.start(2580,t=>{stage=3*t;},()=>{playing=false;settled();});
  }
  const score=[
    ['return',2400],['eight',2200,true],
    ...densities.slice(1).map((_,i)=>['add-'+(i+1),980]),
    ['full-field',4400,true],
    ...densities.slice(1).map((_,i)=>['remove-'+(densities.length-2-i),850]),
    ['to-spectrum',1600],['spectral-origin',2300,true],['infinitesimal',3100],
    ['derivative',4100,true],['finite-again',2700],['to-field',1750],
  ];
  let entry, tourOpacity=1, densityLayout='';
  const watch=contemplation(root,signal,reduced,score,()=>{
    clock.cancel();entry={mode,index,k,beta,camera,displayH};playing=false;
  },(name,t,changed)=>{
    const v=smooth(t), harmonicIndex=Number(root.dataset.tourLap)%2?-3:2;
    let nextMode='density', parent=0, target=0, reveal=1, opacity=1;
    let curve=tau, view=1, frequency=harmonicIndex, distance=tau/8;
    if(name==='return'){
      if(changed&&root.dataset.tourLap!=='0')entry={mode,index,k,beta,camera,displayH};
      nextMode=t<.45?entry.mode:'density';
      parent=entry.index;target=t<.45?entry.index:0;reveal=v;
      curve=mix(entry.beta,tau,v);view=mix(entry.camera,1,v);
      frequency=t<.5?entry.k:harmonicIndex;distance=mix(entry.displayH,tau/8,v);
      if(entry.mode!=='density')opacity=t<.45?1-t/.45:(t-.45)/.55;
      else if(entry.k!==harmonicIndex)opacity=Math.abs(2*t-1);
    }
    if(name.startsWith('add-')||name.startsWith('remove-')){
      target=+name.split('-')[1];parent=target+(name.startsWith('add')?-1:1);reveal=v;
    }
    if(name==='full-field')parent=target=densities.length-1;
    if(['spectral-origin','infinitesimal','derivative','finite-again'].includes(name)){
      nextMode='spectrum';
      distance=tau/8*(name==='infinitesimal'?1-v:name==='derivative'?0:name==='finite-again'?v:1);
    }
    if(name==='to-spectrum'||name==='to-field'){
      nextMode=(t>=.5)===(name==='to-spectrum')?'spectrum':'density';
      opacity=Math.abs(2*t-1);
    }
    const switchMode=mode!==nextMode;
    mode=nextMode;index=target;previous=parent;visibility=reveal;beta=curve;camera=view;round=beta===tau;
    k=frequency;displayH=mode==='spectrum'||name==='return'?distance:h();
    stage=3;tourOpacity=opacity;
    if(changed||switchMode){get('[data-k]').value=k;mark();}
    draw();
  },()=>{
    if(mode==='density'&&visibility<.5)index=previous;
    const inspected=displayH;cancel();if(mode==='spectrum'){displayH=inspected;continuousH=true;}
    tourOpacity=1;mark();
  });
  root.addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b||b.hasAttribute('data-watch'))return;
    watch.edit();
    if(b.dataset.mode){cancel();mode=b.dataset.mode;settled();}
    if(b.hasAttribute('data-reset'))reset();
    if(b.hasAttribute('data-bend'))fold();
    if(b.hasAttribute('data-more'))changeDensity(index+1);
    if(b.hasAttribute('data-fewer'))changeDensity(index-1);
    if(b.hasAttribute('data-play'))play();
  },{signal});
  root.addEventListener('change',e=>{
    if(e.target.hasAttribute('data-k')){watch.edit();cancel();k=Number(e.target.value);alpha=k;settled();}
  },{signal});
  function grip(id,p,parameters={}){
    handles.push({id,p,edit:true,...parameters});
    return dot(p,selected===id?6:4.5,'handle focus')+dot(p,16,'grab',`data-handle="${id}"`);
  }
  function rail(y){
    const left=width*.12,right=width*.88;
    let ink=line(point(left,y),point(right,y),'axis');
    densities.forEach((v,i)=>{
      const p=point(mix(left,right,i/(densities.length-1)),y);
      ink+=dot(p,1.8)+label(point(p.x,p.y+24),v===Infinity?'∞':v,'micro','middle');
    });
    return ink+grip('density',point(mix(left,right,index/(densities.length-1)),y));
  }
  function field(bottom){
    const detailed=mode==='integral'||mode==='shift'||mode==='difference';
    const mobile=width<520;
    const length=width*(mobile?.81:.86);
    const diameter=Math.min(width*.79,bottom*(detailed?.80:.80));
    const factor=mix(1,Math.PI*diameter/length,camera);
    const top=detailed?52:78;
    const position=t=>{
      const [x,y]=arc(t-.5,beta,length);
      return point(width/2+factor*x,top+factor*y);
    };
    const open=beta<tau-1e-8;
    const positionAt=t=>position(open?clamp(t,0,1):turn(t));
    let ink=path(Array.from({length:177},(_,j)=>position(j/176)),'axis');
    const now=count(n()),old=count(densities[previous]),N=Math.max(now,old);
    const seam=mode==='seam', alphaNow=alpha, scale=Math.min(mobile?33:60,diameter*.19);
    const rotation=phase(stage,0,1), distance=mode==='shift'?angle:displayH;
    const samples=seam?256:N;
    const densityTransition=mode==='density'&&/^(add|remove)-/.test(root.dataset.tourStage??'');
    let inserted='';
    for(let j=0;j<(seam?samples+1:samples);j++){
      const t=j/samples,theta=t*tau,p=position(t);
      const same=seam||j%(N/Math.min(now,old))===0;
      const opacity=same?1:(now>=old?visibility:1-visibility);
      if(opacity<.001&&!densityTransition)continue;
      let z=seam?cis(alphaNow*theta):mode==='integral'?value(theta):harmonic(k,theta),q=p;
      if(seam&&j===samples&&!open&&Math.hypot(...sub(z,[1,0]))<1e-10)continue;
      if(mode==='shift'||mode==='difference'){
        q=positionAt(turn(t+distance*rotation/tau));
        ink+=arrow(p,z,scale,'ghost');
      }
      const density=samples>=96?' dense':'';
      const ray=arrow(q,z,scale,(mode==='shift'||mode==='difference'?'shift':'ink')+density,
        `data-sample="${t}" data-re="${z[0]}" data-im="${z[1]}" opacity="${(densityTransition?1:opacity)*(samples>=256?.62:1)}"`);
      if(densityTransition&&!same)inserted+=ray;
      else ink+=ray;
      if(mode==='integral'&&stage>=3&&partial<4)ink+=arrow(p,value(theta,partial),scale,'scale'+density);
    }
    if(densityTransition)ink+=`<g data-inserted opacity="${now>=old?visibility:1-visibility}">${inserted}</g>`;
    if(seam&&!open){
      const end=cis(alphaNow*tau),diff=sub(end,[1,0]);
      if(Math.hypot(...diff)>1e-10)ink+=arrow(tip(position(0),[1,0],scale),diff,scale,'gold difference','data-seam-difference',true);
      else ink+=dot(tip(position(0),[1,0],scale),3,'handle focus');
    }
    return {ink,position,scale,open};
  }
  function draw(){
    if(index===undefined||width<1)return;
    const chapter=root.dataset.tourStage??'';
    const transition=mode==='density'&&/^(add|remove)-/.test(chapter);
    const layout=transition?[chapter,width,height,k,beta,camera].join(':'):'';
    if(layout&&densityLayout===layout){
      layer.querySelector('[data-inserted]').setAttribute('opacity',index>=previous?visibility:1-visibility);
      return;
    }
    densityLayout=layout;
    handles.length=0;
    const mid=width*.5, mobile=width<520;
    const caption=(x,y,name)=>label(point(x,y),name,'micro','middle');
    let ink='';
    if(mode==='spectrum'){
      const distance=displayH, scale=Math.min(width*.085,55), dScale=Math.min(width*.078,height*.034,36);
      const p=point(mid,height*.23),q=point(mid,height*.63);
      ink+=plane(p,Math.min(width*.35,112))+dot(p,scale,'axis');
      ink+=line(point(width*.1,q.y),point(width*.9,q.y),'axis')+
        line(point(q.x,q.y-4.4*dScale),point(q.x,q.y+4.4*dScale),'axis');
      const rows=spectrum(distance);
      for(const {k:id,lambda,mu} of rows){
        const trail=Array.from({length:37},(_,j)=>tip(q,spectrum(distance+(tau/8-distance)*j/36,id,id)[0].mu,dScale));
        ink+=path(trail,'trace')+dot(tip(q,mu,dScale),2.6,'handle focus',`data-mu="${id}"`);
        ink+=dot(tip(p,lambda,scale),2.6,'handle shift',`data-lambda="${id}"`);
        ink+=caption(tip(q,mu,dScale).x+12,tip(q,mu,dScale).y+3,id);
      }
      ink+=caption(mid,35,'λ = e⁻ⁱᵏʰ')+caption(mid,height*.42,'μ = (λ − 1)/h');
      if(root.dataset.tourStage||continuousH){
        const y=height-48,left=width*.14,right=width*.86;
        ink+=line(point(left,y),point(right,y),'axis')+
          caption(left,y+26,'h = 0')+caption(right,y+26,'2π / 8')+
          grip('difference-width',point(mix(left,right,distance/(tau/8)),y));
      }else ink+=rail(height-46);
    }else{
      const bottom=(mode==='density'||mode==='seam')?height-105:height*.63;
      const scene=field(bottom);
      ink+=scene.ink;
      if(mode==='density')ink+=rail(height-46);
      if(mode==='seam'){
        const p=point(width*.24,height-63),q=point(width*.75,height-79),z=cis(tau*alpha),d=sub(z,[1,0]);
        ink+=line(point(p.x-48,p.y),point(p.x+48,p.y),'axis')+grip('alpha',point(p.x+alpha*8,p.y));
        ink+=plane(q,34)+arrow(q,[1,0],29,'ink')+arrow(q,z,29,'scale');
        if(Math.hypot(...d)>1e-10)ink+=arrow(tip(q,[1,0],29),d,29,'gold difference','',true);
        ink+=caption(p.x,p.y+27,'回転数')+caption(q.x,q.y+48,'端の値');
      }
      if(mode==='shift'||mode==='difference'){
        const theta=0,limit=mode==='difference'&&displayH===0;
        const distance=mode==='shift'?angle:displayH;
        const p=point(mid,height*.81);
        const s=Math.min(width*.115,83,mode==='difference'?height*.13/Math.max(1,Math.abs(k)):Infinity);
        if(mode==='shift'){
          const amount=phase(stage,0,1);
          ink+=plane(p,s)+arrow(p,[1,0],s,'ghost')+arrow(p,cis(-k*distance*amount),s,'shift','data-finite-rotation');
          ink+=grip('angle',point(width*.16+angle*13,height-58));
          ink+=line(point(width*.16-29,height-58),point(width*.16+29,height-58),'axis');
        }else{
          const rotation=phase(stage,0,1),subtract=phase(stage,1,1.45),translate=phase(stage,1.45,2),gain=phase(stage,2,3);
          const q=point(width*.23,p.y),o=point(width*.70,p.y);
          const shifted=cis(-k*distance*rotation),base=tip(q,[1,0],s);
          ink+=plane(q,s*.68)+plane(o,s*.64);
          ink+=arrow(q,[1,0],s,'ghost')+arrow(q,shifted,s,'shift',`data-shift-angle="${distance*rotation}"`);
          if(!limit&&subtract>0){
            const d=point(mix(base.x,o.x,translate),mix(base.y,o.y,translate));
            const vector=differenceFrame(k,theta,distance,gain).shown;
            ink+=arrow(d,vector,s,'gold difference',`data-difference-limit data-re="${vector[0]}" data-im="${vector[1]}"`,true);
          }
          if(limit){const v=differenceFrame(k,0,0,1).shown;ink+=arrow(o,v,s,'scale','data-difference-limit');}
          ink+=caption(q.x,p.y+82,'差を取る')+caption(o.x,p.y+82,limit?'極限':'間隔で割る');
          ink+=caption(o.x,p.y-66,limit?'h = 0':`h = ${distance.toFixed(3)}`);
        }
      }
      if(mode==='integral'){
        const N=n(),detail=Number.isFinite(N)?N:256, finite=weightedPath(detail,k);
        const chain=Number.isFinite(N)?finite.points:Array.from({length:detail+1},(_,j)=>integralPath(tau*j/detail,k));
        const analytic=Array.from({length:161},(_,j)=>integralPath(tau*j/160,k));
        const p=point(width*.35,height*.79),s=Math.min(width*.52,320);
        const rot=phase(stage,0,1), shrink=phase(stage,1,1.48), travel=phase(stage,1.48,2.24);
        ink+=plane(p,21)+path(analytic.map(z=>tip(p,z,s)),'trace');
        if(stage>2.1)ink+=path(chain.map(z=>tip(p,z,s)),'axis accent');
        if(stage>=2.22)ink+=arrow(p,chain.at(-1),s,'scale','data-coefficient');
        if(stage<2.25){
          for(let j=0;j<detail;j++){
            const t=j/detail,theta=t*tau,a=scene.position(t),b=tip(p,chain[j],s);
            const z=mul(value(theta),cis(-k*theta*rot));
            ink+=arrow(point(mix(a.x,b.x,travel),mix(a.y,b.y,travel)),z,mix(scene.scale,s/detail,shrink),'scale'+(detail>64?' dense':''));
          }
        }
        const start=point(width*.60,height-53),end=point(width*.93,height-53);
        ink+=line(start,end,'axis');
        for(let i=0;i<=4;i++){const p=point(mix(start.x,end.x,i/4),start.y);ink+=dot(p)+caption(p.x,p.y+20,i);}
        ink+=grip('components',point(mix(start.x,end.x,partial/4),start.y));
      }
    }
    root.dataset.curve=String(beta/tau);
    root.dataset.motion=String(stage);
    root.dataset.angle=String(mode==='shift'?angle:displayH);
    layer.style.opacity=tourOpacity;
    layer.innerHTML=ink;
  }
  interaction(svg,signal,handles,(h,p)=>{
    if(h.id==='difference-width')displayH=clamp((p.x/width-.14)/.72,0,1)*tau/8;
    if(h.id==='density')changeDensity(Math.round((p.x/width-.12)/.76*(densities.length-1)));
    if(h.id==='alpha')alpha=clamp((p.x-width*.24)/8,-6,6);
    if(h.id==='angle')angle=clamp((p.x-width*.16)/13,-2.2,2.2);
    if(h.id==='components'){partial=clamp(Math.round((p.x/width-.60)/.33*4),0,4);}
    draw();
  },h=>{selected=h.id;settled();},h=>{watch.edit();selected=h.id;if(h.id!=='density'&&h.id!=='difference-width')cancel();});
  const resize=new ResizeObserver(()=>{width=svg.clientWidth;height=svg.clientHeight;svg.setAttribute('viewBox',`0 0 ${width} ${height}`);draw();});
  resize.observe(svg);reset();root.dataset.ready='true';
  return {destroy(){abort.abort();clock.cancel();resize.disconnect();root.replaceChildren();}};
}
