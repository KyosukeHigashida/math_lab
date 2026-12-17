import { playbackControl } from "../../assets/playback-control.js";
import {
  cycle, initial, kinds, bounds, phases, recordSeconds, record, measure, coordinates, phaseAt, mix, clamp,
  wrapAngle, integratePendulum, nonlinearAt, sharedAt,
} from './model.js';

const names = ['ばね', '振り子', '回転の影'];
const marks = ['●', '◆', '▲'];
const addresses = ['物体を引く', '重りを引く · 微小角', '円の点を内外へ引く'];
const desc = [
  'どの波が先に一周するでしょう。水平な破線が揺れの中心です。',
  'それぞれの記録から、揺れの中心の値を引きました。',
  '中心からのずれを振幅で割ると、山の高さが 1 にそろいます。',
  '経過時間をそれぞれの周期で割ると、山の間隔がそろいます。',
  '山の位置を合わせました。三つの記録が重なる区間を見比べてみましょう。',
];
const mechanics = [
  '<path d="M20 79H232 M22 39V81" class="rail"/><path data-coil class="mechanism"/><rect data-object x="80" y="51" width="29" height="28" rx="4"/>',
  '<path d="M120 19V100" class="rail"/><path data-guide class="rail"/><path data-string class="mechanism"/><circle cx="120" cy="19" r="4"/><circle data-object r="12"/>',
  '<path d="M51 59H189 M120 16V103" class="rail"/><circle data-orbit cx="120" cy="59" class="mechanism"/><path data-projection class="mechanism"/><circle data-shadow r="4"/><circle data-object r="9"/>',
];

function card(kind, i) {
  return `<figure class="osc-card ${kind}">
    <figcaption><strong><span aria-hidden="true">${marks[i]}</span> ${names[i]}</strong><small>${addresses[i]} · 小円で初期位相を調整</small></figcaption>
    <svg viewBox="0 0 240 121" aria-label="${names[i]}の振幅と初期位相" role="group" data-kind="${kind}">
      ${mechanics[i]}
      <path data-amplitude class="guide" />
      <path data-centre class="osc-centre" d="M120 77l5 5-5 5-5-5z"/>
      <circle data-pivot cx="207" cy="26" r="13" class="rail" />
      <path data-hand class="mechanism"/>
      <circle data-phase-pin r="8"/>
    </svg>
    <label class="osc-period">周期 <input data-period="${kind}" type="range" min="1.45" max="4.2" step=".05" aria-label="${names[i]}の周期"><output aria-hidden="true"></output></label>
  </figure>`;
}

