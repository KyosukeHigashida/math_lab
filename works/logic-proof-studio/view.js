import { parse, tasks } from './model.js';
import { addBlock, assumptionType, blockType, concrete, connect, copyAssembly, destination, expressionPiece, goalPort, inPort,
  moveAssembly, newBench, placeExpression, proofAt, requireConnection, rootScope, rules, substitute, variable,
  transaction, unplug } from './media/connection.js';
import { boardPiece, formula, input, output, shelfPiece } from './media/pieces.js';

const free = 'free';
const control = (name, label) => `<button type="button" data-action="${name}" data-control="quiet">${label}</button>`;
const interactive = '[data-shelf],[data-ref],[data-port],[data-move],[data-slot],[data-loose],[data-formula-source],[data-formula-target],[data-unpin],[data-copy]';
const from = (bench, id) => Object.keys(bench.edges).find(port => bench.edges[port] === id);
const at = (element, source = false) => {
  const node = element?.closest(interactive);
  if (!node) return null;
  const data = node.dataset;
  const scope = node.closest('[data-room]')?.dataset.room ?? rootScope;
  if (data.shelf) return { kind: 'shelf', rule: data.shelf, side: data.side, index: Number(data.index), node };
  if (data.ref) return { kind: 'ref', id: data.ref, scope, node };
  if (data.copy) return { kind: 'copy', id: data.copy, scope, node };
  if (data.move) return { kind: 'move', id: data.move, scope, node };
  if (data.port) return { kind: data.side, id: data.port, scope, node };
  if (data.slot) return { kind: 'slot', id: data.slot, scope, node };
  if (data.unpin !== undefined) return { kind: 'unpin', node };
  if (data.formulaSource) return { kind: 'formula', id: data.formulaSource, node };
  if (data.formulaTarget) return { kind: 'formulaTarget', id: data.formulaTarget, node };
  if (!source && data.loose !== undefined) return { kind: 'room', scope, node };
  return null;
};

