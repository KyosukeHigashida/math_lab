import { room, initial, isAllowed, forbiddenGeometry, findRoute, clearanceWitness } from './model.js';

const clamp = (value,min,max) => Math.min(max,Math.max(min,value));
const worldX = point => point.x * 100;
const worldY = point => (room.height-point.y) * 100;
const initialCursor = { x: 5.35, y: 1 };
const locations = [
  { x: 2.35, y: 1.0, width: .72, height: 4.0 },
  { x: 4.42, y: 2.8, width: 1, height: 1.15 },
];
function rectSVG(rect, extra = '') {
  return `<rect x="${worldX(rect)}" y="${worldY({y:rect.y+rect.height})}" width="${rect.width*100}" height="${rect.height*100}" ${extra}/>`;
}
function circle(element, point) {
  element.setAttribute('cx',worldX(point));
  element.setAttribute('cy',worldY(point));
}

export async function mount(root,{math=window.SiteMath}={}) {
  await math.ready;
  const events = new AbortController(), signal = events.signal;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let state = {...initial}, barriers = locations.map(rect=>({...rect}));
  let drag = null, frame = null, path = [], scanned = [];
  let priorRadius = null;
  let cursor = { ...initialCursor };
  let elapsed = 0, last = null, running = false, speed = 1;
  root.classList.add('robot-space-example');
  root.innerHTML = `<div class="robot-maps">
    <figure><figcaption>部屋 <small>円盤や障害物を動かす</small></figcaption>
    <svg data-room data-work-surface="実空間の部屋" viewBox="0 0 600 500" aria-label="実空間の部屋">
      <rect width="600" height="500" rx="10" class="robot-paper"/>
      <g class="robot-wave" data-wave></g><polyline class="robot-route" data-route/><circle data-goal r="11" class="robot-goal"/>
      <g data-blocks>${barriers.map((rect,i)=>rectSVG(rect,`tabindex="0" role="button" aria-label="障害物 ${i+1}。矢印キーで移動" data-block="${i}"`)).join('')}</g>
      <circle data-body tabindex="0" role="button" aria-label="円盤。矢印キーで移動"/>
      <circle data-body-center r="4" pointer-events="none"/>
      <path class="robot-gap" data-room-gap/><circle class="robot-contact" data-room-contact r="6"/>
    </svg></figure>
    <figure><figcaption>中心だけの地図 <small>角の丸い領域も動かせます</small></figcaption>
    <svg data-map data-work-surface="中心の配置空間" viewBox="0 0 600 500" tabindex="0" role="group" aria-label="中心の配置空間。矢印キーで行き先を動かし、Enterで経路を探す">
      <rect width="600" height="500" rx="10" class="robot-forbidden"/>
      <rect data-inset class="robot-free"/>
      <g data-buffers>${barriers.map((rect,i)=>rectSVG(rect,`tabindex="0" role="button" aria-label="障害物 ${i+1} の禁止領域。矢印キーで移動" data-expanded-block="${i}" class="robot-forbidden"`)).join('')}</g>
      <g data-footprints pointer-events="none">${barriers.map(rect=>rectSVG(rect)).join('')}</g>
      <g class="robot-wave" data-wave></g>
      <polyline class="robot-route" data-route/>
      <circle data-goal r="11" class="robot-goal"/>
      <path data-cursor aria-hidden="true" d="M-14 0H14 M0 -14V14 M-10 -10H10V10H-10Z"/>
      <circle data-center tabindex="0" role="button" aria-label="円盤の中心。矢印キーで移動" r="10"/>
      <path data-prior-boundary pointer-events="none"/><path data-boundary-delta pointer-events="none"/><path class="robot-gap" data-map-gap/><circle class="robot-contact" data-map-contact r="6"/>
    </svg></figure>
  </div>
  <p class="robot-clearance"></p>
  <p class="robot-status" role="status"></p>
  <div class="robot-settings">
    <label>円盤の半径 <input type="range" name="radius" aria-label="半径" min=".15" max=".8" step=".05" value=".4"><span data-radius-value></span></label>
    <button type="button" data-pause aria-pressed="false" disabled>停止</button>
    <label>観察の速さ <select name="speed"><option value=".6">ゆっくり</option><option value="1" selected>標準</option><option value="1.7">速く</option></select></label>
    <button type="button" data-reset>最初に戻す</button>
  </div>
  <details><summary>操作と図の読み方</summary>
      <p>地図の桃色の中にある四角は、もとの障害物です。半径を変えると、直前の境目に破線が残ります。地図にフォーカスすると、矢印キーで十字の行き先を動かせます。Shiftを押すと移動幅が広がり、Enterでその点への経路を調べます。地図の点模様は格子上で調べた位置です。青緑の線は、円盤がどこにも触れずに通れる道です。格子で道が見つからない場合も、連続空間で不可能とは限りません。</p>
    </details>`;
  const roomMap=root.querySelector('[data-room]'), graph=root.querySelector('[data-map]');
  const disk=root.querySelector('[data-body]'), center=root.querySelector('[data-center]');
  const inset=root.querySelector('[data-inset]');
  const waves=[...root.querySelectorAll('[data-wave]')];
  const routes=[...root.querySelectorAll('polyline[data-route]')];
  const destinations=[...root.querySelectorAll('[data-goal]')];
  const status=root.querySelector('[role=status]'), pauseButton=root.querySelector('[data-pause]');
  const footprints=[...root.querySelectorAll('[data-footprints] rect')];
  const blockNodes=[...root.querySelectorAll('[data-block]')];
  const expandedNodes=[...root.querySelectorAll('[data-expanded-block]')];
  const blockIndex=element=>Number(element.dataset.block ?? element.dataset.expandedBlock);

  function highlightBarrier(index) {
    for (const element of [...blockNodes,...expandedNodes]) {
      element.toggleAttribute('data-selected-barrier',index!==null && blockIndex(element)===index);
    }
  }

  function say(text) { if(status.textContent!==text) status.textContent=text; }

  function drawPosition() {
    circle(disk,state);
    circle(center,state);
    circle(root.querySelector('[data-body-center]'),state);
    disk.setAttribute('r',state.r*100);
    root.dataset.allowed=String(isAllowed(state,barriers));
    root.dataset.position=[state.x.toFixed(3),state.y.toFixed(3)].join(',');
    root.dataset.radius=String(state.r);
    root.querySelector('[data-radius-value]').textContent=state.r.toFixed(2);
    const {point,distance,margin}=clearanceWitness(state,barriers);
    const toScreen=p=>`${worldX(p)} ${worldY(p)}`;
    const roomGap=root.querySelector('[data-room-gap]');
    const mapGap=root.querySelector('[data-map-gap]');
    const contacts=[root.querySelector('[data-room-contact]'),root.querySelector('[data-map-contact]')];
    const touching=Math.abs(margin)<1e-9;
    root.dataset.clearance=touching?'touching':margin>0?'clear':'overlap';
    for (const marker of contacts) marker.style.visibility=distance>1e-9?'visible':'hidden';
    if (distance > 1e-9) {
      const dx=(point.x-state.x)/distance*state.r;
      const dy=(point.y-state.y)/distance*state.r;
      const boundary = {x:point.x-dx,y:point.y-dy};
      const old = priorRadius === null ? null : {
        x: point.x - (point.x-state.x)*priorRadius/distance,
        y: point.y - (point.y-state.y)*priorRadius/distance,
      };
      const tick = root.querySelector('[data-prior-boundary]');
      const delta = root.querySelector('[data-boundary-delta]');
      if (old) {
        const tx = (point.y-state.y)/distance*.19, ty = -(point.x-state.x)/distance*.19;
        tick.setAttribute('d','M'+toScreen({x:old.x-tx,y:old.y-ty})+'L'+toScreen({x:old.x+tx,y:old.y+ty}));
        delta.setAttribute('d','M'+toScreen(old)+'L'+toScreen(boundary));
      } else {
        tick.removeAttribute('d');
        delta.removeAttribute('d');
      }
      circle(contacts[0],point);
      circle(contacts[1],boundary);
      roomGap.setAttribute('d',`M${toScreen({x:state.x+dx,y:state.y+dy})}L${toScreen(point)}`);
      mapGap.setAttribute('d',`M${toScreen(state)}L${toScreen(boundary)}`);
    } else {
      root.querySelector('[data-prior-boundary]').removeAttribute('d');
      root.querySelector('[data-boundary-delta]').removeAttribute('d');
      roomGap.removeAttribute('d');
      mapGap.removeAttribute('d');
    }
    root.dataset.margin=(Math.abs(margin)<1e-9 ? 0 : margin).toFixed(3);
    const display=Math.abs(margin).toFixed(2);
    const place=root.querySelector('.robot-clearance');
    let message;
    if (Math.abs(margin)<1e-9) message=`${point.boundary}に接触 · 余裕なし`;
    else if (margin>0) message=`${point.boundary}までの余裕 ${display}`;
    else message=`${point.boundary}と重なる · 余裕 −${display}`;
    if (message!==place.textContent) place.textContent=message;
  }

  function drawObstacles() {
    inset.setAttribute('x',state.r*100);
    inset.setAttribute('y',state.r*100);
    inset.setAttribute('width',(room.width-2*state.r)*100);
    inset.setAttribute('height',(room.height-2*state.r)*100);
    forbiddenGeometry(state.r,barriers).rounded.forEach((rect,i)=>{
      const element=expandedNodes[i];
      element.setAttribute('x',worldX(rect));
      element.setAttribute('y',worldY({y:rect.y+rect.height}));
      element.setAttribute('width',rect.width*100);
      element.setAttribute('height',rect.height*100);
      element.setAttribute('rx',rect.radius*100);
    });
    blockNodes.forEach((element,i)=>{
      for (const shape of [element,footprints[i]]) {
        shape.setAttribute('x',worldX(barriers[i]));
        shape.setAttribute('y',worldY({y:barriers[i].y+barriers[i].height}));
      }
    });
  }

  let drawn=0;
  function drawWave(count) {
    if(count===drawn) return;
    const dots=scanned.slice(drawn,count).map(point=>`<circle cx="${worldX(point)}" cy="${worldY(point)}" r="3"/>`).join('');
    for (const wave of waves) wave.insertAdjacentHTML('beforeend',dots);
    drawn=count;
  }

  function playback(text,locked=false) {
    pauseButton.textContent=text;
    pauseButton.disabled=locked;
    pauseButton.setAttribute('aria-pressed',String(running));
  }
  function suspend() {
    running=false;
    cancelAnimationFrame(frame);
    frame=null;
    last=null;
  }
  function clearPlan() {
    suspend();
    playback('停止',true);
    path=[];
    scanned=[];
    elapsed=0;
    for (const wave of waves) wave.replaceChildren();
    drawn=0;
    for (const route of routes) route.removeAttribute('points');
    for (const destination of destinations) destination.style.visibility='hidden';
    root.dataset.route='empty';
  }
  function drawCursor(announce = false) {
    root.querySelector('[data-cursor]').setAttribute('transform',
      `translate(${worldX(cursor)} ${worldY(cursor)})`);
    if (announce) {
      const placement = isAllowed({...cursor,r:state.r},barriers) ? '中心を置けます' : '接触します';
      say(`行き先の候補。横 ${cursor.x.toFixed(2)}、縦 ${cursor.y.toFixed(2)}。 ${placement}。`);
    }
  }
  function talkPosition() {
    say(root.dataset.allowed === 'true'
      ? '円盤と地図の点は、同じ場所を示しています。'
      : '円盤は壁か障害物に触れています。地図の桃色は中心を置けない場所です。');
  }

  function tick(timestamp) {
    if (!running) return;
    if (last!==null) elapsed+=Math.min(70,timestamp-last)*speed;
    last=timestamp;
    const inspection=650;
    drawWave(Math.min(scanned.length, Math.floor(scanned.length*elapsed/inspection)));
    if (elapsed>=inspection) {
      root.dataset.route = path.length ? 'found' : 'not-found';
      const points=path.map(p=>[worldX(p),worldY(p)].join(',')).join(' ');
      for (const route of routes) route.setAttribute('points',points);
      if (!path.length) {
        suspend();
        playback('停止',true);
        say('この格子では道が見つかりません。半径を縮めるか、障害物を動かしてみてください。');
        return;
      }
      const travel=(elapsed-inspection)/70;
      const index=Math.floor(travel);
      if (index>=path.length-1) {
        state={...path.at(-1),r:state.r};
        drawPosition();
        suspend();
        playback('停止',true);
        say('到着。円盤は壁にも障害物にも触れず、線のとおりに通りました。');
        return;
      }
      const a=path[index],b=path[index+1],t=travel-index;
      state={x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,r:state.r};
      drawPosition();
      say('探索でつながった道を、円盤と中心点が同時にたどります。');
    }
    frame=requestAnimationFrame(tick);
  }
  function chooseGoal(point) {
    clearPlan();
    for (const destination of destinations) {
      circle(destination,point);
      destination.style.visibility='visible';
    }
    if (!isAllowed({...point,r:state.r},barriers)) {
      root.dataset.route='blocked';
      say('この点に円盤の中心を置くと接触します。緑の場所を選んでください。');
      return;
    }
    if (!isAllowed(state,barriers)) {
      root.dataset.route='blocked';
      say('出発位置で円盤が壁や障害物に触れています。先に円盤を離してください。');
      return;
    }
    ({path,scanned}=findRoute(state,point,state.r,barriers));
    root.dataset.route='searching';
    say('中心を置ける場所を、出発点から順に調べています。');
    running=true;
    playback('停止');
    if (motion.matches) {
      elapsed=650+Math.max(0,path.length)*70;
      tick(0);
      return;
    }
    frame=requestAnimationFrame(tick);
  }
  function move(point, block = null) {
    priorRadius = null;
    if (root.dataset.route!=='empty') clearPlan();
    if (block===null) {
      state={x:clamp(point.x,0,room.width),y:clamp(point.y,0,room.height),r:state.r};
    } else {
      const rect=barriers[block];
      rect.x=clamp(point.x,0,room.width-rect.width);
      rect.y=clamp(point.y,0,room.height-rect.height);
      drawObstacles();
    }
    drawPosition();
    talkPosition();
  }

  function toWorld(event, svg) {
    const p=new DOMPoint(event.clientX,event.clientY).matrixTransform(svg.getScreenCTM().inverse());
    return {x:p.x/100,y:room.height-p.y/100};
  }
  for(const svg of [roomMap,graph]) {
    svg.addEventListener('pointerdown',event=>{
      if(event.button!==0||drag) return;
      const block=event.target.closest('[data-block],[data-expanded-block]');
      const handle=event.target.closest('[data-body],[data-center]');
      const pointer=toWorld(event,svg);
      const index=block?blockIndex(block):null;
      const source=block?barriers[index]:state;
      svg.setPointerCapture(event.pointerId);
      drag={id:event.pointerId,index,svg,handle:Boolean(handle||block),
        offset:{x:pointer.x-source.x,y:pointer.y-source.y}};
      if (drag.handle) root.dataset.grab=block?'obstacle':'center';
      highlightBarrier(index);
    },{signal});
    svg.addEventListener('pointermove',event=>{
      if (event.pointerId!==drag?.id || !drag.handle) return;
      const p=toWorld(event,svg);
      move({x:p.x-drag.offset.x,y:p.y-drag.offset.y},drag.index);
    },{signal});
    svg.addEventListener('pointerup',event=>{
      if(event.pointerId!==drag?.id) return;
      const handle=drag.handle;
      drag=null;
      delete root.dataset.grab;
      highlightBarrier(null);
      if(!handle) {
        cursor=toWorld(event,svg);
        drawCursor();
        chooseGoal(cursor);
      }
    },{signal});
    for (const name of ['pointercancel','lostpointercapture']) {
      svg.addEventListener(name,event=>{if(event.pointerId===drag?.id){drag=null;delete root.dataset.grab;highlightBarrier(null);}},{signal});
    }
    svg.addEventListener('focusin',event=>{
      const block=event.target.closest('[data-block],[data-expanded-block]');
      if(block) highlightBarrier(blockIndex(block));
    },{signal});
    svg.addEventListener('focusout',()=>{if(!drag) highlightBarrier(null);},{signal});
    svg.addEventListener('keydown',event=>{
      const block=event.target.closest('[data-block],[data-expanded-block]');
      const handle=event.target.closest('[data-body],[data-center]');
      if(block) highlightBarrier(blockIndex(block));
      const direction={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[event.key];
      const scale=event.shiftKey?.35:.1;
      if (event.target===graph) {
        if (['Enter',' '].includes(event.key)) {
          event.preventDefault();
          chooseGoal(cursor);
        } else if (direction) {
          event.preventDefault();
          cursor={x:clamp(cursor.x+direction[0]*scale,0,room.width),
            y:clamp(cursor.y+direction[1]*scale,0,room.height)};
          drawCursor(true);
        }
        return;
      }
      if(!direction||(!block&&!handle)) return;
      event.preventDefault();
      const index=block?blockIndex(block):null, source=block?barriers[index]:state;
      move({x:source.x+direction[0]*scale,y:source.y+direction[1]*scale},index);
    },{signal});
  }

  root.querySelector('[name=radius]').addEventListener('input',event=>{
    const next = Number(event.target.value);
    if (next !== state.r) priorRadius = state.r;
    clearPlan();state.r=next;
    drawObstacles();drawPosition();talkPosition();
  },{signal});
  root.querySelector('[name=speed]').addEventListener('change',event=>{speed=Number(event.target.value);},{signal});
  pauseButton.addEventListener('click',()=>{
    if(running) { suspend();playback('再開'); }
    else { running=true;playback('停止');frame=requestAnimationFrame(tick); }
  },{signal});
  root.querySelector('[data-reset]').addEventListener('click',()=>{
    priorRadius = null;
    clearPlan();
    highlightBarrier(null);
    state={...initial};
    cursor={...initialCursor};
    drawCursor();
    barriers=locations.map(rect=>({...rect}));
    root.querySelector('[name=radius]').value=String(state.r);
    drawObstacles();drawPosition();talkPosition();
  },{signal});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&running){suspend();playback('再開');}},{signal});
  motion.addEventListener('change',()=>{
    if(motion.matches&&running){elapsed=650+Math.max(0,path.length)*70;last=null;tick(0);}
  },{signal});
  clearPlan();drawObstacles();drawPosition();drawCursor();talkPosition();
  await math.render(root);
  root.dataset.ready='true';
  return {destroy(){suspend();events.abort();root.replaceChildren();delete root.dataset.ready;}};
}
