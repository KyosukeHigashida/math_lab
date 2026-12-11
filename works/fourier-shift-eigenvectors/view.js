import { contemplation } from './media/contemplation.js';
import { arc, character, compare, fit, irregular, local, norm, polar, unit } from './model.js';
import { arrow, clamp, dot, frameClock, interaction, label, line, mix, path, plane, point, smooth, tip } from './media/ink.js';

const tau=2*Math.PI;
const specimens=[['irregular','不規則'],['0','指数 0'],['1','指数 1'],['2','指数 2'],['-1','指数 −1']];
const mod=(i,n)=>(i%n+n)%n;

export async function mount(root) {
  const abort=new AbortController(),{signal}=abort;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  root.innerHTML=`<div class="f-controls f-modebar">
    <button data-mode="compare" aria-pressed="true">重ねる</button><button data-mode="seam" aria-pressed="false">つなぐ</button>
    <button data-bend aria-pressed="false">曲げる</button><button data-shift aria-label="一つずらす・停止">ずらす</button>
    <button class="end" data-watch aria-pressed="false">鑑賞 <span aria-hidden="true">▷</span></button>
    <button data-reset aria-label="初期状態へ戻す">↺</button>
  </div>
  <svg class="f-canvas" tabindex="0" aria-label="複素ベクトル。角括弧で対象を選び、矢印キーで動かす。Enterで点を確定。"><g></g></svg>
  <div class="f-shelf" aria-label="列の標本"></div>
  <p class="f-readout" role="status"></p>
  <details class="f-secondary"><summary>設定と計測</summary><div class="f-controls">
  <label>点数 <select data-size><option>6</option><option selected>8</option><option>12</option></select></label>
  <label>表示倍率 <select data-zoom><option value="1">1×</option><option value=".5">½×</option><option value=".2">⅕×</option><option value=".05">¹⁄₂₀×</option><option value=".002">¹⁄₅₀₀×</option></select></label>
  <label>重ねる点 <select data-fit></select></label>
  <button data-solution>一致する倍率を確認</button>
  </div><p class="f-measure"></p></details>`;
  const get=s=>root.querySelector(s),svg=get('svg'),layer=get('svg g'),shelf=get('.f-shelf'),status=get('.f-readout');
  const handles=[],clock=frameClock(draw,reduced);
  let width=850,height=630,n=8,f,lambda,r,seed,a,mode,chosen,beta,camera,round,zoom,selected,hit,exact,step,op,fromLambda,dragged,errorMessage='';
  const onset=(v,l,h)=>smooth(clamp((v-l)/(h-l),0,1));
  const on=(t,fn)=>root.addEventListener(t,fn,{signal});
  function mark(){
    const result=mode==='compare'?compare(f,lambda):local(n,r,seed);
    root.dataset.mode=mode;root.dataset.size=n;root.dataset.match=String(result.match);
    root.dataset.closed=String(round);
    const difference=result.error??result.closure;
    status.textContent=errorMessage||(mode==='compare'
      ?result.zero?'すべて零':result.match?'すべての点で重なった':''
      :beta===tau?(result.match?(exact?'二つの端が重なった':'端が数値精度で重なった'):'輪は閉じ、二つの値の差が残る'):'');
    get('.f-measure').textContent=mode==='compare'?`二乗平均平方根の差 ${difference.toPrecision(4)}`
      :`端の差 ${difference.toPrecision(4)} · 比の長さ ${norm(r).toPrecision(4)}`;
  }
  function syncControls(){
    for(const b of root.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',String(b.dataset.mode===mode));
    for(const b of shelf.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.specimen===chosen));
    get('[data-bend]').setAttribute('aria-pressed',String(round));
    get('[data-bend]').textContent=round?'伸ばす':'曲げる';
    if(!root.dataset.tourStage){
      get('[data-shift]').style.visibility=mode==='compare'?'visible':'hidden';
      shelf.style.visibility=mode==='compare'?'visible':'hidden';
    }
  }
  function cards(){
    shelf.innerHTML=specimens.map(([id,name])=>{
      const z=id==='irregular'?irregular(n):character(n,+id);
      const sample=z.map((z,j)=>arrow(point(9+j*8,20),z,9,'ink')).join('');
      return `<button data-specimen="${id}" aria-label="${name}" aria-pressed="false"><svg viewBox="0 0 ${n*8+12} 38" aria-hidden="true">${sample}</svg></button>`;
    }).join('');
    get('[data-fit]').innerHTML='<option value="">点を選ぶ</option>'+Array.from({length:n},(_,j)=>`<option>${j}</option>`).join('');
  }
  function finish(){
    errorMessage='';op='';step=1;mark();syncControls();draw();
  }
  function cancel(){clock.cancel();op='';step=1;errorMessage='';}
  function reset(){
    cancel();n=8;zoom=1;mode='compare';chosen='irregular';a=[1,0];seed=[.95,.45];
    f=irregular(n);lambda=[.39,.68];r=polar(tau/9,.99);exact=false;
    beta=camera=0;round=false;selected='';hit=-1;
    get('[data-size]').value=n;get('[data-zoom]').value=1;
    cards();finish();
  }
  function fold(to){
    const b=beta,c=camera;cancel();round=to;syncControls();
    clock.start(1430,t=>{
      if(to){beta=mix(b,tau,onset(t,0,.65));camera=mix(c,1,onset(t,.68,1));}
      else {camera=mix(c,0,onset(t,0,.34));beta=mix(b,0,onset(t,.37,1));}
    },finish);
  }
  function compareMotion(){
    if(op==='shift'&&clock.toggle())return;
    cancel();op='shift';
    clock.start(1570,t=>{step=t;},finish);
  }
  function multiplier(z){
    const old=lambda;cancel();fromLambda=old;lambda=z;op='multiply';
    clock.start(940,t=>{step=t;},finish);
  }
  function target(j){
    const z=fit(f,j);hit=j;
    if(z){multiplier(z);return;}
    errorMessage='この点の値は零。別の点を選べます。';mark();draw();
  }
  function choose(id){
    cancel();chosen=id;f=id==='irregular'?irregular(n):character(n,+id,a);
    hit=-1;finish();
  }
  const score=[
    ['return',2400],['irregular',2200,true],['shift',1900],['multiply',1800],['local-match',3200,true],
    ['edit-ratio',2400],['fold',2300],['seam-gap',3200,true],['root',1600],['seam-join',3400,true],
    ['open',2100],['character',2300],['character-shift',1800],['character-multiply',1800],['agreement',3600,true],
  ];
  let entry, frequency=1, tourOpacity=1;
  const pair=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t)];
  const polarMix=(a,b,t)=>polar(Math.atan2(a[1],a[0])+
    (mod(Math.atan2(b[1],b[0])-Math.atan2(a[1],a[0])+Math.PI,tau)-Math.PI)*t,mix(norm(a),norm(b),t));
  const watch=contemplation(root,signal,reduced,score,()=>{
    entry={mode,beta,camera,f:f.map(z=>z.slice()),lambda,r,seed};cancel();
  },(name,t,changed)=>{
    const v=smooth(t), ordinary=irregular(n), start=[.39,.68], base=[.86,.29];
    const fitted=fit(ordinary,2), note=unit(frequency,n), defective=polar(tau*frequency/n*.85,1);
    const series=local(n,defective,base).values.slice(0,n), harmonic=character(n,frequency,base);
    const comparison=['irregular','shift','multiply','local-match','edit-ratio','character','character-shift','character-multiply','agreement'];
    if(name==='return'){
      if(changed&&root.dataset.tourLap!=='0'){
        entry={mode,beta,camera,f,lambda,r,seed};
        frequency=frequency===1?2:1;
      }
      const opening=onset(t,0,.48), editing=onset(t,.49,1);
      beta=mix(entry.beta,0,opening);camera=mix(entry.camera,0,onset(t,0,.22));
      mode=entry.mode==='seam'&&editing<.46?'seam':'compare';
      tourOpacity=entry.mode==='seam'&&editing<1?Math.abs(editing-.46)/(editing<.46?.46:.54):1;
      f=entry.f.map((z,j)=>pair(z,ordinary[j],editing));lambda=pair(entry.lambda,start,editing);
    }else{
      mode=comparison.includes(name)?'compare':'seam';
      tourOpacity=name==='fold'?onset(t,0,.17):name==='open'?1-onset(t,.83,1)
        :name==='character'?onset(t,0,.17):name==='edit-ratio'?1-onset(t,.84,1):1;
      if(name==='fold'){beta=tau*onset(t,.18,.68);camera=onset(t,.72,1);}
      else if(name==='open'){beta=tau*(1-onset(t,.28,.81));camera=1-onset(t,0,.25);}
      else {beta=mode==='seam'?tau:0;camera=mode==='seam'?1:0;}
      if(mode==='seam'){
        seed=base;r=name==='root'?polarMix(defective,note,v):['seam-join','open'].includes(name)?note:defective;
        exact=name==='seam-join'||name==='open'||(name==='root'&&t===1);
      }else{
        f=name==='edit-ratio'?ordinary.map((z,j)=>pair(z,series[j],v))
          :name==='character'||name.startsWith('character-')||name==='agreement'?harmonic:ordinary;
        if(name==='character')lambda=polarMix(fitted,start,v);
        else if(name==='agreement')lambda=unit(-frequency,n);
        else if(['irregular','shift','character-shift'].includes(name))lambda=start;
        else if(name==='character-multiply')lambda=unit(-frequency,n);
        else lambda=fitted;
      }
    }
    round=beta===tau;
    chosen=f===ordinary?'irregular':name==='agreement'?String(frequency):'irregular';
    a=base;
    hit=['multiply','local-match'].includes(name)?2:-1;
    op=name==='shift'||name==='character-shift'?'shift':name.endsWith('multiply')?'multiply':'';
    fromLambda=start;step=t;
    if(changed||t===1){mark();syncControls();}
    draw();
  },()=>{
    if(op==='multiply')lambda=multiplierAt();
    // A shift in transit is a rendering of the same shift operator.
    tourOpacity=1;cancel();mark();syncControls();
  });
  function multiplierAt(){
    const a0=Math.atan2(fromLambda[1],fromLambda[0]),a1=Math.atan2(lambda[1],lambda[0]);
    return polar(a0+(mod(a1-a0+Math.PI,tau)-Math.PI)*onset(step,0,.46),
      mix(norm(fromLambda),norm(lambda),onset(step,.50,1)));
  }
  on('click',e=>{
    const b=e.target.closest('button');if(!b||b.hasAttribute('data-watch'))return;
    watch.edit();
    if(b.dataset.mode){cancel();mode=b.dataset.mode;finish();}
    if(b.dataset.specimen!==undefined)choose(b.dataset.specimen);
    if(b.hasAttribute('data-bend'))fold(!round);
    if(b.hasAttribute('data-shift'))compareMotion();
    if(b.hasAttribute('data-reset'))reset();
    if(b.hasAttribute('data-solution')&&chosen!=='irregular')multiplier(unit(-Number(chosen),n));
  });
  on('change',e=>{
    const el=e.target;watch.edit();
    if(el.hasAttribute('data-size')){n=+el.value;cards();choose(chosen);exact=false;finish();}
    if(el.hasAttribute('data-zoom')){zoom=+el.value;draw();}
    if(el.hasAttribute('data-fit')&&el.value!=='')target(+el.value);
  });
  function grip(id,p,extra={},visible=false){
    handles.push({id,p,edit:true,...extra});
    return (visible||selected===id?dot(p,selected===id?4:3,'handle focus'):'')+
      dot(p,extra.radius??15,'grab',`data-handle="${id}"`);
  }
  function draw(){
    if(!f||width<=0)return;
    handles.length=0;
    const mobile=width<530,pad=mobile?31:45;
    const length=width-2*pad, fitCamera=mobile?2.28:mode==='seam'?1.57:1.33;
    const domain=(t,band)=>{
      const [x,y]=arc(t,beta,length);
      const factor=mix(1,fitCamera,camera);
      const origin=mode==='seam'?240:band===0?89:(mobile?424:389);
      const finalY=mode==='seam'?(mobile?141:79):mobile?(band===0?31:282):70;
      const finalX=mode==='compare'&&!mobile?width*(band===0?.26:.74):width*.5;
      return point(mix(width*.5,finalX,camera)+x*factor,mix(origin,finalY,camera)+y*factor);
    };
    const valueScale=(mobile?34:61)*zoom;
    const vals=mode==='compare'?f:local(n,r,seed).values;
    const positions=(j,band)=>domain(j/n-.5,band);
    const outline=band=>path(Array.from({length:145},(_,j)=>domain(j/144-.5,band)),'axis');
    const closed=beta>tau-1e-8;
    let ink=outline(0);
    if(mode==='compare')ink+=outline(1);
    const yDiff=mode==='seam'?height-126:height-(mobile?45:84);
    if(mode==='compare'){
      const result=compare(f,lambda);
      const u=op==='shift'?onset(step,0,.53):1;
      const join=op==='shift'?onset(step,.67,1):1;
      for(let j=0;j<n;j++){
        const p=positions(j,0), q=positions(j,1);
        const from=mod(j-1,n), moving=from===n-1&&j===0&&!closed
          ?point(mix(positions(from,1).x,q.x,u),mix(positions(from,1).y,q.y,u)+42*Math.sin(Math.PI*u))
          :closed&&op==='shift'
            ?domain(((from+u)%n)/n-.5,1)
            :point(mix(positions(from,1).x,q.x,u),mix(positions(from,1).y,q.y,u));
        const mb=op==='multiply'?multiplierAt():lambda;
        const previous=f[j];
        const angle=Math.atan2(mb[1],mb[0])+Math.atan2(previous[1],previous[0]);
        const b=polar(angle,norm(mb)*norm(previous));
        const ds=result.differences[j],good=norm(ds)<1e-10;
        ink+=dot(p,1.4)+arrow(p,previous,valueScale,'ink',`data-value="${j}" data-re="${previous[0]}" data-im="${previous[1]}"`);
        ink+=grip('value:'+j,tip(p,previous,valueScale),{origin:p,s:valueScale},j===0);
        ink+=grip('shift:'+j,p,{radius:15},j===Math.floor(n/2));
        ink+=dot(q,1.1);
        if(op==='shift'&&step<.67)ink+=arrow(positions(j,1),previous,valueScale,'ghost');
        const split=30*(1-join);
        ink+=arrow(moving,f[from],valueScale,good&&join>.999&&op!=='multiply'?'ink':'shift',
          `data-moved="${from}" data-re="${f[from][0]}" data-im="${f[from][1]}"`);
        if(!(good&&join>.999&&op!=='multiply'))ink+=arrow(point(q.x,q.y-split),b,valueScale,'scale',`data-product="${j}"`);
        if(join>.999&&op!=='multiply'&&!good)ink+=arrow(tip(q,b,valueScale),ds,valueScale,'gold difference',`data-difference="${j}"`,true);
        if(j===hit)ink+=dot(q,4,'handle focus');
        ink+=grip('fit:'+j,q,{radius:13});
      }
      if(!closed)ink+=arrow(positions(n,0),f[0],valueScale,'ghost','data-duplicate');
      const p=point(width*(chosen==='irregular'?.5:.36),yDiff);
      const scale=mobile?26:39;
      ink+=plane(p,scale+8)+dot(p,scale,'axis')+arrow(p,lambda,scale,'scale');
      ink+=label(point(p.x,yDiff-49),'λ','caption','middle');
      ink+=grip('lambda',tip(p,lambda,scale),{origin:p,s:scale,radius:13},true);
      for(let j=0;j<n;j++){
        const q=tip(p,unit(j,n),scale);
        ink+=dot(q,1.9,'handle gold')+grip('lambda-root:'+j,q,{origin:p,s:scale,radius:6});
      }
      if(chosen!=='irregular'){
        const origin=point(width*.72,yDiff);
        ink+=plane(origin,scale)+arrow(origin,a,scale,'ink')+label(point(origin.x,yDiff-49),'a','caption','middle');
        ink+=grip('amplitude',tip(origin,a,scale),{origin,s:scale},true);
      }
    } else {
      const result=local(n,r,seed);
      for(let j=0;j<=n;j++){
        if(j===n&&closed&&result.match)continue;
        const p=positions(j,0),z=vals[j];
        ink+=dot(p,1.25)+arrow(p,z,valueScale,j===n?'scale':'ink',`data-sample="${j}" data-re="${z[0]}" data-im="${z[1]}"`);
        if(j===0)ink+=grip('seed',tip(p,z,valueScale),{origin:p,s:valueScale},true);
      }
      if(closed&&!result.match)ink+=arrow(tip(positions(0,0),seed,valueScale),result.difference,valueScale,'gold difference','data-seam-difference',true);
      const p=point(width*.18,yDiff),q=point(width*.50,yDiff),t=point(width*.82,yDiff),s=mobile?31:47;
      const pow=polar(n*Math.atan2(r[1],r[0]),norm(r)**n);
      for(const [o,name] of [[p,'r'],[q,'rⁿ'],[t,'端の値']]){
        ink+=plane(o,s+4)+label(point(o.x,o.y-s-12),name,'caption','middle');
      }
      ink+=dot(p,s,'axis')+dot(q,s,'axis')+arrow(p,r,s,'scale')+arrow(q,pow,s*zoom,'ink');
      ink+=dot(tip(q,[1,0],s*zoom),2,'handle gold');
      ink+=arrow(t,seed,s*zoom,'ink');
      if(!result.match||!closed)ink+=arrow(t,vals[n],s*zoom,'scale');
      if(!result.match)ink+=arrow(tip(t,seed,s*zoom),result.difference,s*zoom,'gold difference','',true);
      ink+=grip('ratio',tip(p,r,s),{origin:p,s,radius:13},true);
      for(let j=0;j<n;j++){
        const rootPoint=tip(p,unit(j,n),s);
        ink+=dot(rootPoint,2.5,'handle gold')+grip('root:'+j,rootPoint,{origin:p,s,radius:6});
      }
    }
    const end=positions(n,0),bend=point(end.x,end.y+21);
    ink+=line(end,bend,'trace')+grip('bend',bend,{beta},true);
    root.dataset.curve=String(beta/tau);
    root.dataset.camera=String(camera);
    root.dataset.phase=op||'settled';
    layer.style.opacity=tourOpacity;
    layer.innerHTML=ink;
  }
  function action(h){
    const [name,j]=h.id.split(':');
    if(name==='fit')target(+j);
    if(name==='lambda-root')multiplier(unit(+j,n));
    if(name==='root'){r=unit(+j,n);exact=true;finish();}
    if(name==='bend'&&!dragged)fold(!round);
  }
  interaction(svg,signal,handles,(h,p)=>{
    if(Math.hypot(p.x-h.p.x,p.y-h.p.y)<2)return;
    dragged=true;
    if(h.id==='bend'){camera=0;beta=clamp(h.beta+(p.y-h.p.y)/150*tau,0,tau);round=beta===tau;draw();return;}
    if(h.id.startsWith('shift:')){if(!h.fired&&Math.abs(p.x-h.p.x)>11){h.fired=true;compareMotion();}return;}
    if(!h.origin)return;
    const x=(p.x-h.origin.x)/h.s,y=(h.origin.y-p.y)/h.s;
    const z=polar(Math.atan2(y,x),Math.min(2,Math.hypot(x,y)));
    if(h.id==='lambda'||h.id.startsWith('lambda-root:'))lambda=z;
    if(h.id==='ratio'||h.id.startsWith('root:')){r=z;exact=false;}
    if(h.id==='seed'&&norm(z)>.01)seed=z;
    if(h.id==='amplitude'&&norm(z)>.01){a=z;f=character(n,+chosen,a);}
    if(h.id.startsWith('value:'))f[+h.id.split(':')[1]]=z;
    draw();
  },(h,cancelled)=>{
    selected=h.id;
    if(!cancelled&&!dragged)action(h);
    mark();syncControls();draw();
  },h=>{watch.edit();cancel();selected=h.id;dragged=false;});
  on('keydown',e=>{if(e.target===svg&&e.key==='Enter'){const h=handles.find(h=>h.id===selected);if(h){e.preventDefault();watch.edit();dragged=false;action(h);}}});
  const resize=new ResizeObserver(()=>{
    width=svg.clientWidth;height=svg.clientHeight;svg.setAttribute('viewBox',`0 0 ${width} ${height}`);draw();
  });
  resize.observe(svg);reset();root.dataset.ready='true';
  return {destroy(){abort.abort();clock.cancel();resize.disconnect();root.replaceChildren();}};
}
