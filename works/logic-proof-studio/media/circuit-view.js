import { format, parse, tasks } from '../model.js';
import { concrete, detachPin, expressionPiece, placeExpression, signature, specifiedSlots, substitute } from './connection.js';
import { escape, formula, names } from './pieces.js';
import { addNode, circuit, editCircuit, goal, ground, input, output, proofResult, removeNode, ruleChoices, wireAcross } from './circuit.js';
import { interpolateCircuit, layoutCircuit } from './circuit-layout.js';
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
  let expression = '';
  let formulaOpen = false;
  let revision = 0;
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

  root.innerHTML = `<div class="sd-head" data-control-strip>
    <select aria-label="課題"><option value="intro">はじめての連言</option><option value="implication">含意の接続</option>
      <option value="compound">複合式の接続</option>${tasks.map((_,i)=>`<option value="${i}">課題 ${i+1}</option>`).join('')}
      <option value="free">自由制作</option></select>
    <label><input data-mode type="checkbox"> 古典</label>
    ${glyphButton('元に戻す','↶','undo')}${glyphButton('やり直す','↷','redo')}${glyphButton('リセット','↺','reset')}
  </div>
  <div class="sd-viewport" tabindex="0" aria-label="証明回路">
    <div class="sd-board" tabindex="0" aria-label="作業面。空白を選ぶと規則を追加できます。"></div>
    <div class="sd-camera" data-control-strip>${glyphButton('縮小','−','minus')}${glyphButton('拡大','＋','plus')}${glyphButton('全体表示','□','fit')}</div>
  </div>
  <div class="sd-tools">
    <div class="sd-actions" data-control-strip>${glyphButton('規則を追加','＋','rules')}${glyphButton('式の組立','式','formula')}</div>
    <div class="sd-menu" aria-label="回路の操作" hidden></div>
    <div class="sd-expressions" data-work-surface="式だけを組み立てる局所編集面" hidden aria-label="式の組立"></div>
  </div>
  <p class="sd-status" role="status"></p>
  <svg class="sd-overlay" aria-hidden="true"><path/></svg>`;
  const find = selector => root.querySelector(selector);
  const board = find('.sd-board');
  const viewport = find('.sd-viewport');
  const menu = find('.sd-menu');
  const tray = find('.sd-expressions');
  const status = find('.sd-status');
  const select = find('select');
  const mode = find('[data-mode]');
  const ghost = find('.sd-overlay path');

  function reset(example, classical) {
    const first = editCircuit(circuit(example, classical), draft => example === 'intro' ? addNode(draft, 'andI') : null);
    history = [{ ...first, places: {} }];
    cursor = 0;
    fit = false;
    scale = 1;
    viewport.scrollTo(0,0);
    previousComplete = false;
    formulaOpen = false;
    clearSelection();
    notice('');
    return render();
  }

  function clearSelection() {
    selected = '';
    selectedNode = '';
    expression = '';
    blankLocation = undefined;
    showRules = false;
    inspected = '';
  }

  function commit(next, places = state().places) {
    history.splice(++cursor, history.length, { ...next, places });
    clearSelection();
    notice('');
    render();
  }

  function apply(edit, places) {
    try {
      commit(editCircuit(state().board, edit), places);
    } catch (error) {
      notice(error.message);
    }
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
        draw(id+'frame',`<rect class="sd-enclosure" x="${frame.x}" y="${frame.y}" width="${frame.width}" height="${frame.height}"/>`);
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
      const position=frame ? {x:frame.x+20,y:frame.y+16} : {x,y};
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
      draw('branch'+source,`<circle class="sd-branch" cx="${p.x}" cy="${p.y+14}" r="3"/>`);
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
    board.style.width=width+'px';
    board.style.height=height+'px';
    board.style.zoom=scale;
    ink.setAttribute('width',width);
    ink.setAttribute('height',height);
    board.dataset.solved=String(complete);
    selectionMarks();
  }

  function makePlan(current,places=current.places) {
    return layoutCircuit(current,port=>measured.get(notation(port,current.bindings))?.width??32,viewport.clientWidth-2,places);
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
  }

  function selectionMarks() {
    for (const element of board.querySelectorAll(portSelector)) element.dataset.selected = String(element.dataset.terminal === selected);
    for (const element of board.querySelectorAll('[data-node]')) element.dataset.selected = String(element.dataset.node === selectedNode);
    for (const element of board.querySelectorAll('[data-source]')) element.dataset.inspect=String(Boolean(inspected) && inspected===element.dataset.source);
  }

  function positionMenu() {
    if (menu.hidden) return;
    const anchor = parts.get(selected || selectedNode)?.element;
    const field = viewport.getBoundingClientRect();
    const rect = anchor?.getBoundingClientRect();
    if (anchor && !visibleBounds(anchor)) { menu.style.visibility='hidden'; return; }
    menu.style.visibility='';
    const x = rect ? (rect.left+rect.right)/2 : field.left+(blankLocation?.x ?? 24)*scale-viewport.scrollLeft;
    const y = rect ? (rect.top+rect.bottom)/2 : field.top+(blankLocation?.y ?? 35)*scale-viewport.scrollTop;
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
    menu.hidden=!selected && !selectedNode && !showRules;
    if (menu.hidden) { selectionMarks(); return; }
    const choices=selectedNode || occupied ? [] : ruleChoices(state(),active?.scope,selected);
    const markup=choices.map(({rule,index,shape,bindings})=>`<button type="button" data-add="${rule}" data-index="${index??''}"
       aria-label="${names[rule][1]}${index===1?'・右入力':''}" title="${names[rule][1]}">
       <span class="sd-preview-input">${shape.inputs.map(port=>`<span>${formula(port.assumption??port.type,bindings)}${port.assumption?' ⊢':''}</span>`).join('')}</span>
       <span class="sd-preview-rule">${mathLabel(names[rule][0])}${index===1?'<small>₂</small>':''}</span>
       <span class="sd-preview-output">${formula(shape.output,bindings)}</span></button>`).join('')+
       (occupied?glyphButton('紐を外す','↥','cut'):'')+
       (selectedNode?glyphButton('箱を削除','×','remove'):'')+glyphButton('式の組立','式','type');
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

  function placeRule(rule,index,location) {
    const active=state().available.get(selected);
    const at=location && [...plan.scopes].reverse().find(([,box])=>
      location.x>box.x && location.x<box.x+box.width && location.y>box.y && location.y<box.y+box.height);
    const scope=active?.scope ?? at?.[0] ?? ground;
    apply(draft=>{
      const id=addNode(draft,rule,scope);
      if (active) {
        const target=active.direction==='in'?output(id):input(id,index);
        wireAcross(draft,selected,target);
        newConnection=active.direction==='in'?selected:target;
      }
      return id;
    });
  }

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

  function clearDrag() {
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
    if (drag.kind === 'node') {
      const previous=state().places[drag.id]??{dx:0,dy:0};
      const places={...state().places,[drag.id]:{dx:previous.dx+(x-drag.x)/scale,dy:previous.dy+(y-drag.y)/scale}};
      plan=makePlan(state(),places);
      paint(state(),state(),null,previousComplete);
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

  root.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    ignoreClick = false;
    if (event.target.closest('[data-edge]')) return;
    const terminal = event.target.closest(portSelector);
    const node = event.target.closest('[data-node]');
    const source = event.target.closest('[data-form-source]');
    const kind = terminal ? 'port' : node ? 'node' : source ? 'formula' : event.target.closest('.sd-board') && !event.target.closest('button') ? 'pan' : null;
    if (!kind) return;
    drag = { kind, pointer:event.pointerId, x:event.clientX,y:event.clientY, element:terminal??node??source,
      id:terminal?.dataset.terminal??node?.dataset.node??source?.dataset.formSource,
      touch:event.pointerType==='touch', scrollX:viewport.scrollLeft,scrollY:viewport.scrollTop };
  },events);

  root.addEventListener('pointermove', event => {
    if (drag?.pointer !== event.pointerId) return;
    if (!drag.active && Math.hypot(event.clientX-drag.x,event.clientY-drag.y) < 7) return;
    if (!drag.active) {
      root.setPointerCapture(event.pointerId);
      drag.active = true;
      menu.hidden=true;
      if (drag.kind === 'port') {
        drag.targets = targets(drag.id);
        for (const entry of drag.targets) if (!entry.error) entry.el.dataset.candidate = 'yes';
      }
    }
    dragPoint(event);
  },events);

  function end(event, cancelled) {
    if (drag?.pointer !== event.pointerId) return;
    const { active, kind, id, hit, x,y } = drag;
    clearDrag();
    if (!active) return;
    ignoreClick = true;
    if(cancelled) { if(kind==='node') void render(); return; }
    if (kind === 'port' && hit?.next) {
      newConnection = state().available.get(id).direction === 'in' ? id : hit.id;
      commit(hit.next);
    } else if (kind === 'port' && hit?.error) notice(hit.error.message);
    else if (kind === 'port' && state().board.edges[id] && document.elementFromPoint(event.clientX,event.clientY)?.closest('.sd-board')) {
      apply(draft=>{delete draft.edges[id];});
    } else if (kind === 'node') {
      const before=state().places[id]??{dx:0,dy:0};
      commit(state(),{...state().places,[id]:{dx:before.dx+(event.clientX-x)/scale,dy:before.dy+(event.clientY-y)/scale}});
    } else if (kind === 'formula' && hit) {
      apply(draft => placeExpression(draft,id,hit.dataset.formTarget,{copy:event.shiftKey}));
    }
  }
  root.addEventListener('pointerup', event=>end(event,false),events);
  root.addEventListener('pointercancel', event=>end(event,true),events);
  root.addEventListener('lostpointercapture', event=>{ if (event.target === root) end(event,true); },events);

  root.addEventListener('click', event => {
    if (ignoreClick && event.detail) { ignoreClick=false; return; }
    const edge=event.target.closest('[data-edge]');
    if (edge) {
      const source=edge.dataset.source;
      const earlier=inspected;
      clearSelection();
      inspected=earlier===source?'':source;
      renderMenu();
      return;
    }
    const el = event.target.closest('button,[data-form-source]');
    if (!el) {
      if (event.target.closest('.sd-board')) {
        clearSelection();
        const rect = board.getBoundingClientRect();
        showRules = true;
        blankLocation = { x:(event.clientX-rect.left)/scale, y:(event.clientY-rect.top)/scale };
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
      for (const port of board.querySelectorAll(portSelector)) delete port.dataset.candidate;
      if (selected) for (const entry of targets(selected)) if (!entry.error) entry.el.dataset.candidate = 'yes';
      renderMenu();
      renderTray();
      return;
    }
    if (data.node) {
      selectedNode = data.node;
      selected = '';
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
    if (data.command === 'remove') return apply(draft=>removeNode(draft,selectedNode));
    if (data.command === 'reset') return reset(select.value, select.value==='10' || mode.checked);
    if (['fit','minus','plus'].includes(data.command)) {
      fit=data.command==='fit';
      if (!fit) scale=Math.max(.24,Math.min(1.65,scale+(data.command==='plus'?.2:-.2)));
      else viewport.scrollTo(0,0);
      render();
      return;
    }
    if (['undo','redo'].includes(data.command)) {
      cursor=Math.max(0,Math.min(history.length-1,cursor+(data.command==='undo'?-1:1)));
      clearSelection();
      notice('');
      render();
    }
  },events);

  root.addEventListener('change', event => {
    if (event.target === select) {
      if (select.value === '10') mode.checked = true;
      reset(select.value, mode.checked);
    }
    if (event.target === mode) {
      if (!mode.checked && select.value === '10') select.value = 'intro';
      reset(select.value, mode.checked);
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
    if (event.key === 'Escape') { clearDrag(); clearSelection(); renderMenu(); return; }
    if (event.target.matches('[role=button]') && ['Enter',' '].includes(event.key)) {
      event.preventDefault();
      event.target.click();
    }
    if (event.target === board && event.key === 'Enter') { showRules = true; renderMenu(); menu.querySelector('button')?.focus(); }
    if (event.key === 'Delete' && selected && state().board.edges[selected]) {
      apply(draft=>{delete draft.edges[selected];});
    }
  },events);

  document.addEventListener('scroll',positionMenu,{capture:true,signal:controller.signal});
  const resize = new ResizeObserver(() => { if (!drag?.active) render(); });
  await reset('intro',false);
  resize.observe(viewport);
  root.dataset.ready = 'true';
  return { destroy() { controller.abort(); resize.disconnect(); root.replaceChildren(); } };
}