const layout = `
  <p class="osc-first">ばねを引いて、同じ色の波を見てみましょう。</p>
  <div class="osc-cards">${kinds.map(card).join('')}</div>
  <nav class="osc-stages" aria-label="波形をそろえる段階">${phases.map((p,i)=>`<button data-stage="${i}">${p}</button>`).join('')}</nav>
  <figure class="osc-record" data-work-surface="時間波形の記録面">
    <figcaption class="osc-record-title"><strong>三つの運動の記録</strong><span data-stage-label></span></figcaption>
    <svg data-record viewBox="0 0 640 258" role="img" aria-label="実時間の波形を、中心・振幅・周期・位相の順に変換して重ねる図">
      <defs><clipPath><rect x="41" y="10" width="594" height="228"/></clipPath></defs>
      <g data-guides></g>
      <g data-traces>
        ${kinds.map(k=>`<path data-curve="${k}" class="${k} trace"/>`).join('')}
        <circle data-current="spring" class="spring now" r="6"/>
        <path data-current="pendulum" class="pendulum now" d="M0 -8L8 0 0 8 -8 0Z"/>
        <path data-current="circle" class="circle now" d="M0 -8L8 6 -8 6Z"/>
      </g>
      <g data-ticks></g>
    </svg>
    <div class="osc-legend"><span class="spring">● ばね</span><span class="pendulum">◆ 振り子</span><span class="circle">▲ 回転の影</span><span data-unit></span></div>
  </figure>
  <div class="osc-transport"><button data-play>記録を再生</button><input data-time type="range" min="0" max="8" step=".01" value="0" aria-label="記録の時刻"><output data-seconds>0.00 秒</output><button data-reset>リセット</button></div>
  <p data-stage-note role="status"></p>
  <details data-compare>
    <summary>大きく振れる振り子と比べる</summary>
    <div class="osc-comparison">
      <svg data-nonlinear data-work-surface="振り子の比較座標面" viewBox="0 0 640 202" role="group" aria-label="大振幅の振り子と線形波形を比較する図">
        <path d="M108 31V160 M138 106H624 M138 35V175" class="rail"/>
        <path data-swing class="rail"/><path data-rod class="mechanism"/><circle cx="74" cy="63" r="4"/>
        <circle data-large r="15"/>
        <path data-linear class="comparison-linear"/><path data-actual class="comparison-nonlinear"/>
        <path data-residual class="residual"/><circle data-linear-probe r="4"/><circle data-integrated-probe r="4"/>
        <text x="138" y="193">山</text><text x="611" y="193" text-anchor="end" data-comparison-end></text>
      </svg>
      <div class="osc-comparison-controls">
        <label><input type="checkbox" data-period-align> 周期もそろえる</label>
        <output data-difference></output>
      </div>
      <p>重りを横に引くと振幅が変わります。緑は角度が小さいと仮定した波、橙はその近似を使わずに計算した波です。</p>
    </div>
  </details>
  <details data-shared>
    <summary>そろえた後の位相とエネルギー</summary>
    <div class="osc-shared">
      <svg viewBox="0 0 640 297" data-work-surface="位相平面" role="group" aria-label="共通の位相平面と保存されるエネルギー">
        <path d="M54 97H240 M146 21V171" class="rail"/>
        <circle cx="146" cy="97" r="73" class="rail"/><circle data-shared-orbit cx="146" cy="97" class="mechanism"/>
        <path data-shared-radius class="mechanism"/><circle data-shared-pin r="14"/>
        <text x="246" y="102">位置</text><text x="157" y="27">速度</text>
        <text x="328" y="56">位置</text><text x="328" y="102">速度</text><text x="328" y="148">エネルギー</text>
        <path d="M535 28V115 M441 49H629 M441 95H629" class="rail"/>
        <rect data-shared-q x="535" y="38" height="20"/><rect data-shared-v x="535" y="84" height="20"/>
        <rect data-potential x="441" y="132" height="20"/><rect data-kinetic y="132" height="20"/>
        <path d="M35 233H183 M254 226V269 M422 230H564" class="rail"/>
        <path data-shared-coil class="mechanism"/><rect data-shared-mass y="217" width="24" height="23" rx="3"/>
        <path data-shared-string class="mechanism"/><circle cx="254" cy="214" r="3"/><circle data-shared-bob r="9"/>
        <circle cx="493" cy="230" r="35" class="rail"/><path data-shared-projection class="mechanism"/><circle data-shared-shadow r="4"/><circle data-shared-spin r="7"/>
        <text x="110" y="278" text-anchor="middle">ばね</text><text x="254" y="289" text-anchor="middle">振り子</text><text x="493" y="289" text-anchor="middle">回転の影</text>
      </svg>
      <button data-shared-play>共通の動きを再生</button>
      <p>円の上の点を動かしてみましょう。橙は位置と位置エネルギー、青は速度と運動エネルギーです。</p>
    </div>
  </details>
  `;

const xy = (node, x, y) => {
  node.setAttribute('cx', x);
  node.setAttribute('cy', y);
};
const d = (node, path) => node.setAttribute('d', path);
const decimal = (n, places = 2) => n.toFixed(places);
const point = (event,svg) => new DOMPoint(event.clientX,event.clientY).matrixTransform(svg.getScreenCTM().inverse());
const ease = x => x*x*(3-2*x);
let nextID = 0;

