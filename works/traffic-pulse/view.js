import {
  N, WINDOW, BRAKE_BEATS, experiments, startExperiment, advanceTraffic, appendRecord,
  carInRecord, carTrack, editPosition, observations, describeTraffic, queueTrend, brakeTrial, mod,
} from './model.js';
import { createPlate, roadGeometry, timeGeometry, flowPaths } from './media/plate.js';

const beatDuration = { '820':820, '480':480, '225':225 };
const number = (n,places) => n===null ? '–' : n.toFixed(places);
const between = (n,min,max) => Math.max(min,Math.min(max,n));
const formats = {
  select:'道路で一台を選ぶと、青い印が付きます。',
  edit:'確定した拍で配置を編集します。',
  brake:'減速を指示しました。',
  release:'減速の解除を指示しました。',
  density:'車の台数を調整します。',
  probability:'減速確率を変更します。',
  historic:'実験の記録を見ています。',
};

export async function mount(root,{math=window.SiteMath}={}) {
  await math.ready;
  const events=new AbortController(), {signal}=events;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  root.classList.add('traffic-studio');
  root.innerHTML=`
    <div class="traffic-ring">
      <canvas data-road data-work-surface="環状の車線のみを塗る" tabindex="0"
        aria-label="環状道路。左右で位置を選び、Enterで車を選択。スペースで一拍。"
        aria-keyshortcuts="ArrowLeft ArrowRight Enter Space"></canvas>
      <div class="traffic-density">
        <span class="traffic-density-heading">車の密度</span>
        <p class="traffic-density-number"><output aria-live="off" data-density-label>12</output><span> / ${N} 台</span></p>
        <input data-density type="range" min="0" max="${N}" value="12" aria-label="車の密度（環状道路の台数）">
        <span class="traffic-count-caption"><span data-density-mark></span></span>
      </div>
    </div>
    <div class="traffic-controls" data-control-strip>
      <button type="button" data-play data-control="primary">再生</button>
      <button type="button" data-step>一拍</button>
      <button type="button" data-reset>初めから</button>
      <label class="traffic-speed"><span>速さ</span><select data-speed aria-label="速さ">
        <option value="820">ゆっくり</option><option value="480" selected>標準</option><option value="225">速い</option>
      </select></label>
    </div>
    <div class="traffic-intervene">
      <button type="button" data-brake aria-disabled="true">一台を止める</button>
      <button type="button" data-release aria-disabled="true">減速解除</button>
      <span class="traffic-position"><span>第 </span><output aria-live="off" data-clock>0</output><span> 拍</span></span>
    </div>
    <p class="traffic-status" data-announce role="status"></p>
    <div class="traffic-legend" aria-label="図の凡例">
      <span><i class="traffic-key-car" aria-hidden="true"></i> 選んだ車</span>
      <span><i class="traffic-key-tail" aria-hidden="true"></i> 車列の後端</span>
      <span><i class="traffic-key-event" aria-hidden="true"></i> 介入</span>
    </div>
    <canvas data-history data-work-surface="車と密度を記録する時空間座標面" tabindex="0"
      aria-label="時空間図。上が過去、下が表示範囲の最後。矢印で拍と位置を選び、Enterで車を追跡。"
      aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight Enter"></canvas>
    <div class="traffic-history-tools">
      <label class="traffic-scrub"><span>記録</span><input type="range" data-scrub min="0" max="1" value="0" aria-label="表示する拍"></label>
      <label><select data-span aria-label="表示する履歴の長さ"><option value="24">24拍</option><option value="48">48拍</option><option value="96">96拍</option></select></label>
      <button type="button" data-live>現在へ</button>
    </div>
    <div class="traffic-observations" aria-label="表示中の拍の観測値">
      <span>速度 <output aria-live="off" data-mean>3.0</output></span>
      <span>停止 <output aria-live="off" data-stopped>0</output></span>
      <span>車列 <output aria-live="off" data-jams>0</output></span>
      <span data-phase>自由走行</span>
    </div>
    <details class="traffic-experiments">
      <summary>実験条件・比べ方</summary>
      <div class="traffic-conditions">
        <label>初期配置 <select data-experiment>${Object.entries(experiments).map(([id,o])=>`<option value="${id}">${o.label}</option>`).join('')}</select></label>
        <label>規則 <select data-model><option value="nasch">NaSch</option><option value="rule184">Rule 184</option></select></label>
        <label>最高速度 <select data-limit><option>1</option><option>2</option><option selected>3</option><option>4</option><option>5</option></select></label>
        <label>初期シード <input data-seed type="number" min="0" max="4294967295" value="91"></label>
        <button type="button" data-start>新しい実験</button>
        <button type="button" data-lineup>現在の台数で整列</button>
      </div>
      <div class="traffic-conditions">
        <label>減速確率 <input type="range" data-probability min="0" max=".5" step=".01" value="0"> <output aria-live="off" data-probability-label>0.00</output></label>
        <button type="button" data-edit aria-pressed="false">確定拍を編集</button>
        <button type="button" data-add aria-disabled="true">空きに追加</button>
        <button type="button" data-remove aria-disabled="true">選んだ車を除く</button>
      </div>
      <p>編集では車をつかんで空きへ移せます。左右キーで場所を選び、編集時は Shift＋左右キーでも車を移せます。</p>
      <p>比較では最初の位置 0 の車を3拍止めます。以下は同じ最高速度3・減速確率0での24拍です。</p>
      <div class="traffic-trials">
        ${[12,15].map(count=>{
          const trial=brakeTrial(count), jam=trial.filter(row=>row.jamCount).length, peak=Math.max(...trial.map(row=>row.stopped));
          return `<div><span>${count}台</span><div class="traffic-spark" aria-hidden="true">${trial.map(row=>`<i style="--level:${row.jamCars}"></i>`).join('')}</div>
            <span>車列 ${jam}拍 · 最大 ${peak}台停止</span></div>`;
        }).join('')}
      </div>
      <div class="traffic-conditions">
        <button type="button" data-trial="free">12台で試す</button>
        <button type="button" data-trial="near">15台で試す</button>
      </div>
      <figure class="traffic-flow">
        <svg data-flow viewBox="0 0 276 108" role="img" aria-label="横軸が密度、縦軸が流量の実測図"></svg>
        <figcaption>
          <span>流量 <output aria-live="off" data-flow-now>–</output></span>
          <span>直近${WINDOW}拍の平均 <output aria-live="off" data-flow-mean>–</output></span>
          <span>低速 <output aria-live="off" data-slow>0%</output> · 車列内 <output aria-live="off" data-queued>0</output> 台</span>
          <span>直近4拍の車列内台数 <output aria-live="off" data-trend>観察中</output></span>
          <small>流量の単位は一拍・一セル当たりの移動数。実測は青点、Rule 184の定常理論値は細線。</small>
        </figcaption>
      </figure>
    </details>`;
  const q=name=>root.querySelector(`[data-${name}]`);
  const road=q('road'), historyCanvas=q('history'), details=root.querySelector('details');
  const plate=createPlate(road,historyCanvas);
  let baseline=experiments.free, state, records=[], current, pending=[];
  let running=false, frame=0, lastTime=null, plan=null, elapsed=0, duration=480;
  let tracked=null, cursor=0, probe=null, viewEnd=null, rows=24, editing=false, drag=null;
  let align=null, densityPreview=null, disposed=false;
  let announcement='', lastFlowSnapshot=null, lastFlowModel=null;
  const text=(name,value)=>{if(q(name).textContent!==String(value))q(name).textContent=value;};
  const flag=(name,value)=>{const node=q(name), next=String(value);if(node.getAttribute('aria-disabled')!==next)node.setAttribute('aria-disabled',next);};
  const announce=value=>{ if(value!==announcement){text('announce',value);announcement=value;} };
  const stamp=(name,value)=>{const string=String(value);if(root.dataset[name]!==string)root.dataset[name]=string;};
  const occupied=()=>state.cars.some(car=>car.x===cursor);
  const selectCar=car=>{tracked=car?.id??null;};
  const displayed=()=>probe ? records.find(r=>r.state.tick===probe.tick) ?? current : current;
  const activeCommands=()=>[...(plan?.commands??[]),...pending];
  function queue(command) {
    const kind=command.kind;
    pending=pending.filter(item=> kind==='brake'||kind==='release'
      ? !(['brake','release'].includes(item.kind)&&item.id===command.id)
      : item.kind!==kind);
    pending.push(command);
  }
  function updateFlow() {
    if(!details.open)return;
    const record=displayed();
    if (lastFlowSnapshot!==record || lastFlowModel!==state.model) {
      q('flow').innerHTML=flowPaths(records.filter(item=>item.state.tick<=record.state.tick),state.model==='rule184');
      lastFlowSnapshot=record;
      lastFlowModel=state.model;
    }
  }
  function update() {
    const record=displayed(), now=record.state;
    const metrics=observations(now,record.groups);
    const count=activeCommands().findLast(c=>c.kind==='density')?.count??state.cars.length;
    const p=activeCommands().findLast(c=>c.kind==='probability')?.value??state.probability;
    const wanted=probe?now.cars.length:densityPreview??count;
    q('density').disabled=Boolean(probe);
    if (String(wanted)!==q('density').value) q('density').value=wanted;
    text('density-label',wanted);
    text('density-mark',probe?'記録の台数':wanted!==state.cars.length?'次の拍で適用':'');
    q('probability').disabled=state.model==='rule184'||Boolean(probe);
    if(q('probability').value!==String(p)&&document.activeElement!==q('probability'))q('probability').value=p;
    text('probability-label',Number(q('probability').value).toFixed(2));
    text('play',running?'停止':'再生');
    text('clock',now.tick);
    text('mean',number(metrics.speed,1));
    text('stopped',metrics.stopped);
    text('jams',metrics.jamCount);
    const past=probe ? records.slice(0,records.indexOf(record)+1) : records;
    text('phase',describeTraffic(past));
    text('trend',queueTrend(past));
    text('flow-now',number(metrics.flow,3));
    const latest=past.filter(r=>r.state.flow!==null).slice(-WINDOW);
    text('flow-mean',number(latest.length ? latest.reduce((n,r)=>n+r.state.flow,0)/latest.length : null,3));
    text('queued',metrics.jamCars);
    text('slow',metrics.slowRate===null?'–':Math.round(metrics.slowRate*100)+'%');
    const selected=state.cars.find(car=>car.id===tracked);
    const queued=activeCommands().findLast(command=>command.id===tracked && ['brake','release'].includes(command.kind));
    const held=queued ? queued.kind==='brake' : state.holds.some(hold=>hold.id===tracked);
    flag('brake',!selected||Boolean(probe)||held||editing);
    flag('release',!selected||Boolean(probe)||!held||editing);
    flag('live',!probe);
    flag('add',!editing||Boolean(align)||occupied());
    flag('remove',!editing||Boolean(align)||!selected);
    root.classList.toggle('traffic-editing',editing);
    q('edit').setAttribute('aria-pressed',String(editing));
    q('scrub').min=records[0].state.tick;
    q('scrub').max=Math.max(records[0].state.tick+1,state.tick);
    q('scrub').value=now.tick;
    q('scrub').disabled=state.tick===records[0].state.tick;
    stamp('tick',state.tick);
    stamp('cars',state.cars.length);
    stamp('playing',running);
    stamp('model',state.model);
    stamp('seed',baseline.seed);
    stamp('trackedCar',tracked??'');
    stamp('trackLength',carTrack(records,tracked).filter(Boolean).length);
    stamp('jamTails',current.groups.flatMap(group=>group.tail===null?[]:[group.tail]).join(','));
    stamp('jamCars',observations(state,current.groups).jamCars);
    stamp('historyLength',records.length);
    stamp('probeTick',probe?.tick??'');
    stamp('probeCell',probe?.cell??'');
    stamp('event',state.events.map(event=>event.kind).join(','));
    updateFlow();
  }
  function visibleRecords() {
    const end=viewEnd===null?records.length:records.findIndex(r=>r.state.tick===viewEnd)+1;
    return records.slice(Math.max(0,end-rows),end);
  }
  function draw() {
    if(disposed)return;
    const progress=plan&&!reduced.matches&&!probe ? elapsed/duration : 0;
    plate.paint({record:displayed(),activePlan:progress>0?plan.state:null,progress,
      tracked,cursor,drawCursor:editing||document.activeElement===road,drag,records:visibleRecords(),rows,probe});
    stamp('beatProgress',progress.toFixed(3));
  }
  function refresh(){update();draw();}
  function beginBeat() {
    if(plan)return;
    plan={state:advanceTraffic(state,pending),commands:pending};
    pending=[];elapsed=0;
  }
  function land() {
    beginBeat();
    state=plan.state;
    current=appendRecord(records,state);
    plan=null;elapsed=0;
    refresh();
  }
  function animate(time) {
    frame=0;
    if(disposed)return;
    const dt=lastTime===null?0:Math.min(48,time-lastTime);
    lastTime=time;
    if(align) {
      align.time+=dt;
      elapsed=align.from*Math.max(0,1-align.time/145);
      if(align.time>=145){settle();refresh();}
      else draw();
    } else if(running) {
      beginBeat();
      elapsed+=dt;
      if(elapsed>=duration)land();
      else draw();
    }
    if(running||align) frame=requestAnimationFrame(animate);
    else lastTime=null;
  }
  function requestFrame(){
    if(!frame){ lastTime=null; frame=requestAnimationFrame(animate); }
  }
  function stop(){
    running=false; lastTime=null;
    cancelAnimationFrame(frame);frame=0;
  }
  function settle(){
    if(plan) {
      const waiting=pending;
      pending=[];
      for(const command of [...plan.commands,...waiting])queue(command);
    }
    plan=null;align=null;elapsed=0;
  }
  function exitEdit() {
    if (editing) { editing=false;drag=null; if(align)settle(); }
  }
  function live() {probe=null;viewEnd=null;announce(formats.select);refresh();}
  function play() {
    if(running) { stop();refresh(); return; }
    if(probe)announce(formats.select);
    exitEdit();probe=null;viewEnd=null;running=true;
    refresh();requestFrame();
  }
  function singleBeat() {
    if(probe)announce(formats.select);
    stop();exitEdit();probe=null;viewEnd=null;land();
  }
  function reset() {
    stop();exitEdit();
    state=startExperiment(baseline);
    records=[];current=appendRecord(records,state);
    tracked=null;cursor=0;probe=null;viewEnd=null;plan=null;pending=[];align=null;elapsed=0;densityPreview=null;drag=null;
    announce(formats.select);q('probability').value=state.probability;refresh();
  }
  function inspect(tick,cell,follow,anchor=false) {
    stop();exitEdit();
    const record=records.find(r=>r.state.tick===tick);
    if(!record)return;
    const right=viewEnd??state.tick;
    if(anchor||tick<=right-rows||tick>right)viewEnd=tick;
    probe={tick,cell};cursor=cell;
    if(follow)selectCar(carInRecord(record,cell));
    announce(formats.historic);
    refresh();
  }
  function edit(change) {
    if(!editing||align)return;
    const next=editPosition(state,change);
    if(next===state)return;
    const car=next.cars.find(c=>c.x===change.cell);
    if(car)tracked=car.id;
    state=next;cursor=change.cell??cursor;
    current=appendRecord(records,state);
    refresh();
  }
  function changePreset() {
    const o=experiments[q('experiment').value];
    q('model').value=o.model;
    q('limit').value=o.maxSpeed;
    q('seed').value=o.seed;
  }
  function start(lineup=false) {
    const o=experiments[q('experiment').value];
    const model=q('model').value;
    const probability=lineup ? state.probability : (model==='nasch'?o.probability:0);
    baseline={...o,count:lineup?state.cars.length:o.count,cluster:!lineup&&o.cluster,model,
      maxSpeed:Number(q('limit').value),seed:Number(q('seed').value)>>>0,probability};
    reset();
  }
  function trial(id) {
    baseline=experiments[id];
    q('experiment').value=id;changePreset();reset();
    tracked=1;queue({kind:'brake',id:1});announce(formats.brake);refresh();
  }
  const operations={
    play,step:singleBeat,reset,live,
    brake(){queue({kind:'brake',id:tracked});announce(formats.brake);refresh();},
    release(){queue({kind:'release',id:tracked});announce(formats.release);refresh();},
    start(){start();},lineup(){start(true);},
    edit(){
      if (editing) { stop();exitEdit();refresh();return; }
      stop();probe=null;viewEnd=null;editing=true;
      announce(formats.edit);
      if (plan&&elapsed>0&&!reduced.matches) { align={time:0,from:elapsed};requestFrame(); }
      else settle();
      refresh();
    },
    add(){edit({cell:cursor});},
    remove(){edit({id:tracked,remove:true});},
  };
  root.addEventListener('click',event=>{
    const button=event.target.closest('button');
    if(!button||button.getAttribute('aria-disabled')==='true')return;
    if(button.dataset.trial){trial(button.dataset.trial);return;}
    const name=Object.keys(operations).find(name=>button.hasAttribute(`data-${name}`));
    if(name)operations[name]();
  },{signal});

  function cellAt(event,nearest=false) {
    const box=road.getBoundingClientRect();
    const g=roadGeometry(box.width,box.height);
    const dx=event.clientX-box.left-g.x, dy=event.clientY-box.top-g.y;
    const distance=Math.hypot(dx,dy);
    if (Math.abs(distance-g.radius)>24)return null;
    const position=mod((Math.atan2(dy,dx)+Math.PI/2)*N/(2*Math.PI),N);
    if(nearest) {
      let best=null,diff=Infinity;
      const currentState=displayed().state;
      for(const car of currentState.cars) {
        const move=!probe&&plan&&!reduced.matches?plan.state.moves.get(car.id):null;
        const positionNow=move?move.from+move.v*elapsed/duration:car.x;
        const d=Math.abs(mod(positionNow-position+N/2,N)-N/2);
        if(d<diff){ best=car;diff=d; }
      }
      const hit=Math.min(N/9,Math.max(1.4,22*N/(2*Math.PI*g.radius)));
      if(diff<=hit)return best.x;
    }
    return mod(Math.round(position),N);
  }
  road.addEventListener('pointerdown',event=>{
    if(event.button!==0||align)return;
    const cell=cellAt(event,!editing);
    if(cell===null)return;
    cursor=cell;selectCar(carInRecord(displayed(),cell));
    if(editing && tracked!==null) {
      drag={id:tracked,origin:cell,target:cell,pointer:event.pointerId};
      road.setPointerCapture(event.pointerId);
    }
    refresh();
  },{signal});
  road.addEventListener('pointermove',event=>{
    if(!drag||drag.pointer!==event.pointerId)return;
    drag.target=cellAt(event);
    draw();
  },{signal});
  road.addEventListener('pointerup',event=>{
    if(!drag||drag.pointer!==event.pointerId)return;
    const {origin,id}=drag;
    const target=cellAt(event);
    drag=null;
    if(target!==null&&target!==origin)edit({id,cell:target});
    draw();
  },{signal});
  road.addEventListener('pointercancel',()=>{drag=null;draw();},{signal});
  road.addEventListener('keydown',event=>{
    if(event.key===' '){event.preventDefault();singleBeat();return;}
    if(event.key==='Enter'||event.key.toLowerCase()==='t') {
      event.preventDefault();selectCar(carInRecord(displayed(),cursor));refresh();return;
    }
    if(!['ArrowLeft','ArrowRight'].includes(event.key))return;
    event.preventDefault();
    const dir=event.key==='ArrowLeft'?-1:1;
    const cell=mod(cursor+dir,N);
    if(event.shiftKey && editing && tracked!==null)edit({id:tracked,cell});
    else {cursor=cell;refresh();}
  },{signal});
  road.addEventListener('focus',draw,{signal});
  road.addEventListener('blur',draw,{signal});

  // Pointer coordinates are read against the window frozen at pointer-down.
  // Repainting an earlier beat must not move the target during the gesture.
  let scrubDrag=null;
  function readPlot(event,window,follow) {
    const box=historyCanvas.getBoundingClientRect();
    const g=timeGeometry(box.width,box.height,rows);
    const i=Math.floor((event.clientY-box.top-g.y)/g.dy)-(rows-window.length);
    const cell=Math.floor((event.clientX-box.left-g.x)/g.dx);
    if(i<0||i>=window.length||cell<0||cell>=N)return;
    inspect(window[i].state.tick,cell,follow);
  }
  historyCanvas.addEventListener('pointerdown',event=>{
    if(event.button!==0)return;
    scrubDrag={pointer:event.pointerId,window:visibleRecords()};
    readPlot(event,scrubDrag.window,true);
    historyCanvas.setPointerCapture(event.pointerId);
  },{signal});
  historyCanvas.addEventListener('pointermove',event=>{
    if(event.pointerId===scrubDrag?.pointer)readPlot(event,scrubDrag.window,true);
  },{signal});
  for(const action of ['pointerup','pointercancel','lostpointercapture']){
    historyCanvas.addEventListener(action,()=>{scrubDrag=null;},{signal});
  }
  historyCanvas.addEventListener('keydown',event=>{
    const actions={ArrowUp:[-1,0],ArrowDown:[1,0],ArrowLeft:[0,-1],ArrowRight:[0,1],Enter:[0,0]};
    const move=actions[event.key];
    if(!move)return;
    event.preventDefault();
    const tick=between((probe?.tick??state.tick)+move[0],records[0].state.tick,state.tick);
    const cell=mod((probe?.cell??cursor)+move[1],N);
    inspect(tick,cell,event.key==='Enter');
  },{signal});

  q('density').addEventListener('input',()=>{
    densityPreview=Number(q('density').value);text('density-label',densityPreview);
    text('density-mark',densityPreview===state.cars.length?'':'次の拍で適用');
  },{signal});
  q('density').addEventListener('change',()=>{
    queue({kind:'density',count:Number(q('density').value)});densityPreview=null;announce(formats.density);refresh();
  },{signal});
  q('density').addEventListener('blur',()=>{densityPreview=null;refresh();},{signal});
  q('probability').addEventListener('input',()=>text('probability-label',Number(q('probability').value).toFixed(2)),{signal});
  q('probability').addEventListener('change',()=>{
    queue({kind:'probability',value:Number(q('probability').value)});announce(formats.probability);refresh();
  },{signal});
  q('speed').addEventListener('change',()=>{
    const next=beatDuration[q('speed').value];
    elapsed*=next/duration;
    if(align)align.from*=next/duration;
    duration=next;draw();
  },{signal});
  q('span').addEventListener('change',()=>{rows=Number(q('span').value);draw();},{signal});
  q('scrub').addEventListener('input',()=>inspect(Number(q('scrub').value),probe?.cell??cursor,false,true),{signal});
  q('experiment').addEventListener('change',changePreset,{signal});
  details.addEventListener('toggle',updateFlow,{signal});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&running){stop();refresh();}},{signal});
  reduced.addEventListener('change',draw,{signal});
  const observer=new ResizeObserver(()=>{plate.resize();draw();});
  reset();
  observer.observe(road);observer.observe(historyCanvas);
  root.dataset.ready='true';
  return {destroy(){
    disposed=true;stop();events.abort();observer.disconnect();
    root.replaceChildren();delete root.dataset.ready;
  }};
}
