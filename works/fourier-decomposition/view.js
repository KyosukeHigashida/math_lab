import { contemplation } from './media/contemplation.js';
import { accumulate, analysis, arc, character, cis, inner, interpolatedShift, modulates, mul, norm, scale, separatedAnalysis, shift, signed, synthesis, terms, woven } from './model.js';
import { arrow, clamp, dot, frameClock, interaction, label, line, mix, path, plane, point, smooth, tip } from './media/ink.js';

const colors=['#477d89','#b94933','#947747','#595a86','#496f53','#985964','#83684e','#197b76','#3d5f75','#ae6041','#806a31','#6f6a78'];
const tau=2*Math.PI;
const t=(v,a,b)=>smooth(clamp((v-a)/(b-a),0,1));

export async function mount(root) {
  const abort=new AbortController(),{signal}=abort,reduced=matchMedia('(prefers-reduced-motion: reduce)');
  root.innerHTML=`<div class="f-controls f-modebar">
    <button data-mode="mix" aria-pressed="true">重ねる</button><button data-mode="analysis" aria-pressed="false">ほどく</button>
    <button data-mode="orth" aria-pressed="false" aria-label="二つを比べる">重なり</button>
    <button class="end" data-watch aria-pressed="false">鑑賞 <span aria-hidden="true">▷</span></button>
    <button data-reset aria-label="初期状態へ戻す">↺</button>
  </div>
  <svg class="f-canvas" tabindex="0" aria-label="函数と複素係数。角括弧で操作点を選び、矢印キーで移動します。"><g></g></svg>
  <div class="f-shelf" data-shelf="first" aria-label="波を選ぶ"></div>
  <div class="f-shelf" data-shelf="second" aria-label="重ねる波を選ぶ"></div>
  <div class="f-controls f-modebar"><button data-play>再生</button>
    <button data-shift="1">ずらす</button><button data-shift="-1" aria-label="逆へずらす">逆へ</button>
    <button data-circle>曲げる</button>
  </div>
  <p class="f-readout" role="status"></p>
  <details class="f-secondary"><summary>設定と計測</summary><div class="f-controls">
    <label>点数 <select data-size><option>6</option><option selected>8</option><option>12</option></select></label>
  </div><p class="f-measure"></p></details>`;
  const get=s=>root.querySelector(s),svg=get('svg'),layer=get('svg g'),handles=[];
  const first=get('[data-shelf=first]'),second=get('[data-shelf=second]');
  let width=850,height=630,n,f,a,k,l,mode,beta,camera,round,selected,stage,action,before,direction;
  const clock=frameClock(draw,reduced);
  function cards(){
    const list=Array.from({length:n},(_,i)=>{
      const rays=Array.from({length:n},(_,j)=>arrow(point(8+j*8,18),character(i,j,n),8,'ink',`data-mini="${j}"`)).join('');
      return `<button data-k="${i}" aria-label="周波数 ${signed(i,n)} の波"><svg viewBox="0 0 ${n*8+8} 36" aria-hidden="true">${rays}</svg></button>`;
    }).join('');
    first.innerHTML=second.innerHTML=list;
  }
  function mark(){
    root.dataset.mode=mode;root.dataset.size=n;root.dataset.frequency=k;root.dataset.step=stage;
    const z=mode==='orth'?scale(accumulate(inner(k,l,n)).at(-1),1/n):a[k];
    get('.f-measure').textContent=`平均 (${z[0].toFixed(3)}, ${z[1].toFixed(3)}) · 位相 ${norm(z)<1e-10?'—':Math.round(Math.atan2(z[1],z[0])*180/Math.PI)+'°'}`;
    for(const [s,id] of [[first,k],[second,l]])for(const b of s.children)b.setAttribute('aria-pressed',String(Number(b.dataset.k)===id));
    for(const b of root.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',String(b.dataset.mode===mode));
    get('[data-circle]').textContent=round?'伸ばす':'曲げる';
    get('[data-circle]').setAttribute('aria-pressed',String(round));
    second.hidden=mode!=='orth';
    first.setAttribute('aria-label',mode==='orth'?'基準の波を選ぶ':'波を選ぶ');
  }
  function settle(){mark();draw();}
  function cancel(){clock.cancel();action='';stage=3;before=null;}
  function load(){
    const start=woven(n);a=start.coefficient;f=start.values;
    k=1;l=n-2;cards();settle();
  }
  function reset(){cancel();n=8;beta=camera=0;round=false;mode='mix';selected='';get('[data-size]').value=n;load();}
  function play(){
    if(action==='play'&&clock.toggle())return;
    cancel();action='play';stage=0;mark();
    clock.start(4240,v=>{stage=3*v;},()=>{action='';settle();});
  }
  function shiftOnce(d){
    if(action==='shift'&&direction===d&&clock.toggle())return;
    cancel();direction=d;before={f,a};action='shift';
    f=d===1?shift(f):[...f.slice(1),f[0]];a=analysis(f);
    clock.start(1690,v=>{stage=3*v;},()=>{action='';before=null;settle();});
  }
  function fold(){
    const old=beta,c=camera;
    cancel();round=!round;mark();
    clock.start(1280,v=>{
      beta=mix(old,round?tau:0,round?t(v,0,.64):t(v,.33,1));
      camera=mix(c,Number(round),round?t(v,.66,1):t(v,0,.30));
    },settle);
  }
  const score=[
    ['return',2400],['woven',2500,true],['separate',1800],['counterrotate',2400],
    ['alignment',2300,true],['sum',2100],['normalize',1600],['coefficient',3000,true],
    ['reweave',2200],['interpolate',2800],['translation',2800,true],['interpolate-back',2800],
    ['magnitude',2000],['phase',2400],['variation',3500,true],['restore',2500],
  ];
  let entry, tourOpacity=1, separation=1;
  const blend=(from,to,u)=>from.map((z,j)=>[mix(z[0],to[j][0],u),mix(z[1],to[j][1],u)]);
  const watch=contemplation(root,signal,reduced,score,()=>{
    entry={a:a.map(z=>z.slice()),mode,beta,camera,stage};cancel();
  },(name,t,changed)=>{
    const v=smooth(t), base=woven(n).coefficient;
    const lap=Number(root.dataset.tourLap);
    if(name==='return'&&changed&&lap)entry={a,mode,beta,camera,stage};
    a=base;mode='mix';beta=camera=0;round=false;stage=3;action='';before=null;tourOpacity=1;separation=1;
    if(name==='return'){
      a=blend(entry.a,base,v);beta=mix(entry.beta,0,v);camera=mix(entry.camera,0,v);
      if(entry.mode!=='mix'){
        mode=t<.5?entry.mode:'mix';stage=t<.5?entry.stage:3;tourOpacity=Math.abs(2*t-1);
      }
    }
    if(['separate','counterrotate','alignment','sum','normalize','coefficient','reweave'].includes(name)){
      mode=name==='reweave'&&t>=.62?'mix':'analysis';
      separation=name==='separate'?v:1;
      stage=({separate:0,counterrotate:.9*v,alignment:.9,sum:mix(.9,2.15,v),normalize:mix(2.15,3,v),coefficient:3,reweave:3})[name];

      if(name==='reweave'){tourOpacity=t<.62?1-t/.62:(t-.62)/.38;if(mode==='mix')stage=3*smooth((t-.62)/.38);}
    }
    if(['interpolate','translation','interpolate-back'].includes(name)){
      const displacement=tau/n*(lap%2?3:2);
      const angle=displacement*(name==='interpolate'?v:name==='translation'?1:1-v);
      a=interpolatedShift(base,angle).coefficients;
      root.dataset.interpolation=String(angle);
    }else delete root.dataset.interpolation;
    if(['magnitude','phase','variation','restore'].includes(name)){
      const radius=name==='magnitude'?mix(1,1.62,v):name==='restore'?mix(1.62,1,v):1.62;
      const angle=(lap%2?-1:1)*1.54*(name==='magnitude'?0:name==='phase'?v:name==='restore'?1-v:1);
      const id=n-2;
      a[id]=scale(mul(base[id],cis(angle)),radius);
    }
    f=synthesis(a);
    if(name!=='return')k=1;
    if(changed||t===1)mark();
    draw();
  },()=>{tourOpacity=1;separation=1;cancel();mark();});
  root.addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b||b.hasAttribute('data-watch'))return;
    watch.edit();
    if(b.dataset.mode){cancel();mode=b.dataset.mode;settle();}
    if(b.dataset.k!==undefined){cancel();if(second.contains(b))l=+b.dataset.k;else k=+b.dataset.k;settle();}
    if(b.hasAttribute('data-play'))play();
    if(b.hasAttribute('data-shift'))shiftOnce(+b.dataset.shift);
    if(b.hasAttribute('data-circle'))fold();
    if(b.hasAttribute('data-reset'))reset();
  },{signal});
  root.addEventListener('change',e=>{if(e.target.hasAttribute('data-size')){watch.edit();cancel();n=+e.target.value;load();}},{signal});
  function grip(id,p,z,s,highlight){
    const q=tip(p,z,s);
    handles.push({id,p:q,origin:p,s,edit:true});
    return (selected===id||highlight?dot(q,4.5,'handle focus'):'')+dot(q,16,'grab',`data-handle="${id}"`);
  }
  function draw(){
    if(!f||width<=0)return;
    handles.length=0;
    const small=width<500, x0=width*.5, field=small?56:108, coeff=small?38:60;
    const span=width*.86, diameter=Math.min(width*.76,height*.42);
    const focus=selected.startsWith('f:')?+selected.slice(2):Math.floor(n/3);
    const sx=j=>(.5+(j+.5)/n*.83-.415)*width;
    const at=(j,b)=>{
      const [x,y]=arc(j/n-.5,beta,span),z=mix(1,Math.PI*diameter/span,camera);
      return point(x0+x*z,b+y*z-camera*58);
    };
    const fieldY=small?117:139, coeffY=height-51;
    let ink=path(Array.from({length:145},(_,i)=>at(i*n/144,fieldY)),'axis');
    function fieldLines(values,b,kind,attr){
      return values.map((z,j)=>dot(at(j,b),1.25)+arrow(at(j,b),z,field*.40,kind,`${attr}="${j}"`)).join('');
    }
    for(let j=0;j<n;j++){
      const p=at(j,fieldY),moving=action==='shift'&&before;
      let q=p,z=f[j];
      if(moving){
        const amount=t(stage,0,1.54), next=(j+direction+n)%n,to=at(next,fieldY);
        const crossing=direction===1?j===n-1:j===0;
        q=beta>tau-1e-8?at((j+direction*amount+n)%n,fieldY):point(mix(p.x,to.x,amount),mix(p.y,to.y,amount)+(crossing?42:0)*Math.sin(Math.PI*amount));
        z=before.f[j];ink+=arrow(p,z,field,'ghost');
      }
      if(mode!=='analysis'||stage<1.88){
        ink+=dot(p)+arrow(q,z,field,moving?'shift':'ink',`data-value="${j}" data-re="${z[0]}" data-im="${z[1]}"`);
        if(!moving)ink+=grip('f:'+j,p,z,field,j===focus);
      }
    }
    if(mode==='mix'){
      const y=height*(small?.71:.74), b=Array.from({length:n},(_,j)=>character(k,j,n));
      if(camera<.01)ink+=fieldLines(b,y,'scale','data-basis');
      else {
        const baseline=point(width*.085,y);
        b.forEach((z,j)=>{const p=point(baseline.x+span*j/n,baseline.y);ink+=dot(p)+arrow(p,z,field*.40,'scale',`data-basis="${j}"`);});
      }
      for(let j=0;j<n;j++){
        const contributions=terms(a,j), chain=accumulate(contributions), focused=j===focus;
        if(!focused&&(camera>.999||root.dataset.watching==='true'))continue;
        const p=focused?point(mix(sx(j),x0,camera),mix(height*.46,fieldY-58+diameter*.5,camera)):point(sx(j),height*.46);
        const factor=Math.min(focused?(small?38:69):(small?20:32), width*(focused?.13:.062)/Math.max(1,...chain.map(norm)));
        contributions.forEach((z,i)=>{
          const origin=tip(p,chain[i],factor), travel=t(stage,.5,2.4);
          const anchor=point(mix(p.x,origin.x,travel),mix(p.y,origin.y,travel));
          ink+=arrow(anchor,z,factor,'ink',
            `data-component="${i}" style="color:${colors[i]};opacity:${focused?(i===k?1:.60):.27*(1-camera)}"`,focused&&travel>.99);
        });
        if(stage>=2.4)ink+=arrow(p,f[j],factor,focused?'ink':'ghost',`data-sum="${j}"`);
      }
      ink+=line(point(width*.085,y),point(width*.915,y),'rule');
    } else {
      const comparison=mode==='orth';
      const layers=comparison?[{l,values:inner(k,l,n),path:accumulate(inner(k,l,n))}]:separatedAnalysis(a,k);
      const termList=comparison?layers[0].values:modulates(f,k);
      const chain=accumulate(termList), z=chain.at(-1);
      const target=layers.find(g=>g.l===k), row=height*.53;
      const gain=Math.min(small?41:70,width*.73/(Math.max(1,...layers.flatMap(g=>g.path.map(norm)))*1.26));
      const visibleLayers=layers.filter(component=>component.values.some(z=>norm(z)>1e-10));
      const layerSpacing=small?38:51;
      const atOrigin=point(width*(target?.path.at(-1)[0]<0?.61:.33),row+28);
      const travel=t(stage,1.22,2), average=t(stage,2.23,2.78);
      const rotate=comparison?1:t(stage,0,.85);
      const viewpoint=t(stage,.88,1.20);
      const endpointPhase=t(stage,2.73,3);
      for(const [g,component] of layers.entries()){
        const inkColor=colors[component.l];
        const alpha=comparison||component.l===k?1:.50;
        if(root.dataset.tourStage&&!visibleLayers.includes(component))continue;
        const spread=(visibleLayers.indexOf(component)-(visibleLayers.length-1)/2)*layerSpacing;
        const p=point(atOrigin.x,atOrigin.y+(g-(target?.l??0))*(small?5:8));
        component.values.forEach((z,j)=>{
          const base=at(j,fieldY);
          const origin=root.dataset.tourStage?point(base.x,base.y+spread*separation):base;
          const a0=comparison?z:mul(a[component.l],character(component.l,j,n));
          const v=rotate===1?z:mul(a0,cis(-tau*signed(k,n)*j/n*rotate));
          const destination=tip(p,component.path[j],gain);
          const u=point(mix(origin.x,destination.x,travel),mix(origin.y,destination.y,travel));
          ink+=arrow(u,v,mix(field,gain,viewpoint),'ink',
            `data-component="${component.l}" data-j="${j}" style="color:${inkColor};opacity:${alpha}"`,travel>.99);
        });
        if(travel>.99&&component.l!==k)ink+=dot(p,2.4,'handle gold');
      }
      if(travel>.99){
        const resultScale=Math.min(small?40:62,width*.14/Math.max(1,norm(z)));
        const p=point(mix(width*.67,sx(k),endpointPhase),mix(height*.69,coeffY,endpointPhase));
        const v=scale(z,mix(1,1/n,average));
        ink+=plane(p,20)+arrow(p,v,mix(resultScale,coeff,endpointPhase),'scale','data-average');
      }
    }
    ink+=line(point(width*.085,coeffY),point(width*.915,coeffY),'axis');
    for(let j=0;j<n;j++){
      const p=point(sx(j),coeffY);
      let z=a[j];
      if(before&&action==='shift'){
        ink+=arrow(p,before.a[j],coeff,'ghost');
        z=mul(before.a[j],cis(-direction*tau*signed(j,n)/n*t(stage,1.57,3)));
      }
      if(j===k)ink+=plane(p,15);
      ink+=dot(p,1.2)+arrow(p,z,coeff,j===k?'scale':'ink',`data-coefficient="${j}" data-re="${z[0]}" data-im="${z[1]}"`);
      if(!before)ink+=grip('a:'+j,p,a[j],coeff,j===k);
      ink+=label(point(p.x,p.y+34),signed(j,n),j===k?'caption':'micro','middle');
    }
    root.dataset.curve=String(beta/tau);
    root.dataset.motion=String(stage);
    layer.style.opacity=tourOpacity;
    layer.innerHTML=ink;
  }
  interaction(svg,signal,handles,(h,p)=>{
    const x=(p.x-h.origin.x)/h.s,y=(h.origin.y-p.y)/h.s;
    const z=scale([x,y],Math.min(1,1.8/Math.max(.0001,Math.hypot(x,y))));
    const [tag,j]=h.id.split(':');
    if(tag==='a'){a[+j]=z;f=synthesis(a);}
    else{f[+j]=z;a=analysis(f);}
    draw();
  },h=>{selected=h.id;settle();},h=>{watch.edit();cancel();selected=h.id;});
  const size=new ResizeObserver(()=>{width=svg.clientWidth;height=svg.clientHeight;svg.setAttribute('viewBox',`0 0 ${width} ${height}`);draw();});
  size.observe(svg);reset();root.dataset.ready='true';
  return {destroy(){abort.abort();clock.cancel();size.disconnect();root.replaceChildren();}};
}
