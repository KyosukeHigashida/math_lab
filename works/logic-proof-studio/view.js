import { parse, tasks } from './model.js';
import { addBlock, assumptionType, blockType, concrete, connect, copyAssembly, destination, detachPin, expressionPiece, goalPort, inPort,
  moveAssembly, newBench, placeExpression, proofAt, requireConnection, rootScope, rules, substitute, variable,
  transaction, unplug } from './media/connection.js';
import { boardPiece, formula, input, output, shelfPiece } from './media/pieces.js';

import { proximity, visibleBounds } from './media/proximity.js';

const free = 'free';
const control = (name, label) => `<button type="button" data-action="${name}" data-control="quiet">${label}</button>`;
const interactive = '[data-shelf],[data-ref],[data-port],[data-move],[data-slot],[data-loose],[data-formula-source],[data-formula-target],[data-pin-control],[data-copy]';
const from = (bench, id) => Object.keys(bench.edges).find(port => bench.edges[port] === id);
const at = (element, source = false) => {
  let node = element?.closest(interactive);
  if (source && (!node || node.hasAttribute('data-loose'))) {
    node = element?.closest('[data-piece]')?.querySelector('.ps-handle,.ps-peg');
  }
  if (source && node?.dataset.slot && !node.dataset.pinControl) node = node.parentElement.closest('[data-port],[data-ref]');
  if (!node) return null;
  const data = node.dataset;
  const scope = node.closest('[data-room]')?.dataset.room ?? rootScope;
  if (data.shelf) return { kind: 'shelf', rule: data.shelf, side: data.side, index: Number(data.index), node };
  if (data.ref) return { kind: 'ref', id: data.ref, scope, node };
  if (data.copy) return { kind: 'copy', id: data.copy, scope, node };
  if (data.move) return { kind: 'move', id: data.move, scope, node };
  if (data.port) return { kind: data.side, id: data.port, scope, node };
  if (data.pinControl) return { kind: 'pin', id: data.pinControl, scope, node };
  if (data.slot) return { kind: 'slot', id: data.slot, scope, node };
  if (!source && data.formulaTarget) return { kind: 'formulaTarget', id: data.formulaTarget, node };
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
    <div class="ps-givens" data-room="${rootScope}"></div>
    <div class="ps-kit">
      <div class="ps-shelf" tabindex="0" aria-label="推論規則"></div>
      <div class="ps-expressions" tabindex="0" aria-label="式部品"></div>
    </div>
    <div class="ps-bench" data-room="${rootScope}" data-loose tabindex="0" aria-label="作業盤">
      <div class="ps-workpieces"></div>
      <div class="ps-landing" data-loose tabindex="0" aria-label="作業盤の余白"></div>
    </div>
    <div class="ps-goal" data-room="${rootScope}"></div>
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
  const givens = root.querySelector('.ps-givens');
  const expressions = root.querySelector('.ps-expressions');
  const ghost = root.querySelector('.ps-ghost');
  const preview = root.querySelector('.ps-preview');
  const notice = root.querySelector('.ps-notice');
  const mode = root.querySelector('[data-classical]');
  const select = root.querySelector('select');

  function scopeRefs(bench, bindings, scope) {
    const list = scope === rootScope ? bench.context : [{ id: scope, type: assumptionType(bench, scope) }];
    return list.map(({id, type}) => `<div class="ps-assumption" data-assumption="${id}">
      ${output(type, bindings, `data-ref="${id}"`, '仮定', id === scope && scope !== rootScope ? id.split(':')[0] : '')}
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
        <div class="ps-room-head">${scopeRefs(bench, bindings, port)}
          <button class="ps-fold" type="button" data-fold="${port}" aria-label="箱を開閉" aria-expanded="${!folded.has(port)}">${folded.has(port) ? '+' : '−'}</button></div>
        <div class="ps-room-pieces">${scopeParts(bench, bindings, port, visited)}</div>
        ${source ? bench.blocks[source].scope === port ? renderPiece(bench, bindings, source, visited)
          : `<div class="ps-crossing">${formula(blockType(bench, bench.blocks[source]).output, bindings)}</div>` : ''}
        <div class="ps-room-socket">${input(socket.type, bindings, `data-port="${port}" data-side="in"`, '箱の結論', Boolean(source), id)}</div>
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
        if (scope === rootScope && piece) {
          const index = Number(block.id.slice(1)) - 1;
          const left = position?.left ?? (index % 3) * 30;
          const top = position?.top ?? Math.floor(index / 3) * 80;
          return `<div class="ps-root-placement" style="--ps-left:${left}%;--ps-top:${top}px">${piece}</div>`;
        }
        return position && piece
          ? `<div class="ps-placement" style="--ps-left:${position.left}%;--ps-top:${position.top}px">${piece}</div>` : piece;
      }).join('');
  }

  async function render() {
    const here = ++revision;
    const { bench, bindings } = state();
    const active = at(document.activeElement, true);
    const boardScroll = [pile.scrollLeft, pile.scrollTop];
    const rails = [...expressions.children].map(rail => rail.scrollLeft);
    const offsets = [board.scrollLeft, board.scrollTop, shelf.scrollLeft, expressions.scrollLeft, expressions.scrollTop];
    const scrollRooms = new Map([...root.querySelectorAll('.ps-room')].map(node =>
      [node.dataset.room, [node.scrollLeft, node.scrollTop]]));
    const goalSource = bench.edges[goalPort];
    const solved = Boolean(goalSource && proofAt(bench, goalSource, bindings));
    board.dataset.solved = solved;
    board.dataset.connected = Boolean(goalSource);
    board.dataset.zoom = zoom;
    root.dataset.proofCount = Object.values(bench.blocks).filter(block =>
      !from(bench, block.id) && proofAt(bench, block.id, bindings)).length;
    givens.innerHTML = scopeRefs(bench, bindings, rootScope);
    goal.dataset.complete = solved;
    goal.dataset.connected = Boolean(goalSource);
    goal.innerHTML = bench.goal
      ? `<div class="ps-target">
        ${input(bench.goal, bindings, 'data-port="goal" data-side="in"', '目標', !!goalSource)}
        <span class="ps-check" aria-hidden="true">✓</span></div>`
      : '';
    const visited = new Set();
    const floorExpressions = bench.scraps.filter(part => state().places[part.id]).map(part => {
      const pos = state().places[part.id];
      return `<div class="ps-root-placement ps-expression-placement" style="--ps-left:${pos.left}%;--ps-top:${pos.top}px">${mould(part.type, part.id)}</div>`;
    }).join('');
    pile.innerHTML = `${scopeParts(bench, bindings, rootScope, visited)}${floorExpressions}
      ${goalSource ? `<div class="ps-goal-assembly" data-path="${solved}">${renderPiece(bench, bindings, goalSource, visited)}</div>` : ''}`;
    if (shelf.dataset.classical !== String(bench.classical)) {
      shelf.dataset.classical = bench.classical;
      shelf.innerHTML = Object.keys(rules).filter(rule => rule !== 'dne' || bench.classical).map(shelfPiece).join('');
    }
    expressions.innerHTML = formulaShelf(bench, bindings);
    const text = message || (solved ? '目標の証明が完成しました。' : '部品をつないでみる');
    if (notice.textContent !== text) notice.textContent = text;
    root.querySelector('[data-action=zoom]').setAttribute('aria-pressed', String(zoom));
    root.querySelector('[data-action=undo]').disabled = cursor === 0;
    root.querySelector('[data-action=redo]').disabled = cursor === history.length - 1;
    select.value = current;
    mode.checked = bench.classical;
    await math.render(root);
    if (here !== revision || controller.signal.aborted) return;
    board.scrollTo(offsets[0], offsets[1]);
    pile.scrollTo(...boardScroll);
    shelf.scrollLeft = offsets[2];
    expressions.scrollTo(offsets[3], offsets[4]);
    [...expressions.children].forEach((rail, i) => { rail.scrollLeft = rails[i] ?? 0; });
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

  const dock = (id, glyph, name) => `<button class="ps-formula-target" type="button" data-formula-target="${id}" aria-label="${name}">${glyph}</button>`;

  function mould(term, id, path = '') {
    const key = id + ':' + path;
    if (term.meta) return dock(key, '<span class="ps-meta"></span>', '空欄');
    const face = term.left
      ? `<span class="ps-edit-term">${term.op === '→' && term.right.op === '⊥'
        ? `<span class="ps-connective" data-expression-grip="${key}">${formula({op:'¬'})}</span>` + mould(term.left, id, path + 'l')
        : mould(term.left, id, path + 'l') + `<span class="ps-connective" data-expression-grip="${key}">${formula({op:term.op})}</span>` + mould(term.right, id, path + 'r')}</span>`
      : formula(term);
    return `<span class="ps-formula-part" role="button" tabindex="0" data-formula-source="scrap:${key}" data-formula-target="${key}">${face}</span>`;
  }

  function formulaShelf(bench, bindings) {
    const tile = (id, type) => `<button class="ps-formula-palette" type="button" data-formula-source="${id}">${formula(type, bindings)}</button>`;
    const stock = ['A','B','C','D'].map(name=>'atom:'+name)
      .concat(['and','or','arrow','not'].map(name => 'frame:' + name),
        ['P','Q','R','⊥','⊤'].map(name=>'atom:'+name));
    return `<div class="ps-formula-stock">${stock.map(id => tile(id, expressionPiece(bench, id))).join('')}</div>
      <div class="ps-formula-scraps">${dock('tray', '＋', '式を置く')}
      ${bench.task === free ? dock('context', '⊢', '仮定として宣言') + dock('goal', '◎', '目標を設定') : ''}
      ${Object.entries(bench.pins).map(([key,type])=>`<button class="ps-formula-palette" type="button" data-pin-control="${key}" aria-label="式指定を外す">${formula(type)} ↥</button>`).join('')}
      ${bench.scraps.filter(part => !state().places[part.id]).map(part => mould(part.type, part.id)).join('')}</div>`;
  }

  function simulate(source, target, point) {
    const { bench, places } = state();
    const positions = { ...places };
    function park(id, node) {
      const wanted = placement(node, point);
      const neighbors = Object.entries(positions).filter(([key]) => key !== id && !from(bench, key))
        .map(([,position]) => position);
      const occupied = (left, top) => neighbors.some(other =>
        Math.abs(other.left-left) < 16 && Math.abs(other.top-top) < 75);
      for (const shift of [0,22,-22,44,-44]) {
        const left = Math.max(0,Math.min(76,wanted.left+shift));
        if (!occupied(left,wanted.top)) {
          positions[id] = { ...wanted, left };
          return;
        }
      }
      const top = Math.max(wanted.top, ...neighbors.map(other=>other.top+94));
      positions[id] = { ...wanted, top };
    }
    const next = transaction(bench, draft => {
      let a = source;
      let b = target;
      if (a.kind === 'move' && b.kind !== 'room') a = { ...a, kind: 'out' };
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
        requireConnection(['formulaTarget','slot','room'].includes(b.kind), 'formula', '式は型枠か式指定に置きます。');
        const result = placeExpression(draft, a.id, b.kind === 'room' ? 'tray' :
          b.kind === 'slot' ? 'pin:' + b.id : b.id, { copy: Boolean(point?.shiftKey) });
        if (result.scrap && b.kind === 'room' && point) park(result.scrap, b.node);
        else if (result.scrap && b.id === 'tray') delete positions[result.scrap];
        return result;
      }
      if (a.kind === 'copy') {
        requireConnection(b.kind === 'in' || b.kind === 'room', 'direction', '複製を空いた受け口か作業盤へ置きます。');
        a = { kind: 'out', id: copyAssembly(draft, a.id, targetScope) };
      }
      if (a.kind === 'pin') {
        requireConnection(b.kind === 'room' || b.kind === 'formulaTarget' && b.id === 'tray', 'formula', '式を置く余白を選んでください。');
        const result = detachPin(draft, a.id);
        if (b.kind === 'room' && point) park(result.scrap, b.node);
        return result;
      }
      if (a.kind === 'move') {
        requireConnection(b.kind === 'room', 'direction', '持ち手は作業盤の余白へ動かせます。');
        moveAssembly(draft, a.id, targetScope);
        if (point) park(a.id, b.node);
        return { id: a.id };
      }
      if (a.kind === 'shelf') {
        requireConnection(a.side !== 'in' && (b.kind === 'room' || b.kind === 'in'),
          'direction', '出力を空いた入力へ重ねます。');
        const id = addBlock(draft, a.rule, targetScope);
        a = { kind: 'out', id, fresh: true };
      }
      if (a.kind === 'ref') {
        requireConnection(b.kind === 'room' || b.kind === 'in', 'direction', '仮定は受け口へ差し込みます。');
        a = { kind: 'out', id: addBlock(draft, 'assumption', targetScope, a.id), fresh: true };
      }
      requireConnection(a.kind === 'out' && (b.kind === 'in' || b.kind === 'room'),
        'direction', '出力を空いた入力へ重ねます。');
      const attached = from(draft, a.id);
      if (b.kind === 'in') {
        requireConnection(!draft.edges[b.id], 'occupied', '接続済みの端子は先に引き抜きます。');
        if (attached) unplug(draft, attached);
        connect(draft, a.id, b.id);
      } else {
        if (attached) unplug(draft, attached);
        moveAssembly(draft, a.id, targetScope);
        if (point) park(a.id, b.node);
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
      left: Math.round(x * 77),
      top: Math.round(y * 64)
    };
  }

  function commit(result) {
    const earlier = state().bindings;
    const previousGoal = state().bench.edges[goalPort];
    const wasComplete = previousGoal && proofAt(state().bench, previousGoal, earlier);
    history.splice(cursor + 1, history.length, result);
    cursor++;
    message = '';
    void render().then(() => {
      if (reduced.matches) return;
      if (!wasComplete && goal.dataset.complete === 'true') {
        for (const node of [goal, root.querySelector('.ps-goal-assembly')]) {
          node?.animate([{ opacity: .56 }, { opacity: 1 }], { duration: 540, easing: 'ease-out' });
        }
      }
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
    for (const node of root.querySelectorAll('[data-key-slot]')) delete node.dataset.keySlot;
    preview.hidden = true;
    delete preview.dataset.inspection;
    preview.setAttribute('aria-hidden', 'true');
    preview.removeAttribute('tabindex');
  }

  function candidateTargets(source, showAll = false) {
    const candidates = [];
    for (const node of root.querySelectorAll(interactive)) {
      if (node.closest('.ps-ghost,.ps-preview')) continue;
      const target = at(node);
      if (!target || same(source, target) || source.node.contains(node) || ['move','room'].includes(target.kind)) continue;
      if (['formula','pin'].includes(source.kind) ? !['in','slot','formulaTarget'].includes(target.kind)
        : ['formulaTarget','slot'].includes(target.kind)) continue;
      if (!['formula','pin'].includes(source.kind) && (target.kind === 'ref' || target.kind === 'out') &&
          !(source.kind === 'in' && !state().bench.edges[source.id] || source.kind === 'shelf' && source.side === 'in')) continue;
      if (target.kind === 'shelf' && target.side === 'handle') continue;
      try {
        simulate(source, target);
        if (showAll) node.dataset.fit = 'yes';
        candidates.push({ target });
      } catch (error) {
        if (error.reason !== 'direction') candidates.push({ target, error });
      }
    }
    return candidates;
  }

  function showPreview(result) {
    const { id, input: port, expression, displaced } = result.value ?? {};
    const block = port && (result.bench.blocks[port.split(':')[0]] ?? result.bench.blocks[id]);
    if (!block && !expression) return;
    preview.innerHTML = `${displaced ? '<span aria-label="差し替え">↔</span>' : ''}${block
      ? boardPiece({
        block, shape: blockType(result.bench, block), bindings: result.bindings,
        filled: i => Boolean(result.bench.edges[inPort(block.id,i)]),
        ports: { out: '', in: () => '', handle: '' }, slots: false
      }) : formula(expression)}`;
    for (const node of preview.querySelectorAll('[data-piece],button')) {
      delete node.dataset.piece;
      if (node.matches('button')) node.tabIndex = -1;
    }
    preview.hidden = false;
    void math.render(preview);
  }

  function hover(event) {
    drag.point = { clientX: event.clientX, clientY: event.clientY, shiftKey: event.shiftKey };
    const x = Math.max(0, Math.min(event.clientX - drag.grip.x, innerWidth - ghost.offsetWidth));
    const y = Math.max(0, Math.min(event.clientY - drag.grip.y, innerHeight - ghost.offsetHeight));
    ghost.style.transform = `translate(${x}px,${y}px)`;
    const body = ghost.getBoundingClientRect();
    const anchor = drag.anchor.getBoundingClientRect();
    const radius = drag.touch ? 38 : 30;
    const hit = document.elementFromPoint(event.clientX, event.clientY);
    const parking = Boolean(hit?.closest('.ps-landing'));
    const nearby = [];
    for (const entry of parking ? [] : drag.candidates) {
      const box = visibleBounds(entry.target.node);
      if (!box) continue;
      const formula = drag.source.kind === 'formula';
      const hole = entry.target.kind === 'formulaTarget' &&
        entry.target.node.matches('button[data-formula-target*=":"]');
      const bias = formula && hole ? 19 : formula && entry.target.kind === 'slot' ? 7 : 0;
      const score = proximity(anchor, body, box, radius) - bias;
      if (Number.isFinite(score)) nearby.push({ ...entry, score });
    }
    nearby.sort((a, b) => a.score - b.score);
    const [first, second] = nearby;
    const exact = first?.score < 14;
    const valid = nearby.find(entry => !entry.error);
    const chosen = valid && (!first?.error || !exact && valid.score - first.score < 12) ? valid : first;
    const ambiguous = chosen && !chosen.error && second && !second.error && second !== chosen &&
      second.score - chosen.score < 3 && chosen.score > 9;
    const target = ambiguous ? null : chosen?.target;
    const key = chosen ? [chosen.target.node, ambiguous, drag.point.shiftKey] : null;
    if (key && drag.previewKey?.every((item, index) => item === key[index])) return;
    if (!key && !drag.previewKey) return;
    for (const node of root.querySelectorAll('[data-hover],[data-fit]')) {
      delete node.dataset.hover;
      delete node.dataset.fit;
    }
    drag.previewKey = key;
    drag.drop = null;
    preview.hidden = true;
    if (ambiguous) {
      chosen.target.node.dataset.hover = 'ambiguous';
      second.target.node.dataset.hover = 'ambiguous';
      drag.blocked = true;
      return;
    }
    drag.blocked = Boolean(target);
    if (!target) return;
    try {
      const result = simulate(drag.source, target, drag.point);
      target.node.dataset.hover = 'yes';
      drag.drop = { target, result };
      showPreview(result);
    } catch (error) {
      target.node.dataset.hover = error.reason ?? 'shape';
      drag.drop = { target, error };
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
      const viewport = element?.closest('.ps-room, .ps-workpieces, .ps-shelf, .ps-formula-stock, .ps-formula-scraps');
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
    if (!source || source.kind === 'formulaTarget') return;
    drag = { source, pointer: event.pointerId, x: event.clientX, y: event.clientY, touch: event.pointerType === 'touch', active: false };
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
      const rect = original.getBoundingClientRect();
      const silhouette = original.cloneNode(true);
      const parents = [original, ...original.querySelectorAll('*')];
      const children = [silhouette, ...silhouette.querySelectorAll('*')];
      const outlet = ['move','copy'].includes(drag.source.kind) ||
        drag.source.kind === 'shelf' && drag.source.side === 'handle'
        ? node.closest('[data-piece]')?.querySelector('.ps-tail .ps-peg') : node;
      drag.anchor = children[parents.indexOf(outlet)] ?? silhouette;
      for (const node of [silhouette, ...silhouette.querySelectorAll(interactive)]) {
        for (const attribute of ['data-shelf', 'data-ref', 'data-port', 'data-move', 'data-slot', 'data-loose',
          'data-formula-source', 'data-formula-target', 'data-pin-control', 'data-picked','data-copy']) node.removeAttribute(attribute);
        node.tabIndex = -1;
      }
      ghost.replaceChildren(silhouette);
      ghost.hidden = false;
      const drawn = silhouette.getBoundingClientRect();
      drag.grip = { x: (drag.x - rect.left) * drawn.width / Math.max(rect.width, 1),
        y: (drag.y - rect.top) * drawn.height / Math.max(rect.height, 1) };
      drag.candidates = candidateTargets(drag.source);
      frame = requestAnimationFrame(panWhileDragging);
    }
    hover(event);
  }, opts);

  function endPointer(event, cancelled) {
    if (!drag || event.pointerId !== drag.pointer) return;
    if (!cancelled && drag.active) hover(event);
    const { source, active, drop, blocked } = drag;
    drag = null;
    cancelAnimationFrame(frame);
    ghost.hidden = true;
    ghost.replaceChildren();
    if (!active) return;
    suppressClick = performance.now() + 350;
    removeHighlights();
    if (cancelled) return;
    if (drop?.result) commit(drop.result);
    else if (drop?.error) {
      drop.target.node.dataset.hover = drop.error.reason ?? 'shape';
      notice.textContent = drop.error.message;
    } else if (!blocked) {
      const hit = document.elementFromPoint(event.clientX, event.clientY);
      const surface = hit?.closest('[data-loose]');
      const target = surface ? at(surface) : null;
      if (target?.kind === 'room') finish(source, target, event);
    }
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
      if (source.kind === 'formula' && ['in','out','ref'].includes(target.kind)) {
        const slots = [...target.node.querySelectorAll('[data-slot]')];
        const selected = slots.find(node => node.dataset.keySlot !== undefined) ??
          (slots.length === 1 ? slots[0] : null);
        if (selected) target = at(selected);
      }
      finish(source, target);
    } else if (!['room','formulaTarget','unpin'].includes(target.kind)) {
      picked = target;
      removeHighlights();
      target.node.dataset.picked = '';
      candidateTargets(target, true);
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
      void render();
      return;
    }
    const target = at(event.target, !picked);
    if (target) activate(target);
  }, opts);
  root.addEventListener('keydown', event => {
    if (picked?.kind === 'formula' && ['ArrowLeft','ArrowRight'].includes(event.key)) {
      const slots = [...(event.target.closest('[data-port],[data-ref]')?.querySelectorAll('[data-slot]') ?? [])];
      if (slots.length) {
        event.preventDefault();
        const former = slots.findIndex(node => node.dataset.keySlot !== undefined);
        const delta = event.key === 'ArrowRight' ? 1 : -1;
        if (former >= 0) delete slots[former].dataset.keySlot;
        slots[(Math.max(0, former) + delta + slots.length) % slots.length].dataset.keySlot = '';
      }
    }
    if (event.key === 'Escape') {
      picked = null;
      if (drag) endPointer({ pointerId: drag.pointer }, true);
      removeHighlights();
    }
    if (['Enter', ' '].includes(event.key) && !event.target.closest('button')) {
      const target = at(event.target, !picked);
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
