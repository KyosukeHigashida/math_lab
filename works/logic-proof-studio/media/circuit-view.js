import { format, parse, tasks } from '../model.js';
import { concrete, detachPin, expressionPiece, placeExpression, signature, specifiedSlots, substitute } from './connection.js';
import { escape, formula, names } from './pieces.js';
import { addNode, boundary, circuit, derivation, editCircuit, goal, ground, input, output, removeNode, ruleChoices, wire } from './circuit.js';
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
  let scope = ground;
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
  <div class="sd-navigation" aria-label="箱の階層"></div>
  <div class="sd-viewport" tabindex="0" aria-label="証明回路">
    <div class="sd-board" tabindex="0" aria-label="作業面。空白を選ぶと規則を追加できます。"></div>
    <div class="sd-camera" data-control-strip>${glyphButton('縮小','−','minus')}${glyphButton('拡大','＋','plus')}${glyphButton('全体表示','□','fit')}</div>
  </div>
  <div class="sd-tools">
    <div class="sd-menu" data-control-strip aria-label="回路の操作"></div>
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
    history = [{ ...first, places: first.value ? { [first.value]: { x: .5, y: 235 } } : {} }];
    cursor = 0;
    scope = ground;
    previousComplete = false;
    formulaOpen = false;
    clearSelection();
    notice('');
    render();
  }

  function clearSelection() {
    selected = '';
    selectedNode = '';
    expression = '';
    blankLocation = undefined;
    showRules = false;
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

  function navigate(id) {
    if (!state().board.scopes[id]) return;
    scope = id;
    clearSelection();
    notice('');
    viewport.scrollTo(0, 0);
    render();
  }

  function label(port, bindings) {
    const type = substitute(port.type, bindings);
    return concrete(type) ? format(type) : '未確定';
  }

  function layout() {
    const { available, board: model, places } = state();
    const width = Math.max(310, Math.round(viewport.clientWidth / Math.min(scale, 1)));
    const enclosing = new Set();
    for (let room = model.scopes[scope]; room?.owner; room = model.scopes[room.parent]) enclosing.add(room.owner);
    const references = [...available.values()].filter(port => port.scope === scope && port.direction === 'out' &&
      (!port.node || port.origin) && !enclosing.has(port.node));
    const boundaryRows = Math.max(1, Math.ceil(references.length / (width < 470 ? 3 : 5)));
    const belowHeader = boundaryRows * 75;
    const local = Object.values(model.blocks).filter(node => node.scope === scope);
    const height = Math.ceil(Math.max(viewport.clientHeight, belowHeader + 300,
      ...local.map(node => (places[node.id]?.y ?? 225) + 180)));
    const coordinates = new Map();
    const columns = width < 470 ? 3 : 5;
    references.forEach((port, i) => {
      const count = Math.min(columns, references.length - Math.floor(i/columns)*columns);
      coordinates.set(port.id, { x: width * ((i%columns)+1) / (count+1), y: 73 + Math.floor(i/columns)*75 });
    });
    const nodes = local.map(node => {
      const place = places[node.id] ?? { x: .5, y: belowHeader+130 };
      const x = Math.max(66, Math.min(width - 66, width * place.x));
      const y = Math.max(belowHeader + 89, place.y);
      const shape = signature(node.id, node.rule);
      const external = shape.inputs.flatMap((port,i) => port.assumption ? [] : [input(node.id,i)]);
      external.forEach((id,i) => coordinates.set(id, { x: x+(i-(external.length-1)/2)*61, y:y-34 }));
      coordinates.set(output(node.id), { x, y:y+34 });
      return { ...node, x, y, shape };
    });
    const target = scope === ground ? goal : scope;
    if (available.has(target)) coordinates.set(target, { x: width/2, y: height-66 });
    return { width, height, coordinates, references, nodes, target, belowHeader };
  }

  let plan;
  function render() {
    const active = document.activeElement?.dataset.terminal;
    const { board: model, available, bindings } = state();
    if (!model.scopes[scope]) scope = ground;
    plan = layout();
    const { width, height, coordinates, references, target, nodes } = plan;
    const complete = Boolean(derivation(state(), goal));
    const localComplete = Boolean(derivation(state(), target));
    const relevant = new Set();
    function track(id) {
      const port = available.get(id);
      if (!port?.node) return;
      signature(port.node, model.blocks[port.node].rule).inputs.forEach((_, i) => {
        const to = input(port.node, i);
        const from = model.edges[to];
        if (from && !relevant.has(to)) { relevant.add(to); track(from); }
      });
    }
    if (complete) { relevant.add(goal); track(model.edges[goal]); }
    const wires = new Map();
    for (const [to, from] of Object.entries(model.edges)) {
      if (coordinates.has(to) && coordinates.has(from)) {
        if (!wires.has(from)) wires.set(from, []);
        wires.get(from).push(to);
      }
    }
    const inks = [];
    const ports = [];
    const assemblies = [];
    const mark = id => id.replace(/^h\/given/, 'g').replace(/^h\//, '').replace(/^n/, '').replace('>', '');
    for (const [id, position] of coordinates) {
      const port = available.get(id);
      const from = port.origin ?? id;
      const supplied = port.direction === 'out' ? Boolean(derivation(state(), id)) : Boolean(model.edges[id]);
      const verified = port.direction === 'out' ? supplied : Boolean(derivation(state(), id));
      const reference = references.includes(port);
      const isGoal = id === target;
      const type = label(port, bindings);
      const earlier = newConnection && history[cursor-1];
      const prior = earlier && earlier.available.get(id);
      const resolved = prior && label(prior,earlier.bindings) !== type;
      const placement = `left:${position.x}px;top:${position.y}px`;
      const title = port.direction === 'in' ? '入力' : '出力';
      const binder = reference ? `<small class="sd-origin">${escape(mark(from))}</small>` : '';
      ports.push(`<button type="button" class="sd-terminal" data-terminal="${escape(id)}" data-direction="${port.direction}"
        data-resolved="${Boolean(resolved)}" data-supplied="${supplied}" data-proven="${verified}" data-reference="${reference}" data-goal="${isGoal}"
        style="${placement}" aria-label="${title} ${escape(type)}${reference ? ' 仮定・境界 '+escape(mark(from)) : ''}">
        <i></i><span class="sd-type">${formula(port.type, bindings)}${binder}${isGoal && localComplete ? '<strong>✓</strong>' : ''}</span></button>`);
      if (reference) {
        const use = wires.get(id)?.length;
        const captured = [...wires.keys()].includes(id);
        const ending = use ? 0 : 20;
        inks.push(`<path class="sd-source" data-imported="${Boolean(port.origin && captured)}"
          d="M${position.x} ${position.y-16}v${16+ending}"/>`);
        if (!use) inks.push(`<path class="sd-stop" d="M${position.x-4} ${position.y+20}h8"/>`);
      }
    }
    for (const [from, ends] of wires) {
      const start = coordinates.get(from);
      const branch = ends.length > 1 ? { x:start.x, y:start.y+17 } : start;
      if (ends.length > 1) inks.push(`<path class="sd-wire" d="M${start.x} ${start.y}v17"/><circle class="sd-branch" cx="${branch.x}" cy="${branch.y}" r="3.5"/>`);
      for (const end of ends) {
        const verified = Boolean(derivation(state(), from));
        const flash = newConnection === end;
        const path = line(branch, coordinates.get(end));
        inks.push(`<path class="sd-wire" data-edge="${escape(end)}" data-verified="${verified}"
          data-route="${relevant.has(end)}" data-new="${flash}" d="${path}"/>`);
      }
    }
    for (const node of nodes) {
      const rooms = node.shape.inputs.flatMap((socket,i)=>socket.assumption ? [input(node.id,i)] : []);
      const scoped = rooms.length > 0;
      const symbol = names[node.rule][0];
      const box = `<button type="button" class="sd-node" data-node="${node.id}" data-rule="${node.rule}"
        data-scoped="${scoped}" aria-label="${names[node.rule][1]}"
        style="left:${node.x}px;top:${node.y}px">${mathLabel(symbol)}</button>`;
      assemblies.push(box);
      const imports = new Set();
      for (const from of Object.values(model.edges)) {
        const port = available.get(from);
        if (!port?.origin) continue;
        for (let room = model.scopes[port.scope]; room?.owner; room = model.scopes[room.parent]) {
          if (room.owner !== node.id) continue;
          const start = coordinates.has(port.origin) ? port.origin : boundary(port.origin,scope);
          if (coordinates.has(start)) imports.add(start);
          break;
        }
      }
      for (const [i,from] of [...imports].entries()) {
        const edge = { x:node.x-52, y:node.y-17+i*12 };
        inks.push(`<path class="sd-import" d="${line(coordinates.get(from),edge)}"/>
          <circle class="sd-boundary-mark" cx="${edge.x}" cy="${edge.y}" r="2.6"/>`);
      }
      rooms.forEach((id,i) => {
        const dx = rooms.length === 2 ? (i === 0 ? -27 : 27) : 0;
        const done = Boolean(derivation(state(), id));
        const binder = model.scopes[id].type;
        const branches = Object.values(model.edges).filter(from=>available.get(from)?.scope === id).length;
        assemblies.push(`<button type="button" class="sd-room" data-enter="${id}" data-done="${done}" aria-label="箱 ${i+1} ${done?'完成':'未完成'}"
          style="left:${node.x+dx}px;top:${node.y-1}px">${formula(binder,bindings)}
          <small><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M8 1v14${branches>1?'M3 4v3l5 3M13 4v3l-5 3':''}" stroke="currentColor" fill="none" ${done?'':'stroke-dasharray="2 2"'}/>
          </svg>${done?'✓':'↳'}</small></button>`);
      });
      for (const i of node.shape.inputs.keys()) {
        const p = coordinates.get(input(node.id,i));
        if (p) inks.push(`<path class="sd-stem" d="M${p.x} ${p.y} L${p.x} ${node.y-15} L${node.x} ${node.y-10}"/>`);
      }
      inks.push(`<path class="sd-stem" d="M${node.x} ${node.y+14}V${node.y+34}"/>`);
    }
    board.style.width = width+'px';
    board.style.height = height+'px';
    board.style.zoom = scale;
    board.dataset.solved = String(complete);
    board.dataset.scope = scope;
    board.innerHTML = `<svg class="sd-ink" width="${width}" height="${height}" aria-hidden="true">${inks.join('')}</svg>${assemblies.join('')}${ports.join('')}`;
    const crumbs = [];
    for (let current = model.scopes[scope]; current; current = model.scopes[current.parent]) {
      const text = current.id === ground ? '回路' : mark(current.id);
      crumbs.unshift(`<button type="button" data-enter="${current.id}" aria-current="${scope === current.id}">${text}</button>`);
    }
    find('.sd-navigation').innerHTML = crumbs.join('<span aria-hidden="true">›</span>');
    renderMenu();
    renderTray();
    if (complete && !previousComplete) {
      notice('証明が完成しました。');
      board.querySelector('[data-goal=true]')?.animate?.([{opacity:.55},{opacity:1}],{duration:matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 420});
    }
    previousComplete = complete;
    const focus = initialFocus ?? active;
    initialFocus = null;
    if (focus) [...board.querySelectorAll(portSelector)].find(element => element.dataset.terminal === focus)?.focus({preventScroll:true});
    const ticket = ++revision;
    void math.render(root).then(() => { if (ticket === revision && !controller.signal.aborted) root.dataset.revision = String(ticket); });
    find('[data-command=undo]').disabled = cursor === 0;
    find('[data-command=redo]').disabled = cursor === history.length-1;
    newConnection = undefined;
  }

  function selectionMarks() {
    for (const element of board.querySelectorAll(portSelector)) element.dataset.selected = String(element.dataset.terminal === selected);
    for (const element of board.querySelectorAll('[data-node]')) element.dataset.selected = String(element.dataset.node === selectedNode);
  }

  function renderMenu() {
    const { available, board: model } = state();
    const active = available.get(selected);
    const choices = ruleChoices(state(), scope, selected);
    const options = selectedNode || !selected && !showRules ? '' : choices.map(({rule,index}) =>
      `<button type="button" data-add="${rule}" data-index="${index??''}" aria-label="${names[rule][1]}${index===1?'・右入力':''}"
        title="${names[rule][1]}">${mathLabel(names[rule][0])}${index===1?'<small>₂</small>':''}</button>`).join('');
    menu.innerHTML = options +
      (!selected && !selectedNode ? glyphButton('規則を追加','＋','rules') : '') +
      (active?.direction === 'in' && model.edges[selected] ? glyphButton('紐を外す','↥','cut') : '') +
      (selectedNode ? glyphButton('箱を削除','×','remove') : '') +
      glyphButton('式の組立','式','formula');
    selectionMarks();
    void math.render(menu);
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

  function placeRule(rule, index, location) {
    const active = state().available.get(selected);
    const anchor = plan.coordinates.get(selected);
    const places = { ...state().places };
    let x = location?.x ?? anchor?.x ?? plan.width/2;
    let y = location?.y ?? (anchor ? anchor.y + (active.direction === 'out' ? 112 : -112) : plan.belowHeader+120);
    const usable = (x,y) => !plan.nodes.some(node => Math.abs(node.x-x)<120 && Math.abs(node.y-y)<103);
    y = Math.max(plan.belowHeader+90, y);
    x = Math.max(66,Math.min(plan.width-66,x));
    if (!usable(x,y)) {
      const offsets = [-127,127];
      const side = offsets.find(offset => x+offset>=66 && x+offset<=plan.width-66 && usable(x+offset,y));
      if (side !== undefined) x += side;
      else while (!usable(x,y)) y += 112;
    }
    apply(draft => {
      const id = addNode(draft, rule, scope);
      places[id] = { x:x/plan.width, y };
      if (active) {
        const target = active.direction === 'in' ? output(id) : input(id,index);
        wire(draft, selected, target);
        newConnection = active.direction === 'in' ? selected : target;
      }
      return id;
    }, places);
  }

  function tryWire(a,b) {
    return editCircuit(state().board, draft => wire(draft,a,b));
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
      drag.element.style.translate = `${(x-drag.x)/scale}px ${(y-drag.y)/scale}px`;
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
      if (drag.kind === 'port') {
        drag.targets = targets(drag.id);
        for (const entry of drag.targets) if (!entry.error) entry.el.dataset.candidate = 'yes';
      }
    }
    dragPoint(event);
  },events);

  function end(event, cancelled) {
    if (drag?.pointer !== event.pointerId) return;
    const { active, kind, id, element, hit, x,y } = drag;
    clearDrag();
    if (!active) return;
    ignoreClick = true;
    if (kind === 'node') element.style.translate = '';
    if (cancelled) return;
    if (kind === 'port' && hit?.next) {
      newConnection = state().available.get(id).direction === 'in' ? id : hit.id;
      commit(hit.next);
    } else if (kind === 'port' && hit?.error) notice(hit.error.message);
    else if (kind === 'port' && state().board.edges[id] && document.elementFromPoint(event.clientX,event.clientY)?.closest('.sd-board')) {
      apply(draft=>{delete draft.edges[id];});
    } else if (kind === 'node') {
      const position = plan.nodes.find(node=>node.id===id);
      commit(state(), { ...state().places, [id]:{ x: Math.max(66, Math.min(plan.width-66, position.x+(event.clientX-x)/scale))/plan.width,
        y:Math.max(plan.belowHeader+89, position.y+(event.clientY-y)/scale) } });
    } else if (kind === 'formula' && hit) {
      apply(draft => placeExpression(draft,id,hit.dataset.formTarget,{copy:event.shiftKey}));
    }
  }
  root.addEventListener('pointerup', event=>end(event,false),events);
  root.addEventListener('pointercancel', event=>end(event,true),events);
  root.addEventListener('lostpointercapture', event=>{ if (event.target === root) end(event,true); },events);

  root.addEventListener('click', event => {
    if (ignoreClick && event.detail) { ignoreClick=false; return; }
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
    if (data.enter) return navigate(data.enter);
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
    if (data.command === 'formula') {
      formulaOpen = !formulaOpen;
      renderTray();
      return;
    }
    if (data.command === 'cut') return apply(draft=>{delete draft.edges[selected];});
    if (data.command === 'remove') return apply(draft=>removeNode(draft,selectedNode));
    if (data.command === 'reset') return reset(select.value, select.value==='10' || mode.checked);
    if (['fit','minus','plus'].includes(data.command)) {
      scale = data.command==='fit'?1:Math.max(.7,Math.min(1.65,scale+(data.command==='plus'?.2:-.2)));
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

  const resize = new ResizeObserver(() => { if (!drag?.active) render(); });
  reset('intro', false);
  resize.observe(viewport);
  await math.render(root);
  root.dataset.ready = 'true';
  return { destroy() { controller.abort(); resize.disconnect(); root.replaceChildren(); } };
}
