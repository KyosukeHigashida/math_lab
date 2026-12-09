import { format, parse, tasks } from '../model.js';
import { concrete, detachPin, expressionPiece, placeExpression, signature, specifiedSlots, substitute } from './connection.js';
import { escape, formula, names } from './pieces.js';
import { addNode, editCircuit, goal, ground, input, output, proofResult, ruleChoices, wireAcross } from './circuit.js';
import { interpolateCircuit, layoutCircuit, placeCircuit } from './circuit-layout.js';
import { discard, duplicateNodes, lessons, restoreWorkspace, selectionContents, selectionRoots, starterCircuit } from './circuit-editor.js';
import { diagramImage, downloadDiagram } from './circuit-image.js';
import { visibleBounds } from './proximity.js';

const portSelector = '[data-terminal]';
const mathLabel = tex => `<span data-tex="${escape(tex)}"></span>`;
const point = element => {
  const box = element.getBoundingClientRect();
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
};
const line = (a, b) => {
  const d = Math.max(20, Math.abs(b.y - a.y) * .46);
  return `M${a.x} ${a.y} C${a.x} ${a.y+d} ${b.x} ${b.y-d} ${b.x} ${b.y}`;
};
const glyphButton = (name, glyph, action) => `<button type="button" data-command="${action}" aria-label="${name}" title="${name}" data-control="quiet">${glyph}</button>`;
const stock = ['A','B','C','D','P','Q','R','⊤','⊥'].map(atom => 'atom:'+atom)
  .concat(['and','or','arrow','not'].map(op => 'frame:'+op));

