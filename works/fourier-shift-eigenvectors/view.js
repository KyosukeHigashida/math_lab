import { arc, character, compare, fit, irregular, local, norm, polar, unit } from './model.js';
import { arrow, clamp, dot, frameClock, interaction, label, line, mix, path, plane, point, smooth, tip } from './media/ink.js';

const tau=2*Math.PI;
const numbers=[6,8,12];
const options=values=>values.map(([id,name])=>`<option value="${id}">${name}</option>`).join('');
export async function mount(root) {
  const controller=new AbortController();
  const {signal}=controller;
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  root.dataset.curve='0';
  root.style.setProperty('--f-height','476px');
  root.innerHTML=`<div class="f-controls">
    <button type="button" data-mode="compare" aria-pressed="true">移動と倍率</button>
    <button type="button" data-mode="seam" aria-pressed="false">両端をつなぐ</button>
    <label>点数 <select data-size>${options(numbers.map(x=>[x,x]))}</select></label>
    <button type="button" class="end" data-reset aria-label="初期状態へ戻す">↺</button>
  </div>
  <div class="f-controls" data-tools>
    <label data-comparison>函数 <select data-example-choice>${options([['irregular','不規則'],[0,'指数 0'],[1,'指数 1'],[2,'指数 2'],[-1,'指数 −1']])}</select></label>
    <button type="button" data-comparison data-shift>1 点ずらす</button>
    <label data-comparison>重ねる点 <select data-fit aria-label="一致させる点"></select></label>
    <label data-stitch hidden>厳密な根 <select data-root aria-label="厳密な根を選択"></select></label>
    <button type="button" data-bend aria-pressed="false">円周へ</button>
  </div>
  <svg class="f-canvas" tabindex="0" aria-label="複素ベクトル。矢印キーで先端を動かし、角括弧キーで対象を選びます。"><g></g></svg>
  <p class="f-readout" role="status"></p>`;
  const get=s=>root.querySelector(s),svg=get('svg'),layer=get('svg g'),message=get('.f-readout');
  const handles=[];
  let width=740,height=476,n=8,values,lambda,r,a,mode='compare',curve=0,folded=false,phase=0,applied=false;
  let base=null,active='',exact=true,amplitude=[1,0];
  const clock=frameClock(draw,motion);
  const read=()=>mode==='compare'?compare(values,lambda):local(n,r,a);
  function mark() {
    const result=read();
    root.dataset.mode=mode;
    root.dataset.size=String(n);
    root.dataset.match=String(result.match);
    root.dataset.closed=String(folded);
    const error=mode==='compare'?result.error:result.closure;
    if(mode==='compare'){
      message.textContent=result.zero?'すべて零。非零の固有函数の比較を表示します。':result.match
        ?`全 ${n} 点で一致   ·   残差 ${error.toExponential(1)}`
        :`一致 ${result.differences.filter(z=>norm(z)<1e-9).length} / ${n} 点   ·   RMS ${error.toFixed(3)}`;
    } else {
      const state=result.match?(exact?'端の値が一致 · 厳密な根':'端の値が数値精度で一致'):'端の値が異なる';
      message.textContent=`${state}   ·   差の長さ ${error.toPrecision(3)}   ·   比の長さ ${norm(r).toFixed(3)}`;
    }
  }
  function settle(){mark();draw();}
  function stop(){clock.cancel();applied ||= phase>0; phase=applied?1:0;}
  function optionsForSize(){
    get('[data-fit]').innerHTML='<option value="">点を選ぶ</option>'+options(Array.from({length:n},(_,j)=>[j,j]));
    get('[data-root]').innerHTML='<option value="">自由</option>'+options(Array.from({length:n},(_,j)=>[j,`角 ${j}/${n} 周`]));
  }
  function setExample(choice) {
    stop();
    const example=choice==='irregular';
    values=example?irregular(n):character(n,+choice,amplitude);
    lambda=example?[.39,.68]:unit(-Number(choice),n);
    applied=true;phase=1;base=null;
    get('[data-fit]').value='';settle();
  }
  function controls(){
    for(const button of root.querySelectorAll('[data-mode]'))button.setAttribute('aria-pressed',String(button.dataset.mode===mode));
    for(const el of root.querySelectorAll('[data-comparison],[data-stitch]'))el.hidden=mode==='compare'?el.hasAttribute('data-stitch'):el.hasAttribute('data-comparison');
    get('[data-bend]').textContent=folded?'線分へ':'円周へ';
    get('[data-bend]').setAttribute('aria-pressed',String(folded));
  }
  function bend(target) {
    if(mode==='compare'&&!applied && phase) stop();
    folded=target===1;controls();mark();
    const previous=curve;
    clock.start(850,t=>{curve=mix(previous,target,smooth(t));});
  }
  function runShift() {
    applied=true;
    clock.start(1150,t=>{phase=t;},mark);
  }
  function reset() {
    clock.cancel();amplitude=[1,0];n=8;curve=0;folded=false;mode='compare';r=polar(tau/9,.99);a=[.88,.28];exact=false;active='';
    get('[data-size]').value='8';get('[data-example-choice]').value='irregular';
    optionsForSize();controls();setExample('irregular');
  }
  const on=(type,fn)=>root.addEventListener(type,fn,{signal});
  on('click',e=>{
    const b=e.target.closest('button');
    if(!b)return;
    if(b.hasAttribute('data-reset')) reset();
    if(b.dataset.mode){stop();mode=b.dataset.mode;controls();settle();}
    if(b.hasAttribute('data-bend')) bend(folded?0:1);
    if(b.hasAttribute('data-shift')) runShift();
  });
  on('change',e=>{
    const el=e.target;
    if(el.hasAttribute('data-size')){
      n=+el.value;optionsForSize();setExample(get('[data-example-choice]').value);exact=false;settle();
    }
    if(el.hasAttribute('data-example-choice'))setExample(el.value);
    if(el.hasAttribute('data-fit')&&el.value!==''){
      const z=fit(values,+el.value);
      if(z){lambda=z;applied=true;phase=1;settle();}
      else message.textContent='この点の函数値は零。別の点を選べます。';
    }
    if(el.hasAttribute('data-root')&&el.value!==''){
      r=unit(+el.value,n);exact=true;settle();
    }
  });
  function handle(id,p,z,s,kind='ink',dimension=3.5){
    const q=tip(p,z,s),selected=id===active;
    handles.push({id,p:q,z,origin:p,s,edit:true});
    return dot(q,selected?5:dimension,`handle ${kind}`)+dot(q,13,'grab',`data-handle="${id}"`);
  }
  function draw(){
    if(!values)return;
    handles.length=0;
    const result=read(),pad=width<430?18:36;
    const xs=(j,count=n)=>pad+(width-2*pad)*(j+.5)/count;
    const s=Math.min(35,(width-2*pad)/n*.54);
    const horizontal=(y)=>line(point(pad,y),point(width-pad,y),'rule');
    let ink='';
    if(mode==='compare'){
      const ys=[63,174,251,328];
      const names=['元の函数','隣へ移す','その場で回す・伸ばす','重ね合わせ'];
      const beta=tau*curve;
      const arcLength=Math.min(width-2*pad-15,310);
      const at=j=>{
        const [x,y]=arc(j/n-.5,beta,arcLength);
        const from=pad+17+(width-2*pad-34)*j/n;
        return point(mix(from,width/2+x,curve),ys[0]+y);
      };
      ink+=label(point(pad,ys[0]-32),names[0],'caption')+
        path(Array.from({length:97},(_,i)=>at(i*n/96)),'rule');
      for(let j=0;j<=n;j++){
        if(j===n&&curve>.999999)continue;
        const p=at(j), z=values[j%n];
        if(j<n){
          ink+=label(point(p.x,p.y+19),j,'micro','middle');
          ink+=plane(p,Math.max(6,s*.52))+arrow(p,z,s,'ink',`data-value="${j}" data-re="${z[0]}" data-im="${z[1]}"`);
          if(base?.id===j)ink+=arrow(p,base.value,s,'ghost');
          ink+=handle('value:'+j,p,z,s);
        }else ink+=arrow(p,z,s,'ghost','data-duplicate');
      }
      const end=point(at(n).x,at(n).y+23);
      handles.push({id:'bend',p:end,z:[0,0],origin:end,s:1,edit:true,initial:curve});
      ink+=dot(end,5,'handle shift')+dot(end,15,'grab','data-handle="bend"');
      if(curve>.03)ink+=label(point(width-pad,25),'端点は 0 の複製','micro','end');
      ink+=`<g opacity="${1-.86*curve}">`;
      ys.slice(1).forEach((y,i)=>{ink+=label(point(pad,y-32),names[i+1],'caption')+horizontal(y);});
      const t=smooth(clamp(phase/.84,0,1));
      for(let j=0;j<n;j++){
        const x=xs(j), p=point(x,ys[1]), q=point(x,ys[2]), both=point(x,ys[3]);
        ink+=dot(p)+arrow(p,values[j],s,'ghost')+dot(q)+arrow(q,values[j],s,'ghost');
        ink+=arrow(q,result.multiplied[j],s,'scale');
        const next=(j+1)%n;
        const x1=xs(next),wrap=j===n-1;
        const move=point(mix(x,x1,t),ys[1]+(wrap?37:7)*Math.sin(Math.PI*t));
        if(wrap&&phase>0&&phase<1)ink+=path(Array.from({length:24},(_,i)=>point(mix(x,x1,i/23),ys[1]+37*Math.sin(Math.PI*i/23))),'trace');
        ink+=arrow(move,values[j],s,'shift',`data-moving="${j}"`);
        ink+=arrow(both,result.multiplied[j],s,'scale');
        if(applied&&phase>=.82){
          const diff=result.differences[j], good=norm(diff)<1e-10;
          ink+=arrow(both,result.moved[j],s,good?'ink':'shift');
          if(good)ink+=dot(tip(both,result.moved[j],s),3.5,'handle shift',`data-agreement="${j}"`);
          else ink+=arrow(tip(both,result.multiplied[j],s),diff,s,'gold difference',`data-difference="${j}"`);
        }
      }
      ink+='</g>';
      const cp=point(width*.51,421),cs=22;
      ink+=label(point(cp.x-55,387),'倍率 λ','caption','end')+plane(cp,27,'axis',true)+dot(cp,22,'axis');
      ink+=arrow(cp,lambda,cs,'scale')+handle('lambda',cp,lambda,cs,'scale');
      if(get('[data-example-choice]').value!=='irregular'){
        const initial=point(width*.79,421);
        ink+=label(point(initial.x,385),'初項 a','caption','middle')+plane(initial,25);
        ink+=arrow(initial,amplitude,cs,'shift')+handle('amplitude',initial,amplitude,cs,'shift');
      }
      if(result.match&&applied&&phase>=.82)ink+=line(point(pad,358),point(width-pad,358),'rule accent');
    } else {
      const samples=result.values;
      const rscale=Math.min(width-56,590);
      const beta=tau*curve, center=point(width/2,75);
      const pos=t=>{const [x,y]=arc(t,beta,rscale);return point(center.x+x,center.y+y);};
      const isSeam=curve>1-1e-7;
      const largest=Math.max(1,...samples.map(norm));
      const fieldScale=Math.min(28,Math.max(14,width/23))/largest;
      ink+=path(Array.from({length:129},(_,j)=>pos(j/128-.5)),'axis accent');
      ink+=label(point(pad,23),'一つの比で生成する','caption');
      const last=pos(.5);
      for(let j=0;j<=n;j++){
        if(j===n&&isSeam&&result.match)continue;
        const p=pos(j/n-.5);
        ink+=plane(p,j===0||j===n?9:4);
        ink+=arrow(p,samples[j],fieldScale,j===n?'scale':'ink',`data-sample="${j}" data-re="${samples[j][0]}" data-im="${samples[j][1]}"`);
        if(j===0||j===n)ink+=dot(p,3.3,j===n?'handle scale':'handle ink');
        if(j===0)ink+=handle('seed',p,a,fieldScale);
      }
      if(isSeam&&!result.match)
        ink+=arrow(tip(last,samples[0],fieldScale),result.difference,fieldScale,'gold difference','data-seam-difference');
      {
        const pane=point(width*.20,345),power=point(width*.49,345),seam=point(width*.80,345);
        const k=Math.min(38,width/12),pwr=samples[n];
        const ss=k/Math.max(1.3,norm(a),norm(pwr)),ps=k/Math.max(1.2,norm(pwr)/norm(a));
        const span=Math.min(40,width/8);
        ink+=horizontal(274)+plane(pane,span)+plane(power,span)+plane(seam,span);
        ink+=label(point(pane.x,297),'隣接比 r','caption','middle')+label(point(power.x,297),'累乗 rⁿ','caption','middle')+label(point(seam.x,297),'端の値','caption','middle');
        for(let j=0;j<n;j++)ink+=dot(tip(pane,unit(j,n),k),1.9,'handle gold');
        ink+=dot(pane,k,'axis')+dot(power,ps,'axis')+dot(tip(power,[1,0],ps),3,'handle gold');
        ink+=arrow(pane,r,k,'scale')+handle('r',pane,r,k,'scale');
        const powered=polar(n*Math.atan2(r[1],r[0]),norm(r)**n);
        ink+=arrow(power,powered,ps,'shift')+arrow(seam,a,ss,'ink');
        if(!result.match||!isSeam)ink+=arrow(seam,pwr,ss,'scale');
        if(!result.match)ink+=arrow(tip(seam,a,ss),result.difference,ss,'gold difference');
        else ink+=dot(tip(seam,a,ss),4,'handle shift');
        ink+=label(point(seam.x,421),result.match?'一致':'差を残す','micro','middle');
      }
      const end=point(last.x,last.y+23);
      handles.push({id:'bend',p:end,z:[0,0],origin:end,s:1,edit:true,initial:curve});
      ink+=dot(end,6,'handle shift')+dot(end,18,'grab','data-handle="bend"');
    }
    root.dataset.curve=String(curve);
    layer.innerHTML=ink;
  }
  interaction(svg,signal,handles,(h,p)=>{
    const [x,y]=[(p.x-h.origin.x)/h.s,(h.origin.y-p.y)/h.s];
    if(h.id==='bend'){
      curve=clamp((h.initial??0)+(p.y-h.origin.y)/135,0,1);
      folded=curve>.999;controls();draw();return;
    }
    const limit=2;
    const z=polar(Math.atan2(y,x),Math.min(limit,Math.hypot(x,y)));
    if(h.id==='lambda'){lambda=z;applied=true;phase=1;}
    if(h.id==='amplitude'&&norm(z)>.025){
      const k=+get('[data-example-choice]').value;
      amplitude=z;values=character(n,k,amplitude);
      lambda=unit(-k,n);applied=true;phase=1;base=null;
    }
    if(h.id==='r'){r=z;exact=false;get('[data-root]').value='';}
    if(h.id==='seed'&&norm(z)>.04)a=z;
    if(h.id.startsWith('value:'))values[+h.id.split(':')[1]]=z;
    draw();
  },h=>{active=h.id;settle();},h=>{
    if(h.id==='bend')clock.cancel();else stop();
    active=h.id;
    if(h.id.startsWith('value:')){const id=+h.id.split(':')[1];base={id,value:[...values[id]]};}
  });
  const resize=new ResizeObserver(()=>{
    width=Math.round(svg.clientWidth);height=svg.clientHeight;
    svg.setAttribute('viewBox',`0 0 ${width} ${height}`);draw();
  });
  resize.observe(svg);
  reset();
  root.dataset.ready='true';
  return {destroy(){controller.abort();clock.cancel();resize.disconnect();root.replaceChildren();}};
}