export async function mount(root, {math = window.SiteMath} = {}) {
  await math.ready;
  root.classList.add('osc-study');
  root.innerHTML = layout;
  const find = (name, elem = root) => elem.querySelector(`[data-${name}]`);
  const events = new AbortController(), {signal} = events;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const on = (element,event,fn) => element.addEventListener(event,fn,{signal});
  const clip = root.querySelector('clipPath');
  clip.id = `osc-record-${++nextID}`;
  find('traces').setAttribute('clip-path', `url(#${clip.id})`);

  let data, records, t = 0, playing = false, level = 0, goal = 0, transition;
  let sharedTime = 0, sharedPhase = 0, sharedAmplitude = .8, sharedPlaying = false;
  let integration = integratePendulum(2.5), frame = 0, last = null, lastPaint = 0;
  let pointer = null;

  const svgCards = kinds.map(kind => find(`kind="${kind}"`));
  const paths = kinds.map(kind => find(`curve="${kind}"`));
  const current = kinds.map(kind => find(`current="${kind}"`));
  const stageButtons = [...root.querySelectorAll('[data-stage]')];

  // Keep all eight seconds in view, including up to half a turn of phase at each end.
  let turnsShown;
  function turnX(turns) {
    return 51 + 574 * (turns + .5) / turnsShown;
  }

  function chartPoint(sample, item, index, stage) {
    const lane = 52 + index * 74;
    const vertical = index === 1 ? .32 : 32;
    const coords = coordinates(item,sample,stage);
    const y = stage >= 2 ? 123 - coords.y * 88 : lane - coords.y / vertical * 32;
    const x = stage < 3 ? 51 + 574 * coords.x / recordSeconds : turnX(coords.x / cycle);
    return [x,y];
  }

  function chartInterpolated(sample, item, index) {
    const from = Math.floor(level), to = Math.min(4, from + 1), ratio = level - from;
    const a = chartPoint(sample,item,index,from), b = chartPoint(sample,item,index,to);
    return [mix(a[0],b[0],ratio),mix(a[1],b[1],ratio)];
  }

  function drawChart() {
    root.dataset.level = decimal(level,4);
    turnsShown = 1 + Math.ceil(Math.max(...kinds.map(k => recordSeconds / data[k].period)));
    paths.forEach((path,i) => {
      const kind = kinds[i];
      d(path,records[kind].map((sample,n) => {
        const [x,y] = chartInterpolated(sample,data[kind],i);
        return `${n ? 'L' : 'M'}${decimal(x,1)} ${decimal(y,1)}`;
      }).join(''));
    });
    const midlines = level < 2 ? kinds.map((kind,i) => {
      const item = data[kind], vertical = i === 1 ? .32 : 32;
      const y = mix(52+74*i - item.equilibrium/vertical * 32 * Math.max(0,1-level),123,Math.max(0,level-1));
      const axis = ['cm','rad','cm'][i];
      return `<path d="M51 ${y}H625"/><path class="equilibrium" d="M48 ${y}l3 -3 3 3 -3 3Z"/><text x="12" y="${y+4}">${axis}</text>`;
    }).join('') : '<path d="M51 123H625 M51 35H625 M51 211H625"/><text x="25" y="39">1</text><text x="25" y="127">0</text><text x="19" y="216">−1</text>';
    find('guides').innerHTML = midlines;
    const ticks = level < 2.9 ? [0,2,4,6,8].map((seconds,i) => [51+143.5*i,seconds])
      : Array.from({length:turnsShown}, (_,turns) => [turnX(turns),turns]);
    find('ticks').innerHTML = ticks.map(([x,label])=>`<path d="M${x} 20V231"/><text x="${x}" y="251" text-anchor="middle">${label}</text>`).join('');
  }

  function updateCards() {
    svgCards.forEach((svg,i) => {
      const kind = kinds[i], item = data[kind], phi = phaseAt(item,t), p = measure(item,t);
      const object = find('object',svg);
      let centreX = 120, centreY = 59;
      if (kind === 'spring') {
        const x = 124 + p.position * 2.7;
        object.setAttribute('x', x-14.5);
        d(find('coil',svg), Array.from({length:17},(_,n)=>`${n?'L':'M'}${mix(23,x-14.5,n/16)} ${n===0 || n===16 ? 65 : n%2 ? 58 : 72}`).join(''));
        const edge = 124 + (item.equilibrium+item.amplitude) * 2.7;
        d(find('amplitude',svg),`M${edge} 89v12`);
        centreX = 124 + item.equilibrium * 2.7;
        centreY = 65;
      } else if (kind === 'pendulum') {
        const angle = p.position-item.equilibrium;
        const length = 73 + 15*(item.period-2.5);
        centreY = 19 + length;
        const x = 120+length*Math.sin(angle), y = 19+length*Math.cos(angle);
        xy(object,x,y);
        d(find('string',svg),`M120 19L${x} ${y}`);
        d(find('guide',svg),`M${120-length*Math.sin(.2)} ${19+length*Math.cos(.2)}A${length} ${length} 0 0 0 ${120+length*Math.sin(.2)} ${19+length*Math.cos(.2)}`);
        const edge = 120+length*Math.sin(item.amplitude);
        d(find('amplitude',svg),`M${edge} ${28+length}v9`);
      } else {
        const r = 1.8*item.amplitude, x = 120+r*Math.cos(phi), y = 59+r*Math.sin(phi);
        xy(object,x,y);xy(find('shadow',svg),x,59);
        find('orbit',svg).setAttribute('r',r);
        d(find('projection',svg),`M120 59L${x} ${y}V59`);
        d(find('amplitude',svg),`M${120+r} 52v14`);
      }
      find('centre',svg).setAttribute('transform', `translate(${centreX - 120} ${centreY - 82})`);
      const x = 207+13*Math.cos(item.phase), y = 26+13*Math.sin(item.phase);
      xy(find('phase-pin',svg),x,y);
      d(find('hand',svg),`M207 26L${x} ${y}`);
      const sample = {t,position:p.position};
      current[i].setAttribute('transform', `translate(${chartInterpolated(sample,item,i).join(' ')})`);
    });
    find('time').value = t;
    find('seconds').textContent = `${decimal(t)} 秒`;
    root.dataset.time = decimal(t,4);
  }

  function describeStage(display = Math.round(level)) {
    stageButtons.forEach((button,i) => {
      button.setAttribute('aria-current',i===goal ? 'step' : 'false');
    });
    find('stage-label').textContent = phases[display];
    const note = find('stage-note');
    if (display === goal && note.textContent !== desc[display]) note.textContent = desc[display];
    find('unit').textContent = display<3 ? '横軸：秒' : display===3 ? '横軸：それぞれの周回数' : '横軸：山を基準にした周回数';
    root.dataset.stage = goal;
    root.dataset.studyFocus = ['record','centre','amplitude','period','phase'][display];
  }

  function drawNonlinear() {
    const aligned = find('period-align').checked;
    const scale = aligned ? integration.period : cycle;
    const left = 151, width = 462, height = 56;
    const coords = (x,y) => [decimal(left + width*x,2),decimal(104 - y*height,2)];
    const graph = fn => Array.from({length:201},(_,i) => {
      const x = i/200;return `${i?'L':'M'}${coords(x,fn(x)).join(' ')}`;
    }).join('');
    d(find('linear'),graph(x => Math.cos(cycle*x)));
    d(find('actual'),graph(x => nonlinearAt(integration,scale*x).q));
    const q = nonlinearAt(integration,scale/8).q, h = Math.cos(Math.PI/4);
    const [x,y] = coords(1/8,q), [,ref] = coords(1/8,h);
    d(find('residual'),`M${x} ${y}V${ref}`);
    xy(find('linear-probe'),x,ref);xy(find('integrated-probe'),x,y);
    const a = integration.amplitude, angle = a;
    const hx = 74+47*Math.sin(angle), hy = 63+47*Math.cos(angle);
    d(find('rod'),`M74 63L${hx} ${hy}`);
    const edge = 2.65;
    d(find('swing'),`M${74-47*Math.sin(edge)} ${63+47*Math.cos(edge)}A47 47 0 1 0 ${74+47*Math.sin(edge)} ${63+47*Math.cos(edge)}`);
    xy(find('large'),hx,hy);
    find('large').setAttribute('aria-valuenow', decimal(a * 180 / Math.PI,0));
    find('comparison-end').textContent = aligned ? '各自の一周期' : '微小角の一周期';
    find('difference').textContent = `${decimal(a * 180/Math.PI,0)}° · 周期比 ${decimal(integration.period/cycle,3)} · ${aligned?'各自':'微小角'}の 1/8 周での高さの差 ${decimal(Math.abs(q-h),3)}`;
    root.dataset.residual = decimal(Math.abs(q-h),6);
    root.dataset.periodAligned = String(aligned);
  }

  function drawShared() {
    const {q,v,potential,kinetic}=sharedAt(sharedAmplitude,sharedPhase,sharedTime);
    const x = 146+73*q,y = 97-73*v;
    xy(find('shared-pin'),x,y);
    find('shared-orbit').setAttribute('r',73*sharedAmplitude);
    d(find('shared-radius'),`M146 97L${x} ${y}`);
    const springX=107+54*q;
    find('shared-mass').setAttribute('x',springX-12);
    d(find('shared-coil'),Array.from({length:13},(_,i)=>`${i?'L':'M'}${mix(38,springX-12,i/12)} ${i===0||i===12?228:i%2?222:234}`).join(''));
    const bobX=254+51*Math.sin(.2*q),bobY=214+51*Math.cos(.2*q);
    d(find('shared-string'),`M254 214L${bobX} ${bobY}`);
    xy(find('shared-bob'),bobX,bobY);
    const spinX=493+35*q,spinY=230-35*v;
    d(find('shared-projection'),`M493 230L${spinX} ${spinY}V230`);
    xy(find('shared-spin'),spinX,spinY);xy(find('shared-shadow'),spinX,230);
    find('shared-pin').setAttribute('aria-valuenow', decimal((wrapAngle(sharedPhase+sharedTime)+Math.PI) / cycle * 360,0));
    for (const [name,value] of [['shared-q',q],['shared-v',v]]) {
      const bar = find(name);
      bar.setAttribute('x',535+94*Math.min(0,value));
      bar.setAttribute('width',94*Math.abs(value));
    }
    find('potential').setAttribute('width',376*potential);
    find('kinetic').setAttribute('x',441+376*potential);
    find('kinetic').setAttribute('width',376*kinetic);
    root.dataset.energy = decimal(potential+kinetic,6);
  }

  function tick(now) {
    frame = 0;
    const dt = last === null ? 0 : Math.min(now-last,80)/1000;
    last = now;
    if (playing) t = Math.min(recordSeconds,t+dt);
    if (sharedPlaying) sharedTime += dt*1.75;
    if (transition) {
      if (transition.start === undefined) transition.start = now;
      const fraction = Math.min(1,(now-transition.start)/430);
      level = mix(transition.from,transition.to,ease(fraction));
      if (fraction===1) {
        describeStage();
        transition=null;
        if(level!==goal) stepToward();
      }
      drawChart();
      updateCards();
    }
    if (!reduced.matches || now-lastPaint>=160 || t===recordSeconds) {
      if(playing) updateCards();
      if(sharedPlaying) drawShared();
      lastPaint = now;
    }
    if(playing && t===recordSeconds) pause();
    if(playing || sharedPlaying || transition) run();
    else last=null;
  }

  function run() {
    if(!frame) frame=requestAnimationFrame(tick);
  }
  function pause() {
    playing = false;
    playbackControl(find('play'), t===0 || t===recordSeconds ? '記録を再生' : '記録を続ける', true);
    root.dataset.playing = 'false';
  }
  function stepToward() {
    transition={from:level,to:level+Math.sign(goal-level)};
    run();
  }
  function go(next) {
    pause();
    goal = next;
    if(reduced.matches) {
      level=goal;transition=null;describeStage();drawChart();updateCards();
    } else {
      describeStage();
      if (!transition && level!==goal) stepToward();
    }
  }

  function setKind(kind,key,value) {
    t=0;
    pause();
    data[kind][key] = key === 'phase' ? wrapAngle(value) : clamp(value,...bounds[kind][key]);
    records[kind]=record(data[kind]);
    describeItem(kind);
    drawChart();
    updateCards();
  }

  function describeItem(kind) {
    const item = data[kind], svg = find(`kind="${kind}"`), field=find(`period="${kind}"`);
    field.value=item.period;
    field.nextElementSibling.textContent=`${decimal(item.period,2)} 秒`;
    find('object',svg).setAttribute('aria-valuenow',decimal(kind==='pendulum' ? item.amplitude*180/Math.PI : item.amplitude,2));
    find('phase-pin',svg).setAttribute('aria-valuenow',decimal(item.phase*180/Math.PI,0));
    svg.dataset.amplitude = decimal(item.amplitude,5);
    svg.dataset.phase = decimal(item.phase,5);
  }

  function bindHandle(svg, name, label, min, max, dragValue, keyValue) {
    const handle=find(name,svg);
    handle.dataset.handle = name;
    handle.setAttribute('tabindex','0');
    handle.setAttribute('role','slider');
    handle.setAttribute('aria-label',label);
    handle.setAttribute('aria-valuemin',min);
    handle.setAttribute('aria-valuemax',max);
    on(handle,'pointerdown',event=>{
      if(pointer || event.button!==0) return;
      if(playing){t=0;pause();updateCards();}
      pointer={id:event.pointerId,svg,dragValue};
      svg.setPointerCapture(event.pointerId);
    });
    on(handle,'keydown',event=>{
      if(!['ArrowRight','ArrowUp','ArrowLeft','ArrowDown'].includes(event.key))return;
      event.preventDefault();
      keyValue(event.key==='ArrowRight'||event.key==='ArrowUp' ? 1 : -1,event.shiftKey);
    });
  }

  for (const [i,kind] of kinds.entries()) {
    const svg=svgCards[i], field=find(`period="${kind}"`);
    on(field,'input',()=>setKind(kind,'period',Number(field.value)));
    const [min,max]=bounds[kind].amplitude;
    bindHandle(svg,'object',`${names[i]}の振幅`,kind==='pendulum'?2.86:min,kind==='pendulum'?11.46:max,({x,y})=>{
      let amplitude;
      if(kind==='spring' || kind==='pendulum') {
        const offset=kind==='spring' ? (x-124)/2.7-data[kind].equilibrium
          : Math.atan2(x-120,Math.max(15,y-19));
        amplitude=Math.abs(offset);
        data[kind].phase=offset<0?Math.PI:0;
      }
      else {
        amplitude=Math.hypot(x-120,y-59)/1.8;
        data[kind].phase=wrapAngle(Math.atan2(y-59,x-120));
      }
      setKind(kind,'amplitude',amplitude);
    },dir=>setKind(kind,'amplitude',data[kind].amplitude+dir*(max-min)/20));
    bindHandle(svg,'phase-pin',`${names[i]}の初期位相`,-180,180,
      ({x,y})=>setKind(kind,'phase',Math.atan2(y-26,x-207)),
      dir=>setKind(kind,'phase',data[kind].phase+dir*Math.PI/12));
  }

  const comparison = find('nonlinear');
  function setLarge(value) {
    integration=integratePendulum(clamp(value,.18,2.65));
    drawNonlinear();
  }
  bindHandle(comparison,'large','大振幅の振り子の振幅（度）',10,152,
    ({x,y})=>setLarge(Math.abs(Math.atan2(x-74,y-63))),
    dir=>setLarge(integration.amplitude+.1*dir));
  on(find('period-align'),'change',drawNonlinear);

  const shared = find('shared').querySelector('svg');
  bindHandle(shared,'shared-pin','共通の位相（Shiftと矢印で振幅）',0,360,
    ({x,y})=>{
      sharedPlaying=false;
      playbackControl(find('shared-play'), '共通の動きを再生', true);
      sharedTime=0;
      sharedAmplitude=clamp(Math.hypot(x-146,y-97)/73,0,1);
      sharedPhase=Math.atan2(y-97,x-146);
      drawShared();
    },(dir,shift)=>{
      sharedPhase+=sharedTime;sharedTime=0;
      if(shift)sharedAmplitude=clamp(sharedAmplitude+.05*dir,0,1);
      else sharedPhase+=dir*Math.PI/12;
      drawShared();
    });

  function release() {
    if(!pointer)return;
    const {svg,id}=pointer;
    pointer=null;
    if(svg.hasPointerCapture(id))svg.releasePointerCapture(id);
  }
  for (const svg of [...svgCards,comparison,shared]) {
    on(svg,'pointermove',event=>{
      if(pointer?.svg===svg && pointer.id===event.pointerId)pointer.dragValue(point(event,svg));
    });
    for(const key of ['pointerup','pointercancel','lostpointercapture'])on(svg,key,event=>{
      if(pointer?.svg===svg && pointer.id===event.pointerId)release();
    });
  }

  function reset() {
    release();
    cancelAnimationFrame(frame);frame=0;last=null;
    t=0;pause();level=0;goal=0;transition=null;
    data=structuredClone(initial);
    records=Object.fromEntries(kinds.map(kind=>[kind,record(data[kind])]));
    sharedPlaying=false;sharedTime=0;sharedPhase=0;sharedAmplitude=.8;
    playbackControl(find('shared-play'), '共通の動きを再生', true);
    find('period-align').checked=false;
    integration=integratePendulum(2.5);
    for(const kind of kinds)describeItem(kind);
    describeStage();drawChart();updateCards();drawNonlinear();drawShared();
  }
  on(find('play'),'click',()=>{
    if(playing){pause();updateCards();return;}
    if(t===recordSeconds)t=0;
    playing=true;root.dataset.playing='true';
    playbackControl(find('play'), '一時停止', true);
    run();
  });
  on(find('time'),'input',()=>{pause();t=Number(find('time').value);updateCards();});
  on(find('reset'),'click',reset);
  on(reduced,'change',()=>{if(reduced.matches && transition)go(goal);});
  for (const [i, button] of stageButtons.entries()) on(button, 'click', () => {
    go(i);
    const cards = root.querySelector('.osc-cards');
    const {top} = cards.getBoundingClientRect();
    const {bottom} = find('record').getBoundingClientRect();
    if ((top < 0 || bottom > innerHeight) && bottom - top < innerHeight - 16) {
      cards.scrollIntoView({block:'start', behavior:'instant'});
    }
  });
  on(find('shared-play'),'click',()=>{
    sharedPlaying=!sharedPlaying;
    playbackControl(find('shared-play'), sharedPlaying ? '共通の動きを一時停止' : '共通の動きを再生', true);
    if(sharedPlaying)run();
  });
  on(find('shared'),'toggle',()=>{
    if(find('shared').open)return;
    sharedPlaying=false;
    playbackControl(find('shared-play'), '共通の動きを再生', true);
  });
  on(document,'visibilitychange',()=>{
    if(!document.hidden)return;
    if(playing){pause();updateCards();}
    if(sharedPlaying){sharedPlaying=false;playbackControl(find('shared-play'), '共通の動きを再生', true);}
  });
  reset();
  await math.render(root);
  root.dataset.ready='true';
  return { destroy() {release();cancelAnimationFrame(frame);events.abort();root.replaceChildren();delete root.dataset.ready;} };
}
