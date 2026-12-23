import { sum, scale, evolve, resultOf, phasePoint } from './model.js';

// Everything that outlives a frame is registered here, so destroy() leaves
// no animation, observer, worker or listener behind.
function lifetime() {
  const controller = new AbortController(), frames = new Set(), release = [];
  return {
    signal: controller.signal,
    onEnd: callback => release.push(callback),
    requestAnimationFrame(callback) {
      if (controller.signal.aborted) return 0;
      const id = window.requestAnimationFrame(time => { frames.delete(id); callback(time); });
      frames.add(id);
      return id;
    },
    cancelAnimationFrame(id) { frames.delete(id); window.cancelAnimationFrame(id); },
    end() {
      controller.abort();
      frames.forEach(id => window.cancelAnimationFrame(id));
      frames.clear();
      release.splice(0).forEach(callback => callback());
    },
  };
}

async function openStage(root, reason, markup) {
  const host = document.createElement('div');
  host.dataset.workSurface = reason;
  root.replaceChildren(host);
  const stage = host.attachShadow({ mode: 'open' });
  const sheet = document.createElement('link');
  sheet.rel = 'stylesheet';
  sheet.href = new URL('./media/stage.css', import.meta.url);
  const loaded = new Promise((resolve, reject) => {
    sheet.onload = resolve;
    sheet.onerror = () => reject(Error('Could not load ' + sheet.href));
  });
  const body = document.createElement('div');
  body.className = 'body';
  body.innerHTML = markup;
  stage.append(sheet, body);
  await loaded;
  return { host, stage, body };
}

const markup = `<section class="title"><div class="menu"><button id="reset">初期化</button><button id="read">しくみ</button></div>
<div class="count"><span>意見の数</span><div id="numbers" class="switch" aria-label="意見の数" role="group"></div></div></section>
<div class="work">
<section id="stage">
<div class="tools"><div class="switch" id="views" role="group" aria-label="表示方法">
<button data-mode="wave"><svg viewBox="0 0 24 24"><path d="M2 7Q7 3 12 7T22 7M2 12Q7 8 12 12T22 12M2 17Q7 13 12 17T22 17"/></svg>潮流</button>
<button data-mode="line"><svg viewBox="0 0 24 24"><path d="M2 17C8 17 12 6 22 6M2 7C10 7 13 19 22 19"/></svg>推移</button>
<button data-mode="tri"><svg viewBox="0 0 24 24"><path d="M12 3 2 20h20zM7 11.5h10l-5 8.5z"/></svg>三角図</button></div>
<label class="horizon"><select id="limit" aria-label="話し合いの回数"><option value="20">20回</option><option selected value="40">40回</option><option value="80">80回</option><option value="160">160回</option></select></label>
</div>
<div id="scores"></div>
<div id="plot"><canvas id="base"></canvas><canvas id="live" aria-label="支持率の時間変化"></canvas></div>
<div class="player">
<button class="round" id="play" aria-label="一時停止"></button>
<button id="back" aria-label="1回戻る"><svg viewBox="0 0 24 24"><path d="M7 5v14M18 5 9 12l9 7z"/></svg></button>
<button id="next" aria-label="1回進む"><svg viewBox="0 0 24 24"><path d="M17 5v14M6 5l9 7-9 7z"/></svg></button>
<input type="range" min="0" max="40" step="1" value="0" id="time" aria-label="話し合いの回数を指定">
<output id="tick"></output></div>
<div class="caption" id="cap"></div>
</section>
<aside>
<div id="tabs"><button data-tab="phase">相図</button><button data-tab="types">人の割合</button><button data-tab="support">初期支持率</button></div>
<section id="phase">
<div class="phasetop"><span>バランサー <b id="bval"></b></span><span id="endLabel"></span></div>
<div id="map" tabindex="0" role="group" aria-label="相図。左右キーで天邪鬼、上下キーでバランサーを調整" aria-describedby="readout">
  <canvas id="field"></canvas>
  <div id="readout"><strong id="winner"></strong><span id="finalShare"></span></div>
  <div id="marker"><i></i></div>
</div>
<div class="phasebottom"><span id="free"></span><span>天邪鬼 <b id="cval"></b></span></div>
<p id="hint">色は最終回の首位、灰色は同率。白い輪を動かすと、世論の推移が変わります。</p>
<p class="goal" id="goal" role="status"></p>
</section>
<div id="settings"></div>
</aside></div>
<section class="examples"><h2>条件を試す</h2><div id="cases">
<button>三派の逆転</button><button>BとCが同率</button><button>Bへ0.1ポイント</button><button>天邪鬼の振動</button><button>四派の攻防</button><button>バランサー30%</button>
</div></section>
<dialog id="guide"><form method="dialog"><button class="close" aria-label="閉じる"><svg viewBox="0 0 24 24"><path d="m5 5 14 14M19 5 5 19"/></svg></button></form>
<h2>3人の話し合い</h2>
<p>毎回、組み合わせを変えて3人で話す。色は支持する意見、帯の厚みはその支持率。帯を横になぞると、その回の数字を読めます。</p>
<p>相図の横軸は天邪鬼、縦軸はバランサーの割合です。各派の固定支持者と初期支持率はそのままに、残りを日和見主義者と分け合います。斜辺では日和見主義者がゼロになります。</p>
<p>色は選んだ最終回で首位の派。明るいほど2位との差が大きく、灰色は同率です。白い輪は矢印キーで1ポイントずつ、Shiftを押しながらなら0.1ポイントずつ動かせます。</p>
<dl>
<dt>日和見主義者</dt><dd>卓で2人以上が支持した意見に合わせる。</dd>
<dt>固定支持者（頑固者）</dt><dd>何度話しても自分の意見を変えない。</dd>
<dt>天邪鬼</dt><dd>卓の多数派を避け、他の派から均等に選ぶ。</dd>
<dt>バランサー</dt><dd>ふだんは多数決に従う。固定支持者が同席したら、その人たちの意見を避け、残りから均等に選ぶ。</dd></dl>
<p>多数派が決まらないときは元の意見を保ちます。バランサーは固定支持者がいればそちらを優先し、選べる派がないときだけ元の意見を保ちます。</p>
<p>「人の割合」を動かすと、同じ初期支持率から再計算します。固定支持が初期支持率を超えた場合は、初期支持率も連動します。「初期支持率」で各派の固定支持を個別に指定できます。</p><p>天邪鬼やバランサーを増やすと、まず日和見主義者が減ります。日和見主義者を直接動かすと、他の3種類が比率を保ちながら増減します。合計は常に100%です。</p>
</dialog>`;

