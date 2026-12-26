import {artwork,captions,provenance,pieceSize,nestedArrow} from './abstract-machine.js';
import { tapSequence, wireAt } from './circuit-tap.js';
import { boundaryPosition, routedWire, wireStroke } from './circuit-route.js';
import { format, parse, tasks } from '../model.js';
import { concrete, detachPin, expressionPiece, placeExpression, signature, specifiedSlots, substitute } from './connection.js';
import { escape, formula, names } from './pieces.js';
import { addNode, editCircuit, goal, ground, input, output, proofResult, ruleChoices, wireAcross } from './circuit.js';
import { discard, duplicateNodes, lessons, restoreWorkspace, selectionContents, selectionRoots, starterCircuit } from './circuit-editor.js';
import { bottom, inflate, nodeBox, terminalBox, union } from './circuit-scene.js';
import { rigidMembers, sweepScene } from './circuit-contact.js';
import { diagramImage, downloadDiagram } from './circuit-image.js';
import { visibleBounds } from './proximity.js';

import { geometrySnapshot, measureLayout, workspaceHistory } from './circuit-geometry-state.js';

import { routeMotion } from './circuit-route-motion.js';
import { circuitCamera } from './circuit-camera.js';
const portSelector = '[data-terminal]';
const mathLabel = tex => `<span data-tex="${escape(tex)}"></span>`;
const point = element => {
  const box = element.getBoundingClientRect();
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
};
const line=wireStroke;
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
  let menuForSelection=false;
  let selectedWires=[];
  let guide='ready';
  const gestures=tapSequence();
  let pointerIsTouch=false;
  let spaceDown = false;
  let autoFrame = 0;
  let expanded = false;
  let range = null;
  let pinching = null;
  const fingers = new Map();
  const storageKey='quivarium:proof-studio:editor:v1';
  // Keep existing drafts readable after the rename, even if storage is full.
  function readSaved(key) {
    const current=localStorage.getItem(key);
    if(current!==null) return current;
    const prior=localStorage.getItem(key.replace(/^quivarium:/,'math-lab:'));
    if(prior!==null) {
      try { localStorage.setItem(key,prior); } catch { /* Read-only storage. */ }
    }
    return prior;
  }
  let workspaces={};
  let expression = '';
  let formulaOpen = false;

  let drag;
  let ignoreClick = false;
  const history=workspaceHistory();
  let editRequest=0;
  let previousComplete = false;
  let inspected = '';
  let hovered = '';
  let hoveredPort = '';
  let selectedLabel = '';
  const wireHits=new Map();
  let naturalPlan;
  let newConnection;
  let initialFocus;
  let blankLocation;
  let showRules = false;
  const state=history.current;
  const notice = message => {
    const text=(puzzle && message ? message.replace(/(?<!形)式/g,'ピース') : message) || (state()?.board.task==='8'?'否定は含意で作ります。⊥を目指してみましょう。':'');
    if (text!==status.textContent) status.textContent=text;
  };

  root.innerHTML = `<div class="sd-editor"><div class="sd-head" data-control-strip>
    <select aria-label="課題"><option value="intro">はじめての連言</option><option value="implication">含意の接続</option>
      <option value="compound">複合式の接続</option>${tasks.map((_,i)=>`<option value="${i}">課題 ${i+1}</option>`).join('')}
      <option value="free">自由制作</option><optgroup label="短い導入">${Object.entries(lessons).map(([id,lesson])=>
      `<option value="${id}">${lesson.label}</option>`).join('')}</optgroup></select>
    <div class="sd-switch" role="group" aria-label="表示">
      <button type="button" data-view="puzzle">パズル</button><button type="button" data-view="logic">論理</button>
    </div>
    <div class="sd-switch" role="group" aria-label="造形">
      <button type="button" data-art="arc" title="Arc · 昼" aria-label="Arc 昼">☀</button><button type="button" data-art="orbit" title="Orbit · 夜" aria-label="Orbit 夜">☾</button>
    </div>
    <label><input data-mode type="checkbox"> 古典</label>
    ${glyphButton('元に戻す','↶','undo')}${glyphButton('やり直す','↷','redo')}${glyphButton('リセット','↺','reset')}${glyphButton('配線を保って整列','整列','arrange')}${glyphButton('全画面編集','⤢','fullscreen')}${glyphButton('完成回路の画像','⇩','image')}
  </div>
  <div class="sd-viewport" tabindex="0" aria-label="証明回路">
    <div class="sd-plane" aria-hidden="true"></div><div class="sd-board" tabindex="0" aria-label="作業面。空白を選ぶと規則を追加できます。"></div>
    <div class="sd-camera" data-control-strip>${glyphButton('縮小','−','minus')}${glyphButton('拡大','＋','plus')}${glyphButton('全体表示','□','fit')}${glyphButton('100%表示','1∶1','actual')}</div>
  </div>
  <div class="sd-tools">
    <div class="sd-actions" data-control-strip></div>
    <div class="sd-menu" aria-label="回路の操作" hidden></div>
    <div class="sd-expressions" data-work-surface="組み立て用の編集面" hidden></div>
  </div>
  <p class="sd-status" role="status"></p>
  <div class="sd-refusal" hidden role="status"></div>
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
  const camera=circuitCamera(board,viewport);
  let initialWidth=viewport.clientWidth-2, initialHeight=Math.max(360,viewport.clientHeight-2);
  const resetCamera = ()=>{
    initialWidth=viewport.clientWidth-2;
    initialHeight=Math.max(360,viewport.clientHeight-2);
    camera.reset();
  };
  const menu = find('.sd-menu');
  const tray = find('.sd-expressions');
  const status = find('.sd-status');
  const select = find('select');
  const mode = find('[data-mode]');
  const ghost = find('.sd-overlay path');
  const trash = find('.sd-trash');
  const marquee=find('.sd-range');
  const stencil=find('.sd-place-preview');

  const viewKey='quivarium:proof-studio:view';
  let puzzle=true, orbit=false, art;
  try {
    const saved=JSON.parse(readSaved(viewKey));
    puzzle=saved?.view!=='logic';
    orbit=saved?.art==='orbit';
  } catch { /* Storage can be blocked in private browsing. */ }
  const taskTitles={
    intro:'ふたつをまとめる',implication:'機械を動かす',compound:'セットを渡す',
    0:'そのまま返す',1:'左だけを返す',2:'順番を入れ替える',3:'最初の形を残す',
    4:'機械をつなぐ',5:'左右どちらでも',6:'組み合わせを配る',7:'一つずつ受け取る',
    8:'向きを反転する',9:'二重に包む',10:'二重の枠を外す'
  };
  const pieceName=()=>puzzle?'ピース':'式';
  const pieceButton=command=>glyphButton(pieceName()+'の組立',pieceName(),command);
  function showView(){
    find('.sd-actions').innerHTML=pieceButton('formula');
    tray.setAttribute('aria-label',pieceName()+'の組立');
    art=artwork(orbit);
    for(const option of select.options){
      option.dataset.logic??=option.textContent;
      option.textContent=puzzle?(taskTitles[option.value]??option.dataset.logic):option.dataset.logic;
    }
    editor.dataset.view=puzzle?'puzzle':'logic';
    editor.dataset.art=orbit?'orbit':'arc';
    for(const button of editor.querySelectorAll('.sd-switch button')){
      const key=button.dataset.view?'view':'art';
      button.setAttribute('aria-pressed',String(button.dataset[key]===editor.dataset[key]));
    }
    stencil.hidden=true;
    delete stencil.dataset.rule;
  }
  showView();
  const machine=(rule,id,bindings)=>art.rule(rule,...['X','Y','Z'].map(name=>{
    const value=substitute({meta:id+'/'+name},bindings);
    return value.meta?undefined:value;
  }));

  function reset(example, classical) {
    const first=editCircuit(starterCircuit(example,classical),draft=>{
      for(const rule of lessons[example]?.rules??(example==='intro'?['andI']:[])) addNode(draft,rule);
    });
    fit = false;
    resetCamera();
    previousComplete = false;
    formulaOpen = false;
    clearSelection();
    notice('');
    // Keep the first row and its destination within one short wiring gesture.
    const places=first.board.context.length && first.board.goal
      ? {[goal]:{x:initialWidth/2,y:260}} : {};
    return openEntry(first,places);
  }

  function clearSelection() {
    clearRefusal();
    selected = '';
    selectedNode = '';
    selectedNodes.clear();
    menuForSelection=false;
    selectedWires=[];
    expression = '';
    blankLocation = undefined;
    showRules = false;
    inspected = '';
    hoveredPort = '';
    selectedLabel = '';
    for(const edge of ink.querySelectorAll('[data-ambiguous]')) delete edge.dataset.ambiguous;
  }

  function saveWorkspace() {
    try {
      const {board,geometry:{places,repaired}}=state();
      const active=board.task+'/'+Number(board.classical);
      workspaces[active]={version:2,board,places,...(repaired.length?{geometryRepair:repaired}:{})};
      localStorage.setItem(storageKey,JSON.stringify({version:2,active,workspaces}));
    } catch {
      // Local storage can be disabled or full; the live workspace remains usable.
    }
  }

  async function openWorkspace(example,classical) {
    const recent=workspaces[example+'/'+Number(classical)];
    if(!recent) return reset(example,classical);
    try {
      const {places,geometryRepair,legacyPlaces,...restored}=restoreWorkspace(recent);
      clearSelection();
      formulaOpen=false;
      fit=false;
      resetCamera();
      previousComplete=false;
      notice('');
      return await openEntry(restored,places,geometryRepair,legacyPlaces);
    } catch {
      return reset(example,classical);
    }
  }

  function positionSnapshot() {
    return {...state().geometry.places};
  }

  // The design surface includes empty workspace. Frame the pieces themselves.
  function centerDiagram(entry) {
    const scene=entry.geometry.scene;
    let bounds=null;
    for(const [key,p] of scene.coordinates){
      bounds=union(bounds,terminalBox(p,scene.labels.get(key),entry.available.get(key)));
    }
    for(const node of scene.nodes)bounds=union(bounds,nodeBox(node));
    if(bounds)camera.center(inflate(bounds,24));
  }

  async function openEntry(model,places,repaired=[],legacy=false) {
    const request=++editRequest;
    await measure(model);
    if(request!==editRequest||controller.signal.aborted) return;
    const entry=makeEntry(model,places,repaired,undefined,legacy);
    if(!entry) { notice('保存した配置を確定できませんでした。');return; }
    history.reset(entry);
    centerDiagram(entry);
    notice('');
    saveWorkspace();
    return render();
  }

  async function commit(next, places = positionSnapshot(), keepNodes = [], accepted) {
    gestures.clear();
    const previous=state(), request=++editRequest;
    if(next!==previous) await measure(next);
    if(request!==editRequest||controller.signal.aborted) return;
    const entry=makeEntry(next,places,previous.geometry.repaired,accepted);
    if(!entry) {
      newConnection=undefined;
      notice('配置を確定できませんでした。');
      void render();
      return;
    }
    // The first machine grows upward from a lone goal. Give it room before
    // the next move, without following subsequent edits or a manual pan.
    if(previous.available.size===1 && previous.available.has(goal) &&
       entry.geometry.scene.nodes.length && camera.untouched)centerDiagram(entry);
    history.append(entry);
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
    if(selectionRoots(state().board,selectedNodes).length) {
      apply(board=>discard(board,selectedNodes));
      viewport.focus({preventScroll:true});
    }
    else if(selectedWires.length) disconnect(selectedWires);
    else if(selected && state().board.edges[selected]) disconnect([selected]);
  }

  function duplicateSelection() {
    if(!selectedNodes.size) return;
    const places=positionSnapshot();
    const ids=selectionRoots(state().board,selectedNodes);
    if(!ids.length) return;
    const extents=plan.nodes.filter(node=>ids.includes(node.id)).map(node=>node.frame??{x:node.x-node.boxWidth/2,width:node.boxWidth});
    const distance=Math.max(...extents.map(box=>box.x+box.width))-Math.min(...extents.map(box=>box.x))+44;
    try {
      const next=editCircuit(state().board,board=>duplicateNodes(board,selectedNodes,places,places,{x:distance,y:26},true));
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
  ink.setAttribute('role','group');
  ink.setAttribute('aria-label','紐と境界');
  const motion=routeMotion(ink);
  const gateInk=ink.appendChild(document.createElementNS(ns,'g'));
  const parts = new Map(), lines = new Map();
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
      parent.insertBefore(replacement,parent===ink?gateInk:null);
      return;
    }
    const element = old.element;
    const content = element.dataset.content;
    for (const attr of element.getAttributeNames()) if (!replacement.hasAttribute(attr)) element.removeAttribute(attr);
    for (const attr of replacement.getAttributeNames()) element.setAttribute(attr,replacement.getAttribute(attr));
    if (content !== replacement.dataset.content ||
        (replacement.matches('.sd-type,.sd-node') && (puzzle || element.querySelector('.sd-art')))) {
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
    for(const [id,[symbol]] of Object.entries(names)) {
      if(!measured.has('rule:'+id)) missing.set('rule:'+id,mathLabel(symbol));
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
      for (const span of probe.children) measured.set(span.dataset.measure,{width:Math.ceil(span.getBoundingClientRect().width),height:Math.ceil(span.getBoundingClientRect().height),markup:span.innerHTML});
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
    const { width,height,bounds,coordinates,nodes,scopes,labels } = plan;
    ink.querySelectorAll("[data-playback]").forEach(el=>el.remove());
    wireHits.clear();
    const live = new Set(), strokes = new Set();
    const draw = (id,markup) => update(ink,lines,id,markup,strokes);
    const drawGate = (id,markup) => update(gateInk,lines,id,markup,strokes);
    const place = (id,markup) => update(board,parts,id,markup,live);
    const used = new Map();

    const edgeList = Object.entries(model.edges).map(([to,from])=>{
      const alias=available.get(from);
      const source=available.get(alias.origin ?? from);
      const target=available.get(to);
      if (!coordinates.has(source.id) || !coordinates.has(to)) return null;
      const passage=branchesBetween(source,target,current);
      const edges = used.get(source.id) ?? [];
      edges.push(to);
      used.set(source.id,edges);
      return { from:source.id,to,passage,alias:from };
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
        draw(id+'frame',`<rect class="sd-enclosure" data-owner="${id}" data-move-box="${id}" x="${frame.x}" y="${frame.y}" width="${frame.width}" height="${frame.height}"/>`);
        const directions={n:[.5,0],ne:[1,0],e:[1,.5],se:[1,1],s:[.5,1],sw:[0,1],w:[0,.5],nw:[0,0]};
        for(const [side,[horizontal,vertical]] of Object.entries(directions)) {
          place(id+'resize'+side,`<button class="sd-resize" type="button" data-resize="${side}" data-for="${id}"
            style="left:${frame.x+frame.width*horizontal}px;top:${frame.y+frame.height*vertical}px"
            aria-label="${{n:'上',ne:'右上',e:'右',se:'右下',s:'下',sw:'左下',w:'左',nw:'左上'}[side]}の境界を伸縮"></button>`);
        }
        for (const room of rooms) {
          const box=scopes.get(room);
          draw(room+'region',`<rect class="sd-region" data-room="${room}" x="${box.x}" y="${box.y}" width="${box.width}" height="${box.height}"/>`);
          const end=coordinates.get(room), out=coordinates.get(output(id));
          draw(room+'out',`<path class="sd-gate" d="${wireStroke({x:end.x,y:end.y+27},out)}"/>`);
          if (rooms.length===2) {
            const original=coordinates.get(input(id,0));
            draw(room+'case',`<path class="sd-gate" d="${wireStroke(original,{x:box.x+box.width/2,y:box.y+7})}"/>`);
          }
        }
      }
      const position=node.handle??{x,y};
      const symbol=puzzle?machine(node.rule,id,types.bindings):mathLabel(names[node.rule][0]);
      place(id,`<button type="button" class="sd-node ${frame?'sd-box-handle':''}" data-node="${id}" data-rule="${node.rule}"
        data-content="${node.rule}" title="${puzzle?captions[node.rule]:names[node.rule][1]}" data-owner="${id}" aria-label="${names[node.rule][1]}" style="left:${position.x}px;top:${position.y}px;${frame?'':'width:'+node.boxWidth+'px'}">${symbol}</button>`);
      const stem=(terminal,anchor)=>wireStroke(anchor,terminal);
      const out=coordinates.get(output(id));
      const outAnchor=frame?{x:Math.max(frame.x+10,Math.min(frame.x+frame.width-10,out.x)),y:bottom(frame)}:{x,y:y+20};
      draw(id+'stem',`<path class="sd-stem" data-owner="${id}" d="${stem(out,outAnchor)}"/>`);
      signature(id,node.rule).inputs.forEach((socket,i)=>{
        if(socket.assumption) return;
        const point=coordinates.get(input(id,i));
        const anchor=frame?{x:Math.max(frame.x+10,Math.min(frame.x+frame.width-10,point.x)),y:frame.y}:{x,y:y-20};
        draw(id+'stem'+i,`<path class="sd-stem" data-owner="${id}" d="${stem(anchor,point)}"/>`);
      });
    }
    const branches=new Map();
    for (const [source,targets] of used) {
      if(targets.length<2) continue;
      const p=coordinates.get(source);
      const nearby=Math.min(...targets.map(id=>coordinates.get(id).y-p.y).filter(d=>d>0),70);
      const length=Math.max(18,Math.min(32,nearby*.46));
      const end={x:p.x,y:p.y+length};
      const key='trunk:'+source;
      branches.set(source,end);
      wireHits.set(key,{key,source,targets,points:[p,end]});
      draw('join'+source,`<path class="sd-wire" data-wire="${escape(key)}" data-source="${escape(source)}" tabindex="0" role="button"
        aria-label="共有される紐" d="M${p.x} ${p.y} V${end.y}"/>`);
      draw('branch'+source,`<circle class="sd-branch" data-source="${escape(source)}" cx="${end.x}" cy="${end.y}" r="4.5"/>`);
    }
    const labelObstacles=[...labels].map(([id,box])=>({...box,id,key:'label-'+id,soft:true}));
    const boxes=nodes.map(node=>({...node.frame??{x:node.x-node.boxWidth/2,y:node.y-19,width:node.boxWidth,height:38},key:node.id}));
    const symbols=nodes.filter(node=>node.frame).map(node=>({x:node.handle.x-23,y:node.handle.y-12,width:46,height:24,key:'symbol-'+node.id}));
    for (const edge of edgeList) {
      const start=coordinates.get(edge.from);
      const p=branches.get(edge.from)??start;
      const end=coordinates.get(edge.to);
      const obstacles=boxes.filter(rect=>![p,end].some(q=>q.x>=rect.x-18 && q.x<=rect.x+rect.width+18 && q.y>=rect.y-18 && q.y<=rect.y+rect.height+18));
      const keys=edge.passage.map(room=>'gate|'+edge.to+'|'+room);
      const placements=drag?.kind==='crossing'&&drag.active?drag.preview:current.geometry.places;
      const labelsAlong=labelObstacles.filter(label=>label.id!==edge.from&&label.id!==edge.to);
      const route=routedWire(p,end,edge.passage.map(room=>scopes.get(room)),keys.map(key=>placements[key]),
        [...obstacles,...labelsAlong,...symbols]);
      wireHits.set(edge.to,{key:edge.to,source:edge.from,targets:[edge.to],points:route.points});
      route.crossings.forEach(crossing=>{
        const room=edge.passage[crossing.index];
        const key=keys[crossing.index];
        drawGate(key+'grip',`<circle class="sd-crossing-grip" data-crossing-key="${escape(key)}"
          data-room="${room}" tabindex="0" role="button" aria-label="紐が境界を通る位置（矢印キーで移動）"
          cx="${crossing.x}" cy="${crossing.y}" r="12"/>`);
        drawGate(key,`<circle class="sd-crossing" data-source="${escape(edge.from)}"
          cx="${crossing.x}" cy="${crossing.y}" r="4"/>`);
      });
      const proven=proofResult(proofs,edge.alias).kind==='proved';
      draw('wire'+edge.to,`<path class="sd-wire" data-edge="${escape(edge.to)}" data-wire="${escape(edge.to)}" tabindex="0" role="button" aria-label="接続された紐" data-source="${escape(edge.from)}"
        data-crossings="${route.crossings.length}" data-route="${relevant.has(edge.to)}" data-verified="${proven}"
        data-new="${edge.to===connection}" d="${route.d}"/>`);
      motion.display(edge.to,lines.get('wire'+edge.to).element,route,p,end,Boolean(drag?.active),camera.scale);
    }
    motion.prune(new Set(edgeList.map(edge=>edge.to)));
    for (const [id,p] of coordinates) {
      const port=available.get(id);
      const reference=Boolean(port.binder);
      const target=id===goal || model.scopes[id]?.id===id;
      const verified=proofResult(proofs,id).kind;
      const type=types.available.get(id) ?? port;
      const typeBindings=types.available.has(id)?types.bindings:bindings;
      const name=label(type,typeBindings);
      const content=escape(notation(type,typeBindings)+(target?verified:''));
      const implication=substitute(type.type,typeBindings).op==='→';
      const glyph=puzzle?art.type(substitute(type.type,typeBindings),provenance(types,id)):
        measured.get(notation(type,typeBindings))?.markup??portNotation(type,typeBindings);
      const text=labels.get(id);
      const refRole=reference?(port.scope===ground?'初期仮定':'箱の仮定'):target?'結論':'端子';
      place('assumption'+id,`<button type="button" class="sd-type sd-assumption" data-implication="${implication}" data-port-label="${escape(id)}"
        ${reference?`data-assumption="${escape(id)}"`:''} data-content="${content}"
        aria-label="${refRole} ${escape(name)}を移動（矢印キー）"
        style="left:${text.x}px;top:${text.y}px;width:${text.width}px;height:${text.height}px">${glyph}
        ${target&&verified==='proved'?'<strong>✓</strong>':''}
        ${verified==='limit'?'<strong aria-label="検証上限">…</strong>':''}</button>`);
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
        data-reference="${reference}" data-index="${port.index??''}" data-goal="${target}" data-limit="${verified==='limit'}"
        aria-label="${port.direction==='in'?'入力':'出力'} ${escape(name)}${reference?(port.scope===ground?' 初期仮定':' 箱の仮定'):''}"
        style="left:${p.x}px;top:${p.y}px"><i></i></button>`);
    }
    sweep(parts,live);
    sweep(lines,strokes);
    board.style.width=Math.max(width,viewport.clientWidth/camera.scale)+'px';
    board.style.height=Math.max(height,viewport.clientHeight/camera.scale)+'px';
    camera.paint();
    board.dataset.originX='0';
    board.dataset.originY='0';
    Object.assign(ink.style,{left:bounds.x+'px',top:bounds.y+'px'});
    ink.setAttribute('viewBox',`${bounds.x} ${bounds.y} ${width} ${height}`);
    ink.setAttribute('width',width);
    ink.setAttribute('height',height);
    board.dataset.solved=String(complete);
    selectionMarks();
  }

  function makeEntry(current,places,repaired=[],accepted,legacy=false) {
    const natural=accepted?naturalPlan:measureLayout(current,{
      port:port=>{
        const metric=measured.get(notation(port,current.bindings))??{width:32,height:18};
        const type=substitute(port.type,current.bindings);
        if(!type.left)return {width:Math.max(metric.width,23),height:Math.max(metric.height,23)};
        if(!type.left.left && !type.right.left){
          const arrow=type.op==='→';
          return {width:Math.max(metric.width,arrow?64:48),height:Math.max(metric.height,arrow?54:29)};
        }
        // Reserve room for both views, with one upper bound on the whole piece.
        const {w,h}=pieceSize(type);
        const scale=Math.min(.82,148/w,(nestedArrow(type)?116:94)/h);
        return {width:Math.max(metric.width,64,Math.ceil(w*scale)),height:Math.max(metric.height,type.op==='→'?54:29,Math.ceil(h*scale))};
      },
      rule:rule=>measured.get('rule:'+rule)??{width:28,height:18},
    },initialWidth,initialHeight);
    const geometry=geometrySnapshot(current,natural,places,repaired,accepted,legacy);
    return geometry?{...current,geometry,natural}:null;
  }

  // Animate the actual routed paths in dependency order, including the two
  // independent subproofs of a case split. No extra proof state is persisted.
  function playProof(){
    const {available,board:model,bindings}=state();
    const ranks=new Map();
    function rank(key){
      if(ranks.has(key))return ranks.get(key);
      const node=available.get(model.edges[key])?.node;
      const level=node?1+Math.max(-1,...signature(node,model.blocks[node].rule).inputs.map((_,i)=>rank(input(node,i)))):0;
      ranks.set(key,level);
      return level;
    }
    rank(goal);
    const step=Math.min(760,5500/(1+ranks.get(goal)));
    for(const edge of ink.querySelectorAll('[data-edge][data-route=true]')){
      const key=edge.dataset.edge;
      const dot=document.createElementNS(ns,'g');
      dot.dataset.playback='true';
      dot.innerHTML=art.type(substitute(available.get(key).type,bindings),provenance(state(),key));
      const icon=dot.firstElementChild;
      const {width:w,height:h}=icon.viewBox.baseVal;
      const scale=Math.min(2/3,46/w,38/h);
      const width=w*scale,height=h*scale;
      for(const [key,value] of Object.entries({x:-width/2,y:-height/2,width,height}))icon.setAttribute(key,value);
      dot.style.pointerEvents='none';
      dot.style.offsetPath='path("'+edge.getAttribute('d')+'")';
      dot.style.offsetRotate='0deg';
      ink.append(dot);
      const animation=dot.animate([{offsetDistance:'0%',opacity:0},{offsetDistance:'16%',opacity:1},
        {offsetDistance:'80%',opacity:1},{offsetDistance:'100%',opacity:0}],
        {duration:step,delay:step*(ranks.get(key)??0),fill:'both'});
      animation.onfinish=()=>dot.remove();
    }
  }

  async function render() {
    const current=state();
    if(!current) return;
    const ticket=++run;
    const connection=newConnection;
    newConnection=undefined;
    const preceding=connection && history.previous();
    plan=current.geometry.scene;
    naturalPlan=current.natural;
    if(current.geometry.repaired.length) board.dataset.repairedGeometry=current.geometry.repaired.join(',');
    else delete board.dataset.repairedGeometry;
    if(fit) {
      camera.fit(plan.bounds);
      fit=false;
    }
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
    await phase(current,current,complete,'settled');
    if (ticket!==run) return;
    if (result.kind==='limit') notice('検証上限に達しました。');
    if (complete && !previousComplete) {
      if(current.board.task==='intro' && guide==='ready') {
        guide='dismiss';
        notice('証明が完成しました。空白を二度押すと選択を解除できます。');
      } else notice('証明が完成しました。');
      if (staged && puzzle) playProof();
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
    find('[data-command=undo]').disabled=history.atStart();
    find('[data-command=redo]').disabled=history.atEnd();
    find('[data-command=image]').disabled=!complete;
  }

  function selectionMarks() {
    for (const element of board.querySelectorAll(portSelector)) element.dataset.selected = String(element.dataset.terminal === selected);
    for (const element of board.querySelectorAll('[data-node],[data-move-box],[data-assumption],[data-resize]')) {
      element.dataset.selected=String(selectedNodes.has(element.dataset.node??element.dataset.moveBox??element.dataset.assumption??element.dataset.for));
    }
    for(const element of board.querySelectorAll('[data-source]')) {
      const selectedBranch=element.dataset.edge && selectedWires.length ? selectedWires.includes(element.dataset.edge) : true;
      element.dataset.inspect=String(Boolean(hovered||inspected) && (hovered||inspected)===element.dataset.source && selectedBranch);
    }
    for(const el of board.querySelectorAll('[data-assumption]')) el.dataset.inspect=String(el.dataset.assumption===(hovered||inspected));
    const active=drag?.kind==='label'?drag.id:hoveredPort||selectedLabel||selected||selectedNode;
    const port=state().available.get(active);
    const model=state().board;
    const owner=port?(model.scopes[port.scope]?.owner??port.node):selectedNode;
    const scope=port && model.scopes[port.scope]?.owner===owner && port.scope!==ground?port.scope:null;
    for(const el of board.querySelectorAll('[data-owner],[data-room],[data-terminal],[data-port-label]')) {
      const key=el.dataset.portLabel??el.dataset.terminal;
      const terminal=state().available.get(key);
      const room=el.dataset.room;
      const exact=key && (key===active || (terminal && (scope ? terminal.scope===scope && (terminal.binder||key===scope) :
        owner && (model.scopes[terminal.scope]?.owner===owner || terminal.node===owner))));
      const related=Boolean(owner && el.dataset.owner===owner || room && (scope?room===scope:model.scopes[room]?.owner===owner) || exact);
      el.dataset.ownedHighlight=String(related);
    }

  }

  function positionMenu() {
    if (menu.hidden) return;
    const anchor = parts.get(selected || selectedNode || [...selectedNodes][0])?.element ?? parts.get('assumption'+selectedNode)?.element;
    const rect = anchor?.getBoundingClientRect();
    if (anchor && !visibleBounds(anchor)) { menu.style.visibility='hidden'; return; }
    menu.style.visibility='';
    const x = rect ? (rect.left+rect.right)/2 : board.getBoundingClientRect().left+((blankLocation?.x ?? 24)+plan.origin.x)*camera.scale;
    const y = rect ? (rect.top+rect.bottom)/2 : board.getBoundingClientRect().top+((blankLocation?.y ?? 35)+plan.origin.y)*camera.scale;
    const w=menu.offsetWidth,h=menu.offsetHeight;
    const frame=selectedNode && lines.get(selectedNode+'frame')?.element.getBoundingClientRect();
    if(frame) {
      const center=(frame.left+frame.right-w)/2;
      menu.style.left=Math.max(7,Math.min(innerWidth-w-7,center))+'px';
      const above=frame.top-h-25,below=frame.bottom+25;
      const spare=above>6?above:below+h<innerHeight-7?below:y+65;
      menu.style.top=Math.max(7,Math.min(innerHeight-h-7,spare))+'px';
      return;
    }
    const roomX=client=>Math.max(7,Math.min(innerWidth-w-7,client));
    const roomY=client=>Math.max(7,Math.min(innerHeight-h-7,client));
    const candidates=[...board.querySelectorAll('[data-candidate="yes"]')].filter(visibleBounds)
      .map(point).sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y)).slice(0,6);
    const below=Math.max(y,...candidates.filter(p=>p.y-y<215).map(p=>p.y));
    const above=Math.min(y,...candidates.filter(p=>y-p.y<215).map(p=>p.y));
    const options=[[x+29,y-h/2],[x-29-w,y-h/2],[x-w/2,y-h-29],
      [x-w/2,y+29],[x-w/2,below+30],[x-w/2,above-h-30]]
      .map(([left,top])=>({left:roomX(left),top:roomY(top)}));
    const covers=(box,point,pad)=>point.x>=box.left-pad&&point.x<=box.left+w+pad&&
      point.y>=box.top-pad&&point.y<=box.top+h+pad;
    const obstruction=box=>(covers(box,{x,y},18)?10000:0)+
      candidates.reduce((sum,p,i)=>sum+(covers(box,p,17)?1400/(1+i):0),0)+
      Math.hypot(box.left+w/2-x,box.top+h/2-y);
    options.sort((a,b)=>obstruction(a)-obstruction(b));
    menu.style.left=options[0].left+'px';
    menu.style.top=options[0].top+'px';
  }

  function renderMenu() {
    const { available, board:model }=state();
    const active=available.get(selected);
    const occupied=active?.direction==='in' && model.edges[selected];
    menu.hidden=!selected && !(selectedNodes.size&&menuForSelection) && !showRules;
    menu.dataset.context=selectedNodes.size?'selection':'rule';
    if (menu.hidden) { stencil.hidden=true; selectionMarks(); return; }
    const choices=selectedNodes.size || occupied ? [] : ruleChoices(state(),active?.scope,selected);
    const markup=choices.map(({rule,index,shape,bindings})=>`<button type="button" data-add="${rule}" data-index="${index??''}"
       aria-label="${names[rule][1]}${index===1?'・右入力':''}" title="${puzzle?captions[rule]:names[rule][1]}">
       ${puzzle?`${machine(rule,'option',bindings)}<span>${captions[rule]}${index!=null&&shape.inputs.length===2?(index?'・右':'・左'):''}</span>`: `
       <span class="sd-preview-input">${shape.inputs.map((port,i)=>`<span data-feed="${index===i}">${formula(port.assumption??port.type,bindings)}${port.assumption?' ⊢':''}</span>`).join('')}</span>
       <span class="sd-preview-rule">${mathLabel(names[rule][0])}</span>
       <span class="sd-preview-output">${formula(shape.output,bindings)}</span>`}</button>`).join('')+
       (occupied?glyphButton('紐を外す','↥','cut'):'')+
       (selectedNodes.size?glyphButton('複製','⧉','duplicate')+glyphButton('削除','×','remove'):'')+pieceButton('type');
    if (markup!==menuMarkup) { menuMarkup=markup; menu.innerHTML=markup; }
    selectionMarks();
    positionMenu();
    void math.render(menu).then(positionMenu);
  }

  const piece=(type,bindings=new Map())=>puzzle?art.type(substitute(type,bindings)):formula(type,bindings);

  function mould(term, id, path = '') {
    const key = id + ':' + path;
    if (term.meta) return `<button class="sd-slot" type="button" data-form-target="${key}" aria-label="${pieceName()}の空欄">□</button>`;
    const negation = term.left && term.op === '→' && term.right.op === '⊥';
    const grip = symbol => `<span class="sd-connective" data-form-source="scrap:${key}" data-form-grip="${key}">${formula({ op:symbol })}</span>`;
    const body = !term.left ? piece(term) : negation ? grip('¬') + mould(term.left,id,path+'l') :
      mould(term.left,id,path+'l') + grip(term.op) + mould(term.right,id,path+'r');
    return `<span class="sd-term" role="button" tabindex="0" data-form-source="scrap:${key}" data-form-target="${key}">${body}</span>`;
  }

  function renderTray() {
    tray.hidden = !formulaOpen;
    if (!formulaOpen) return;
    const { board: model, available, bindings } = state();
    const node = model.blocks[selectedNode || available.get(selected)?.node];
    const negation = node?.rule==='arrowI'
      ? `<p>${mathLabel('A')}を仮定して${mathLabel('\\bot')}を導けば、${mathLabel('A\\to\\bot')}、つまり${mathLabel('\\neg A')}になります。</p>`
      : node?.rule==='arrowE'
        ? `<p>${mathLabel('\\neg A')}は${mathLabel('A\\to\\bot')}なので、${mathLabel('A')}とつなぐと${mathLabel('\\bot')}が出ます。</p>`:'';

    const slots = node ? [...specifiedSlots(model, node)] : [];
    const assumption=available.get(selectedNode);
    const editable=model.task==='free' && model.context.find(item=>item.id===assumption?.binder);
    const editTarget=editable?'edit:'+editable.id:'';
    const givenForm=editable?`<form class="sd-form"><input value="${escape(format(editable.type))}" name="expression"
      aria-label="仮定の${pieceName()}"><button name="target" value="${editTarget}">仮定を更新</button></form>`:'';

    tray.innerHTML = `${negation}${assumption?.binder?piece(assumption.type,bindings):''}<div class="sd-stock">${stock.map(id => `<button type="button" data-form-source="${id}" aria-label="${id.startsWith('atom:')?escape(id.slice(5)):puzzle?'ピースの組み合わせ方':'式の結合子'}">${piece(expressionPiece(model,id))}</button>`).join('')}</div>
      <div class="sd-tray"><button type="button" data-form-target="tray" aria-label="${pieceName()}を置く">＋</button>
        ${model.task === 'free' ? '<button type="button" data-form-target="context">仮定に置く</button><button type="button" data-form-target="goal">目標に置く</button>' : ''}
        ${editable?`<button type="button" data-form-target="${editTarget}">仮定を更新</button>`:''}
        ${slots.map(key=>`<button type="button" data-form-target="pin:${key}">${piece({meta:key}, bindings)}</button>
          ${model.pins[key] ? `<button type="button" data-unpin="${key}" aria-label="型指定を外す">↥</button>` : ''}`).join('')}
        ${model.scraps.map(item => mould(item.type,item.id)).join('')}</div>
      ${givenForm || (model.task === 'free' ? `<form class="sd-form"><input name="expression" aria-label="${puzzle?'ピースの入力':'命題式'}" placeholder="A→B"><button name="target" value="context">仮定</button><button name="target" value="goal">目標</button></form>` : '')}`;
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
        if(active.id===scope && rule==='arrowE') {
          const terminal=plan.coordinates.get(active.id);
          places[id]={x:terminal.x,y:terminal.y-104,draft:true};
        }
      } else if(location) {
        places[id]={...location,draft:true};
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
      const geometry=makeEntry(next,places)?.geometry.scene;
      if(!geometry) return;
      const node=geometry.nodes.find(item=>item.id===next.value.id);
      const visible=viewport.getBoundingClientRect();
      const boardBox=board.getBoundingClientRect();
      const part=node.frame??{x:node.x-node.boxWidth/2,y:node.y-20,width:node.boxWidth,height:40};
      const x=boardBox.left+(part.x-geometry.origin.x+plan.origin.x)*camera.scale;
      const y=boardBox.top+(part.y-geometry.origin.y+plan.origin.y)*camera.scale;
      const l=Math.max(visible.left,x),t=Math.max(visible.top,y);
      const w=Math.min(visible.right,x+part.width*camera.scale)-l,h=Math.min(visible.bottom,y+part.height*camera.scale)-t;
      stencil.hidden=w<8||h<8;
      const rule=button.dataset.add;
      if(stencil.dataset.rule!==rule) {
        stencil.dataset.rule=rule;
        stencil.innerHTML=`<span class="sd-placement-inputs" aria-hidden="true">${'○'.repeat(signature('preview',rule).inputs.filter(port=>!port.assumption).length)}</span>
          ${puzzle?art.rule(rule):mathLabel(names[rule][0])}<span class="sd-placement-output" aria-hidden="true">◇</span>`;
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

  const refusal=find('.sd-refusal');
  let rejectionTimer;
  function clearRefusal(){
    clearTimeout(rejectionTimer);
    if(refusal.hidden)return;
    refusal.hidden=true;
    board.querySelectorAll('[data-rejected]').forEach(el=>delete el.dataset.rejected);
    refusal.textContent='';
  }
  function rejectWire(from,to,reason){
    clearRefusal();
    const message={
      shape:puzzle?'形が合いません':'式の形が合いません',
      direction:'入口と出口を選んでください', occupied:'この入口は接続済みです',
      scope:'この箱の外には出せません', cycle:'紐が一周してしまいます',
      occurs:'自分自身を含む形になります', ambiguous:'端子が近すぎます。片方をタップしてください',
      missed:'接続先の端子をタップしてください'
    }[reason]??'ここにはつなげません';
    const origin=parts.get(from)?.element, target=parts.get(to)?.element;
    if(origin)origin.dataset.rejected='source';
    if(target)target.dataset.rejected='target';
    const p=point(target??origin), frame=viewport.getBoundingClientRect();
    refusal.hidden=false;
    refusal.textContent=message;
    const {offsetWidth:w,offsetHeight:h}=refusal;
    const editorRect=editor.getBoundingClientRect();
    const left=Math.max(frame.left+6,Math.min(frame.right-w-6,p.x-w/2));
    const top=p.y-h-30>Math.max(0,frame.top)?p.y-h-30:p.y+30;
    refusal.style.left=(left-editorRect.left)+'px';
    refusal.style.top=(top-editorRect.top)+'px';
    rejectionTimer=setTimeout(clearRefusal,1900);
  }

  function inside(rect,x,y) {
    return x>=rect.left && x<=rect.right && y>=rect.top && y<=rect.bottom;
  }

  const world=camera.point;

  function zoomAt(next,x,y,afterX=x,afterY=y) {
    fit=false;
    camera.zoom(next,x,y,afterX,afterY);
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

  function markDeletion(on,refresh=false) {
    if(!refresh&&trash.dataset.accept===String(on)) return;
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
    // A port near the edge should stay put while the wire is being picked up.
    const lifting=drag.kind==='port' && Math.hypot(x-drag.x,y-drag.y)<22;
    if(!drag.touch && !lifting && ['node','port','label','resize','crossing'].includes(drag.kind) && trash.dataset.accept!=='true') {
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

  const spatial=['node','label','resize','crossing'];
  function beginDrag(event) {
    gestures.clear();
    root.setPointerCapture(event.pointerId);
    drag.active=true;
    menuForSelection=false;
    menu.hidden=true;
    stencil.hidden=true;
    if(drag.kind==='port') {
      drag.targets=targets(drag.id);
      for(const entry of drag.targets) if(!entry.error) entry.el.dataset.candidate='yes';
    }
    if(spatial.includes(drag.kind)) {
      drag.nodes=drag.kind==='node'?selectionRoots(state().board,selectedNodes.has(drag.id)?selectedNodes:[drag.id]):[];
      drag.movers=drag.kind==='node'?rigidMembers(state(),drag.nodes):[drag.id];
      drag.places=positionSnapshot();
      drag.accepted={x:0,y:0};
      drag.origin=world(drag.x,drag.y);
      if(drag.kind==='label') selectedLabel=drag.id;
      fit=false;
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
    const accept=!trash.hidden && inside(trash.getBoundingClientRect(),x,y);
    if(!trash.hidden) markDeletion(accept);
    if(accept && drag.kind!=='node') return true;
    if(drag.kind==='crossing') {
      const position=boundaryPosition(plan.scopes.get(drag.room),world(x,y));
      drag.preview={...drag.places,[drag.id]:position};
      paint(state(),state(),null,previousComplete);
      return true;
    }
    if(spatial.includes(drag.kind)) {
      const current=world(x,y);
      const dx=current.x-drag.origin.x;
      const dy=current.y-drag.origin.y;
      const from=drag.accepted;
      const moved=sweepScene(state(),naturalPlan,plan,drag.movers,dx-from.x,dy-from.y,drag.kind==='resize'?drag.side:null);
      drag.accepted={x:from.x+moved.x,y:from.y+moved.y};
      drag.scene=moved.scene;
      plan=drag.scene;
      board.dataset.constraint=moved.constraints.join(',');
      paint(state(),state(),null,previousComplete);
      if(accept) markDeletion(true,true);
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
    delete board.dataset.constraint;
    drag = undefined;
  }

  function pickTerminal(event) {
    const direct=event.target.closest(portSelector);
    const touch=event.pointerType==='touch'||pointerIsTouch;
    if((!touch&&camera.scale>=.9)||!event.target.closest('.sd-board')||
       event.target.closest('[data-port-label],[data-resize],[data-node],[data-crossing-key]')) return direct;
    const nearby=[...board.querySelectorAll(portSelector)].flatMap(el=>{
      if(!visibleBounds(el)) return [];
      const p=point(el),distance=Math.hypot(event.clientX-p.x,event.clientY-p.y);
      return distance<=(touch?29:23)?[{el,distance}]:[];
    }).sort((a,b)=>a.distance-b.distance);
    const [first,second]=nearby;
    if(first && second && first.distance>7 && second.distance-first.distance<5) {
      for(const candidate of nearby.slice(0,3)) candidate.el.dataset.candidate='yes';
      return direct;
    }
    return first?.el??direct;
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
    if(drag.kind==='wirePress'||moveWorkspace(event)) return;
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
    drag.ambiguous=Boolean(ambiguous);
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
        gestures.clear();
        const restore=spatial.includes(drag?.kind);
        clearDrag();
        if(restore) void render();
        pinching=pinchValues();
        for(const id of fingers.keys()) root.setPointerCapture(id);
        ignoreClick=true;
        return;
      }
    }
    if (!event.isPrimary || event.button!==0 || pinching) return;
    clearRefusal();
    ignoreClick=false;
    pointerIsTouch=event.pointerType==='touch';
    const suggested=pickTerminal(event);
    const underlying=!event.target.closest('[data-resize],[data-node],[data-port-label],[data-crossing-key]')&&event.target.closest('.sd-board')?wireUnder(event):null;
    const terminal=suggested&&!wirePriority(suggested,underlying,event)?suggested:null;
    const label=event.target.closest('[data-port-label]');
    const crossing=event.target.closest('[data-crossing-key]');
    const handle=event.target.closest('[data-resize]');
    const movement=event.target.closest('[data-node],[data-move-box]');
    const source=event.target.closest('[data-form-source],[data-unpin]');
    const inCanvas=event.target.closest('.sd-viewport');
    const holdingWire=!terminal&&(underlying||event.target.closest('[data-wire]'));
    const empty=inCanvas&&!event.target.closest('button')&&!movement;
    const kind=spaceDown&&inCanvas?'pan':handle?'resize':crossing?'crossing':label?'label':holdingWire?'wirePress':terminal?'port':movement?'node':source?'formula':
      empty?(event.shiftKey?'range':'pan'):null;
    if(!kind) return;
    drag={kind,pointer:event.pointerId,x:event.clientX,y:event.clientY,element:handle??crossing??label??terminal??movement??source,side:handle?.dataset.resize,room:crossing?.dataset.room,
      id:handle?.dataset.for??crossing?.dataset.crossingKey??label?.dataset.portLabel??terminal?.dataset.terminal??movement?.dataset.node??movement?.dataset.moveBox??source?.dataset.formSource??
        (source?.dataset.unpin?'pin:'+source.dataset.unpin:null),
      touch:event.pointerType==='touch',scrollX:viewport.scrollLeft,scrollY:viewport.scrollTop};
  },events);

  root.addEventListener('pointermove',event=>{
    if(fingers.has(event.pointerId)) fingers.set(event.pointerId,{x:event.clientX,y:event.clientY});
    if(pinching && fingers.size>=2) {
      const now=pinchValues();
      if(pinching.d>5 && now.d>5) zoomAt(camera.scale*now.d/pinching.d,pinching.x,pinching.y,now.x,now.y);
      pinching=now;
      return;
    }
    if(drag?.pointer!==event.pointerId) return;
    const threshold=drag.touch?(drag.kind==='pan'?16:12):7;
    if(!drag.active && Math.hypot(event.clientX-drag.x,event.clientY-drag.y)<threshold) return;
    if(!drag.active) beginDrag(event);
    dragPoint(event);
  },events);

  function end(event,cancelled) {
    if(cancelled) gestures.clear();
    fingers.delete(event.pointerId);
    if(pinching) {
      if(fingers.size<2) pinching=null;
      ignoreClick=true;
      return;
    }
    if(drag?.pointer!==event.pointerId) return;
    const {active,kind,id,hit,nodes,preview,scene,touch,ambiguous}=drag;
    const dropping=!trash.hidden && inside(trash.getBoundingClientRect(),event.clientX,event.clientY);
    const within=kind==='resize'
      ? inside({left:0,top:0,right:innerWidth,bottom:innerHeight},event.clientX,event.clientY)
      : inside(viewport.getBoundingClientRect(),event.clientX,event.clientY);
    const selection=range;
    range=null;
    const stationary=drag.places??positionSnapshot();
    clearDrag();
    if(!active && touch && kind==='port' && !cancelled){
      // Resolve the original touch hit, even when a synthetic click lands on a wire.
      ignoreClick=true;
      gestures.tap('terminal:'+id,event,{single:()=>activateTerminal(id),double:dismiss});
      return;
    }
    if(!active) return;
    ignoreClick=true;
    if(cancelled) {
      if(spatial.includes(kind)) {notice('');void render();}
      return;
    }
    if(dropping) {
      apply(board=>discard(board,nodes??[],kind==='formula'?id:null),stationary);
      viewport.focus({preventScroll:true});
      return;
    }
    if(kind==='port' && hit?.next) {
      newConnection=state().available.get(id).direction==='in'?id:hit.id;
      commit(hit.next);
    } else if(kind==='port' && hit?.error) rejectWire(id,hit.id,hit.error.reason);
    else if(kind==='port' && (ambiguous||touch)){
      activateTerminalFrom(id);
      rejectWire(id,null,ambiguous?'ambiguous':'missed');
    }
    else if(kind==='port' && state().board.edges[id] && within) {
      apply(board=>{delete board.edges[id];});
    } else if(spatial.includes(kind)) {
      if(preview||scene) {
        commit(state(),preview??stationary,nodes,scene??plan);
        if(kind==='label') selectedLabel=id;
      }
    } else if(kind==='range' && selection) {
      clearSelection();
      for(const el of board.querySelectorAll('[data-node],[data-assumption]')) {
        const p=point(el);
        if(p.x>=selection.x&&p.x<=selection.x+selection.width&&p.y>=selection.y&&p.y<=selection.y+selection.height) {
          selectedNodes.add(el.dataset.node??el.dataset.assumption);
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

  root.addEventListener('pointerover',event=>{
    const source=event.target.closest('[data-edge]')?.dataset.source;
    const port=event.target.closest('[data-port-label],[data-terminal]');
    if(!drag && (source || port)) {
      hovered=source??'';
      hoveredPort=port?.dataset.portLabel??port?.dataset.terminal??'';
      selectionMarks();
    }
  },events);
  root.addEventListener('pointerout',event=>{
    if(!drag && (hovered||hoveredPort)) {
      hovered='';
      hoveredPort='';
      selectionMarks();
    }
  },events);

  function dismiss() {
    gestures.clear();
    clearDrag();
    clearSelection();
    hovered='';
    formulaOpen=false;
    renderMenu();
    renderTray();
    if(guide==='dismiss') {
      guide='cut';
      notice('紐を二度押すとその接続を外せます。');
    }
  }

  function disconnect(targets) {
    if(!targets.length || !targets.every(id=>state().board.edges[id])) return;
    apply(board=>{for(const id of targets) delete board.edges[id];});
    viewport.focus({preventScroll:true});
    if(guide==='cut') {
      guide='done';
      notice('元に戻すと接続が戻ります。');
    }
  }

  function emphasize(route) {
    clearSelection();
    inspected=route.source;
    selectedWires=route.targets;
    renderMenu();
    renderTray();
  }

  function activateTerminal(id) {
    clearRefusal();
    const target=state().available.get(id);
    if(selected && selected!==id && state().available.get(selected).direction!==target.direction) {
      try {
        const next=tryWire(selected,id);
        newConnection=target.direction==='in'?id:selected;
        initialFocus=newConnection;
        commit(next);
        return;
      } catch(error) {
        for(const entry of targets(selected)) if(!entry.error) entry.el.dataset.candidate='yes';
        rejectWire(selected,id,error.reason);
        return;
      }
    }
    const previous=selected;
    activateTerminalFrom(id);
    if(previous && previous!==id)rejectWire(previous,id,'direction');
  }

  function activateTerminalFrom(id){
    const target=state().available.get(id);
    clearSelection();
    inspected=target.direction==='out'?id:'';
    selected=id;
    for(const port of board.querySelectorAll(portSelector)) delete port.dataset.candidate;
    for(const entry of targets(id)) if(!entry.error) entry.el.dataset.candidate='yes';
    renderMenu();
    renderTray();
  }

  function activatePart(id, shift) {
    selected='';
    blankLocation=undefined;
    showRules=false;
    menuForSelection=true;
    selectedWires=[];
    if(!shift) selectedNodes.clear();
    if(shift&&selectedNodes.has(id)) selectedNodes.delete(id);
    else selectedNodes.add(id);
    selectedNode=selectedNodes.size===1?[...selectedNodes][0]:'';
    inspected=state().available.get(id)?.binder?id:'';
    renderMenu();
    renderTray();
  }

  function wireUnder(event) {
    const p=world(event.clientX,event.clientY);
    return wireAt(wireHits.values(),{x:p.x+plan.origin.x,y:p.y+plan.origin.y},camera.scale,pointerIsTouch);
  }

  function wirePriority(terminal,route,event) {
    if(!terminal || !route || route.distance>5 || pointerIsTouch) return false;
    const marker=point(terminal);
    return Math.hypot(marker.x-event.clientX,marker.y-event.clientY)>12;
  }

  root.addEventListener('dblclick',event=>{
    if(event.target.closest('.sd-viewport')) event.preventDefault();
  },events);

  root.addEventListener('click', event => {
    if (ignoreClick && event.detail) { ignoreClick=false; return; }
    const border=event.target.closest('[data-move-box]');
    const element=event.target.closest('button,[data-form-source]');
    const initial=(event.detail?pickTerminal(event):null)??element??(border&&parts.get(border.dataset.moveBox)?.element);
    const route=event.detail && event.target.closest('.sd-board') &&
      (!initial||initial.dataset.terminal)?wireUnder(event):null;
    const el=initial?.dataset.terminal&&wirePriority(initial,route,event)?null:initial;
    const data=el?.dataset??{};
    if(data.view||data.art){
      if(!state())return;
      if(data.view)puzzle=data.view==='puzzle';
      if(data.art)orbit=data.art==='orbit';
      showView();
      try {localStorage.setItem(viewKey,JSON.stringify({view:editor.dataset.view,art:editor.dataset.art}));} catch {}
      return render();
    }
    if(data.terminal) {
      const id=data.terminal;
      gestures.tap('terminal:'+id,event,{single:()=>activateTerminal(id),double:dismiss});
      return;
    }
    if(data.resize || event.target.closest('[data-crossing-key]')) return;
    if(data.portLabel && !data.assumption) {
      gestures.tap('terminal:'+data.portLabel,event,{single:()=>activateTerminal(data.portLabel),double:dismiss});
      return;
    }
    if(data.node||data.assumption) {
      const id=data.node??data.assumption;
      gestures.tap('part:'+id,event,{
        single:()=>activatePart(id,event.shiftKey),
        double:()=>{
          activatePart(id,false);
          menuForSelection=false;
          menu.hidden=true;
          formulaOpen=true;
          renderTray();
          tray.querySelector('input,button')?.focus({preventScroll:true});
        }
      });
      return;
    }
    if(!el && event.target.closest('.sd-viewport')) {
      if(route?.ambiguous) {
        gestures.clear();
        clearSelection();
        for(const candidate of route.ambiguous) for(const element of ink.querySelectorAll('[data-wire]')) {
          if(element.dataset.wire===candidate.key) element.dataset.ambiguous='true';
        }
        notice('交差から少し離れた紐を選んでください。');
        renderMenu();
      } else if(route) {
        gestures.tap('wire:'+route.key,event,{single:()=>emphasize(route),double:()=>disconnect(route.targets)});
      } else {
        const at=world(event.clientX,event.clientY);
        gestures.tap('empty',event,{
          single:()=>{
            if(!menu.hidden) return;
            clearSelection();
            showRules=true;
            blankLocation=at;
            renderMenu();
          },
          double:dismiss
        },true);
      }
      return;
    }
    if(!el) return;
    gestures.clear();
    if(data.add) return placeRule(data.add,Number(data.index),blankLocation);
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
    if (['formula','type'].includes(data.command)) {
      menuForSelection=false;
      menu.hidden=true;
      formulaOpen = !formulaOpen;
      renderTray();
      return;
    }
    if (data.command === 'cut') return disconnect([selected]);
    if(data.command==='remove') return removeSelection();
    if(data.command==='duplicate') return duplicateSelection();
    if(data.command==='fullscreen') return fullscreen();
    if(data.command==='image' && previousComplete) return downloadDiagram(diagramImage(board,plan,camera.scale));
    if (data.command === 'reset') return reset(select.value, select.value==='10' || mode.checked);
    if(data.command==='arrange'){
      const gates=Object.fromEntries(Object.entries(positionSnapshot()).filter(([key])=>key.startsWith('gate|')));
      fit=true;
      return commit(state(),gates);
    }
    if(data.command==='fit') {
      fit=true;
      void render();
      return;
    }
    if(['minus','plus','actual'].includes(data.command)) return stageZoom(data.command==='actual'?1:
      camera.scale*(data.command==='plus'?1.22:1/1.22));
    if (['undo','redo'].includes(data.command)) {
      editRequest++;
      history.move(data.command==='undo'?-1:1);
      clearSelection();
      notice('');
      saveWorkspace();
      viewport.focus({preventScroll:true});
      render();
    }
  },events);

  root.addEventListener('change', event => {
    gestures.clear();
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
    const movement=event.target.closest('[data-resize],[data-port-label],[data-crossing-key]');
    const step={ArrowLeft:[-12,0],ArrowRight:[12,0],ArrowUp:[0,-12],ArrowDown:[0,12]}[event.key];
    if(movement&&step) {
      const {resize:side,for:box,portLabel,crossingKey,room}=movement.dataset;
      event.preventDefault();
      if(crossingKey) {
        const region=plan.scopes.get(room);
        const saved=state().geometry.places[crossingKey]??boundaryPosition(region,{x:+movement.getAttribute('cx'),y:+movement.getAttribute('cy')});
        const delta=saved.side==='n'||saved.side==='s'?step[0]/region.width:step[1]/region.height;
        if(delta) commit(state(),{...positionSnapshot(),[crossingKey]:{...saved,t:Math.max(.025,Math.min(.975,saved.t+delta))}},[],plan);
        return;
      }
      const id=box??portLabel;
      const moved=sweepScene(state(),naturalPlan,plan,[id],...step,box?side:null);
      if(moved.scene!==plan) {
        commit(state(),positionSnapshot(),box?[box]:[],moved.scene);
        if(portLabel) selectedLabel=portLabel;
      }
      return;
    }
    if(event.key===' ' && event.target.closest('.sd-viewport')) {
      spaceDown=true;
      if(!event.target.closest('button')) event.preventDefault();
    }
    if(event.key==='Escape') {
      gestures.clear();
      const wasDragging=Boolean(drag?.active);
      const restore=spatial.includes(drag?.kind);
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
    const keyed=event.target.closest('[data-wire]');
    if(keyed && ['Enter',' '].includes(event.key)) {
      event.preventDefault();
      const route=wireHits.get(keyed.dataset.wire);
      if(route) emphasize(route);
      return;
    }
    if (event.target.matches('[role=button]') && ['Enter',' '].includes(event.key)) {
      event.preventDefault();
      event.target.click();
    }
    if (event.target === board && event.key === 'Enter') { showRules = true; renderMenu(); menu.querySelector('button')?.focus(); }
    if(['Delete','Backspace'].includes(event.key) && (selectedNodes.size||selectedWires.length||state().board.edges[selected])) {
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
    zoomAt(camera.scale*Math.exp(-event.deltaY*.0021),event.clientX,event.clientY);
  },{passive:false,signal:controller.signal});
  const resize = new ResizeObserver(() => { if (!drag?.active) render(); });
  let saved;
  try {
    const text=readSaved(storageKey);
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
    const {places,geometryRepair,legacyPlaces,...model}=saved;
    select.value=model.board.task;
    mode.checked=saved.board.classical;
    resetCamera();
    notice('');
    await openEntry(model,places,geometryRepair,legacyPlaces);
    if(!state()) await reset('intro',false);
  } else await reset('intro',false);
  resize.observe(viewport);
  root.dataset.ready = 'true';
  return { destroy() { clearRefusal(); gestures.clear(); clearDrag(); controller.abort(); resize.disconnect(); root.style.removeProperty("'min-height'"); root.replaceChildren(); } };
}
