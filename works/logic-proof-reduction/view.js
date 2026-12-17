import { examples, identify, reduce, redexes } from './model.js';
import { derivation, formulaTex, proofNodes, proposition, validDerivation } from './media/derivation.js';
import { actions, formulaShell, measureMath, movingGroup, scene } from './media/drawing.js';
import { expressionSet, layoutProof } from './media/layout.js';
import { graphMarkup } from './media/graph-view.js';
import { nextRedex, pathRange, reductionSpace } from './media/reduction-space.js';

const durations = [540, 550, 1050, 430, 540];
function miniature(example) {
  const {proof}=derivation(identify(example.term),example.context);
  return `<span class="pr-mini"><span class="pr-mini-premises">${proof.premises.map(p=>formulaShell(proposition(p.type),p)).join('')}</span>
    ${formulaShell(proposition(proof.type),proof)}</span>`;
}
const controls = [
  ['back','前の段階','‹'], ['play','停止・再開','<svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M1 2 9 8 1 14ZM10 2h1.7v12H10zM14 2h1.7v12H14z"/></svg>'], ['step','次の段階','›'],
  ['undo','元に戻す','↶'], ['redo','やり直す','↷'], ['cancel','変形を取り消す','×'], ['reset','初期の証明に戻す','↺']
];

function overlapDistance(a,b) {
  return Math.hypot(Math.max(0,b.left-a.right,a.left-b.right),Math.max(0,b.top-a.bottom,a.top-b.bottom));
}