export async function mount(root, { math = window.SiteMath } = {}) {
  await math.ready;
  const controller = new AbortController();
  const opts = { signal: controller.signal };
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let current = 'intro';
  let history = [{ ...transaction(newBench(), () => {}), places: {} }];
  let cursor = 0;
  let revision = 0;
  let drag = null;
  let picked = null;
  let suppressClick = 0;
  let message = '';
  let palette = 'rules';
  let zoom = false;
  const folded = new Set();
  let frame = 0;
  const state = () => history[cursor];

  root.innerHTML = `
    <div class="ps-toolbar" data-control-strip>
      <select aria-label="課題">
        <option value="intro">はじめての連言</option>
        <option value="implication">含意の接続</option>
        <option value="compound">複合式の接続</option>
        ${tasks.map((_, i) => `<option value="${i}">課題 ${i + 1}</option>`).join('')}
        <option value="free">自由制作</option>
      </select>
      <label class="ps-classical"><input type="checkbox" data-classical> 古典</label>
      ${control('undo', '戻す')}${control('redo', 'やり直す')}${control('reset', 'リセット')}${control('zoom', '拡大')}
    </div>
    <div class="ps-goal" data-room="${rootScope}"></div>
    <div class="ps-bench" data-room="${rootScope}" data-loose tabindex="0" aria-label="作業盤">
      <div class="ps-workpieces"></div>
      <div class="ps-landing" data-loose tabindex="0" aria-label="作業盤の余白"></div>
    </div>
    <div class="ps-kit">
      <div class="ps-kit-heading"><span>部品棚</span><div data-control-strip>
        ${control('rules', '証明部品')}${control('formulas', '式部品')}
      </div></div>
      <div class="ps-shelf" tabindex="0" aria-label="部品棚"></div>
    </div>
    <div class="ps-readout"><p class="ps-notice" role="status"></p></div>
    <details class="ps-settings"><summary>自由制作の設定</summary><form>
      <label>仮定 <input name="context" placeholder="式を読点で区切る"></label>
      <label>目標 <input name="goal" placeholder="空欄で目標なし"></label>
      <button data-control="outline">作業盤を開く</button>
    </form></details>
    <div class="ps-ghost" hidden aria-hidden="true"></div>
    <div class="ps-preview" hidden aria-hidden="true"></div>`;

  const board = root.querySelector('.ps-bench');
  const pile = root.querySelector('.ps-workpieces');
  const shelf = root.querySelector('.ps-shelf');
  const goal = root.querySelector('.ps-goal');
  const ghost = root.querySelector('.ps-ghost');
  const preview = root.querySelector('.ps-preview');
  const notice = root.querySelector('.ps-notice');
  const mode = root.querySelector('[data-classical]');
  const select = root.querySelector('select');

  function scopeRefs(bench, bindings, scope) {
    const list = scope === rootScope ? bench.context : [{ id: scope, type: assumptionType(bench, scope) }];
    return list.map(({id, type}) => `<div class="ps-assumption" data-assumption="${id}">
      <span class="ps-woodlabel">仮定</span>${output(type, bindings, `data-ref="${id}"`, '仮定 ' + id)}
    </div>`).join('');
  }

  function renderPiece(bench, bindings, id, visited = new Set()) {
    if (visited.has(id) || !bench.blocks[id]) return '';
    visited.add(id);
    const block = bench.blocks[id];
    const shape = blockType(bench, block);
    const regular = [];
    const chambers = [];
    for (const [i, socket] of shape.inputs.entries()) {
      const port = inPort(id, i);
      const source = bench.edges[port];
      if (!socket.assumption) {
        if (source && bench.blocks[source].scope === block.scope) regular.push(renderPiece(bench, bindings, source, visited));
        continue;
      }
      chambers.push(`<section class="ps-room" data-work-surface="局所仮定の有効範囲" data-room="${port}" data-folded="${folded.has(port)}" data-loose aria-label="仮定の箱 ${i + 1}">
        <div class="ps-room-head"><span>${block.rule === 'orE' ? (i === 1 ? '左の枝' : '右の枝') : '仮定の箱'}</span>${scopeRefs(bench, bindings, port)}
          <button class="ps-fold" type="button" data-fold="${port}" aria-label="箱を開閉" aria-expanded="${!folded.has(port)}">${folded.has(port) ? '+' : '−'}</button></div>
        <div class="ps-room-pieces">${scopeParts(bench, bindings, port, visited)}</div>
        ${source ? bench.blocks[source].scope === port ? renderPiece(bench, bindings, source, visited)
          : `<div class="ps-crossing">${formula(blockType(bench, bench.blocks[source]).output, bindings)}</div>` : ''}
        <div class="ps-room-socket">${input(socket.type, bindings, `data-port="${port}" data-side="in"`, '箱の結論', Boolean(source))}</div>
      </section>`);
    }
    const complete = Boolean(proofAt(bench, id, bindings));
    return `<div class="ps-assembly" data-assembly="${id}">
      ${regular.length ? `<div class="ps-feeders">${regular.join('')}</div>` : ''}
      ${boardPiece({
        block, shape, bindings, filled: i => Boolean(bench.edges[inPort(id, i)]),
        ports: {
          out: `data-port="${id}" data-side="out" data-attached="${Boolean(from(bench, id))}"`,
          in: index => `data-port="${inPort(id, index)}" data-side="in"`,
          handle: `data-move="${id}"`
        },
        footer: chambers.length ? `<div class="ps-chambers">${chambers.join('')}</div>` : '',
        verified: complete
      })}
    </div>`;
  }

  function scopeParts(bench, bindings, scope, visited) {
    const { places } = state();
    return Object.values(bench.blocks).filter(block => {
      if (block.scope !== scope) return false;
      const next = from(bench, block.id);
      // A source connected across a room boundary stays in its own room.
      if (!next) return true;
      return destination(bench, next)?.scope !== scope;
    }).sort((a, b) => (places[a.id]?.rank ?? 0) - (places[b.id]?.rank ?? 0))
      .map(block => {
        const position = places[block.id];
        const piece = renderPiece(bench, bindings, block.id, visited);
        return position && piece
          ? `<div class="ps-placement" style="--ps-left:${position.left}%;--ps-top:${position.top}px">${piece}</div>` : piece;
      }).join('');
  }

  async function render() {
    const here = ++revision;
    const { bench, bindings } = state();
    const active = at(document.activeElement, true);
    const offsets = [board.scrollLeft, board.scrollTop, shelf.scrollLeft, shelf.scrollTop];
    const scrollRooms = new Map([...root.querySelectorAll('.ps-room')].map(node =>
      [node.dataset.room, [node.scrollLeft, node.scrollTop]]));
    const goalSource = bench.edges[goalPort];
    const solved = Boolean(goalSource && proofAt(bench, goalSource, bindings));
    board.dataset.solved = solved;
    board.dataset.zoom = zoom;
    root.dataset.palette = palette;
    root.dataset.proofCount = Object.values(bench.blocks).filter(block =>
      !from(bench, block.id) && proofAt(bench, block.id, bindings)).length;
    goal.innerHTML = `<div class="ps-givens">${scopeRefs(bench, bindings, rootScope)}</div>
      <div class="ps-target">${bench.goal ? `<span>目標</span>${input(bench.goal, bindings, goalSource ? 'disabled' : 'data-port="goal" data-side="in"', '目標', !!goalSource)}`
         : '<span>自由制作</span>'}</div>`;
    const visited = new Set();
    pile.innerHTML = `${goalSource ? `<div class="ps-goal-assembly"><div class="ps-goal-unit">
      ${renderPiece(bench, bindings, goalSource, visited)}
      ${input(bench.goal, bindings, 'data-port="goal" data-side="in"', '目標', true)}
    </div></div>` : ''}
      ${scopeParts(bench, bindings, rootScope, visited)}`;
    if (shelf.dataset.palette !== palette || shelf.dataset.classical !== String(bench.classical) || palette === 'formulas') {
      shelf.dataset.palette = palette;
      shelf.dataset.classical = bench.classical;
      shelf.innerHTML = palette === 'rules' ? Object.keys(rules).filter(rule => rule !== 'dne' || bench.classical).map(shelfPiece).join('')
        : formulaShelf(bench, bindings);
    }
    const text = message || (solved ? '目標の証明が完成しました。' : '部品をつないでみる');
    if (notice.textContent !== text) notice.textContent = text;
    root.querySelector('[data-action=zoom]').setAttribute('aria-pressed', String(zoom));
    root.querySelector('[data-action=undo]').disabled = cursor === 0;
    root.querySelector('[data-action=redo]').disabled = cursor === history.length - 1;
    root.querySelector('[data-action=rules]').setAttribute('aria-pressed', String(palette === 'rules'));
    root.querySelector('[data-action=formulas]').setAttribute('aria-pressed', String(palette === 'formulas'));
    select.value = current;
    mode.checked = bench.classical;
    await math.render(root);
    if (here !== revision || controller.signal.aborted) return;
    board.scrollTo(offsets[0], offsets[1]);
    shelf.scrollTo(offsets[2], offsets[3]);
    for (const node of root.querySelectorAll('.ps-room')) node.scrollTo(...(scrollRooms.get(node.dataset.room) ?? [0, 0]));
    if (active && !document.activeElement?.closest('[data-example]')) {
      const matching = [...root.querySelectorAll(interactive)].find(node => same(at(node, true), active));
      matching?.focus({ preventScroll: true });
    }
    root.dataset.revision = here;
  }

  function same(a, b) {
    return a && b && a.kind === b.kind && a.id === b.id && a.rule === b.rule &&
      a.side === b.side && a.index?.toString() === b.index?.toString();
  }

  function formulaShelf(bench, bindings) {
    const tile = (id, type) => `<button class="ps-formula-palette" type="button" data-formula-source="${id}">${formula(type, bindings)}</button>`;
    const frame = ['and','or','arrow','not'].map(name => 'frame:' + name);
    const stock = ['A','B','C','P','Q','R','⊥','⊤'].map(name => 'atom:' + name).concat(frame);
    const dock = (id, text) => `<button class="ps-formula-target" type="button" data-formula-target="${id}">${text}</button>`;
    function mould(term, id, path = '') {
      if (term.meta) return dock(id + ':' + path, '空枠');
      if (!term.left) return formula(term);
      return `<span class="ps-mould">${mould(term.left, id, path + 'l')}${formula({ op: term.op })}${mould(term.right, id, path + 'r')}</span>`;
    }
    return `<div class="ps-formula-zones">${dock('tray', '型枠を置く')}
      ${bench.task === free ? dock('context','仮定にする') + dock('goal','目標にする') : ''}
      <button class="ps-formula-target" type="button" data-unpin>式指定を外す</button></div>
      <div class="ps-formula-stock">${stock.map(id => tile(id, expressionPiece(bench,id))).join('')}</div>
      <div class="ps-formula-scraps">${bench.scraps.map(part =>
        concrete(part.type) ? tile('scrap:' + part.id, part.type) : mould(part.type, part.id)).join('')}</div>`;
  }

  function simulate(source, target, point) {
    const { bench, places } = state();
    const positions = { ...places };
    const next = transaction(bench, draft => {
      let a = source;
      let b = target;
      // Pulling a filled socket lifts its existing producer, including the complete subassembly.
      if (a.kind === 'in' && draft.edges[a.id]) a = { kind: 'out', id: draft.edges[a.id], node: a.node };
      if ((a.kind === 'shelf' && a.side === 'in' || a.kind === 'in') &&
        (['out', 'ref', 'copy'].includes(b.kind) || b.kind === 'shelf' && b.side !== 'in')) [a, b] = [b, a];
      if (b.kind === 'shelf') {
        requireConnection((['out', 'ref', 'copy'].includes(a.kind)) && b.side === 'in',
          'direction', '差込端子と受け口を合わせます。');
        const rule = addBlock(draft, b.rule, a.kind === 'out' ? draft.blocks[a.id].scope : a.scope);
        b = { kind: 'in', id: inPort(rule, b.index) };
      }
      const targetScope = b.kind === 'in' ? destination(draft, b.id)?.scope : b.scope;
      if (a.kind === 'formula') {
        requireConnection(b.kind === 'formulaTarget' || b.kind === 'slot', 'formula', '式は型枠か式指定に置きます。');
        placeExpression(draft, a.id, b.kind === 'slot' ? 'pin:' + b.id : b.id);
        return {};
      }
      if (a.kind === 'copy') {
        requireConnection(b.kind === 'in' || b.kind === 'room', 'direction', '複製を空いた受け口か作業盤へ置きます。');
        a = { kind: 'out', id: copyAssembly(draft, a.id, targetScope) };
      }
      if (a.kind === 'slot' && b.kind === 'unpin') {
        delete draft.pins[a.id];
        return {};
      }
      if (a.kind === 'move') {
        requireConnection(b.kind === 'room', 'direction', '持ち手は作業盤の余白へ動かせます。');
        moveAssembly(draft, a.id, targetScope);
        if (point) positions[a.id] = placement(b.node, point);
        return { id: a.id };
      }
      if (a.kind === 'shelf') {
        requireConnection(a.side !== 'in' && (b.kind === 'room' || b.kind === 'in'),
          'direction', '凸の端子を空いた受け口へ重ねます。');
        const id = addBlock(draft, a.rule, targetScope);
        a = { kind: 'out', id, fresh: true };
      }
      if (a.kind === 'ref') {
        requireConnection(b.kind === 'room' || b.kind === 'in', 'direction', '仮定は受け口へ差し込みます。');
        a = { kind: 'out', id: addBlock(draft, 'assumption', targetScope, a.id), fresh: true };
      }
      requireConnection(a.kind === 'out' && (b.kind === 'in' || b.kind === 'room'),
        'direction', '凸の端子を空いた受け口へ重ねます。');
      const attached = from(draft, a.id);
      if (b.kind === 'in') {
        requireConnection(!draft.edges[b.id], 'occupied', '接続済みの端子は先に引き抜きます。');
        if (attached) unplug(draft, attached);
        connect(draft, a.id, b.id);
      } else {
        if (attached) unplug(draft, attached);
        moveAssembly(draft, a.id, targetScope);
        if (point) positions[a.id] = placement(b.node, point);
      }
      return { id: a.id, input: b.kind === 'in' ? b.id : null };
    });
    return { ...next, places: positions };
  }


  function placement(node, point) {
    const surface = node.closest('[data-room]');
    const rect = surface.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (point.clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (point.clientY - rect.top) / rect.height));
    return {
      rank: Math.round((y * rect.height + surface.scrollTop) * 10 + x * rect.width),
      left: Math.round(x * 35),
      top: Math.round(y * 64)
    };
  }

  function commit(result) {
    const earlier = state().bindings;
    history.splice(cursor + 1, history.length, result);
    cursor++;
    message = '';
    void render().then(() => {
      if (reduced.matches) return;
      const part = root.querySelector(`[data-piece="${result.value.id}"]`);
      part?.animate([{ transform: 'translateY(-6px)' }, { transform: 'translateY(0)' }],
        { duration: 200, easing: 'ease-out' });
      for (const node of root.querySelectorAll('[data-received]')) {
        const term = variable(node.dataset.received);
        if (JSON.stringify(substitute(term, earlier)) === JSON.stringify(substitute(term, result.bindings))) continue;
        node.animate([{ outlineColor: '#d38d42' }, { outlineColor: 'transparent' }], { duration: 650, delay: 110 });
      }
    });
  }

  function removeHighlights() {
    for (const node of root.querySelectorAll('[data-fit],[data-hover],[data-picked]')) {
      delete node.dataset.fit;
      delete node.dataset.hover;
      delete node.dataset.picked;
    }
    preview.hidden = true;
    delete preview.dataset.inspection;
    preview.setAttribute('aria-hidden', 'true');
    preview.removeAttribute('tabindex');
  }

  function candidateTargets(source) {
    for (const node of root.querySelectorAll(interactive)) {
      const target = at(node);
      if (!target || same(source, target) || ['move','ref'].includes(target.kind)
        || (target.kind === 'room' && !node.matches('.ps-landing'))) continue;
      try {
        simulate(source, target);
        node.dataset.fit = 'yes';
      } catch { /* Empty sockets and their shapes remain visible. */ }
    }
  }

  function hover(event) {
    drag.point = { clientX: event.clientX, clientY: event.clientY };
    const point = document.elementFromPoint(event.clientX, event.clientY);
    const target = point?.closest('[data-example]') === root ? at(point) : null;
    ghost.style.transform = `translate(${Math.min(event.clientX + 13, innerWidth - ghost.offsetWidth - 6)}px,${Math.min(event.clientY + 15, innerHeight - ghost.offsetHeight - 6)}px)`;
    if (drag.hover?.node === target?.node) return;
    if (drag.hover) delete drag.hover.node.dataset.hover;
    drag.hover = target;
    preview.hidden = true;
    if (!target || same(drag.source, target)) return;
    try {
      const result = simulate(drag.source, target, event);
      target.node.dataset.hover = 'yes';
      if (!result.value?.input) return;
      const { id, input: port } = result.value;
      const block = result.bench.blocks[port.split(':')[0]] ?? result.bench.blocks[id];
      const shape = blockType(result.bench, block);
      preview.innerHTML = `<span>接続後</span>${boardPiece({
        block, shape, bindings: result.bindings, filled: i => Boolean(result.bench.edges[inPort(block.id,i)]),
        ports: { out: '', in: () => '', handle: '' }, slots: false
      })}`;
      for (const node of preview.querySelectorAll('[data-piece],button')) {
        delete node.dataset.piece;
        if (node.matches('button')) node.tabIndex = -1;
      }
      preview.hidden = false;
      void math.render(preview);
    } catch (error) {
      target.node.dataset.hover = error.reason ?? 'shape';
    }
  }

  function finish(source, target, event) {
    removeHighlights();
    if (!target || same(source, target)) return;
    try {
      commit(simulate(source, target, event));
    } catch (error) {
      message = error.message;
      notice.textContent = message;
      target.node.dataset.hover = error.reason ?? 'shape';
      target.node.animate?.([{ translate: '2px' }, { translate: '0' }], { duration: reduced.matches ? 0 : 140 });
    }
  }

  function panWhileDragging() {
    if (!drag?.active) return;
    const point = drag.point;
    if (point) {
      const element = document.elementFromPoint(point.clientX, point.clientY);
      const viewport = element?.closest('.ps-room, .ps-bench, .ps-shelf');
      function delta(position, low, high) {
        const edge = 22;
        if (position - low < edge) return -Math.min(11, (edge - position + low) / 2);
        if (high - position < edge) return Math.min(11, (edge - high + position) / 2);
        return 0;
      }
      if (viewport) {
        const rect = viewport.getBoundingClientRect();
        viewport.scrollBy(delta(point.clientX, rect.left, rect.right), delta(point.clientY, rect.top, rect.bottom));
      }
      window.scrollBy(0, delta(point.clientY, 0, innerHeight));
      hover(point);
    }
    frame = requestAnimationFrame(panWhileDragging);
  }

  root.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    suppressClick = 0;
    const source = at(event.target, true);
    if (!source || ['unpin','formulaTarget'].includes(source.kind)) return;
    drag = { source, pointer: event.pointerId, x: event.clientX, y: event.clientY, active: false };
  }, opts);

  root.addEventListener('pointermove', event => {
    if (!drag || event.pointerId !== drag.pointer) return;
    if (!drag.active) {
      if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 7) return;
      root.setPointerCapture(event.pointerId);
      drag.active = true;
      picked = null;
      removeHighlights();
      drag.source.node.dataset.picked = '';
      const node = drag.source.node;
      const assembly = ['move','copy','out'].includes(drag.source.kind) && node.closest('[data-assembly]');
      const original = assembly || node.closest('[data-piece],.ps-assumption,.ps-formula-palette') || node;
      const silhouette = original.cloneNode(true);
      for (const node of [silhouette, ...silhouette.querySelectorAll(interactive)]) {
        for (const attribute of ['data-shelf', 'data-ref', 'data-port', 'data-move', 'data-slot', 'data-loose',
          'data-formula-source', 'data-formula-target', 'data-unpin', 'data-picked','data-copy']) node.removeAttribute(attribute);
        node.tabIndex = -1;
      }
      ghost.replaceChildren(silhouette);
      ghost.hidden = false;
      candidateTargets(drag.source);
      frame = requestAnimationFrame(panWhileDragging);
    }
    hover(event);
  }, opts);

  function endPointer(event, cancelled) {
    if (!drag || event.pointerId !== drag.pointer) return;
    const { source, active, hover } = drag;
    drag = null;
    cancelAnimationFrame(frame);
    ghost.hidden = true;
    ghost.replaceChildren();
    if (!active) return;
    suppressClick = performance.now() + 350;
    if (cancelled) removeHighlights();
    else finish(source, hover, event);
  }
  root.addEventListener('pointerup', event => endPointer(event, false), opts);
  root.addEventListener('pointercancel', event => endPointer(event, true), opts);
  root.addEventListener('lostpointercapture', event => {
    // Touch begins with implicit capture on the original chip, before the bench takes over.
    if (event.target === root) endPointer(event, true);
  }, opts);
  window.addEventListener('blur', () => {
    if (drag) endPointer({ pointerId: drag.pointer }, true);
  }, opts);

  function reset(custom, classical = mode.checked) {
    message = '';
    picked = null;
    const startingBench = history[0]?.bench;
    folded.clear();
    const bench = custom ?? (current === free && startingBench?.task === free
      ? { ...structuredClone(startingBench), classical } : newBench(current, classical));
    history = [{ ...transaction(bench, () => {}), places: {} }];
    cursor = 0;
    removeHighlights();
    board.scrollTo(0, 0);
    void render();
  }

  function activate(target) {
    if (picked) {
      const source = picked;
      picked = null;
      finish(source, target);
    } else if (!['room','formulaTarget','unpin'].includes(target.kind)) {
      picked = target;
      removeHighlights();
      target.node.dataset.picked = '';
      candidateTargets(target);
      const long = target.node.querySelector('[data-long-tex]');
      if (long) {
        const expression = document.createElement('span');
        expression.dataset.tex = long.dataset.longTex;
        preview.replaceChildren(expression);
        preview.dataset.inspection = '';
        preview.tabIndex = 0;
        preview.setAttribute('aria-hidden', 'false');
        preview.hidden = false;
        void math.render(preview);
      }
    }
  }

  root.addEventListener('click', event => {
    if (event.detail && performance.now() < suppressClick) return;
    const fold = event.target.closest('[data-fold]')?.dataset.fold;
    if (fold) {
      if (folded.has(fold)) folded.delete(fold);
      else folded.add(fold);
      void render();
      return;
    }
    const action = event.target.closest('[data-action]')?.dataset.action;
    if (action) {
      picked = null;
      removeHighlights();
      message = '';
      if (action === 'reset') return reset();
      if (action === 'zoom') zoom = !zoom;
      if (action === 'undo') cursor--;
      if (action === 'redo') cursor++;
      if (action === 'formulas' || action === 'rules') palette = action;
      void render();
      return;
    }
    const target = at(event.target);
    if (target) activate(target);
  }, opts);
  root.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      picked = null;
      if (drag) endPointer({ pointerId: drag.pointer }, true);
      removeHighlights();
    }
    if (['Enter', ' '].includes(event.key) && !event.target.closest('button')) {
      const target = at(event.target);
      if (!target || event.target.closest('input, select')) return;
      event.preventDefault();
      activate(target);
    }
  }, opts);
  root.addEventListener('change', event => {
    if (event.target === select) {
      current = select.value;
      reset(newBench(current, mode.checked));
    } else if (event.target === mode) {
      if (!mode.checked && Object.values(state().bench.blocks).some(block => block.rule === 'dne')) {
        mode.checked = true;
        notice.textContent = '古典の部品を使った作業盤です。リセット後に体系を切り替えられます。';
        return;
      }
      const result = transaction(state().bench, bench => { bench.classical = mode.checked; return {}; });
      commit({ ...result, places: state().places });
    }
  }, opts);
  root.addEventListener('submit', event => {
    event.preventDefault();
    const form = new FormData(event.target);
    try {
      const bench = newBench(free, mode.checked);
      bench.context = form.get('context').split(/[,、]/).filter(text => text.trim())
        .map((text, i) => ({ id: 'given' + i, type: parse(text) }));
      bench.goal = form.get('goal').trim() ? parse(form.get('goal')) : null;
      current = free;
      reset(bench);
    } catch (error) { notice.textContent = error.message; }
  }, opts);

  await render();
  root.dataset.ready = 'true';
  return { destroy() {
    controller.abort();
    cancelAnimationFrame(frame);
    drag = null;
    root.replaceChildren();
  } };
}
