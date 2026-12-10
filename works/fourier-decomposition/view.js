import { accumulate, analysis, character, cis, initial, inner, modulates, mul, norm, scale, shift, signed, synthesis, terms } from './model.js';
import { arrow, clamp, dot, frameClock, interaction, label, line, mix, path, plane, point, smooth, tip } from './media/ink.js';

const colors=['#477d89','#b94933','#92763c','#595a86','#496f53','#985964','#83684e','#197b76','#3d5f75','#ae6041','#806a31','#6f6a78'];
const tau=2*Math.PI;
export async function mount(root) {
  const abort=new AbortController(),{signal}=abort,motion=matchMedia('(prefers-reduced-motion: reduce)');
  root.style.setProperty('--f-height','502px');
  root.innerHTML=`<div class="f-controls">
    <button data-mode="mix" aria-pressed="true">重ねる</button>
    <button data-mode="analysis" aria-pressed="false">ほどく</button>
    <button data-mode="orth" aria-pressed="false">直交</button>
    <label>点数 <select data-size><option>6</option><option selected>8</option><option>12</option></select></label>
    <button class="end" data-reset aria-label="初期状態へ戻す">↺</button>
  </div><div class="f-shelf" aria-label="指標の標本棚"></div>
  <div class="f-controls">
    <button data-play aria-label="分析の再生・停止">再生</button>
    <button data-shift="1">1 点ずらす</button><button data-shift="-1" aria-label="逆へ1点ずらす">逆へ</button>
    <button data-circle aria-pressed="false">円周へ</button>
    <label>比較の ℓ <select data-other></select></label>
  </div>
  <svg class="f-canvas" tabindex="0" aria-label="値と係数の複素平面。矢印キーで先端を動かし、角括弧で対象を選択できます。"><g></g></svg>
  <p class="f-readout" role="status"></p>`;
  const get=s=>root.querySelector(s), svg=get('svg'),layer=get('svg g'),shelf=get('.f-shelf'),message=get('.f-readout');
  const handles=[];
  let width=820,height=502,n=8,f,a,k=1,l=2,mode='mix',circle=0,closed=false,action=0,step=3,before=null,selected='',direction=1;
  const clock=frameClock(draw,motion);
  const on=(type,fn)=>root.addEventListener(type,fn,{signal});
  const time=(value,lo,hi)=>smooth(clamp((value-lo)/(hi-lo),0,1));
  function mark(){
    root.dataset.mode=mode;
    root.dataset.size=n;
    root.dataset.frequency=k;
    root.dataset.step=step;
    const v=mode==='orth'?scale(accumulate(inner(k,l,n)).at(-1),1/n):a[k];
    message.textContent=mode==='orth'
      ?`k = ${signed(k,n)}   ·   ℓ = ${signed(l,n)}   ·   平均 (${v[0].toFixed(3)}, ${v[1].toFixed(3)})`
      :`k = ${signed(k,n)}   ·   係数 (${v[0].toFixed(3)}, ${v[1].toFixed(3)})   ·   位相 ${Math.hypot(...v)<1e-9?'—':Math.round(180/Math.PI*Math.atan2(v[1],v[0]))+'°'}`;
    for(const b of shelf.children) b.setAttribute('aria-pressed',String(+b.dataset.k===k));
    for(const b of root.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',String(b.dataset.mode===mode));
    get('[data-circle]').setAttribute('aria-pressed',String(closed));
    get('[data-circle]').textContent=closed?'線分へ':'円周へ';
  }
  function cards(){
    shelf.innerHTML=Array.from({length:n},(_,i)=>{
      const sample=Array.from({length:4},(_,j)=>arrow(point(5+j*8,8),character(i,j,n),3.7,'shift')).join('');
      return `<button data-k="${i}" aria-pressed="false" aria-label="周波数 ${signed(i,n)}"><svg viewBox="0 0 34 16" aria-hidden="true">${sample}</svg>${signed(i,n)}</button>`;
    }).join('');
    get('[data-other]').innerHTML=Array.from({length:n},(_,i)=>`<option value="${i}">${signed(i,n)}</option>`).join('');
    get('[data-other]').value=l;
  }
  function stop(){clock.cancel();action=0;before=null;step=3;circle=Number(closed);}
  function reset(){
    stop();n=8;k=1;l=2;mode='mix';closed=false;circle=0;selected='';f=initial(n);a=analysis(f);
    get('[data-size]').value=n;cards();mark();draw();
  }
  function play(){
    if(action===1&&clock.toggle())return;
    stop();mode=mode==='orth'?'orth':'analysis';action=1;step=0;mark();
    clock.start(3000,t=>{step=t*3;},()=>{step=3;action=0;mark();});
  }
  function move(sign){
    stop();direction=sign;before={f,a};f=sign===1?shift(f):[...f.slice(1),f[0]];a=analysis(f);action=2;step=0;
    clock.start(1850,t=>{step=t*3;},()=>{before=null;action=0;step=3;mark();});
  }
  on('click',e=>{
    const b=e.target.closest('button');
    if(!b)return;
    if(b.hasAttribute('data-reset'))reset();
    if(b.dataset.mode){stop();mode=b.dataset.mode;mark();draw();}
    if(b.dataset.k!==undefined){stop();k=+b.dataset.k;mark();draw();}
    if(b.hasAttribute('data-play'))play();
    if(b.hasAttribute('data-shift'))move(+b.dataset.shift);
    if(b.hasAttribute('data-circle')){
      const from=circle;stop();closed=!closed;mark();clock.start(850,t=>{circle=mix(from,Number(closed),smooth(t));});
    }
  });
  on('change',e=>{
    if(e.target.hasAttribute('data-size')){
      stop();n=+e.target.value;f=initial(n);a=analysis(f);k=1;l=2;cards();mark();draw();
    }
    if(e.target.hasAttribute('data-other')){stop();l=+e.target.value;mark();draw();}
  });
  function handle(id,p,z,s,kind='ink'){
    const q=tip(p,z,s);
    handles.push({id,p:q,origin:p,s,edit:true});
    return dot(q,id===selected?5:3.3,`handle ${kind}`)+dot(q,12,'grab',`data-handle="${id}"`);
  }
  function draw(){
    if(!f)return;
    handles.length=0;
    const m=width<460?15:34, gap=(width-2*m)/n;
    const xs=j=>m+(j+.5)*gap;
    const length=Math.min(width-48,248);
    const place=j=>{
      if(circle<1e-6)return point(xs(j),77);
      const arc=tau*circle,t=(j+.5)/n-.5, q=arc*t;
      const bent=point(width*.5+length*Math.sin(q)/arc,77+length*(1-Math.cos(q))/arc);
      return point(mix(xs(j),bent.x,circle),bent.y);
    };
    const field=Math.min(49,gap*.47), coeff=Math.min(86,gap*1.32);
    const resultX=width*.70, stage=196;
    const axis=(y)=>line(point(m,y),point(width-m,y),'rule');
    let ink=label(point(m,20),'場所ごとの函数値','caption')+
      path(Array.from({length:97},(_,i)=>place(i*n/96-.5)),'rule');
    for(let j=0;j<n;j++){
      const p=place(j), from=before?.f[j]??f[j];
      let anchor=p,z=f[j];
      if(action===2&&before){
        const next=place((j+direction+n)%n), t=time(step,0,1.45);
        anchor=point(mix(p.x,next.x,t),mix(p.y,next.y,t)+(j===(direction===1?n-1:0)?35:10)*Math.sin(Math.PI*t));
        z=from;
        ink+=arrow(p,from,field,'ghost');
      }
      ink+=plane(p,Math.min(8,gap*.23))+arrow(anchor,z,field,'ink',`data-value="${j}"`);
      if(!before)ink+=handle('f:'+j,p,f[j],field);
    }
    ink+=label(point(m,174),'複素係数 · 拡大表示','caption')+axis(stage+18);
    for(let j=0;j<n;j++){
      const p=point(xs(j),stage+18);
      let z=a[j];
      if(before&&action===2){
        ink+=arrow(p,before.a[j],coeff,'ghost');
        z=mul(before.a[j],cis(-direction*tau*signed(j,n)/n*time(step,1.55,3)));
      }
      const color=colors[j];
      ink+=plane(p,Math.min(9,gap*.25))+arrow(p,z,coeff,'ink',`data-coefficient="${j}" style="color:${color}"`);
      if(!before)ink+=handle('a:'+j,p,a[j],coeff,j===k?'scale':'ink');
      ink+=label(point(p.x,241),signed(j,n),'micro','middle');
      if(j===k)ink+=line(point(p.x-7,247),point(p.x+7,247),'axis accent');
    }
    const row=325, selectedK=mode==='orth'?inner(k,l,n):modulates(f,k);
    if(mode==='mix'){
      ink+=label(point(m,278),'各点で頭尾をつなぐ','caption');
      const piles=f.map((_,j)=>accumulate(terms(a,j)));
      const extent=Math.max(1,...piles.flat().map(norm));
      const sumScale=Math.min(42,gap*.62)/extent;
      for(let j=0;j<n;j++){
        const p=point(xs(j),row+28);
        const contributions=terms(a,j), points=piles[j];
        ink+=dot(p);
        contributions.forEach((z,i)=>{ink+=arrow(tip(p,points[i],sumScale),z,sumScale,'ink',`style="color:${colors[i]};opacity:${i===k?1:.63}"`);});
        ink+=arrow(p,f[j],sumScale,'ink',`data-sum="${j}"`);
      }
      const sampleJ=selected.startsWith('f:')?+selected.split(':')[1]:Math.floor(n/3);
      const p=point(width*.39,456), chain=piles[sampleJ], bigger=Math.min(width*.16,70)/Math.max(1,...chain.map(norm));
      ink+=label(point(m,415),`点 ${sampleJ} の内訳`,'caption')+plane(p,24);
      terms(a,sampleJ).forEach((z,i)=>{ink+=arrow(tip(p,chain[i],bigger),z,bigger,'ink',`style="color:${colors[i]}"`);});
      ink+=arrow(p,f[sampleJ],bigger,'ink');
      const basisSize=Math.min(16,width*.035), basisX=width*.57, basisSpan=width*.41;
      ink+=label(point(basisX,415),`指標 k = ${signed(k,n)}`,'caption');
      for(let j=0;j<n;j++){
        const base=point(basisX+basisSpan*(j+.5)/n,460);
        ink+=dot(base,1.2)+arrow(base,character(k,j,n),basisSize,'shift',`data-basis="${j}"`);
      }
    }else{
      const animationStep=action===1?step:3;
      const turn=mode==='orth'?1:time(animationStep,0,1);
      const chain=accumulate(selectedK);
      const travel=time(animationStep,1,2), average=time(animationStep,2,3);
      const maxX=Math.max(0,...chain.map(z=>z[0])),minX=Math.min(0,...chain.map(z=>z[0]));
      const maxY=Math.max(0,...chain.map(z=>z[1])),minY=Math.min(0,...chain.map(z=>z[1]));
      const s=Math.min(38,(width*.54)/(maxX-minX+1),90/(maxY-minY+1));
      const base=point(width*.38-(minX+maxX)*s/2,420+(minY+maxY)*s/2);
      ink+=label(point(m,278),mode==='orth'?'二つの回り方の差':'回してから、順に足す','caption');
      selectedK.forEach((v,j)=>{
        const staticAt=point(xs(j),row);
        const pv=mode==='orth'?v:mul(f[j],cis(-tau*signed(k,n)*j/n*turn));
        const join=tip(base,chain[j],s);
        const q=point(mix(staticAt.x,join.x,travel),mix(staticAt.y,join.y,travel));
        if(mode==='analysis')ink+=arrow(staticAt,f[j],field,'ghost');
        else ink+=dot(staticAt);
        ink+=arrow(q,pv,mix(field,s,travel),j%2?'shift':'gold');
      });
      const combined=chain.at(-1), averageBase=point(resultX+width*.12,425);
      const ar=scale(combined,mix(1,1/n,average));
      const coefficientBase=point(xs(k),stage+18);
      ink+=dot(base)+plane(averageBase,23);
      if(travel>.98){
        ink+=arrow(base,combined,s,'ink');
        ink+=arrow(averageBase,ar,Math.min(s,30/Math.max(1,norm(combined))),'scale','data-average');
        if(mode==='analysis'&&action===1&&average>.66){
          const t=time(average,.66,1);
          const place=point(mix(averageBase.x,coefficientBase.x,t),mix(averageBase.y,coefficientBase.y,t));
          ink+=arrow(place,a[k],mix(Math.min(s,30/Math.max(1,norm(combined))),coeff,t),'gold');
        }
      }
      ink+=label(point(averageBase.x,485),'1/n 倍','micro','middle');
    }
    layer.innerHTML=ink;
  }
  interaction(svg,signal,handles,(h,p)=>{
    const re=(p.x-h.origin.x)/h.s, im=(h.origin.y-p.y)/h.s;
    const z=scale([re,im],Math.min(1,1.7/Math.max(.001,Math.hypot(re,im))));
    const [kind,index]=h.id.split(':');
    if(kind==='a'){a[+index]=z;f=synthesis(a);}
    else {f[+index]=z;a=analysis(f);}
    draw();
  },h=>{selected=h.id;mark();draw();},h=>{stop();selected=h.id;});
  const resize=new ResizeObserver(()=>{
    width=svg.clientWidth;height=svg.clientHeight;svg.setAttribute('viewBox',`0 0 ${width} ${height}`);draw();
  });
  resize.observe(svg);reset();root.dataset.ready='true';
  return {destroy(){abort.abort();clock.cancel();resize.disconnect();root.replaceChildren();}};
}