export async function mount(root, {math=window.SiteMath}={}) {
  await math.ready;
  const controller = new AbortController();
  const signals = {signal:controller.signal};
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const cache = new Map();
  const layouts = new WeakMap();
  let exampleIndex = 0;
  let space;
  let current;
  let model;
  let history = [];
  let cursor = 0;
  let visited = new Set();
  let traversed = new Set();
  let commonLayouts = [];
  let canvas;
  let pending = null;
  let preparing = false;
  let auto = false;
  let lastTime;
  let nextTimer;
  let frame;
  let generation = 0;
  let revision = 0;
  let drag = null;
  let muteClick = false;
  let zoom = false;
  let phaseFrame = () => {};
  const example = () => examples[exampleIndex];

  root.dataset.reading = 'shapes';
  root.innerHTML = `
    <div class="pr-examples" aria-label="証明の標本" tabindex="0">
      ${examples.map((item,i)=>`<button type="button" data-example-choice="${i}" aria-pressed="false">
        ${miniature(item)}<small>${item.title}</small></button>`).join('')}
    </div>
    <div class="pr-head">
      <div class="pr-context" aria-label="使える仮定"></div>
      <div data-control-strip aria-label="証明の見方" role="group">
        <button type="button" data-reading-choice="shapes" data-control="quiet" aria-pressed="true">図形</button>
        <button type="button" data-reading-choice="formulas" data-control="quiet" aria-pressed="false">式</button>
      </div>
    </div>
    <div class="pr-stage" tabindex="0" aria-label="自然演繹の証明">
      <div class="pr-plane"></div>
    </div>
    <div class="pr-controls" data-control-strip>
      ${controls.map(([id,label,glyph])=>`<button type="button" data-action="${id}" data-control="quiet" aria-label="${label}" title="${label}">${glyph}</button>`).join('')}
      <button type="button" data-action="zoom" data-control="quiet" aria-pressed="false">拡大</button>
      <span class="pr-progress" aria-label="変形の段階">${durations.map((_,i)=>`<i data-segment="${i}"></i>`).join('')}</span>
    </div>
    <p class="pr-status" role="status">二重線を押すと、証明が一手ほどけます。</p>
    <div class="pr-space">
      <div class="pr-space-head"><h3>ほどく道すじ</h3>
        <div data-control-strip>
          <select aria-label="簡約順序"><option value="inner">内側から</option><option value="outer">外側から</option></select>
          <button type="button" data-action="auto" aria-pressed="false" data-control="outline">自動で進む</button>
        </div>
      </div>
      <div class="pr-graph" tabindex="0" aria-label="証明ごとの大きさと変形経路"></div>
      <p class="pr-graph-note"></p>
    </div>`;
  const stage = root.querySelector('.pr-stage');
  const plane = root.querySelector('.pr-plane');
  const context = root.querySelector('.pr-context');
  const graph = root.querySelector('.pr-graph');
  const notice = root.querySelector('.pr-status');
  const notes = root.querySelector('.pr-graph-note');
  const strategy = root.querySelector('select');
  const status = value => { if (notice.textContent!==value) notice.textContent=value; };
  const action = key => root.querySelector(`[data-action="${key}"]`);
  const liveVertex = () => history[cursor]?.vertex ?? 0;
  const normal = () => current && !redexes(current).length;

  function makeLayout(item) {
    let layout = layouts.get(item.proof);
    if (!layout) {
      layout = layoutProof(item.proof, tex => cache.get(tex));
      layouts.set(item.proof,layout);
    }
    return layout;
  }

  async function prepare(items) {
    await measureMath(root,math,expressionSet(items),cache);
    return items.map(makeLayout);
  }

  function sizeCanvas() {
    const all = [...commonLayouts, makeLayout(model)];
    if (pending) all.push(pending.afterLayout);
    // Use the same margins for the whole reduction path, including branches
    // which appear after copying. Keep an explicit zoom for close reading.
    const left = Math.max(...all.map(layout => layout.root.x - layout.area.left));
    const right = Math.max(...all.map(layout => layout.area.right - layout.root.x));
    const depth = Math.max(...all.map(layout => -layout.area.top));
    const foot = Math.max(...all.map(layout => layout.area.bottom));
    const minWidth = left + right + 28;
    const minHeight = depth + foot + 46;
    const scale = zoom ? 1.2 : Math.max(.5, Math.min(1,
      (stage.clientWidth-3)/minWidth, (stage.clientHeight-3)/minHeight));
    const width = Math.floor(Math.max((stage.clientWidth-2)/scale, minWidth));
    const height = Math.floor(Math.max((stage.clientHeight-2)/scale, minHeight));
    const axis = (width+left-right)/2;
    canvas = { width,height,axis,scale,cx:axis-makeLayout(model).root.x,cy:(height+depth-foot)/2 };
    plane.style.zoom = scale;
    plane.style.setProperty('--hit', Math.min(64,44/scale)+'px');
    plane.style.width = width+'px';
    plane.style.height = height+'px';
  }

  function aligned(layout) {
    return {...canvas,cx:canvas.axis-layout.root.x};
  }

  function describeGraph() {
    const offset = graph.scrollLeft;
    const focused = document.activeElement?.dataset.vertex;
    graph.innerHTML = graphMarkup(space,liveVertex(),visited,traversed);
    graph.scrollLeft = offset;
    if (focused !== undefined) graph.querySelector(`[data-vertex="${focused}"]`)?.focus({preventScroll:true});
    const sizes = '丸の中は部分証明の数';
    const range=pathRange(space);
    const count=range && (range[0]===range[1] ? range[0]+' 手' : range[0]+'–'+range[1]+' 手');
    notes.textContent = count ? sizes+'。正規形まで '+count+'。全経路を表示。' : sizes+'。探索済みの範囲を表示。';
  }

  function updateControls() {
    for (const [name,disabled] of Object.entries({
      back:!pending || pending.step===0, play:!pending || preparing, step:!pending || preparing,
      undo:cursor===0 || Boolean(pending) || preparing,
      redo:cursor>=history.length-1 || Boolean(pending) || preparing,
      cancel:!pending && !preparing, auto:Boolean(normal()) && !auto
    })) action(name).disabled=disabled;
    action('play').setAttribute('aria-pressed',String(Boolean(pending?.running)));
    action('auto').setAttribute('aria-pressed',String(auto));
    action('zoom').setAttribute('aria-pressed',String(zoom));
    for (const bar of root.querySelectorAll('[data-segment]')) {
      bar.dataset.active=String(Boolean(pending && Number(bar.dataset.segment)<=pending.step));
    }
    stage.dataset.phase=pending ? pending.step : 'idle';
    stage.dataset.normal=String(Boolean(normal() && !pending));
  }

  function paintIdle() {
    const layout=makeLayout(model);
    const geometry=aligned(layout);
    const marks = new Map(normal() ? [[layout.root.id,'normal']] : []);
    plane.innerHTML=scene(layout,geometry,cache,{marks})+actions(model,layout,geometry)+
      (normal()? `<span class="pr-result" style="left:${geometry.axis+layout.root.width/2+11}px;top:${geometry.cy}px" aria-hidden="true">✓</span>`:'');
    phaseFrame=()=>{};
    updateControls();
  }

  function replaceId(term,path) {
    let node=term;
    for (const digit of path) node=node.children[Number(digit)];
    return node.id;
  }

  function makePlans(result,path,afterModel) {
    const beforeLayout=makeLayout(model);
    const afterLayout=makeLayout(afterModel);
    const retained=beforeLayout.nodes.get(result.kept.id).node;
    const redex=beforeLayout.nodes.get(result.redex.id).node;
    const replacement=afterLayout.nodes.get(replaceId(result.term,path)).node;
    const kept=new Set(proofNodes(retained).map(node=>node.id));
    const changed=new Set(proofNodes(redex).map(node=>node.id));
    return {beforeLayout,afterLayout,retained,redex,replacement,kept,changed};
  }

  function paintPhase() {
    if (!pending) return;
    const plan=pending;
    const remaining=plan.step>=3;
    const layout=remaining?plan.afterLayout:plan.beforeLayout;
    const geometry=aligned(layout);
    const oldGeometry=aligned(plan.beforeLayout);
    const newGeometry=aligned(plan.afterLayout);
    const marks=new Map();
    const projection=plan.redex.rule==='andL'||plan.redex.rule==='andR';
    const decl=plan.redex.premises[0].id;
    const guides=[];
    if (!remaining) {
      for (const id of plan.changed) {
        if (plan.kept.has(id)) marks.set(id,'keep');
        else if (projection && plan.step>=1) marks.set(id,'remove');
      }
      marks.set(decl,'focus');
      marks.set(plan.redex.id,'focus');
      if (!projection && plan.step>=1) {
        for (const id of plan.result.uses) {
          marks.set(id,'focus');
          guides.push({a:plan.beforeLayout.nodes.get(plan.retained.id),b:plan.beforeLayout.nodes.get(id)});
        }
        if (!plan.result.uses.length && plan.step===2) {
          for (const id of plan.kept) marks.set(id,'remove');
        }
      }
    }
    const replacementIds = new Set(proofNodes(plan.replacement).map(node=>node.id));
    // During the last stage the complete retained subproof and its own inference
    // lines travel together. The fixed conclusion is identified at its anchor.
    const moving = remaining && projection;
    plane.innerHTML=scene(layout,geometry,cache,{marks,guides,omit:moving?replacementIds:undefined})+
      (projection && remaining && plan.path === '' ? `<span class="pr-anchor" style="left:${geometry.axis}px;top:${geometry.cy}px;width:${layout.root.width+18}px">${cache.get(formulaTex(plan.beforeLayout.root.node)).html}</span>`:'')+
      '<div class="pr-motion"></div>';
    const layer=plane.querySelector('.pr-motion');
    const travels=[];
    if (!projection && plan.step===2) {
      const start=plan.beforeLayout.nodes.get(plan.retained.id);
      const top=plan.beforeLayout.bounds.get(plan.retained.id).top+oldGeometry.cy;
      plan.result.copies.forEach(({use,root:id},index)=>{
        const end=plan.afterLayout.nodes.get(id);
        const group=movingGroup(layer,plan.beforeLayout,oldGeometry,cache,plan.retained,id);
        group.dataset.destination=use;
        travels.push({group,fromX:0,fromY:0,lift:Math.min(top-8,44+index*50),
          toX:end.x+newGeometry.cx-start.x-oldGeometry.cx,toY:end.y-start.y});
      });
    }
    if (moving) {
      const start=plan.beforeLayout.nodes.get(plan.retained.id);
      const end=layout.nodes.get(plan.replacement.id);
      const group=movingGroup(layer,layout,geometry,cache,plan.replacement,plan.replacement.id);
      travels.push({group,fromX:start.x+oldGeometry.cx-end.x-geometry.cx,fromY:start.y-end.y,toX:0,toY:0});
    }
    phaseFrame=progress=>{
      const anchor=plane.querySelector('.pr-anchor');
      if (anchor) anchor.style.opacity=String(plan.step===4?Math.max(0,1-progress*1.5):1);
      for (const [i,travel] of travels.entries()) {
        const amount=plan.step===3 ? 0 : reduced.matches ? 1 :
          plan.step===2 ? Math.min(1,Math.max(0,progress*1.24-i*.12)) : progress;
        const ease=amount*amount*(3-2*amount);
        const x=travel.fromX+(travel.toX-travel.fromX)*ease;
        const arc=travel.lift ? Math.sin(Math.PI*ease)*travel.lift : 0;
        const y=travel.fromY+(travel.toY-travel.fromY)*ease-arc;
        travel.group.style.transform=`translate(${x}px,${y}px)`;
      }
    };
    phaseFrame(plan.progress);
    updateControls();
  }

  function snapshot() {
    revision++;
    root.dataset.revision=revision;
  }

  function repaint({graphToo=false}={}) {
    sizeCanvas();
    if (pending) paintPhase();
    else paintIdle();
    if (graphToo) describeGraph();
    snapshot();
  }

  function stopClock() {
    cancelAnimationFrame(frame);
    lastTime=undefined;
    clearTimeout(nextTimer);
  }

  function stopAuto() {
    auto=false;
    clearTimeout(nextTimer);
  }

  function finish() {
    const plan=pending;
    stopClock();
    pending=null;
    current=plan.result.term;
    model=plan.afterModel;
    const edge=space.connect(liveVertex(),plan.path,current);
    traversed.add(edge.id);
    visited.add(edge.to);
    history.splice(cursor+1,history.length,{term:current,derived:model,vertex:edge.to});
    cursor++;
    const done=normal();
    if (done) stopAuto();
    status(done?'正規形に到達しました。':'一手すすみました。');
    repaint({graphToo:true});
    if (done && !reduced.matches) plane.querySelector('.pr-result')?.animate([{opacity:.25},{opacity:1}],{duration:500});
    if (auto) nextTimer=setTimeout(runAutoStep, reduced.matches?150:440);
  }

  function goStep(step) {
    if (!pending) return;
    if (step>=durations.length) return finish();
    pending.step=Math.max(0,step);
    pending.progress=0;
    lastTime=undefined;
    repaint();
  }

  function tick(time) {
    if (!pending?.running) return;
    if (lastTime !== undefined) {
      const duration=reduced.matches?110:durations[pending.step];
      pending.progress=Math.min(1,pending.progress+(time-lastTime)/duration);
      phaseFrame(pending.progress);
      if (pending.progress>=1) goStep(pending.step+1);
    }
    if (pending?.running) {
      lastTime=time;
      frame=requestAnimationFrame(tick);
    }
  }

  async function begin(path, automatic=false) {
    if (pending || preparing || !redexes(current).includes(path)) return;
    if (!automatic) stopAuto();
    preparing=true;
    updateControls();
    const token=++generation;
    const result=reduce(current,path);
    const afterModel=derivation(result.term,example().context);
    if (!validDerivation(afterModel)) throw Error('変形後の導出が不正です。');
    await prepare([afterModel]);
    if (token!==generation || controller.signal.aborted) return;
    preparing=false;
    commonLayouts.push(makeLayout(afterModel));
    pending={ ...makePlans(result,path,afterModel),result,path,afterModel,step:0,progress:0,
      running:automatic || !reduced.matches };
    status('変形中');
    repaint();
    if (pending.running) frame=requestAnimationFrame(tick);
  }

  function runAutoStep() {
    if (!auto || pending || preparing) return;
    const path=nextRedex(current,strategy.value==='inner');
    if (path!==undefined) void begin(path,true);
    else {stopAuto();updateControls();}
  }

  function cancel() {
    generation++;
    preparing=false;
    stopAuto();
    stopClock();
    pending=null;
    status(normal()?'正規形に到達しました。':'二重線を押すと、証明が一手ほどけます。');
    repaint();
  }

  function chooseHistory(index) {
    if (!history[index] || pending || preparing) return;
    stopAuto();
    cursor=index;
    ({term:current,derived:model}=history[cursor]);
    status(normal()?'正規形に到達しました。':'二重線を押すと、証明が一手ほどけます。');
    repaint({graphToo:true});
  }

  async function load(index) {
    const token=++generation;
    stopClock();
    stopAuto();
    drag=null;
    pending=null;
    preparing=true;
    exampleIndex=index;
    const first=identify(example().term);
    const nextSpace=reductionSpace(first);
    const models=nextSpace.vertices.map(vertex=>derivation(vertex.term,example().context));
    const ready=await prepare(models);
    if (token!==generation || controller.signal.aborted) return;
    exampleIndex=index;
    space=nextSpace;
    commonLayouts=ready;
    current=first;
    model=models[0];
    history=[{term:first,derived:model,vertex:0}];
    cursor=0;
    visited=new Set([0]);
    traversed=new Set();
    context.innerHTML=`<span class="pr-context-symbol">${formulaShell('\\Gamma')}</span>`+
      model.given.map(binding=>`<span class="pr-given" data-context="${binding.id}">${formulaShell(proposition(binding.type)+'{}^{\\scriptstyle '+binding.mark+'}',binding)}</span>`).join('');
    await math.render(context);
    if (token!==generation || controller.signal.aborted) return;
    preparing=false;
    root.querySelectorAll('[data-example-choice]').forEach(button=>
      button.setAttribute('aria-pressed',String(Number(button.dataset.exampleChoice)===index)));
    status('二重線を押すと、証明が一手ほどけます。');
    repaint({graphToo:true});
    stage.scrollTo((plane.getBoundingClientRect().width-stage.clientWidth)/2,0);
  }

  function chooseVertex(id) {
    if (pending || preparing || id===liveVertex()) return;
    const vertex=space.vertices[id];
    if (!vertex) return;
    stopAuto();
    const existing=history.findIndex(entry=>entry.vertex===id);
    if (existing>=0) return chooseHistory(existing);
    const derived=derivation(vertex.term,example().context);
    visited.add(id);
    history.splice(cursor+1,history.length,{term:vertex.term,derived,vertex:id});
    chooseHistory(cursor+1);
  }

  function endDrag(event, cancelled) {
    if (!drag || drag.pointer!==event.pointerId) return;
    const {x,y,active,path,carrying,target,group}=drag;
    drag=null;
    if (!active) return;
    muteClick=true;
    group?.remove();
    plane.querySelector('.pr-drop')?.remove();
    const pointerInStage=event.clientX>=stage.getBoundingClientRect().left &&
      event.clientX<=stage.getBoundingClientRect().right &&
      event.clientY>=stage.getBoundingClientRect().top && event.clientY<=stage.getBoundingClientRect().bottom;
    const distance=Math.hypot(event.clientX-x,event.clientY-y);
    if (!cancelled && pointerInStage && distance>=23 && (!carrying || target)) void begin(path);
    else paintIdle();
  }

  root.addEventListener('pointerdown',event=>{
    const button=event.target.closest('[data-path],[data-carry]');
    muteClick=false;
    if (!event.isPrimary || event.button!==0 || !button || pending || preparing) return;
    const carrying=button.dataset.carry!==undefined;
    drag={path:carrying?button.dataset.carry:button.dataset.path,carrying,
      pointer:event.pointerId,x:event.clientX,y:event.clientY,scrollX:stage.scrollLeft,scrollY:stage.scrollTop,active:false};
  },signals);

  root.addEventListener('pointermove',event=>{
    if (!drag || drag.pointer!==event.pointerId) return;
    const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
    if (!drag.active) {
      if (Math.hypot(dx,dy)<7) return;
      stage.setPointerCapture(event.pointerId);
      const result=reduce(current,drag.path);
      const layout=makeLayout(model);
      const geometry=aligned(layout);
      const part=layout.nodes.get(result.kept.id).node;
      drag.group=movingGroup(plane,layout,geometry,cache,part,'drag');
      const area=layout.bounds.get(part.id);
      drag.rect={left:area.left+geometry.cx,right:area.right+geometry.cx,top:area.top+geometry.cy,bottom:area.bottom+geometry.cy};
      if (drag.carrying) {
        const box=layout.boxes.get(result.redex.children[0].id);
        drag.destination={left:box.x+geometry.cx,top:box.y+geometry.cy,right:box.x+box.width+geometry.cx,bottom:box.y+box.height+geometry.cy};
        const well=document.createElement('span');
        well.className='pr-drop';
        Object.assign(well.style,{left:drag.destination.left+'px',top:drag.destination.top+'px',width:box.width+'px',height:box.height+'px'});
        plane.append(well);
      }
      drag.active=true;
    }
    const scale=canvas.scale;
    const tx=(dx+stage.scrollLeft-drag.scrollX)/scale,ty=(dy+stage.scrollTop-drag.scrollY)/scale;
    drag.group.style.transform=`translate(${tx}px,${ty}px)`;
    if (drag.destination) {
      const rect={left:drag.rect.left+tx,right:drag.rect.right+tx,top:drag.rect.top+ty,bottom:drag.rect.bottom+ty};
      drag.target=overlapDistance(rect,drag.destination)<34;
      plane.querySelector('.pr-drop').dataset.accept=drag.target;
    }
  },signals);
  root.addEventListener('pointerup',event=>endDrag(event,false),signals);
  root.addEventListener('pointercancel',event=>endDrag(event,true),signals);
  root.addEventListener('lostpointercapture',event=>{if(event.target===stage)endDrag(event,true);},signals);

  root.addEventListener('click',event=>{
    if (muteClick && event.detail) {muteClick=false;return;}
    const button=event.target.closest('button');
    if (!button) return;
    const data=button.dataset;
    if (data.readingChoice) {
      root.dataset.reading = data.readingChoice;
      root.querySelectorAll('[data-reading-choice]').forEach(item =>
        item.setAttribute('aria-pressed', String(item === button)));
      snapshot();
      return;
    }
    if (data.exampleChoice!==undefined) return void load(Number(data.exampleChoice));
    if (data.vertex!==undefined) return chooseVertex(Number(data.vertex));
    if (data.path!==undefined || data.carry!==undefined) return void begin(data.path??data.carry);
    switch (data.action) {
      case 'reset': void load(exampleIndex); break;
      case 'cancel': cancel(); break;
      case 'undo': chooseHistory(cursor-1); break;
      case 'redo': chooseHistory(cursor+1); break;
      case 'back':
      case 'step':
        if (!pending) return;
        stopAuto();
        stopClock();
        pending.running=false;
        goStep(pending.step+(data.action==='back'?-1:1));
        break;
      case 'play':
        if (!pending) return;
        pending.running=!pending.running;
        if (pending.running) frame=requestAnimationFrame(tick);
        else {stopAuto();stopClock();}
        updateControls();
        break;
      case 'auto':
        if (auto) {
          stopAuto();
          stopClock();
          if (pending) pending.running=false;
        } else {
          auto=true;
          if (pending) {pending.running=true;frame=requestAnimationFrame(tick);}
          else runAutoStep();
        }
        updateControls();
        break;
      case 'zoom':
        zoom=!zoom;
        stage.dataset.zoom=zoom;
        repaint();
        stage.scrollLeft = (plane.getBoundingClientRect().width-stage.clientWidth)/2;
        break;
    }
  },signals);
  root.addEventListener('keydown',event=>{if(event.key==='Escape'&&(pending||preparing))cancel();},signals);
  document.addEventListener('visibilitychange',()=>{
    if (!document.hidden) return;
    stopAuto();
    stopClock();
    if (pending) pending.running=false;
    updateControls();
  },signals);

  const observer = new ResizeObserver(()=>{
    if (model && !preparing && !drag) {
      repaint();
      stage.scrollLeft = (plane.getBoundingClientRect().width-stage.clientWidth)/2;
    }
  });
  await math.render(root);
  await load(0);
  observer.observe(stage);
  root.dataset.ready='true';
  return {destroy() {
    generation++;
    stopClock();
    observer.disconnect();
    controller.abort();
    root.replaceChildren();
  }};
}