export async function mount(root, { math = window.SiteMath } = {}) {
  await math.ready;
  const controller = new AbortController();
  const events = { signal: controller.signal };
  let selected = '';
  let selectedNode = '';
  let selectedNodes = new Set();
  let selectedWire = '';
  let spaceDown = false;
  let autoFrame = 0;
  let expanded = false;
  let range = null;
  let pinching = null;
  const fingers = new Map();
  const storageKey='math-lab:proof-studio:editor:v1';
  let workspaces={};
  let expression = '';
  let formulaOpen = false;

  let drag;
  let ignoreClick = false;
  let history = [];
  let cursor = 0;
  let scale = 1;
  let previousComplete = false;
  let inspected = '';
  let newConnection;
  let initialFocus;
  let blankLocation;
  let showRules = false;
  const state = () => history[cursor];
  const notice = message => { if (message !== status.textContent) status.textContent = message; };

  root.innerHTML = `<div class="sd-editor"><div class="sd-head" data-control-strip>
    <select aria-label="課題"><option value="intro">はじめての連言</option><option value="implication">含意の接続</option>
      <option value="compound">複合式の接続</option>${tasks.map((_,i)=>`<option value="${i}">課題 ${i+1}</option>`).join('')}
      <option value="free">自由制作</option><optgroup label="短い導入">${Object.entries(lessons).map(([id,lesson])=>
      `<option value="${id}">${lesson.label}</option>`).join('')}</optgroup></select>
    <label><input data-mode type="checkbox"> 古典</label>
    ${glyphButton('元に戻す','↶','undo')}${glyphButton('やり直す','↷','redo')}${glyphButton('リセット','↺','reset')}${glyphButton('全画面編集','⤢','fullscreen')}${glyphButton('完成回路の画像','⇩','image')}
  </div>
  <div class="sd-viewport" tabindex="0" aria-label="証明回路">
    <div class="sd-board" tabindex="0" aria-label="作業面。空白を選ぶと規則を追加できます。"></div>
    <div class="sd-camera" data-control-strip>${glyphButton('縮小','−','minus')}${glyphButton('拡大','＋','plus')}${glyphButton('全体表示','□','fit')}${glyphButton('100%表示','1∶1','actual')}</div>
  </div>
  <div class="sd-tools">
    <div class="sd-actions" data-control-strip>${glyphButton('規則を追加','＋','rules')}${glyphButton('式の組立','式','formula')}</div>
    <div class="sd-menu" aria-label="回路の操作" hidden></div>
    <div class="sd-expressions" data-work-surface="式だけを組み立てる局所編集面" hidden aria-label="式の組立"></div>
  </div>
  <p class="sd-status" role="status"></p>
  <svg class="sd-overlay" aria-hidden="true"><path/></svg>
  <div class="sd-range" hidden aria-hidden="true"></div>
  <div class="sd-place-preview" hidden aria-hidden="true"></div>
  <div class="sd-trash" role="img" aria-label="ゴミ箱" hidden>
    <svg viewBox="0 0 40 40" aria-hidden="true">
      <path class="sd-trash-lid" d="M9 13h22m-15 0V9h8v4"/>
      <path d="M12 16l2 16h12l2-16m-10 3v9m4-9v9"/>
    </svg>
  </div></div>`;
  const find = selector => root.querySelector(selector);
  const editor = find('.sd-editor');
  const board = find('.sd-board');
  const viewport = find('.sd-viewport');
  const menu = find('.sd-menu');
  const tray = find('.sd-expressions');
  const status = find('.sd-status');
  const select = find('select');
  const mode = find('[data-mode]');
  const ghost = find('.sd-overlay path');
  const trash = find('.sd-trash');
  const marquee=find('.sd-range');
  const stencil=find('.sd-place-preview');

  function reset(example, classical) {
    const first=editCircuit(starterCircuit(example,classical),draft=>{
      for(const rule of lessons[example]?.rules??(example==='intro'?['andI']:[])) addNode(draft,rule);
    });
    history = [{ ...first, places: {} }];
    cursor = 0;
    fit = false;
    scale = 1;
    viewport.scrollTo(0,0);
    previousComplete = false;
    formulaOpen = false;
    clearSelection();
    notice('');
    saveWorkspace();
    return render();
  }

  function clearSelection() {
    selected = '';
    selectedNode = '';
    selectedNodes.clear();
    selectedWire='';
    expression = '';
    blankLocation = undefined;
    showRules = false;
    inspected = '';
  }

  function saveWorkspace() {
    try {
      const {board,places}=state();
      const active=board.task+'/'+Number(board.classical);
      workspaces[active]={version:1,board,places};
      localStorage.setItem(storageKey,JSON.stringify({version:2,active,workspaces}));
    } catch {
      // Local storage can be disabled or full; the live workspace remains usable.
    }
  }

  function openWorkspace(example,classical) {
    const recent=workspaces[example+'/'+Number(classical)];
    if(!recent) return reset(example,classical);
    try {
      history=[restoreWorkspace(recent)];
      cursor=0;
      clearSelection();
      formulaOpen=false;
      fit=false;
      scale=1;
      previousComplete=false;
      viewport.scrollTo(0,0);
      notice('');
      saveWorkspace();
      return render();
    } catch {
      return reset(example,classical);
    }
  }

  function positionSnapshot() {
    return {...plan?.positions,...state().places};
  }

  function commit(next, places = positionSnapshot(), keepNodes = []) {
    places=Object.fromEntries(Object.entries(places).filter(([id])=>next.board.blocks[id]));
    history.splice(++cursor,history.length,{...next,places});
    clearSelection();
    selectedNodes=new Set(keepNodes);
    selectedNode=selectedNodes.size===1?[...selectedNodes][0]:'';
    notice('');
    saveWorkspace();
    void render();
  }

  function apply(edit, places = positionSnapshot(), keepNodes = []) {
    try {
      commit(editCircuit(state().board,edit),places,keepNodes);
    } catch (error) {
      notice(error.message);
    }
  }

  function removeSelection() {
    if(selectedNodes.size) {
      apply(board=>discard(board,selectedNodes));
      viewport.focus({preventScroll:true});
    }
    else if(selectedWire || selected && state().board.edges[selected]) {
      apply(board=>{delete board.edges[selectedWire||selected];});
    }
  }

  function duplicateSelection() {
    if(!selectedNodes.size) return;
    const places=positionSnapshot();
    const ids=selectionRoots(state().board,selectedNodes);
    const extents=plan.nodes.filter(node=>ids.includes(node.id)).map(node=>node.frame??{x:node.x-51,width:102});
    const distance=Math.max(...extents.map(box=>box.x+box.width))-Math.min(...extents.map(box=>box.x))+44;
    try {
      const next=editCircuit(state().board,board=>duplicateNodes(board,selectedNodes,places,places,{x:distance,y:26}));
      commit(next,places,next.value);
    } catch(error) { notice(error.message); }
  }

  function label(port, bindings) {
    const type = substitute(port.type, bindings);
    return concrete(type) ? format(type) : '未確定';
  }

  const measured = new Map();
  const ns = 'http://www.w3.org/2000/svg';
  const ink = board.appendChild(document.createElementNS(ns,'svg'));
  ink.classList.add('sd-ink');
  ink.setAttribute('aria-hidden','true');
  const parts = new Map(), lines = new Map();
  const mark = id => id.replace(/^h\/given/,'g').replace(/^h\//,'').replace(/^n/,'').replace('>','');
  let plan;
  let run = 0;
  let fit = false;
  let menuMarkup = null;

  function update(parent, registry, key, markup, live) {
    live.add(key);
    const old = registry.get(key);
    if (old?.markup === markup) return;
    const range = document.createRange();
    range.selectNodeContents(parent);
    const replacement = range.createContextualFragment(markup).firstElementChild;
    if (!old) {
      registry.set(key,{ element:replacement, markup });
      parent.append(replacement);
      return;
    }
    const element = old.element;
    const content = element.dataset.content;
    for (const attr of element.getAttributeNames()) if (!replacement.hasAttribute(attr)) element.removeAttribute(attr);
    for (const attr of replacement.getAttributeNames()) element.setAttribute(attr,replacement.getAttribute(attr));
    if (content !== replacement.dataset.content) {
      element.replaceChildren(...replacement.childNodes);
    }
    old.markup = markup;
  }

  function sweep(registry, live) {
    for (const [key,value] of registry) {
      if (live.has(key)) continue;
      value.element.remove();
      registry.delete(key);
    }
  }

  const notation = (port, bindings) => JSON.stringify(substitute(port.type,bindings));
  function portNotation(port,bindings) {
    const type=substitute(port.type,bindings);
    return concrete(type)?mathLabel(format(type,true)):formula(port.type,bindings);
  }

  async function measure(current) {
    const missing = new Map();
    for (const port of current.available.values()) {
      const key = notation(port,current.bindings);
      if (!measured.has(key)) missing.set(key,portNotation(port,current.bindings));
    }
    if (!missing.size) return;
    const probe = document.createElement('div');
    probe.className = 'sd-measure';
    probe.setAttribute('aria-hidden','true');
    for (const [key,value] of missing) {
      const span = document.createElement('span');
      span.dataset.measure = key;
      span.innerHTML = value;
      probe.append(span);
    }
    root.append(probe);
    try {
      await math.render(probe);
      for (const span of probe.children) measured.set(span.dataset.measure,{width:Math.ceil(span.getBoundingClientRect().width),markup:span.innerHTML});
    } finally { probe.remove(); }
  }

  function branchesBetween(source, target, state) {
    const ancestry = [];
    for (let room=target.scope; room && room!==source.scope; room=state.board.scopes[room].parent) ancestry.unshift(room);
    return ancestry;
  }

  function paint(types, proofs, connection, complete) {
    const current = state();
    const { board:model, available, bindings } = current;
    const { width,height,coordinates,nodes,scopes } = plan;
    const live = new Set(), strokes = new Set();
    const draw = (id,markup) => update(ink,lines,id,markup,strokes);
    const place = (id,markup) => update(board,parts,id,markup,live);
    const used = new Map();
    const boundaries = new Map();
    const edgeList = Object.entries(model.edges).map(([to,from])=>{
      const alias=available.get(from);
      const source=available.get(alias.origin ?? from);
      const target=available.get(to);
      if (!coordinates.has(source.id) || !coordinates.has(to)) return null;
      const passage=branchesBetween(source,target,current);
      const points=passage.map(room=>{
        const bounds=scopes.get(room);
        const id=source.id+'|'+room;
        if (!boundaries.has(id)) {
          const index=[...boundaries.keys()].filter(key=>key.endsWith('|'+room)).length;
          boundaries.set(id,{x:bounds.x,y:bounds.y+29+index*14});
        }
        return boundaries.get(id);
      });
      const edges = used.get(source.id) ?? [];
      edges.push(to);
      used.set(source.id,edges);
      return { from:source.id,to,points,alias:from };
    }).filter(Boolean);
    const relevant=new Set();
    function trace(id) {
      const source=available.get(model.edges[id]);
      if (relevant.has(id) || !source) return;
      relevant.add(id);
      if (source.node) signature(source.node,model.blocks[source.node].rule).inputs.forEach((_,index)=>trace(input(source.node,index)));
    }
    if (complete) trace(goal);

    for (const node of nodes) {
      const {frame,x,y,id,rooms} = node;
      if (frame) {
        draw(id+'frame',`<rect class="sd-enclosure" data-move-box="${id}" x="${frame.x}" y="${frame.y}" width="${frame.width}" height="${frame.height}"/>`);
        for (const room of rooms) {
          const box=scopes.get(room);
          draw(room+'region',`<rect class="sd-region" x="${box.x}" y="${box.y}" width="${box.width}" height="${box.height}"/>`);
          const end=coordinates.get(room), out=coordinates.get(output(id));
          draw(room+'out',`<path class="sd-gate" d="M${end.x} ${end.y+13} L${end.x} ${frame.y+frame.height-12} L${out.x} ${out.y}"/>`);
          if (rooms.length===2) {
            const original=coordinates.get(input(id,0));
            draw(room+'case',`<path class="sd-gate" d="M${original.x} ${original.y} V${frame.y+5} H${box.x+box.width/2} V${box.y+7}"/>`);
          }
        }
      }
      const position=node.handle??{x,y};
      place(id,`<button type="button" class="sd-node ${frame?'sd-box-handle':''}" data-node="${id}" data-rule="${node.rule}"
        data-content="${node.rule}" aria-label="${names[node.rule][1]}" style="left:${position.x}px;top:${position.y}px">${mathLabel(names[node.rule][0])}</button>`);
      if (!frame) {
        const out=coordinates.get(output(id));
        draw(id+'stem',`<path class="sd-stem" d="M${x} ${y+20} V${out.y}"/>`);
        signature(id,node.rule).inputs.forEach((_,i)=>{
          const point=coordinates.get(input(id,i));
          draw(id+'stem'+i,`<path class="sd-stem" d="M${point.x} ${point.y} L${x} ${y-18}"/>`);
        });
      }
    }
    for (const [id,p] of boundaries) {
      draw('gate'+id,`<rect class="sd-crossing" data-source="${escape(id.split('|')[0])}" x="${p.x-3}" y="${p.y-3}" width="6" height="6"/>`);
    }
    for (const [source,targets] of used) {
      if (targets.length<2) continue;
      const p=coordinates.get(source);
      draw('join'+source,`<path class="sd-wire" data-source="${escape(source)}" d="M${p.x} ${p.y} v14"/>`);
      draw('branch'+source,`<circle class="sd-branch" cx="${p.x}" cy="${p.y+14}" r="4.5"/>`);
    }
    for (const edge of edgeList) {
      const start=coordinates.get(edge.from);
      const p=used.get(edge.from).length>1?{x:start.x,y:start.y+14}:start;
      const end=coordinates.get(edge.to);
      const path = edge.points.length
        ? `M${p.x} ${p.y} `+edge.points.map(point=>`L${point.x-12} ${point.y-16} Q${point.x-12} ${point.y} ${point.x} ${point.y}`).join(' ')+` L${end.x} ${end.y}`
        : line(p,end);
      const proven=proofResult(proofs,edge.alias).kind==='proved';
      draw('wire'+edge.to,`<path class="sd-wire" data-edge="${escape(edge.to)}" data-source="${escape(edge.from)}"
        data-crossings="${edge.points.length}" data-route="${relevant.has(edge.to)}" data-verified="${proven}"
        data-new="${edge.to===connection}" d="${path}"/>`);
    }
    for (const [id,p] of coordinates) {
      const port=available.get(id);
      const reference=Boolean(port.binder);
      const target=id===goal || model.scopes[id]?.id===id;
      const verified=proofResult(proofs,id).kind;
      const type=types.available.get(id) ?? port;
      const typeBindings=types.available.has(id)?types.bindings:bindings;
      const name=label(type,typeBindings);
      const content=escape(notation(type,typeBindings)+(target?verified:''));
      const supplied=port.direction==='out'?verified==='proved':Boolean(model.edges[id]);
      if(reference && model.task==='free' && id.startsWith('h/given')) {
        place('grip'+id,`<button type="button" class="sd-given-grip" data-form-source="given:${id.slice(2)}"
          style="left:${p.x+32}px;top:${p.y-17}px" aria-label="自由制作の仮定を持つ">⋮</button>`);
      }
      if (reference && !used.has(id)) {
        draw('stop'+id,`<path class="sd-stop" d="M${p.x} ${p.y}v16m-4 0h8"/>`);
      }
      place(id,`<button type="button" class="sd-terminal" data-content="${content}" data-terminal="${escape(id)}"
        data-direction="${port.direction}" data-supplied="${supplied}" data-proven="${verified==='proved'}"
        data-reference="${reference}" data-goal="${target}" data-limit="${verified==='limit'}"
        aria-label="${port.direction==='in'?'入力':'出力'} ${escape(name)}${reference?' · '+mark(id):''}"
        style="left:${p.x}px;top:${p.y}px"><i></i><span class="sd-type">${measured.get(notation(type,typeBindings))?.markup ?? portNotation(type,typeBindings)}
        ${reference?`<small class="sd-origin">${mark(id)}</small>`:''}${target&&verified==='proved'?'<strong>✓</strong>':''}
        ${verified==='limit'?'<strong aria-label="検証上限">…</strong>':''}</span></button>`);
    }
    sweep(parts,live);
    sweep(lines,strokes);
    const priorOrigin=board.dataset.originX===undefined ? null :
      {x:Number(board.dataset.originX),y:Number(board.dataset.originY)};
    board.style.width=width+'px';
    board.style.height=height+'px';
    board.style.zoom=scale;
    board.style.setProperty('--sd-zoom',scale);
    board.dataset.originX=plan.origin.x;
    board.dataset.originY=plan.origin.y;
    if(priorOrigin && !fit && (priorOrigin.x!==plan.origin.x || priorOrigin.y!==plan.origin.y)) {
      viewport.scrollBy((plan.origin.x-priorOrigin.x)*scale,(plan.origin.y-priorOrigin.y)*scale);
    }
    ink.setAttribute('width',width);
    ink.setAttribute('height',height);
    board.dataset.solved=String(complete);
    selectionMarks();
  }

  function makePlan(current,places=current.places) {
    const natural=layoutCircuit(current,port=>measured.get(notation(port,current.bindings))?.width??32,viewport.clientWidth-2,Math.max(360,viewport.clientHeight-2));
    return placeCircuit(current,natural,places);
  }

  async function render() {
    const current=state();
    const ticket=++run;
    const connection=newConnection;
    newConnection=undefined;
    const preceding=connection && history[cursor-1];
    await measure(current);
    if (ticket!==run || controller.signal.aborted) return;
    const finalPlan=makePlan(current);
    const oldPlan=plan;
    const canAlign=preceding && oldPlan && oldPlan.coordinates.size===finalPlan.coordinates.size &&
      finalPlan.scopes.size===oldPlan.scopes.size &&
      [...finalPlan.coordinates].every(([id])=>oldPlan.coordinates.has(id)) &&
      finalPlan.nodes.some(node=>oldPlan.nodes.some(old=>old.id===node.id && Math.abs(old.y-node.y)>15));
    plan=finalPlan;
    if(fit) scale=Math.min(1,viewport.clientWidth/plan.width,viewport.clientHeight/plan.height);
    const result=proofResult(current,goal);
    const complete=result.kind==='proved';
    const staged=preceding && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    const phase = async (types,proofs,done,name) => {
      if (ticket!==run || controller.signal.aborted) return;
      board.dataset.phase=name;
      paint(types,proofs,connection,done);
      await math.render(board);
    };
    if (staged) {
      if(canAlign) plan=interpolateCircuit(oldPlan,finalPlan,0);
      await phase(preceding,preceding,previousComplete,'attached');
      if (ticket!==run) return;
      await new Promise(resolve=>setTimeout(resolve,220));
      if(ticket!==run) return;
      const changed=[...current.available].some(([id,port])=>preceding.available.has(id) &&
        notation(port,current.bindings)!==notation(preceding.available.get(id),preceding.bindings));
      if (changed) {
        await phase(current,preceding,previousComplete,'typed');
        await new Promise(resolve=>setTimeout(resolve,230));
      }
    }
    if (ticket!==run) return;
    await phase(current,current,complete,staged && canAlign ? 'proved' : 'settled');
    if (ticket!==run) return;
    if (staged && canAlign) {
      await new Promise(resolve=>setTimeout(resolve,90));
      if(ticket!==run || controller.signal.aborted) return;
      board.dataset.phase='aligning';
      const start=performance.now();
      await new Promise(resolve=>{
        function frame(now) {
          if(ticket!==run || controller.signal.aborted) return resolve();
          const t=Math.min(1,(now-start)/180);
          plan=interpolateCircuit(oldPlan,finalPlan,t*t*(3-2*t));
          paint(current,current,null,complete);
          if(t<1) requestAnimationFrame(frame);
          else resolve();
        }
        requestAnimationFrame(frame);
      });
      if (ticket!==run || controller.signal.aborted) return;
      board.dataset.phase='settled';
    }
    if (result.kind==='limit') notice('検証上限に達しました。');
    if (complete && !previousComplete) {
      notice('証明が完成しました。');
      if (staged) for (const edge of ink.querySelectorAll('[data-route=true]')) {
        edge.animate([{opacity:.48},{opacity:1}],{duration:480});
      }
    }
    previousComplete=complete;
    const focus=initialFocus;
    initialFocus=null;
    if (focus) parts.get(focus)?.element.focus({ preventScroll:true });
    renderMenu();
    renderTray();
    root.dataset.revision=String(ticket);
    find('[data-command=undo]').disabled=cursor===0;
    find('[data-command=redo]').disabled=cursor===history.length-1;
    find('[data-command=image]').disabled=!complete;
  }

  function selectionMarks() {
    for (const element of board.querySelectorAll(portSelector)) element.dataset.selected = String(element.dataset.terminal === selected);
    for (const element of board.querySelectorAll('[data-node],[data-move-box]')) {
      element.dataset.selected=String(selectedNodes.has(element.dataset.node??element.dataset.moveBox));
    }
    for (const element of board.querySelectorAll('[data-source]')) element.dataset.inspect=String(Boolean(inspected) && inspected===element.dataset.source);
  }

  function positionMenu() {
    if (menu.hidden) return;
    const anchor = parts.get(selected || selectedNode || [...selectedNodes][0])?.element;
    const rect = anchor?.getBoundingClientRect();
    if (anchor && !visibleBounds(anchor)) { menu.style.visibility='hidden'; return; }
    menu.style.visibility='';
    const x = rect ? (rect.left+rect.right)/2 : board.getBoundingClientRect().left+((blankLocation?.x ?? 24)+plan.origin.x)*scale;
    const y = rect ? (rect.top+rect.bottom)/2 : board.getBoundingClientRect().top+((blankLocation?.y ?? 35)+plan.origin.y)*scale;
    const w=menu.offsetWidth,h=menu.offsetHeight;
    const right=x+30+w<innerWidth-7;
    const left=x-30-w>7;
    menu.style.left=Math.max(7,Math.min(innerWidth-w-7,right?x+30:left?x-30-w:x-w/2))+'px';
    const preferred = right || left ? y-h/2 : y+h+29<innerHeight ? y+29 : y-29-h;
    menu.style.top=Math.max(7,Math.min(innerHeight-h-7,preferred))+'px';
  }

  function renderMenu() {
    const { available, board:model }=state();
    const active=available.get(selected);
    const occupied=active?.direction==='in' && model.edges[selected];
    menu.hidden=!selected && !selectedNodes.size && !showRules;
    if (menu.hidden) { stencil.hidden=true; selectionMarks(); return; }
    const choices=selectedNodes.size || occupied ? [] : ruleChoices(state(),active?.scope,selected);
    const markup=choices.map(({rule,index,shape,bindings})=>`<button type="button" data-add="${rule}" data-index="${index??''}"
       aria-label="${names[rule][1]}${index===1?'・右入力':''}" title="${names[rule][1]}">
       <span class="sd-preview-input">${shape.inputs.map(port=>`<span>${formula(port.assumption??port.type,bindings)}${port.assumption?' ⊢':''}</span>`).join('')}</span>
       <span class="sd-preview-rule">${mathLabel(names[rule][0])}${index===1?'<small>₂</small>':''}</span>
       <span class="sd-preview-output">${formula(shape.output,bindings)}</span></button>`).join('')+
       (occupied?glyphButton('紐を外す','↥','cut'):'')+
       (selectedNodes.size?glyphButton('複製','⧉','duplicate')+glyphButton('削除','×','remove'):'')+glyphButton('式の組立','式','type');
    if (markup!==menuMarkup) { menuMarkup=markup; menu.innerHTML=markup; }
    selectionMarks();
    positionMenu();
    void math.render(menu).then(positionMenu);
  }

  function mould(term, id, path = '') {
    const key = id + ':' + path;
    if (term.meta) return `<button class="sd-slot" type="button" data-form-target="${key}" aria-label="式の空欄">□</button>`;
    const negation = term.left && term.op === '→' && term.right.op === '⊥';
    const grip = symbol => `<span class="sd-connective" data-form-source="scrap:${key}" data-form-grip="${key}">${formula({ op:symbol })}</span>`;
    const body = !term.left ? formula(term) : negation ? grip('¬') + mould(term.left,id,path+'l') :
      mould(term.left,id,path+'l') + grip(term.op) + mould(term.right,id,path+'r');
    return `<span class="sd-term" role="button" tabindex="0" data-form-source="scrap:${key}" data-form-target="${key}">${body}</span>`;
  }

  function renderTray() {
    tray.hidden = !formulaOpen;
    if (!formulaOpen) return;
    const { board: model, available, bindings } = state();
    const node = model.blocks[selectedNode || available.get(selected)?.node];
    const slots = node ? [...specifiedSlots(model, node)] : [];
    tray.innerHTML = `<div class="sd-stock">${stock.map(id => `<button type="button" data-form-source="${id}" aria-label="${id}">${formula(expressionPiece(model,id))}</button>`).join('')}</div>
      <div class="sd-tray"><button type="button" data-form-target="tray" aria-label="式を置く">＋</button>
        ${model.task === 'free' ? '<button type="button" data-form-target="context">仮定に置く</button><button type="button" data-form-target="goal">目標に置く</button>' : ''}
        ${slots.map((key,i)=>`<button type="button" data-form-target="pin:${key}">${i+1} ${formula({meta:key}, bindings)}</button>
          ${model.pins[key] ? `<button type="button" data-unpin="${key}" aria-label="型指定を外す">↥</button>` : ''}`).join('')}
        ${model.scraps.map(item => mould(item.type,item.id)).join('')}</div>
      ${model.task === 'free' ? '<form class="sd-form"><input name="expression" aria-label="命題式" placeholder="A→B"><button name="target" value="context">仮定</button><button name="target" value="goal">目標</button></form>' : ''}`;
    void math.render(tray);
  }

  function ruleDraft(rule,index,location) {
    const active=state().available.get(selected);
    const at=location && [...plan.scopes].filter(([,box])=>
      location.x+plan.origin.x>box.x && location.x+plan.origin.x<box.x+box.width &&
      location.y+plan.origin.y>box.y && location.y+plan.origin.y<box.y+box.height)
      .sort((a,b)=>a[1].width*a[1].height-b[1].width*b[1].height)[0];
    const scope=active?.scope??at?.[0]??ground;
    const places=positionSnapshot();
    const next=editCircuit(state().board,draft=>{
      const id=addNode(draft,rule,scope);
      let connection;
      if(active) {
        const target=active.direction==='in'?output(id):input(id,index);
        wireAcross(draft,selected,target);
        connection=active.direction==='in'?selected:target;
      } else if(location) {
        const origin=plan.scopeOrigins.get(scope);
        places[id]={x:location.x-origin.x,y:location.y-origin.y};
      }
      return {id,connection};
    });
    return {next,places};
  }

  function placeRule(rule,index,location) {
    try {
      const {next,places}=ruleDraft(rule,index,location);
      newConnection=next.value.connection;
      stencil.hidden=true;
      commit(next,places);
    } catch(error) { notice(error.message); }
  }

  function previewRule(button) {
    if(!button || menu.hidden) { stencil.hidden=true; return; }
    try {
      const {next,places}=ruleDraft(button.dataset.add,Number(button.dataset.index),blankLocation);
      const geometry=makePlan(next,places);
      const node=geometry.nodes.find(item=>item.id===next.value.id);
      const visible=viewport.getBoundingClientRect();
      const boardBox=board.getBoundingClientRect();
      const part=node.frame??{x:node.x-51,y:node.y-22,width:102,height:44};
      const x=boardBox.left+(part.x-geometry.origin.x+plan.origin.x)*scale;
      const y=boardBox.top+(part.y-geometry.origin.y+plan.origin.y)*scale;
      const l=Math.max(visible.left,x),t=Math.max(visible.top,y);
      const w=Math.min(visible.right,x+part.width*scale)-l,h=Math.min(visible.bottom,y+part.height*scale)-t;
      stencil.hidden=w<8||h<8;
      const rule=button.dataset.add;
      if(stencil.dataset.rule!==rule) {
        stencil.dataset.rule=rule;
        stencil.innerHTML=`<span class="sd-placement-inputs" aria-hidden="true">${'○'.repeat(signature('preview',rule).inputs.filter(port=>!port.assumption).length)}</span>
          ${mathLabel(names[rule][0])}<span class="sd-placement-output" aria-hidden="true">◇</span>`;
        void math.render(stencil);
      }
      Object.assign(stencil.style,{left:l+'px',top:t+'px',width:w+'px',height:h+'px'});
    } catch { stencil.hidden=true; }
  }

  menu.addEventListener('pointerover',event=>previewRule(event.target.closest('[data-add]')),events);
  menu.addEventListener('focusin',event=>previewRule(event.target.closest('[data-add]')),events);
  menu.addEventListener('pointerleave',()=>{stencil.hidden=true;},events);
  menu.addEventListener('focusout',()=>{stencil.hidden=true;},events);

  function tryWire(a,b) {
    return editCircuit(state().board,draft=>wireAcross(draft,a,b));
  }

  function attach(a,b) {
    try {
      const next = tryWire(a,b);
      newConnection = state().available.get(a).direction === 'in' ? a : b;
      initialFocus = newConnection;
      commit(next);
    } catch (error) { notice(error.message); }
  }

  function inside(rect,x,y) {
    return x>=rect.left && x<=rect.right && y>=rect.top && y<=rect.bottom;
  }

  function world(x,y) {
    const box=board.getBoundingClientRect();
    return {x:(x-box.left)/scale-plan.origin.x,y:(y-box.top)/scale-plan.origin.y};
  }

  function zoomAt(next,x,y,afterX=x,afterY=y) {
    const before=board.getBoundingClientRect();
    const localX=(x-before.left)/scale,localY=(y-before.top)/scale;
    fit=false;
    scale=Math.max(.14,Math.min(3,next));
    board.style.zoom=scale;
    board.style.setProperty('--sd-zoom',scale);
    const after=board.getBoundingClientRect();
    viewport.scrollBy(after.left+localX*scale-afterX,after.top+localY*scale-afterY);
    positionMenu();
  }

  function stageZoom(next) {
    const box=viewport.getBoundingClientRect();
    zoomAt(next,(box.left+box.right)/2,(box.top+box.bottom)/2);
  }

  function fullscreen() {
    const position={x:viewport.scrollLeft,y:viewport.scrollTop};
    if(!expanded) root.style.minHeight=editor.getBoundingClientRect().height+'px';
    expanded=!expanded;
    editor.dataset.expanded=String(expanded);
    if(!expanded) root.style.removeProperty('min-height');
    find('[data-command=fullscreen]').setAttribute('aria-pressed',String(expanded));
    fit=false;
    viewport.scrollTo(position.x,position.y);
    positionMenu();
  }

  function positionTrash() {
    if(trash.hidden) return;
    const area=viewport.getBoundingClientRect();
    trash.style.left=Math.max(4,Math.min(innerWidth-86,area.right-91))+'px';
    trash.style.top=Math.max(4,Math.min(innerHeight-91,area.bottom-138))+'px';
  }

  function markDeletion(on) {
    trash.dataset.accept=String(on);
    const roots=drag?.nodes??[];
    const selected=selectionContents(state().board,roots);
    const given=drag?.kind==='formula' && drag.id.startsWith('given:')?'h/'+drag.id.slice(6):'';
    const belongs=id=>{
      const port=state().available.get(id);
      return Boolean(id&&id===given || selected.has(port?.node) || port?.binder&&selected.has(state().board.scopes[port.scope]?.owner));
    };
    for(const element of board.querySelectorAll('[data-node],[data-move-box],[data-terminal],[data-edge]')) {
      const {node,moveBox,terminal,source,edge}=element.dataset;
      const involved=selected.has(node??moveBox) || [terminal,source,edge].some(belongs);
      if(on&&involved) element.dataset.discard='true';
      else delete element.dataset.discard;
    }
    if(drag?.kind==='formula' && drag.element) {
      if(on) drag.element.dataset.discard='true';
      else delete drag.element.dataset.discard;
    }
  }

  function edgePan() {
    if(!drag?.active || !drag.last) return;
    const {clientX:x,clientY:y}=drag.last;
    if(['node','port'].includes(drag.kind) && trash.dataset.accept!=='true') {
      const area=viewport.getBoundingClientRect();
      const radius=30;
      const velocity=(value,low,high)=>value<low+radius?Math.max(-14,(value-low-radius)*.45):
        value>high-radius?Math.min(14,(value-high+radius)*.45):0;
      if(inside(area,x,y)) {
        const beforeX=viewport.scrollLeft,beforeY=viewport.scrollTop;
        viewport.scrollBy(velocity(x,area.left,area.right),velocity(y,area.top,area.bottom));
        if(beforeX!==viewport.scrollLeft || beforeY!==viewport.scrollTop) dragPoint(drag.last);
      }
    }
    autoFrame=requestAnimationFrame(edgePan);
  }

  function candidateOverlap(draft, moved) {
    const members=selectionContents(state().board,moved);
    const affected=new Set(members);
    for(const id of moved) {
      const node=state().board.blocks[id];
      for(let scope=state().board.scopes[node.scope];scope?.owner;scope=state().board.scopes[scope.parent]) affected.add(scope.owner);
    }
    const shape=node=>node.frame??{x:node.x-50,y:node.y-25,width:100,height:50};
    const collides=(a,b)=>Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x)>10 &&
      Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y)>10;
    return draft.nodes.some(a=>affected.has(a.id)&&draft.nodes.some(b=>
      a.id!==b.id&&a.scope===b.scope&&!members.has(b.id)&&collides(shape(a),shape(b))));
  }

  function beginDrag(event) {
    root.setPointerCapture(event.pointerId);
    drag.active=true;
    menu.hidden=true;
    stencil.hidden=true;
    if(drag.kind==='port') {
      drag.targets=targets(drag.id);
      for(const entry of drag.targets) if(!entry.error) entry.el.dataset.candidate='yes';
    }
    if(drag.kind==='node') {
      const all=selectedNodes.has(drag.id)?[...selectedNodes]:[drag.id];
      drag.nodes=selectionRoots(state().board,all);
      drag.places=positionSnapshot();
      drag.stationaryPlan=plan;
      drag.start=world(drag.x,drag.y);
    }
    if(drag.kind==='node' || drag.kind==='formula' && /^(scrap:|pin:|given:)/.test(drag.id)) {
      trash.hidden=false;
      positionTrash();
    }
    autoFrame=requestAnimationFrame(edgePan);
  }

  function moveWorkspace(event) {
    const {clientX:x,clientY:y}=event;
    drag.last=event;
    if(!trash.hidden) {
      const accept=inside(trash.getBoundingClientRect(),x,y);
      if(accept && drag.kind==='node' && !drag.inTrash) {
        plan=drag.stationaryPlan;
        paint(state(),state(),null,previousComplete);
        viewport.scrollTo(drag.scrollX,drag.scrollY);
      }
      drag.inTrash=accept;
      markDeletion(accept);
      if(accept) return true;
    }
    if(drag.kind==='node') {
      const current=world(x,y);
      const dx=current.x-drag.start.x,dy=current.y-drag.start.y;
      const places={...drag.places};
      for(const id of drag.nodes) {
        const previous=drag.places[id];
        places[id]={x:previous.x+dx,y:previous.y+dy};
      }
      const preview=makePlan(state(),places);
      drag.invalid=candidateOverlap(preview,drag.nodes);
      drag.preview=places;
      plan=preview;
      paint(state(),state(),null,previousComplete);
      for(const id of drag.nodes) {
        const element=parts.get(id)?.element;
        if(element) element.dataset.overlap=String(drag.invalid);
      }
      return true;
    }
    if(drag.kind==='range') {
      range={x:Math.min(x,drag.x),y:Math.min(y,drag.y),width:Math.abs(x-drag.x),height:Math.abs(y-drag.y)};
      marquee.hidden=false;
      for(const [key,value] of Object.entries({left:range.x,top:range.y,width:range.width,height:range.height})) marquee.style[key]=value+'px';
      return true;
    }
    return false;
  }

  function pinchValues() {
    const [a,b]=fingers.values();
    return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)};
  }

  function clearDrag() {
    cancelAnimationFrame(autoFrame);
    markDeletion(false);
    trash.hidden=true;
    marquee.hidden=true;
    ghost.removeAttribute('d');
    for (const el of root.querySelectorAll('[data-candidate],[data-snap]')) {
      delete el.dataset.candidate;
      delete el.dataset.snap;
    }
    drag = undefined;
  }

  function targets(source) {
    return [...board.querySelectorAll(portSelector)].flatMap(el => {
      const id = el.dataset.terminal;
      if (state().available.get(id).direction === state().available.get(source).direction) return [];
      try { return [{ id, el, next:tryWire(source,id) }]; }
      catch (error) { return [{ id, el, error }]; }
    });
  }

  function dragPoint(event) {
    const { clientX:x, clientY:y } = event;
    if(moveWorkspace(event)) return;
    if (drag.kind === 'formula') {
      const el = document.elementFromPoint(x,y)?.closest('[data-form-target]');
      drag.hit?.removeAttribute('data-snap');
      drag.hit = el && root.contains(el) ? el : null;
      if (drag.hit) drag.hit.dataset.snap = 'yes';
      return;
    }
    if (drag.kind === 'pan') {
      viewport.scrollTo(drag.scrollX + drag.x-x,drag.scrollY + drag.y-y);
      return;
    }
    for (const entry of drag.targets) delete entry.el.dataset.snap;
    const candidates = drag.targets.flatMap(entry => {
      if (!visibleBounds(entry.el)) return [];
      const p = point(entry.el);
      const distance = Math.hypot(x-p.x,y-p.y);
      return distance < (drag.touch ? 43 : 36) ? [{ ...entry, p, distance }] : [];
    }).sort((a,b)=>a.distance-b.distance);
    const first = candidates[0], second = candidates[1];
    const ambiguous = first && second && second.distance-first.distance < 7 && first.distance > 11;
    drag.hit = ambiguous ? null : first;
    if (ambiguous) for (const candidate of [first,second]) candidate.el.dataset.snap = 'ambiguous';
    else if (first) first.el.dataset.snap = first.error?.reason ?? 'yes';
    const from = point(drag.element);
    const to = drag.hit && !drag.hit.error ? drag.hit.p : {x,y};
    const reverse = state().available.get(drag.id).direction === 'in';
    ghost.setAttribute('d', reverse ? line(to,from) : line(from,to));
    ghost.dataset.snap = String(Boolean(drag.hit?.next));
  }

  root.addEventListener('pointerdown',event=>{
    if(event.pointerType==='touch' && event.target.closest('.sd-viewport')) {
      fingers.set(event.pointerId,{x:event.clientX,y:event.clientY});
      if(fingers.size===2) {
        const restore=drag?.kind==='node';
        clearDrag();
        if(restore) void render();
        pinching=pinchValues();
        for(const id of fingers.keys()) root.setPointerCapture(id);
        ignoreClick=true;
        return;
      }
    }
    if (!event.isPrimary || event.button!==0 || pinching) return;
    ignoreClick=false;
    const terminal=event.target.closest(portSelector);
    const movement=event.target.closest('[data-node],[data-move-box]');
    const source=event.target.closest('[data-form-source],[data-unpin]');
    const inCanvas=event.target.closest('.sd-board');
    if(!spaceDown&&event.target.closest('[data-edge]')) return;
    const empty=inCanvas&&!event.target.closest('button')&&!movement;
    const kind=spaceDown&&inCanvas?'pan':terminal?'port':movement?'node':source?'formula':
      empty?(event.shiftKey?'range':'pan'):null;
    if(!kind) return;
    drag={kind,pointer:event.pointerId,x:event.clientX,y:event.clientY,element:terminal??movement??source,
      id:terminal?.dataset.terminal??movement?.dataset.node??movement?.dataset.moveBox??source?.dataset.formSource??
        (source?.dataset.unpin?'pin:'+source.dataset.unpin:null),
      touch:event.pointerType==='touch',scrollX:viewport.scrollLeft,scrollY:viewport.scrollTop};
  },events);

  root.addEventListener('pointermove',event=>{
    if(fingers.has(event.pointerId)) fingers.set(event.pointerId,{x:event.clientX,y:event.clientY});
    if(pinching && fingers.size>=2) {
      const now=pinchValues();
      if(pinching.d>5 && now.d>5) zoomAt(scale*now.d/pinching.d,pinching.x,pinching.y,now.x,now.y);
      pinching=now;
      return;
    }
    if(drag?.pointer!==event.pointerId) return;
    if(!drag.active && Math.hypot(event.clientX-drag.x,event.clientY-drag.y)<7) return;
    if(!drag.active) beginDrag(event);
    dragPoint(event);
  },events);

  function end(event,cancelled) {
    fingers.delete(event.pointerId);
    if(pinching) {
      if(fingers.size<2) pinching=null;
      ignoreClick=true;
      return;
    }
    if(drag?.pointer!==event.pointerId) return;
    const {active,kind,id,hit,nodes,preview,invalid}=drag;
    const dropping=!trash.hidden && inside(trash.getBoundingClientRect(),event.clientX,event.clientY);
    const within=inside(viewport.getBoundingClientRect(),event.clientX,event.clientY);
    const selection=range;
    range=null;
    const stationary=drag.places??positionSnapshot();
    clearDrag();
    if(!active) return;
    ignoreClick=true;
    if(cancelled) { if(kind==='node') void render(); return; }
    if(dropping) {
      apply(board=>discard(board,nodes??[],kind==='formula'?id:null),stationary);
      viewport.focus({preventScroll:true});
      return;
    }
    if(kind==='port' && hit?.next) {
      newConnection=state().available.get(id).direction==='in'?id:hit.id;
      commit(hit.next);
    } else if(kind==='port' && hit?.error) notice(hit.error.message);
    else if(kind==='port' && state().board.edges[id] && within) {
      apply(board=>{delete board.edges[id];});
    } else if(kind==='node') {
      if(within&&!invalid&&preview) commit(state(),preview,nodes);
      else void render();
    } else if(kind==='range' && selection) {
      clearSelection();
      for(const el of board.querySelectorAll('[data-node]')) {
        const p=point(el);
        if(p.x>=selection.x&&p.x<=selection.x+selection.width&&p.y>=selection.y&&p.y<=selection.y+selection.height) {
          selectedNodes.add(el.dataset.node);
        }
      }
      renderMenu();
    } else if(kind==='formula' && hit && !id.startsWith('pin:')) {
      apply(board=>placeExpression(board,id,hit.dataset.formTarget,{copy:event.shiftKey}));
    }
  }
  root.addEventListener('pointerup',event=>end(event,false),events);
  root.addEventListener('pointercancel',event=>end(event,true),events);
  root.addEventListener('lostpointercapture',event=>{if(event.target===root&&drag) end(event,true);},events);

  root.addEventListener('click', event => {
    if (ignoreClick && event.detail) { ignoreClick=false; return; }
    const edge=event.target.closest('[data-edge]');
    if (edge) {
      const source=edge.dataset.source;
      const earlier=inspected;
      clearSelection();
      inspected=earlier===source?'':source;
      selectedWire=inspected?edge.dataset.edge:'';
      renderMenu();
      return;
    }
    const border=event.target.closest('[data-move-box]');
    const el = event.target.closest('button,[data-form-source]') ?? (border && parts.get(border.dataset.moveBox)?.element);
    if (!el) {
      if (event.target.closest('.sd-board')) {
        clearSelection();
        showRules = true;
        blankLocation = world(event.clientX,event.clientY);
        renderMenu();
      }
      return;
    }
    const data = el.dataset;
    if (data.add) return placeRule(data.add,Number(data.index),blankLocation);
    if (data.terminal) {
      if (selected && selected !== data.terminal && state().available.get(selected).direction !== data.direction) {
        return attach(selected,data.terminal);
      }
      selected = selected === data.terminal ? '' : data.terminal;
      selectedNode = '';
      selectedNodes.clear();
      for (const port of board.querySelectorAll(portSelector)) delete port.dataset.candidate;
      if (selected) for (const entry of targets(selected)) if (!entry.error) entry.el.dataset.candidate = 'yes';
      renderMenu();
      renderTray();
      return;
    }
    if (data.node) {
      if(!event.shiftKey) selectedNodes.clear();
      if(event.shiftKey&&selectedNodes.has(data.node)) selectedNodes.delete(data.node);
      else selectedNodes.add(data.node);
      selectedNode=selectedNodes.size===1?[...selectedNodes][0]:'';
      selected = '';
      selectedWire='';
      renderMenu();
      renderTray();
      return;
    }
    if (data.formTarget && expression && expression !== data.formSource) {
      const source = expression;
      return apply(draft=>placeExpression(draft,source,data.formTarget));
    }
    if (data.formSource) {
      expression = data.formSource;
      for (const piece of tray.querySelectorAll('[data-form-source]')) piece.dataset.selected = String(piece===el);
      return;
    }
    if (data.unpin) return apply(draft=>detachPin(draft,data.unpin));
    if (data.command === 'rules') { showRules = !showRules; renderMenu(); return; }
    if (['formula','type'].includes(data.command)) {
      menu.hidden=true;
      formulaOpen = !formulaOpen;
      renderTray();
      return;
    }
    if (data.command === 'cut') return apply(draft=>{delete draft.edges[selected];});
    if(data.command==='remove') return removeSelection();
    if(data.command==='duplicate') return duplicateSelection();
    if(data.command==='fullscreen') return fullscreen();
    if(data.command==='image' && previousComplete) return downloadDiagram(diagramImage(board,plan,scale));
    if (data.command === 'reset') return reset(select.value, select.value==='10' || mode.checked);
    if(data.command==='fit') {
      fit=true;
      viewport.scrollTo(0,0);
      void render();
      return;
    }
    if(['minus','plus','actual'].includes(data.command)) return stageZoom(data.command==='actual'?1:
      scale*(data.command==='plus'?1.22:1/1.22));
    if (['undo','redo'].includes(data.command)) {
      cursor=Math.max(0,Math.min(history.length-1,cursor+(data.command==='undo'?-1:1)));
      clearSelection();
      notice('');
      saveWorkspace();
      render();
    }
  },events);

  root.addEventListener('change', event => {
    if (event.target === select) {
      if (select.value === '10') mode.checked = true;
      openWorkspace(select.value,mode.checked);
    }
    if (event.target === mode) {
      if (!mode.checked && select.value === '10') select.value = 'intro';
      openWorkspace(select.value,mode.checked);
    }
  },events);

  root.addEventListener('submit', event => {
    if (!event.target.matches('.sd-form')) return;
    event.preventDefault();
    apply(draft => {
      const type = parse(new FormData(event.target).get('expression'));
      const id = 'f'+draft.next++;
      draft.scraps.push({id,type});
      placeExpression(draft,'scrap:'+id,event.submitter.value);
    });
  },events);

  root.addEventListener('keydown', event => {
    if (event.key==='ArrowDown' && event.target.matches(portSelector) && !menu.hidden) { event.preventDefault(); menu.querySelector('button')?.focus(); }
    if(event.target.matches('input,select,textarea,[contenteditable=true]')) return;
    if(event.key===' ' && event.target.closest('.sd-viewport')) {
      spaceDown=true;
      if(!event.target.closest('button')) event.preventDefault();
    }
    if(event.key==='Escape') {
      const wasDragging=Boolean(drag?.active);
      const restore=drag?.kind==='node';
      clearDrag();
      clearSelection();
      formulaOpen=false;
      renderTray();
      renderMenu();
      if(restore) void render();
      if(!wasDragging&&expanded) fullscreen();
      return;
    }
    if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='z') {
      event.preventDefault();
      find('[data-command="'+(event.shiftKey?'redo':'undo')+'"]').click();
      return;
    }
    if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='d'&&selectedNodes.size) {
      event.preventDefault();
      duplicateSelection();
      return;
    }
    if (event.target.matches('[role=button]') && ['Enter',' '].includes(event.key)) {
      event.preventDefault();
      event.target.click();
    }
    if (event.target === board && event.key === 'Enter') { showRules = true; renderMenu(); menu.querySelector('button')?.focus(); }
    if(['Delete','Backspace'].includes(event.key) && (selectedNodes.size||selectedWire||state().board.edges[selected])) {
      event.preventDefault();
      removeSelection();
    }
  },events);

  document.addEventListener('keyup',event=>{
    if(event.key!==' ') return;
    if(spaceDown && (drag?.kind==='pan' || ignoreClick) && root.contains(event.target)) event.preventDefault();
    spaceDown=false;
  },events);
  document.addEventListener('scroll',()=>{positionMenu();positionTrash();},{capture:true,signal:controller.signal});
  viewport.addEventListener('wheel',event=>{
    if(!expanded&&!event.ctrlKey&&!event.metaKey) return;
    event.preventDefault();
    zoomAt(scale*Math.exp(-event.deltaY*.0021),event.clientX,event.clientY);
  },{passive:false,signal:controller.signal});
  const resize = new ResizeObserver(() => { if (!drag?.active) render(); });
  let saved;
  try {
    const text=localStorage.getItem(storageKey);
    if(text) {
      const storage=JSON.parse(text);
      if(storage.version===2 && storage.workspaces && Object.hasOwn(storage.workspaces,storage.active)) {
        workspaces=storage.workspaces;
        saved=restoreWorkspace(workspaces[storage.active]);
      } else saved=restoreWorkspace(storage);
    }
  } catch {
    notice('保存データを読み込めませんでした。');
  }
  if(saved) {
    history=[saved];
    select.value=saved.board.task;
    mode.checked=saved.board.classical;
    await render();
  } else await reset('intro',false);
  resize.observe(viewport);
  root.dataset.ready = 'true';
  return { destroy() { clearDrag(); controller.abort(); resize.disconnect(); root.style.removeProperty("'min-height'"); root.replaceChildren(); } };
}