export async function mount(root) {
const life=lifetime(),{requestAnimationFrame}=life;
const {stage}=await openStage(root,'暗い水面の上で、支持率の帯と相図を光る線で描く盤',markup);
const watchSize=(element,callback)=>{
  const observer=new ResizeObserver(callback);
  observer.observe(element);life.onEnd(()=>observer.disconnect());
};
const $=id=>stage.getElementById(id), names='ABCDE',cols=['#65e6d3','#ffae77','#b09bff','#ed7fa9','#d8df7c'];
const clamp=(a,l=0,h=1)=>Math.max(l,Math.min(h,a)),fmt=x=>(x/10).toFixed(1).replace(/\.0$/,'');
const presets=[
 [[120,450,430],[120,0,0],70,160],
 [[120,440,440],[120,0,0],0,0],
 [[120,441,439],[120,0,0],0,0],
 [[670,330],[0,0],940,0],
 [[90,330,310,270],[90,0,0,0],45,65],
 [[120,450,430],[120,0,0],70,300]];
const icons=[
'M18 6A8 8 0 1 1 6 6M12 3v13M7 11l5 5 5-5',
'M5 6h14M12 6v14M6 15l6 5 6-5M9 3a3 3 0 1 0 6 0',
'M3 16c8 0 9-10 17-10m-4-4 4 4-4 4M21 18c-7 0-10-10-18-10m4-4L3 8l4 4',
'M12 3v17M6 21h12M3 6h18M6 6l-4 9h8L6 6m12 0-4 9h8L18 6M2 15q4 5 8 0m4 0q4 5 8 0',
'M2 7q5-4 10 0t10 0M2 12q5-4 10 0t10 0M2 17q5-4 10 0t10 0'];
const icon=i=>'<svg viewBox="0 0 24 24"><path d="'+icons[i]+'"/></svg>';
let S,tab='phase',mode='wave',fixedEditor=false,N=40,T=0,playing=true,path=[],W,H,dpr,chosen=0,dirty=true,repaint=true,rows=[],origin=null;
const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const mark=(b,v)=>b.setAttribute('aria-pressed',String(v));
const range=(el,n)=>{el.value=n;el.style.setProperty('--val',100*n/+el.max+'%')};
function split(a,n){
  const v=scale(a,n),out=v.map(x=>Math.floor(x+1e-9));
  let missing=n-sum(out);
  v.map((x,i)=>[i,x-out[i]]).sort((x,y)=>y[1]-x[1]).forEach(([i])=>{if(missing-->0)out[i]++});
  return out
}
function atLeast(p,a){
  const q=p.map((x,i)=>Math.max(x-a[i],0));
  if(sum(q)===1000-sum(a))return p.slice();
  return split(q,1000-sum(a)).map((v,i)=>v+a[i]);
}
function fit(s,priority){
  const rest=1000-sum(s.a);
  if(s.c+s.b>rest){
    if(priority==='c')s.b=rest-s.c;
    else if(priority==='b')s.c=rest-s.b;
    else [s.c,s.b]=split([s.c,s.b],rest);
  }
  s.p=atLeast(s.ideal,s.a)
}
function modify(k,v,o){
  let s=structuredClone(o),a=s.a,i=+k.slice(1);
  if(k==='f'){
    const remain=1000-v,part=sum(s.a)+s.c+s.b?split([sum(s.a),s.c,s.b],remain):[0,remain,0];
    s.a=sum(a)?split(a,part[0]):a;s.c=part[1];s.b=part[2];
  }else if(k==='a'){
    s.a=sum(a)?split(a,v):a.map((_,j)=>j?0:v);
  }else if(k==='c'||k==='b'){
    s[k]=v;
    if(v+sum(a)>1000)s.a=split(a,1000-v)
  }else if(k[0]==='a'){
    if(sum(a)-a[i]+v>1000){
      let rest=split(a.filter((_,j)=>j!==i),1000-v);
      a.forEach((_,j)=>{if(i!==j)a[j]=rest.shift()})
    }
    a[i]=v
  }else{
    let max=1000-sum(a)+a[i];v=clamp(v,a[i],max);
    let rest=split(s.p.map((x,j)=>x-a[j]).filter((_,j)=>j!==i),max-v);
    s.p=a.map((x,j)=>i===j?v:x+rest.shift())
  }
  if(k[0]==='p')s.ideal=s.p.slice();
  fit(s,k);S=s;change()
}
function settings(){
  $('phase').hidden=tab!=='phase';
  let el=$('settings'); el.className=tab==='types'?'':'support';el.replaceChildren();rows=[];origin=null;
  for(let b of $('tabs').children)mark(b,b.dataset.tab===tab);
  function row(k,title,help,symbol,col){
    let d=document.createElement('div');d.className='row'+(k==='f'?' auto':'');
    if(col)d.style.setProperty('--col',col);
    d.innerHTML='<div class="rlabel"><label for="r'+k+'">'+symbol+title+'</label><div class="value">'+('<input type="number" min="0" max="100" step="0.1" inputmode="decimal" aria-label="'+title+'の割合（%）">')+'%</div></div>'+(help?'<p></p>':'')+('<input type="range" id="r'+k+'" min="0" max="1000" step="1">');
    el.append(d);
    let field=d.querySelector('.value>*'),slider=d.querySelector('input[type=range]'),note=d.querySelector('p');
    if(note)note.textContent=help;
    rows.push({k,slider,field,note});
    if(!slider)return;
    slider.onpointerdown=()=>{origin=structuredClone(S)};
    slider.onpointerup=slider.onpointercancel=slider.onlostpointercapture=()=>{
      if(origin&&mode==='wave')dirty=true;
      origin=null
    };
    slider.oninput=()=>modify(k,+slider.value,origin||S);
    field.onfocus=()=>field.select();
    field.onchange=()=>{if(field.value!=='')modify(k,clamp(Math.round(+field.value*10),0,1000),S);sync()};
    field.onkeydown=e=>{if(e.key==='Enter')field.blur()}
  }
  if(tab==='phase'){sync();return}
  if(tab==='types'){
    row('a','固定支持者','支持を変えない',icon(1));
    row('c','天邪鬼','卓の多数派を避ける',icon(2));
    row('b','バランサー','固定支持者がいれば、その派を避ける',icon(3));
    row('f','日和見主義者','卓の多数派に合わせる',icon(4),'#a4ddda');
    el.insertAdjacentHTML('beforeend','<div class="assign">固定支持者以外の役割<label class="mode"><select id="assign" aria-label="固定支持者以外の役割"><option value="0">毎回抽選</option><option value="1">各人で固定</option></select></label></div>');
    $('assign').value=+S.perm;$('assign').onchange=e=>{S.perm=!!+e.target.value;change()}
  }else{
    el.insertAdjacentHTML('beforeend','<div class="smallrow"><span>'+(fixedEditor?'各派の固定支持':'全体の支持（固定を含む）')+'</span><button id="edit">'+(fixedEditor?'全体を調整':'固定を調整')+'</button></div><p class="sub">'+(fixedEditor?'固定支持者の割合を全人口に対して指定。':'固定支持を下限に、残りを他派と配分。')+'</p>');
    $('edit').onclick=()=>{fixedEditor=!fixedEditor;settings()};
    S.p.forEach((_,i)=>row((fixedEditor?'a':'p')+i,names[i]+' 派','','',cols[i]));
    el.insertAdjacentHTML('beforeend','<div class="smallrow"><span id="total"></span><button id="equal">'+(fixedEditor?'固定をゼロに':'流動票を等分')+'</button></div>');
    $('equal').onclick=()=>{if(fixedEditor){S.a.fill(0);S.p=S.ideal.slice()}else{S.p=split(S.a.map(()=>1),1000-sum(S.a)).map((x,i)=>x+S.a[i]);S.ideal=S.p.slice()}change()}
  }
  sync()
}
function sync(){
  phase.update();
  const vals={a:sum(S.a),b:S.b,c:S.c,f:1000-sum(S.a)-S.c-S.b};
  for(let {k,slider,field,note} of rows){
    let v=k.length===1?vals[k]:S[k[0]][+k[1]];
    if(slider&&slider.getAttribute('aria-valuetext')!==fmt(v)+'%'){range(slider,v);slider.setAttribute('aria-valuetext',fmt(v)+'%')}else if(slider&&+slider.value!==v)range(slider,v)
    if(field.value!==fmt(v))field.value=fmt(v);
    if(k==='a')note.textContent=(S.a.map((x,i)=>x?names[i]+' '+fmt(x)+'%':'').filter(Boolean).join('  ')||'支持を変えない')+(vals.a?' が固定':'')
  }
  if($('total'))$('total').textContent='固定支持の合計　'+fmt(vals.a)+'%';
  [...$('cases').children].forEach((b,i)=>mark(b,i===chosen));
}
function change(){if(chosen>=0)chosen=-1;sync();dirty=true;repaint=true}
function updateCaption(){
  $('cap').textContent=mode==='tri'?'各頂点はその派が100%。白い輪を動かして初期支持率を変える。':mode==='wave'?'帯の厚みが支持率。横になぞると時間が動きます。':'縦軸は支持率。破線は天邪鬼とバランサーを全員、日和見主義者に替えた場合。'
}
function layout(){
  let m=S.p.length;
  if(m!==3&&mode==='tri')mode='wave';
  [...$('numbers').children].forEach((b,i)=>mark(b,i+2===m));
  for(let b of $('views').children){b.hidden=b.dataset.mode==='tri'&&m!==3;mark(b,b.dataset.mode===mode)}
  $('plot').classList.toggle('tri',mode==='tri');
  $('scores').className=m>3?'many':'';
  $('scores').innerHTML=S.p.map((_,i)=>'<div class="score" style="--col:'+cols[i]+'"><i>'+names[i]+'</i><strong><span></span><small>%</small></strong></div>').join('');
  updateCaption();settings();dirty=repaint=true
}
function pause(on){
  playing=!on;$('play').innerHTML='<svg viewBox="0 0 24 24"><path d="'+(playing?'M5 4h5v16H5zM14 4h5v16h-5z':'M6 3v18l15-9Z')+'"/></svg>';
  $('play').setAttribute('aria-label',playing?'一時停止':'再生')
}
function loadCase(i){
  let [p,a,c,b]=structuredClone(presets[i]);S={p,a,c,b,perm:false,ideal:p.slice()};chosen=i;held=0;
  if(i===3){mode='line';N=20}else if(N===20||i===0||i===5)N=40;
  $('limit').value=N;$('time').max=N;T=reduced?N:0;
  tab='phase';fixedEditor=false;cutSupply();layout();pause(reduced);
}
for(let n=2;n<=5;n++){
  let b=document.createElement('button');b.textContent=n;$('numbers').append(b);b.onclick=()=>{
    if(n===S.p.length)return;
    function resize(a){let r=Array.from({length:n},(_,i)=>a[i]||0);r[0]+=sum(a)-sum(r);return r}
    let a=resize(S.a),q=S.p.map((x,i)=>x-S.a[i]);
    if(q.length<n)while(q.length<n){let j=q.indexOf(Math.max(...q)),y=Math.floor(q[j]/2);q[j]-=y;q.push(y)}
    else while(q.length>n){let x=q.pop();q[q.indexOf(Math.max(...q))]+=x}
    S.a=a;S.p=q.map((x,i)=>x+a[i]);S.ideal=S.p.slice();chosen=-1;layout()
  }
}
for(let b of $('views').children)b.onclick=()=>{mode=b.dataset.mode;layout()};
for(let b of $('tabs').children)b.onclick=()=>{tab=b.dataset.tab;fixedEditor=false;settings();repaint=dirty=true};
[...$('cases').children].forEach((b,i)=>b.onclick=()=>loadCase(i));
$('reset').onclick=()=>{mode='wave';loadCase(0)};
$('read').onclick=()=>{pause(true);$('guide').showModal()};
$('limit').onchange=e=>{N=+e.target.value;$('time').max=N;T=Math.min(N,T);phase.update();dirty=repaint=true};
$('play').onclick=()=>{if(!playing&&T>=N){T=0;cutSupply()}pause(playing)};
function seek(t){T=clamp(Math.round(t),0,N);pause(true);repaint=true}
$('time').oninput=e=>seek(+e.target.value);
$('next').onclick=()=>seek(Math.round(T)+1);$('back').onclick=()=>seek(Math.round(T)-1);
const base=$('base').getContext('2d'),live=$('live').getContext('2d');
let L,R,U,D,side,topY,botY,drag=null,oldTick=-1;
function resize(){
  const rect=$('plot').getBoundingClientRect();
  if(!rect.width||!rect.height)return;
  W=rect.width;H=rect.height;dpr=Math.min(devicePixelRatio,2);
  for(let ctx of [base,live]){
    ctx.canvas.width=Math.round(W*dpr);ctx.canvas.height=Math.round(H*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0)
  }
  referenceKey='';
  if(stream)stream.resize=true
  dirty=repaint=true
}
function line(ctx,pts,color,width=1,alpha=1,fill=false){
  ctx.beginPath();for(let i=0;i<pts.length;i++){let p=pts[i];if(!i)ctx.moveTo(...p);else ctx.lineTo(...p)}
  ctx.globalAlpha=alpha;ctx.lineWidth=width;
  if(fill){ctx.fillStyle=color;ctx.fill()}else{ctx.strokeStyle=color;ctx.stroke()}
  ctx.globalAlpha=1
}
function dot(ctx,x,y,r,c,a=1){
  ctx.globalAlpha=a;ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1
}
function label(ctx,text,x,y,color='#a0b2bf',align='center',size=12){
  ctx.fillStyle=color;ctx.font=size+'px system-ui';ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillText(text,x,y)
}
const xPos=t=>L+(R-L)*t/N,yPos=p=>D-(D-U)*p;
function derivatives(arr){
 return arr.map((r,t)=>r.map((v,i)=>{
   if(!t)return arr[1][i]-v;
   if(t===N)return v-arr[t-1][i];
   let l=v-arr[t-1][i],h=arr[t+1][i]-v;
   return l*h<=0?0:2*l*h/(l+h)
 }))
}
function sample(arr,ds,t){
  let j=Math.min(Math.floor(t),N-1),f=t-j,g=1-f;
  return scale(arr[j].map((v,i)=>Math.max(0,v*g*g*(1+2*f)+arr[j+1][i]*f*f*(1+2*g)+g*f*(g*ds[j][i]-f*ds[j+1][i]))),1)
}
function axes(){
  base.setLineDash([2,5]);
  for(let j=0;j<=4;j++){
    let x=xPos(N*j/4);
    line(base,[[x,U],[x,D]],'#aecada',.8,.28);
    label(base,''+(N*j/4),x,H-11)
  }
  base.setLineDash([]);
}
// The dashed reference is independent of both axes of the phase map.
// Keep it on the background and reuse the selected curve between ticks.
let referenceKey='',curves=[];
function curvePaths(values){
  const ds=derivatives(values),paths=S.p.map(()=>new Path2D());
  const steps=Math.max(3,Math.ceil((R-L)/(N*3)));
  const row=new Float64Array(paths.length);
  for(let t=0;t<N;t++){
    for(let k=0;k<steps;k++){
      const f=k/steps,g=1-f,x=xPos(t+f);
      let total=0;
      for(let i=0;i<row.length;i++){
        row[i]=Math.max(0,values[t][i]*g*g*(1+2*f)+values[t+1][i]*f*f*(1+2*g)+g*f*(g*ds[t][i]-f*ds[t+1][i]));
        total+=row[i];
      }
      for(let i=0;i<row.length;i++)paths[i].lineTo(x,yPos(row[i]/total));
    }
  }
  paths.forEach((c,i)=>c.lineTo(R,yPos(values[N][i])));
  return paths;
}
function plotLines(p,a){
  const key=JSON.stringify([S.p,S.a,N,W,H,dpr]);
  if(key!==referenceKey){
    referenceKey=key;
    base.clearRect(0,0,W,H);
    axes();
    for(let j=0;j<=4;j++){
      let y=yPos(j/4);line(base,[[L,y],[R,y]],'#aac4db',.8,.16);
      label(base,j*25+'%',L-8,y,undefined,'right');
    }
    base.save();base.setLineDash([4,5]);base.lineWidth=1.25;base.globalAlpha=.65;
    curvePaths(evolve(p,a,0,0,false,N)).forEach((c,i)=>{base.strokeStyle=cols[i];base.stroke(c)});
    base.restore();
  }
  curves=curvePaths(path);
}
const tau=2*Math.PI;
const waveTop=angle=>U+(D-U)*(.14+.081*Math.sin(angle*1.26+.33)+.035*Math.sin(angle*2.11-1.15));
function wave(ink){
  const fibers=[],fills=[];
  const n=Math.max(N*2,Math.ceil(W*(origin||phase.dragging ? .17:.32))),m=S.p.length,ds=derivatives(path),gap=H*.023;
  const tall=(D-U)*.72-gap*(m-1);
  const cache=Array.from({length:m},()=>[]);
  for(let k=0;k<=n;k++){
    let f=k/n,ang=f*tau,p=sample(path,ds,f*N);
    let y=waveTop(ang);
    for(let i=0;i<m;i++){
      let thick=tall*p[i];
      cache[i].push([xPos(N*f),y,thick,Math.sin(ang*1.52+.6*i),Math.cos(ang*2.36+i*1.7),Math.sin(ang*3.2-.7*i)]);
      y+=thick+gap
    }
  }
  for(let i=0;i<m;i++){
    let band=cache[i],col=cols[i],bottom=band.map(([x,y,h])=>[x,y+h]).reverse(),top=band.map(([x,y])=>[x,y]);
    let grad=ink.createLinearGradient(L,0,R,0);
    [0,.18,.46,.7,1].forEach((v,j)=>grad.addColorStop(v,col+['1c','40','19','39','20'][j]));
    const shape=new Path2D();
    for(const [x,y] of top.concat(bottom))shape.lineTo(x,y);
    shape.closePath();fills.push({shape,col});
    ink.fillStyle=grad;ink.fill(shape);
    const strands=Math.ceil(Math.max(...band.map(r=>r[2]))*(origin||phase.dragging ? .27:.50))+9;
    for(let j=0;j<=strands;j++){
      let f=j/strands,freq=tau*f,z=Math.sin(freq),w=Math.cos(freq),z2=Math.sin(2*freq+.3),w2=Math.cos(2*freq+.3);
      let opacity=(origin||phase.dragging ? .42:.265)+.14*Math.cos(j*2.39)+.12*Math.cos(freq*2.7)+.11*Math.sin(j*.46);
      const a=Math.max(.05,opacity);
      const inset=f*(1-f);
      const strand=new Path2D(),ys=new Float32Array(n+1);
      for(let k=0;k<=n;k++){
        let q=band[k],x=q[0],y=q[1],h=q[2],s=f+inset*(.49*(q[3]*z+q[4]*w)+.18*(q[5]*z2+q[3]*w2));
        let yy=y+h*clamp(s);ys[k]=h<.4?NaN:yy;
        if(h<.4||k===0)strand.moveTo(x,yy);else strand.lineTo(x,yy)
      }
      ink.strokeStyle=col;ink.globalAlpha=j===0||j===strands ? .72:a;ink.lineWidth=j%8===0?1:.72;ink.stroke(strand);
      const lag=.10*(2*f-1)**2+.025*(1+Math.sin(freq*2.3+i))+.032*(1+Math.cos(21*j+i));
      fibers.push({ys,col,lag,alpha:ink.globalAlpha,width:ink.lineWidth});
    }
    ink.globalAlpha=1;
  }
  return {cache,fibers,fills};
}
function glints(cache,t,back){
  for(let i=0;i<cache.length;i++){
    let band=cache[i],n=band.length-1;
    for(let j=0;j<94;j++){
      let x=(j*.61803399+t*(.96+.055*Math.sin(j*31.9)))%1;
      let f=.5+.48*Math.cos(43.7*j+i),k=Math.floor(n*x),r=n*x-k,b=band[k],next=band[k+1];
      if(x>t-.08*(2*f-1)**2||x<back-.08*(2*f-1)**2)continue;
      let h=b[2]+r*(next[2]-b[2]);if(h<2)continue;
      let y=b[1]+r*(next[1]-b[1])+h*f;
      dot(live,b[0]+r*(next[0]-b[0]),y,j%9===0?1.4:.76,j%5===0?'#fff':cols[i],(.45+.33*Math.sin(j*1.7+2*t))*clamp(h/25));
    }
  }
}
// Retain the last few strands even when interrupted during a handover. The edges
// travel at the same speed as its particles, even on a partial interruption.
let stream=null,outgoing=null,flowTime=0,modeKey='';
const transit=2200,draining=[];
function cutSupply(){
  if(!stream)return;
  if(!reduced&&flowTime>stream.start){
    draining.push(stream);outgoing=stream;
    outgoing.stop=flowTime;
  }
  stream=null;
}
function feed(){
  const start=flowTime;
  const layer=document.createElement('canvas');
  layer.width=base.canvas.width;layer.height=base.canvas.height;
  const ink=layer.getContext('2d');
  ink.setTransform(dpr,0,0,dpr,0,0);
  const bands=wave(ink);
  stream={start,layer,bands,w:W,h:H,l:L,r:R,adjusting:!!(phase.dragging||origin),preview:!!outgoing||T>N*.18};
}
function paintStream(s){
  const front=reduced?2:(flowTime-s.start)/transit;
  const back=s.stop===undefined?-1:(flowTime-s.stop)/transit;
  if(front<0||back>1.23)return;
  live.save();live.scale(W/s.w,H/s.h);
  if(back<0&&front>=1.22){
    live.drawImage(s.layer,0,0,s.w,s.h);
  }else{
    const span=s.r-s.l;
    // Each strand follows its own travel time. The outer ones arrive last.
    for(const {shape,col} of s.bands.fills){
      const tint=live.createLinearGradient(s.l,0,s.r,0);
      for(let j=0;j<=32;j++){
        const x=j/32,alpha=clamp((front-x)/.21)*clamp((x-back+.21)/.21);
        const density=x<.18?28+36*x/.18:x<.46?64-39*(x-.18)/.28:x<.7?25+32*(x-.46)/.24:57-25*(x-.7)/.3;
        tint.addColorStop(x,col+Math.round(alpha*density).toString(16).padStart(2,'0'));
      }
      live.fillStyle=tint;live.fill(shape);
    }
    const opacity=live.globalAlpha;
    for(const {ys,col,lag,alpha,width} of s.bands.fibers){
      const from=Math.max(0,back-lag),to=Math.min(1,front-lag);
      if(to<=from)continue;
      const n=ys.length-1,lo=Math.ceil(n*from),hi=Math.floor(n*to);
      live.beginPath();
      let pen=false;
      for(let k=lo;k<=hi;k++){
        if(Number.isNaN(ys[k])){pen=false;continue}
        const x=s.l+span*k/n;
        if(pen)live.lineTo(x,ys[k]);else live.moveTo(x,ys[k]);
        pen=true;
      }
      live.strokeStyle=col;live.globalAlpha=opacity*alpha;live.lineWidth=width;live.stroke();
    }
  }
  glints(s.bands.cache,front,back);
  live.restore();
}
function currents(){
  if(outgoing){
    while(draining.length&&flowTime-draining[0].stop>transit*1.23)draining.shift();
    outgoing=draining.at(-1);
    for(const previous of draining)paintStream(previous);
  }
  if(mode!=='wave')return;
  if(!stream&&outgoing&&flowTime<outgoing.stop+transit*1.015)return;
  if(stream?.resize){const {start,preview}=stream;feed();stream.start=start;stream.preview=preview}
  if(!stream)feed();
  paintStream(stream);
}
let traceCache=null;
function trace(){
  const opacity=stream?clamp(1-(flowTime-stream.start)/transit):1;
  const gap=H*.023,tall=(D-U)*.72-gap*(S.p.length-1);
  if(!traceCache){
    const tracks=S.p.map(()=>[]);
    const ds=derivatives(path),n=Math.max(N*2,Math.ceil(W*.22));
    for(let j=0;j<=n;j++){
      const f=j/n,p=sample(path,ds,f*N),ang=f*tau;
      let y=waveTop(ang);
      for(let i=0;i<p.length;i++){
        const h=tall*p[i];tracks[i].push([xPos(f*N),y+h/2]);y+=h+gap;
      }
    }
    traceCache=tracks;
  }
  traceCache.forEach((pts,i)=>{
    line(live,pts,'#09141e',3.2,.8*opacity);
    line(live,pts,cols[i],1.45,.96*opacity);
  });
}

const xy=([a,b,c])=>[W/2+side*(c-b)/2,botY-a*(botY-topY)];
let fan=[],fanKey='';
function triangle(){
  side=Math.min(W-46,(H-54)/.8660254);topY=(H-.8660254*side)/2;botY=H-topY;
  let vertices=[[1,0,0],[0,1,0],[0,0,1]],v=vertices.map(xy),a=S.a.map(x=>x/1000),f=1-sum(a);
  function point(i,j){return a.map((x,k)=>x+f*[i,j,1-i-j][k])}
  let edges=[point(0,0),point(1,0),point(0,1),point(0,0)].map(xy);
  line(base,edges,'#99dfe5',1,.05,true);
  for(let i=0;i<3;i++){
    let [x,y]=v[i];label(base,names[i],x,y+(i?15:-15),cols[i],'center',16);
    for(let j=0;j<10;j++){
      let p=[0,0,0],q=[0,0,0];p[i]=q[i]=j/10;p[(i+1)%3]=q[(i+2)%3]=1-j/10;
      line(base,[xy(p),xy(q)],'#b1c8d5',1,j?.14:.6)
    }
  }
  if(sum(a))line(base,edges,'#d0e5ec',1,.5);
  const n=12,key=JSON.stringify([S.a,S.c,S.b,S.perm]);
  if(fanKey!==key){
  fan=[];fanKey=key;
  for(let j=0;j<n;j++)for(let k=0;k<n-j;k++){
    const p=point((j+.28)/n,(k+.28)/n);
    const list=evolve(p,a,S.c/1000,S.b/1000,S.perm,16);
    const end=list.at(-1);fan.push([list,cols[end.indexOf(Math.max(...end))]])
  }
  }
  for(const [list,c] of fan)line(base,list.map(xy),c,.78,.23);
  line(base,path.map(xy),'#e9f6fa',1.4,.72);
  path.forEach((p,t)=>{if(t%4===0)dot(base,...xy(p),1.9,'#f1f9fd',.8)});
}
function prepare(){
  L=mode==='line'?49:13;R=W-14;U=15;D=H-34;
  let p=S.p.map(v=>v/1000),a=S.a.map(v=>v/1000);
  path=evolve(p,a,S.c/1000,S.b/1000,S.perm,N);
  if(mode!=='line'){referenceKey='';base.clearRect(0,0,W,H)}
  base.lineJoin='round';
  const key=JSON.stringify([S.p,S.a,S.c,S.b,S.perm,N,mode]);
  if(key!==modeKey){
    if(stream&&stream.adjusting&&mode==='wave')stream.resize=true;
    else cutSupply();
    modeKey=key;
  }
  if(stream&&stream.adjusting&&!phase.dragging&&!origin)stream.resize=true;
  traceCache=null;phase.report(path[N]);
  if(mode==='tri')triangle();
  else if(mode==='line')plotLines(p,a);
  else axes();
  dirty=false;oldTick=-1
}
function draw(){
  if(dirty)prepare();
  const t=clamp(Math.round(T),0,N),p=path[t];
  if(oldTick!==t){
    [...$('scores').querySelectorAll('span')].forEach((el,i)=>el.textContent=(100*p[i]).toFixed(1));
    $('tick').innerHTML=t+'<small> / '+N+' 回</small>';range($('time'),t);oldTick=t;
  }
  live.clearRect(0,0,W,H);
  if(mode!=='wave'&&outgoing)live.globalAlpha=.32;
  currents();live.globalAlpha=1;
  if(mode==='line'){
    live.lineWidth=2.5;live.lineJoin='round';
    curves.forEach((c,i)=>{live.strokeStyle=cols[i];live.stroke(c)});
  }
  if(mode==='tri'){
    line(live,path.slice(0,t+1).map(xy),'#fff',2.1);
    let [u,v]=xy(path[0]);dot(live,u,v,8,'#e7f9ff');dot(live,u,v,6,'#112b38');
    dot(live,...xy(p),4,'#fff')
  }else{
    if(mode==='wave'&&!reduced&&(outgoing||!stream||stream.preview&&flowTime-stream.start<transit))trace();
    const x=xPos(t);
    line(live,[[x,U-5],[x,D+3]],'#ddfaff',1.2,.72);
    dot(live,x,U-5,2.5,'#daeeef');
    let y=U;
    if(mode==='wave'){
      y=waveTop(t/N*tau)
    }
    const gap=H*.023,thick=(D-U)*.72-gap*(p.length-1);
    p.forEach((z,i)=>{
      let cy=mode==='line'?yPos(z):y+thick*z/2;y+=thick*z+gap;
      if(mode==='wave'&&z*thick<.4)return;
      dot(live,x,cy,5,'#0b1e28',.94);dot(live,x,cy,3.4,cols[i]);dot(live,x,cy,1.35,'#ffffff');
    })
  }
  repaint=false
}
let last=0,held=0,lastGlint=0;
function frame(ms){
  let dt=Math.min(80,ms-last);last=ms;
  const flowing=!reduced&&(outgoing||mode==='wave'&&(playing||!stream||flowTime-stream.start<transit*1.23));
  if(!document.hidden&&flowing)flowTime+=dt;
  if(playing&&!document.hidden){
    if(T<N){T=Math.min(N,T+dt*.00255);held=0}
    else if((held+=dt)>3200){T=0;held=0;if(mode==="wave")cutSupply()}
  }
  if(W&&H&&(dirty||repaint||oldTick!==Math.round(T)||(flowing&&ms-lastGlint>15))){draw();lastGlint=ms}
  requestAnimationFrame(frame)
}
function move(e){
  if(drag!==e.pointerId)return;
  const r=$('plot').getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
  if(mode!=='tri'){seek((x-L)*N/(R-L));return}
  const a=(botY-y)/(botY-topY),b=(1-a)/2-(x-W/2)/side;
  const q=[a,b,1-a-b].map((v,i)=>v-S.a[i]/1000),desc=q.slice().sort((x,y)=>y-x);
  let delta=0;
  for(let j=0;j<3;j++){delta=(sum(desc.slice(0,j+1))-1+sum(S.a)/1000)/(j+1);if(j===2||desc[j+1]<=delta)break}
  S.p=split(q.map(v=>Math.max(0,v-delta)),1000-sum(S.a)).map((v,i)=>v+S.a[i]);S.ideal=S.p.slice();change()
}
$('plot').onpointerdown=e=>{
  if(drag!==null||e.button!==0)return;
  if(dirty)prepare();
  drag=e.pointerId;$('plot').setPointerCapture(drag);move(e)
};
$('plot').onpointermove=move;
$('plot').onpointerup=$('plot').onpointercancel=$('plot').onlostpointercapture=e=>{if(e.pointerId===drag)drag=null};
const phase=phaseMap();
loadCase(0);resize();watchSize($('plot'),resize);requestAnimationFrame(frame);
function phaseMap(){
  const map=$('map'),field=$('field'),ctx=field.getContext('2d');
  const raster=document.createElement('canvas');
  let key='',worker,timer,ready=false,active=null,box;
  const available=()=>1000-sum(S.a);
  function size(){
    const w=map.clientWidth,h=map.clientHeight;
    if(!w||!h)return;
    const d=Math.min(devicePixelRatio,2);
    field.width=Math.round(w*d);field.height=Math.round(h*d);
    ctx.setTransform(d,0,0,d,0,0);
    box={w,h,left:46,bottom:h-26,width:w-66,height:h-40};
    paint();position();
  }
  function paint(){
    if(!box)return;
    const {w,h,left:l,bottom:d,width:w0,height:h0}=box;
    ctx.clearRect(0,0,w,h);
    const f=available(),r=l+w0,u=d-h0;
    if(!f){
      label(ctx,'全員が固定支持者です',w/2,h/2,'#ccdce1','center',15);
      return;
    }
    ctx.save();
    ctx.beginPath();ctx.moveTo(l,d);ctx.lineTo(l,u);ctx.lineTo(r,d);ctx.closePath();
    ctx.fillStyle='#213544';ctx.fill();ctx.clip();
    if(ready)ctx.drawImage(raster,l,u,w0,h0);
    for(let j=1;j<4;j++){
      const x=l+w0*j/4,y=d-h0*j/4;
      line(ctx,[[x,d],[x,u]],'#fff',1,.2);
      line(ctx,[[l,y],[r,y]],'#fff',1,.2);
    }
    ctx.restore();
    line(ctx,[[l,d],[l,u],[r,d],[l,d]],'#cfedf4',1,.75);
    label(ctx,'0',l-9,d+11);
    const count=f<4?1:f%4===0?4:f%2===0?2:1;
    for(let j=1;j<=count;j++){
      const v=fmt(f*j/count)+'%';
      label(ctx,v,l-8,d-h0*j/count,'#b5cbd6','right');
      label(ctx,v,l+w0*j/count,d+15,'#b5cbd6');
    }
  }
  function position(){
    if(!box)return;
    const {left,bottom,width,height}=box,f=available()||1;
    $('marker').style.left=(left+width*S.c/f)+'px';
    $('marker').style.top=(bottom-height*S.b/f)+'px';
    $('hint').textContent=available()?'色は最終回の首位、灰色は同率。白い輪を動かすと、世論の推移が変わります。':'「人の割合」で固定支持者を減らすと、白い輪を動かせます。';
    $('bval').textContent=fmt(S.b)+'%';$('cval').textContent=fmt(S.c)+'%';
    $('free').textContent='日和見 '+fmt(available()-S.b-S.c)+'%';
    $('endLabel').textContent=N+'回後の首位';
  }
  function update(){
    if(tab!=='phase')return;
    const next=JSON.stringify([S.p,S.a,S.perm,N]);
    if(next===key){position();return}
    key=next;ready=false;clearTimeout(timer);worker?.terminate();
    if(!box)size();
    paint();position();
    if(!available())return;
    const query={key,p:S.p.slice(),a:S.a.slice(),perm:S.perm,N,colors:cols};
    timer=setTimeout(()=>{
      worker=new Worker(new URL('./media/phase-worker.js',import.meta.url),{type:'module'});
      worker.onmessage=({data})=>{
        if(data.key!==key)return;
        raster.width=raster.height=data.size;
        raster.getContext('2d').putImageData(new ImageData(data.pixels,data.size),0,0);
        ready=true;paint();
      };
      worker.postMessage(query);
    },45);
  }
  function report(p){
    if(tab!=='phase')return;
    const {first,index}=resultOf(p);
    const leaders=p.map((v,i)=>first-v<1e-10?names[i]:'').filter(Boolean);
    $('winner').classList.toggle('tied',index<0&&leaders.length>=3);
    $('winner').textContent=index<0?(leaders.length===p.length?'全派':leaders.join('・'))+' 同率':names[index]+' 派';
    $('winner').style.color=cols[index]||'#dee7ed';
    $('finalShare').textContent=(100*first).toFixed(1)+'%';
    answer(index);
    map.setAttribute('aria-label','天邪鬼 '+fmt(S.c)+'%、バランサー '+fmt(S.b)+'%。左右・上下キーで調整');
  }
  // Answer the visitor's move: did the opening order survive to the last round?
  function answer(index){
    const most=Math.max(...S.p),least=Math.min(...S.p),first=S.p.filter(v=>v===most).length===1?S.p.indexOf(most):-1;
    const text=index<0?'首位が並びました。白い輪をほんの少し動かすと、どちらへ傾くでしょう。'
      :index===first?'初めに一番多かった'+names[index]+'派が、最後も首位です。'
      :S.p[index]===least&&S.p.filter(v=>v===least).length===1?'初めは'+fmt(least)+'%で一番少なかった'+names[index]+'派が首位に。白い輪を動かして、止められるでしょうか。'
      :names[index]+'派が首位に。初めは'+fmt(S.p[index])+'%でした。';
    if($('goal').textContent!==text)$('goal').textContent=text;
    $('goal').style.setProperty('--goal',cols[index]||'#dee7ed');
    root.dataset.leader=index<0?'tie':names[index];
  }
  function set(c,b){
    if(S.c===c&&S.b===b)return;
    S.c=c;S.b=b;change();
  }
  function move(e){
    if(active!==e.pointerId||!box)return;
    const rect=map.getBoundingClientRect(),f=available();
    const {c,b}=phasePoint((e.clientX-rect.left-box.left)*f/box.width,
      (box.bottom-e.clientY+rect.top)*f/box.height,f);
    set(c,b);
  }
  map.onpointerdown=e=>{
    if(e.button!==0||active!==null||!available())return;
    active=e.pointerId;map.setPointerCapture(active);move(e);
  };
  map.onpointermove=move;
  map.onpointercancel=map.onlostpointercapture=map.onpointerup=e=>{
    if(e.pointerId!==active)return;
    active=null;dirty=repaint=true;
  };
  map.onkeydown=e=>{
    const d=e.shiftKey?1:10,f=available();
    const offsets={ArrowUp:[0,d],ArrowDown:[0,-d],ArrowRight:[d,0],ArrowLeft:[-d,0]};
    if(!offsets[e.key])return;
    e.preventDefault();
    const [x,y]=offsets[e.key];
    set(clamp(S.c+x,0,f-S.b),clamp(S.b+y,0,f-S.c));
  };
  watchSize(map,size);
  life.onEnd(()=>{clearTimeout(timer);worker?.terminate()});
  return {update,report,get dragging(){return active!==null}};
}

root.dataset.ready='true';
return {destroy(){life.end();root.replaceChildren();delete root.dataset.ready}};
}
