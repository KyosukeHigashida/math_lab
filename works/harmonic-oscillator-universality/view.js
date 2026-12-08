import { at, cycle, initial, amplitude, phase, limitState, releaseFrom, pendulumAngle, maxAngle } from './model.js';

const angles = { ArrowRight:.12, ArrowLeft:-.12, ArrowUp:.12, ArrowDown:-.12 };
const clamp=(x,min,max)=>Math.min(max,Math.max(min,x));
const centerX=130, centerY=89, scale=63;

export async function mount(root, {math=window.SiteMath}={}) {
  await math.ready;
  const events=new AbortController(), signal=events.signal;
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  let state={...initial}, time=0, playing=false, frame=0, last=null, lastDraw=0, drag=null;
  root.classList.add('harmonic-study');
  root.innerHTML=`<div class="harmonic-pair">
    <figure>
      <svg data-stage="spring" viewBox="0 0 260 180" role="group" aria-label="ばねの物体を動かす図">
        <rect width="260" height="180" rx="12" class="harmonic-paper"/>
        <path d="M27 119H234 M27 55V120 M20 60L27 65 M20 74L27 79 M20 88L27 93 M20 102L27 107" class="harmonic-rail"/>
        <path d="M130 42V128" class="harmonic-axis"/>
        <path data-coil class="harmonic-coil"/>
        <rect data-drag="spring" y="66" width="46" height="49" rx="6" tabindex="0" role="slider" aria-valuemin="-1" aria-valuemax="1" aria-label="ばねの物体。左右の矢印で位置を調整"/>
        <path data-spring-mark class="harmonic-mark"/>
      </svg><figcaption>ばね <small>物体を左右に引く</small></figcaption>
    </figure>
    <figure>
      <svg data-stage="pendulum" viewBox="0 0 260 180" role="group" aria-label="微小振動する振り子を動かす図">
        <rect width="260" height="180" rx="12" class="harmonic-paper"/>
        <path d="M130 24V150" class="harmonic-axis"/>
        <path d="M105.76 143.57A122 122 0 0 0 154.24 143.57" class="harmonic-track"/>
        <path data-string class="harmonic-coil"/>
        <circle cx="130" cy="24" r="5" fill="#385951"/>
        <circle data-drag="pendulum" r="19" tabindex="0" role="slider" aria-valuemin="-1" aria-valuemax="1" aria-label="振り子の重り。左右の矢印で位置を調整"/>
        <path data-bob-mark class="harmonic-mark"/>
      </svg><figcaption>振り子 <small>微小振動の近似</small></figcaption>
    </figure>
    <figure class="harmonic-phase">
      <svg data-stage="phase" viewBox="0 0 260 180" role="group" aria-label="等速円運動と位置・速度の対応">
        <rect width="260" height="180" rx="12" class="harmonic-paper"/>
        <path d="M56 89H212 M130 15V161" class="harmonic-axis"/>
        <text x="217" y="93">位置</text><text x="139" y="23">速度</text>
        <circle cx="130" cy="89" r="63" class="harmonic-track"/>
        <circle cx="130" cy="89" data-orbit class="harmonic-orbit"/>
        <path data-radius class="harmonic-radius"/>
        <path data-projection class="harmonic-projection"/>
        <circle data-shadow r="5.5" fill="#b97b30"/>
        <circle data-drag="phase" r="13.5" tabindex="0" role="slider" aria-valuemin="0" aria-valuemax="360" aria-label="円運動の点。矢印で位相、Shiftと矢印で振幅を調整"/>
      </svg><figcaption>等速円運動 <small>点をつかみ、円の大きさと位置を変える</small></figcaption>
    </figure>
  </div>
  <div class="harmonic-toolbar">
    <button type="button" data-play>再生</button><button type="button" data-reset>最初に戻る</button>
    <p data-state role="status"></p>
  </div>
  <figure class="harmonic-plot">
    <svg viewBox="0 0 620 184" role="img" aria-label="一周期の位置と速度。丸が現在の時刻を示す">
      <rect width="620" height="184" rx="12" class="harmonic-paper"/>
      <path d="M30 21V153H592 M30 87H592 M313 21V153" class="harmonic-axis"/>
      <path data-position-curve class="harmonic-position"/><path data-velocity-curve class="harmonic-velocity"/>
      <path data-now class="harmonic-now"/>
      <circle data-now-position r="6" fill="#b97b30"/>
      <circle data-now-velocity r="5" fill="#654c88"/>
      <text x="592" y="173" text-anchor="end">時間 → 一周期</text>
    </svg>
    <figcaption><span class="position-key">実線と丸 · 位置</span> <span class="velocity-key">破線と丸 · 速度</span></figcaption>
  </figure>
  <details>
    <summary>なぜ同じ波になるのか</summary>
    <p>再生と一時停止は三つの図に共通です。ばねか振り子を引けば、新しい位置で速度ゼロから始まります。円の点は横が位置、縦が速度です。中心からの距離が振幅、右から時計回りに測る角が位相です。</p>
    <p>ばねでは変位を定めた長さで割り、振り子では角度を <span data-tex="0.20\\,\\mathrm{rad}"></span> で割って共通の位置 <span data-tex="q"></span> にします。固有角振動数で時間を測り、無次元時間では速度 <span data-tex="v=dq/d\\tau"></span> を使います。右の円はこの二つの座標を示します。</p>
    <p>時刻 <span data-tex="\\tau=\\omega t"></span> での位置は <span data-tex="q(\\tau)=A\\cos(\\tau+\\varphi)"></span> です。加速度は <span data-tex="q''(\\tau)=-q(\\tau)"></span> になります。</p>
    <p>振り子は最大で約11.5度。角度が小さいときだけ <span data-tex="\\sin\\theta\\approx\\theta"></span> と近似できます。大きく振れる振り子の周期や運動は、このモデルと一致しません。</p>
  </details>`;

  const get=name=>root.querySelector(`[data-${name}]`);
  const play=get('play'), status=get('state');
  const parts={
    spring:root.querySelector('[data-drag=spring]'),
    pendulum:root.querySelector('[data-drag=pendulum]'),
    phase:root.querySelector('[data-drag=phase]'),
  };
  function xy(element,x,y) { element.setAttribute('cx',x);element.setAttribute('cy',y); }
  const springX=q=>centerX+q*61;
  const plotX=theta=>30+562*theta/cycle;
  const plotY=value=>87-58*value;
  const mark=(x,y)=>`M${x-5} ${y}h10M${x} ${y-5}v10`;

  function drawCurves() {
    for(const [axis,curve] of [['q','position'],['v','velocity']]){
      const d=Array.from({length:121},(_,i)=>{
        const t=cycle*i/120;
        return `${i?'L':'M'}${plotX(t).toFixed(2)} ${plotY(at(state,t)[axis]).toFixed(2)}`;
      }).join('');
      get(`${curve}-curve`).setAttribute('d',d);
    }
  }

  function draw() {
    const point=at(state,time), {q,v}=point;
    const x=springX(q);
    parts.spring.setAttribute('x',x-23);
    const end=x-23, base=34;
    const coil=Array.from({length:15},(_,i)=>{
      const y=i===0||i===14?91:i%2?81:101;
      return `${i?'L':'M'}${base+(end-base)*i/14} ${y}`;
    }).join('');
    get('coil').setAttribute('d',coil);
    get('spring-mark').setAttribute('d',mark(x,91));

    const theta=pendulumAngle(point), bobX=centerX+122*Math.sin(theta), bobY=24+122*Math.cos(theta);
    get('string').setAttribute('d',`M130 24L${bobX} ${bobY}`);
    xy(parts.pendulum,bobX,bobY);get('bob-mark').setAttribute('d',mark(bobX,bobY));

    const phaseX=centerX+scale*q, phaseY=centerY-scale*v;
    xy(parts.phase,phaseX,phaseY);xy(get('shadow'),phaseX,centerY);
    get('orbit').setAttribute('r',scale*amplitude(state));
    get('radius').setAttribute('d',`M130 89L${phaseX} ${phaseY}`);
    get('projection').setAttribute('d',`M${phaseX} ${phaseY}V89`);

    const now=plotX(time%cycle);
    get('now').setAttribute('d',`M${now} 20V153`);
    xy(get('now-position'),now,plotY(q));xy(get('now-velocity'),now,plotY(v));
    root.dataset.q=q.toFixed(7);
    root.dataset.v=v.toFixed(7);
    root.dataset.time=time.toFixed(7);
    root.dataset.playing=String(playing);
  }

  function announce(action) {
    const a=amplitude(state), start=phase(state);
    const degrees=start===null?null:((start*180/Math.PI)%360+360)%360;
    parts.spring.setAttribute('aria-valuenow',state.q.toFixed(2));
    parts.pendulum.setAttribute('aria-valuenow',state.q.toFixed(2));
    parts.phase.setAttribute('aria-valuenow',degrees===null?'0':degrees.toFixed(0));
    parts.phase.setAttribute('aria-valuetext',degrees===null?'静止':`位相 ${degrees.toFixed(0)}度、振幅 ${a.toFixed(2)}`);
    status.textContent=`${action} · 振幅 ${a.toFixed(2)} · ${start===null?'静止':`開始位相 ${degrees.toFixed(0)}度`}`;
  }
  function stop() {
    playing=false;
    cancelAnimationFrame(frame);
    frame=0;last=null;lastDraw=0;
    play.textContent='再生';
    draw();
  }
  function start() {
    playing=true;
    play.textContent='一時停止';
    announce(reduced.matches?'再生中（間隔をあけて更新）':'三つの図が同じ時刻を表示');
    frame=requestAnimationFrame(tick);
  }
  function tick(now) {
    if(!playing)return;
    if(last!==null)time+=Math.min(80,now-last)*.00135;
    last=now;
    if(!reduced.matches || now-lastDraw>=250){
      draw();
      lastDraw=now;
    }
    frame=requestAnimationFrame(tick);
  }
  function set(next, source) {
    state=next;time=0;
    drawCurves();draw();
    announce(source==='phase'?'位置と速度を指定':'指定の位置で静かに放す');
  }
  function pointAt(event,svg) {
    const {x,y}=new DOMPoint(event.clientX,event.clientY).matrixTransform(svg.getScreenCTM().inverse());
    if(svg.dataset.stage==='spring')return releaseFrom((x-centerX)/61);
    if(svg.dataset.stage==='pendulum')return releaseFrom(Math.atan2(x-centerX,Math.max(5,y-24))/maxAngle);
    return limitState((x-centerX)/scale,(centerY-y)/scale);
  }

  for(const svg of root.querySelectorAll('[data-stage]')){
    const name=svg.dataset.stage;
    svg.addEventListener('pointerdown',event=>{
      if(drag||event.button!==0||event.target.dataset.drag!==name)return;
      const point=at(state,time);
      stop();
      state=name==='phase'?point:releaseFrom(point.q);
      time=0;drawCurves();draw();
      svg.setPointerCapture(event.pointerId);
      drag={id:event.pointerId,svg,x:event.clientX,y:event.clientY};
      svg.dataset.held='true';
      announce(name==='phase'?'円の点をつかみました':'物体をつかみました');
    },{signal});
    svg.addEventListener('pointermove',event=>{
      if(drag?.id!==event.pointerId||drag.svg!==svg)return;
      if(Math.hypot(event.clientX-drag.x,event.clientY-drag.y)<2)return;
      set(pointAt(event,svg),name);
    },{signal});
    for(const kind of ['pointerup','pointercancel','lostpointercapture']){
      svg.addEventListener(kind,event=>{
        if(drag?.id!==event.pointerId||drag.svg!==svg)return;
        drag=null;delete svg.dataset.held;
      },{signal});
    }
    svg.addEventListener('keydown',event=>{
      if(event.target.dataset.drag!==name||!Object.hasOwn(angles,event.key))return;
      event.preventDefault();
      const point=at(state,time), delta=angles[event.key];
      stop();
      if(name!=='phase')set(releaseFrom(point.q+delta),name);
      else {
        const a=event.shiftKey?clamp(amplitude(point)+delta,0,1):amplitude(point);
        const theta=(phase(point)??0)+(event.shiftKey?0:delta*2);
        set(limitState(a*Math.cos(theta),-a*Math.sin(theta)),name);
      }
    },{signal});
  }

  play.addEventListener('click',()=>{if(playing){stop();announce(`一時停止 · 時刻 ${time.toFixed(2)}`);}else start();},{signal});
  get('reset').addEventListener('click',()=>{
    const previous=drag;
    drag=null;
    if(previous){
      delete previous.svg.dataset.held;
      if(previous.svg.hasPointerCapture(previous.id))previous.svg.releasePointerCapture(previous.id);
    }
    stop();state={...initial};time=0;
    drawCurves();draw();announce('三つの図が同じ状態から出発');
  },{signal});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing){stop();announce(`一時停止 · 時刻 ${time.toFixed(2)}`);}},{signal});
  drawCurves();draw();announce('三つの図が同じ状態から出発');
  await math.render(root);
  root.dataset.ready='true';
  return {destroy(){stop();events.abort();root.replaceChildren();delete root.dataset.ready;}};
}
