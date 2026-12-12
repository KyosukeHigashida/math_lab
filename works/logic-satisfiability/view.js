import {
  analyze, candidateIds, cells, chapters, colors, decodeWorld, initial, positionStart,
  puzzles, sieveGoal, swapSlots, toggleLink, worldId,
} from './model.js';
import { createStage } from './media/stages.js';

const prompt = {
  position: '図形を空間の別の場所へ運ぶ。',
  connection: '上の円を選び、下の四角に触れて線を結ぶ。',
  conflict: '条件を一つずつ適用して、配色が残らなくなる最小の組を探す。',
  redundant: '条件をすべて適用し、外しても配色が変わらないものを探す。',
  sieve: '条件を適用して、見本の配色だけを残す。',
};
const fields = ['words', 'both', 'math'];
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const text = (node, value) => { if (node.textContent !== value) node.textContent = value; };

function optionList() {
  return chapters.map((title, group) => `<optgroup label="${title}">${Array.from({ length: 3 }, (_, i) =>
    `<option value="${group * 3 + i}">${title} ${i + 1}</option>`).join('')}</optgroup>`).join('') +
    `<optgroup label="別のつくり方">${puzzles.slice(21).map((item, i) =>
      `<option value="${i + 21}">${item.label}</option>`).join('')}</optgroup>`;
}

function conditionRow(item, index, filterMode) {
  const words = item.segments.map(({ text, key }) => key === undefined ? `<span>${text}</span>`
    : `<button type="button" class="sw-term" data-inspect="${index}" data-part="${key}" data-lang="words" aria-pressed="false">${text}</button>`).join('');
  return `<li data-line="${index}">
    <div class="sw-side">${filterMode ? `<button type="button" data-apply="${index}" aria-label="条件 ${index + 1} を適用" aria-pressed="false">適用</button>` : ''}</div>
    <div class="sw-reading">
      <div class="sw-words" data-text="${index}"${item.parts.length ? '' : ' role="presentation"'}>${item.parts.length ? words
        : `<button type="button" class="sw-sentence" data-inspect="${index}" data-lang="words">${words}</button>`}</div>
      <div class="sw-expression" data-text="${index}">
        <span class="sw-math" data-tex="${item.displayTex}"></span>
        ${item.parts.map(({ label }, key) => `<button type="button" class="sw-math-part" data-inspect="${index}" data-part="${key}" data-lang="math"
          title="${label}" aria-label="条件 ${index + 1}、${label}を見る" aria-pressed="false"></button>`).join('')}
      </div>
    </div>
    <div class="sw-side"><button type="button" data-inspect="${index}" class="sw-verdict" aria-pressed="false"><output></output></button></div>
  </li>`;
}

/**
 * Render the complete formula once and position input targets over its marked
 * MathJax groups. Applying a highlight doesn't replace or re-typeset the math.
 */
function positionMathParts(notebook) {
  if (notebook.dataset.display === 'words') return;
  for (const line of notebook.querySelectorAll('[data-line]')) {
    const expr = line.querySelector('.sw-expression');
    const parts = [...expr.querySelectorAll('.sw-math-part')];
    // Each clue wraps only its selectable subexpressions in \\mathord.
    const groups = expr.querySelectorAll('[data-mml-node="TeXAtom"][data-mjx-texclass="ORD"]');
    const frame = expr.getBoundingClientRect();
    parts.forEach((button, i) => {
      const group = groups[i];
      if (!group || !frame.width) return;
      const { x, y, width, height } = group.getBoundingClientRect();
      button.style.left = `${x - frame.x - 3}px`;
      button.style.top = `${y - frame.y - 3}px`;
      button.style.width = `${width + 6}px`;
      button.style.height = `${height + 6}px`;
      button.dataset.positioned = 'true';
    });
  }
}

export async function mount(root, { math = window.SiteMath } = {}) {
  await math.ready;
  const events = new AbortController(), { signal } = events;
  let level = 0, state, atlasSample, candidates, selected, term, last, picked, source, judgement;
  let stage, drag, branchId, comparison, skipClick = null, clearClick = 0, generation = 0;
  let flights = [];
  const filters = new Set();

  root.innerHTML = `<section class="sw">
    <div class="sw-toolbar">
      <label>問題 <select data-level aria-label="問題">${optionList()}</select></label>
      <button type="button" data-reset>やり直す</button>
    </div>
    <div class="sw-stage" data-stage></div>
    <p class="sw-cue" data-cue></p>
    <section class="sw-notebook" data-notebook aria-label="ことばと論理式">
      <div class="sw-note-head"><span data-context>条件</span><label>表示 <select data-notation>
        <option value="words">ことば</option><option value="both">対照</option><option value="math">論理式</option>
      </select></label></div>
      <ul data-lines></ul>
      <div class="sw-evidence"><output data-part-result aria-live="polite"></output></div>
      <div class="sw-binding" data-binding hidden>
        <p data-binding-head></p><p data-binding-range></p>
        <div class="sw-binding-branches" aria-label="図形の組ごとに調べる">
          ${cells.map((_, id) => `<button type="button" data-branch="${id}" hidden></button>`).join('')}
        </div>
      </div>
    </section>
    <div class="sw-feedback">
      <output data-target aria-live="polite"></output>
      <button type="button" data-judge>確かめる</button>
    </div>
    <details><summary>操作と記号の見方</summary>
      <p>色面は押すたびに赤、青、黄色に変わります。配置では矢印キーでも図形を交換できます。二つの図形を順に押して交換することもできます。線をもう一度結ぶと、その線を外せます。</p>
      <p>配色の地図では、マスの位置が配色を表します。適用を外すと同じ場所に候補が戻ります。マスを選ぶと配色を拡大して、その配色に対する条件の真偽を見られます。地図にフォーカスして矢印キーでも移動できます。</p>
      <p><span data-tex="R,B,Y,C,S"></span> は赤、青、黄、円、四角。
      <span data-tex="N(x,y),K(x,y)"></span> は直ぐ右、同じ列。
      <span data-tex="L(x,y),U(x,y)"></span> は左、真上。
      <span data-tex="E(x,y),H(x,y)"></span> は線でつながる、同じ色。</p>
    </details>
  </section>`;
  const q = key => root.querySelector(`[data-${key}]`);
  const notebook = q('notebook');
  const stageHost = q('stage');
  const resize = new ResizeObserver(() => positionMathParts(notebook));
  resize.observe(notebook);
  const puzzle = () => puzzles[level];

  function activeFilters() {
    return [...filters].sort((a, b) => a - b);
  }

  function setCandidates() {
    candidates = candidateIds(level, activeFilters());
  }

  function reset() {
    stopDrag();
    for (const flight of flights) flight.cancel();
    flights = [];
    selected = term = last = source = picked = branchId = comparison = null;
    judgement = 'idle';
    filters.clear();
    const { scene, kind } = puzzle();
    if (scene === 'position') state = [...positionStart];
    else if (scene === 'connection') state = 0;
    else if (kind === 'sieve') state = [2, 0, 1];
    else state = [...initial];
    atlasSample = scene === 'atlas' ? worldId(state) : null;
    if (scene === 'atlas') setCandidates();
  }

  function status(count, solved) {
    const { kind, clues } = puzzle();
    if (kind === 'build') return solved ? 'すべての条件が成り立ちました' : `${clues.length}条件のうち ${count}つ成立`;
    if (kind === 'sieve') return solved ? '見本の配色だけが残りました' : '';
    if (kind === 'redundant') {
      if (!comparison) return '条件を適用し、外したい条件を選ぶ';
      const { index, before, after, unchanged } = comparison;
      return `条件 ${index + 1} を外すと ${before} → ${after} 通り${unchanged ? '（同じ配色）' : ''}`;
    }
    if (judgement === 'yes') return 'この組では配色が残らず、一つ外すと配色が戻ります';
    if (judgement === 'no') return '残る配色か、さらに小さな組があるかを調べてみる';
    return '';
  }

  function drawBinding(binding) {
    if (q('binding').hidden) return;
    const structure = binding?.together ? '一つの y をすべての x と照合' : 'x ごとに y を探す';
    text(q('binding-head'), binding ? structure : '文中の位置関係を選んで、図形の組を見る');
    const names = ids => ids.map(id => cells[id]).join('、') || 'なし';
    text(q('binding-range'), binding
      ? `${binding.fromColor} x：${names(binding.from)}　${binding.toColor} y：${names(binding.to)}` : '');
    for (const button of q('binding').querySelectorAll('[data-branch]')) {
      const id = Number(button.dataset.branch);
      const branch = binding?.branches.find(item => item.id === id);
      button.hidden = !branch;
      if (!branch) continue;
      const { matches, passes } = branch;
      const others = matches.map(item => cells[item]).join('・') || '∅';
      text(button, binding.together ? `${others} → ${cells[id]}` : `${cells[id]} → ${others}`);
      button.dataset.pass = passes;
      button.setAttribute('aria-pressed', String(branchId === id));
      const remaining = binding.together ? binding.from.filter(candidate => !matches.includes(candidate)) : [];
      const result = passes ? '成立' : binding.together ? `対応しない x：${names(remaining)}` : '対応する y がない';
      button.setAttribute('aria-label', `${binding.together ? 'y' : 'x'} ${cells[id]}、対応する図形 ${names(matches)}、${result}`);
    }
  }

  function draw() {
    const { clues, kind, scene } = puzzle();
    const full = clues.map(item => item.check(state));
    const count = full.filter(value => value.value).length;
    const solved = kind === 'build' ? count === clues.length : kind === 'sieve'
      ? candidates.length === 1 && candidates[0] === worldId(sieveGoal)
      : judgement === 'yes';
    const inspectedClue = selected === null ? null : clues[selected];
    const part = term === null ? null : inspectedClue?.parts[term];
    const inspection = part?.inspect(state);
    const binding = inspection?.binding ?? (term === null
      ? inspectedClue?.parts.find(item => item.kind === 'binding')?.inspect(state).binding : null);
    const branch = binding?.branches.find(item => item.id === branchId);
    const evidence = branch ? { value: branch.passes, marks: [branch.id, ...branch.matches] }
      : inspection ?? (selected !== null ? full[selected] : null);

    const chosen = activeFilters();
    root.dataset.level = level;
    root.dataset.solved = solved;
    root.dataset.scene = scene;
    root.dataset.state = Array.isArray(state) ? state.join(',') : state;
    const trace = branch?.matches.map(id => binding.together ? [id, branch.id] : [branch.id, id]) ?? [];
    stage.paint({ state, sampleId: atlasSample, candidates, last, evidence, picked, source, trace });
    for (const [index, row] of [...q('lines').children].entries()) {
      const active = selected === index;
      const value = full[index].value;
      const verdict = row.querySelector('.sw-verdict');
      verdict.firstElementChild.value = value ? '真' : '偽';
      verdict.dataset.value = value;
      verdict.setAttribute('aria-pressed', String(active && term === null));
      verdict.setAttribute('aria-label', `条件 ${index + 1} の全体は${value ? '真' : '偽'}、図で確かめる`);
      const toggle = row.querySelector('[data-apply]');
      if (toggle) toggle.setAttribute('aria-pressed', String(chosen.includes(index)));
      for (const button of row.querySelectorAll('.sw-term,.sw-math-part,.sw-sentence')) {
        const activeTerm = button.hasAttribute('data-part') ? term === Number(button.dataset.part) : term === null;
        button.setAttribute('aria-pressed', String(active && activeTerm));
      }
    }
    text(q('part-result'), inspection
      ? `部分の判定 · ${inspection.label ?? part.label}${inspection.value === undefined ? '' : inspection.value ? 'では真' : 'では偽'}`
      : '');
    drawBinding(binding);
    text(q('target'), status(count, solved));
    q('judge').setAttribute('aria-disabled', String(kind === 'conflict' ? !filters.size : !filters.has(selected)));
  }

  async function changeLevel() {
    const preview = ++generation;
    reset();
    const { clues, scene, kind } = puzzle();
    stage = createStage(stageHost, puzzle(), kind === 'sieve' ? sieveGoal : null);
    notebook.dataset.display = q('notation').value;
    q('lines').innerHTML = clues.map((item, i) => conditionRow(item, i, scene === 'atlas')).join('');
    q('judge').hidden = kind === 'build' || kind === 'sieve';
    q('binding').hidden = !clues.some(item => item.parts.some(part => part.kind === 'binding'));
    text(q('judge'), kind === 'redundant' ? '外して確かめる' : '組を確かめる');
    text(q('context'), scene === 'atlas' ? '調べる配色の真偽' : '条件');
    q('cue').hidden = scene === 'color';
    text(q('cue'), prompt[kind === 'build' ? scene : kind] ?? '');
    draw();
    await math.render(root);
    if (!signal.aborted && preview === generation) positionMathParts(notebook);
  }

  function inspect(index, piece = null) {
    branchId = null;
    selected = index;
    term = piece;
    draw();
  }

  function selectSample(id) {
    atlasSample = id;
    state = decodeWorld(id, puzzle().kind === 'sieve' ? 3 : 6);
    draw();
  }

  const piecesAt = () => [...stageHost.querySelectorAll('[data-token]')];

  function move(from, to) {
    const pieces = piecesAt();
    const previous = pieces.map(node => node.getBoundingClientRect());
    stopDrag();
    for (const flight of flights) flight.cancel();
    flights = [];
    if (from !== to) {
      last = state[from];
      state = swapSlots(state, from, to);
    }
    picked = null;
    draw();
    if (reduced()) return;
    flights = pieces.flatMap((node, i) => {
      const current = node.getBoundingClientRect();
      const dx = previous[i].x - current.x, dy = previous[i].y - current.y;
      return Math.abs(dx) + Math.abs(dy) > 1
        ? [node.animate([{ translate: `${dx}px ${dy}px` }, { translate: '0 0' }], { duration: 210, easing: 'cubic-bezier(.2,.75,.35,1)' })]
        : [];
    });
  }

  function stopDrag() {
    if (!drag) return;
    const { node, pointer } = drag;
    drag = null;
    if (node.hasPointerCapture(pointer)) node.releasePointerCapture(pointer);
    node.removeAttribute('data-dragging');
    node.style.removeProperty('--drag-x');
    node.style.removeProperty('--drag-y');
    stage.ghost(null);
  }

  root.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) {
      const tile = event.target.closest('[data-world]');
      const reading = event.target.closest('[data-text]');
      if (tile) selectSample(Number(tile.dataset.world));
      else if (reading) inspect(Number(reading.dataset.text));
      return;
    }
    const data = button.dataset;
    if (data.cell !== undefined) {
      last = Number(data.cell);
      state[last] = (state[last] + 1) % colors.length;
      draw();
    } else if (data.token !== undefined) {
      const token = Number(data.token);
      if (token === skipClick && event.detail) return;
      if (picked === null || picked === token) {
        picked = picked === token ? null : token;
        draw();
      } else move(state.indexOf(picked), state.indexOf(token));
    } else if (data.source !== undefined) {
      const index = Number(data.source);
      source = source === index ? null : index;
      draw();
    } else if (data.destination !== undefined) {
      if (source !== null) {
        state = toggleLink(state, source, Number(data.destination));
        last = Number(data.destination) + 3;
        draw();
      }
    } else if (data.inspect !== undefined) {
      const part = data.part === undefined ? null : Number(data.part);
      const index = Number(data.inspect);
      inspect(index, selected === index && term === part ? null : part);
    } else if (data.branch !== undefined) {
      const id = Number(data.branch);
      branchId = branchId === id ? null : id;
      draw();
    } else if (data.apply !== undefined) {
      const index = Number(data.apply);
      if (filters.has(index)) filters.delete(index);
      else filters.add(index);
      selected = index;
      term = branchId = comparison = null;
      judgement = 'idle';
      setCandidates();
      draw();
    } else if (button === q('judge') && button.getAttribute('aria-disabled') === 'false') {
      if (puzzle().kind === 'conflict') judgement = analyze(level, activeFilters()) ? 'yes' : 'no';
      else {
        const previous = candidates;
        const all = filters.size === puzzle().clues.length;
        filters.delete(selected);
        setCandidates();
        const unchanged = previous.length === candidates.length && previous.every((id, i) => id === candidates[i]);
        comparison = { index: selected, before: previous.length, after: candidates.length, unchanged };
        judgement = unchanged && all ? 'yes' : 'no';
      }
      draw();
    } else if (button === q('reset')) {
      reset();
      draw();
    }
  }, { signal });

  root.addEventListener('change', event => {
    if (event.target === q('level')) {
      level = Number(event.target.value);
      void changeLevel();
    } else if (event.target === q('notation')) {
      const notation = event.target.value;
      if (!fields.includes(notation)) return;
      notebook.dataset.display = notation;
      term = branchId = null;
      draw();
      positionMathParts(notebook);
    }
  }, { signal });

  stageHost.addEventListener('pointerdown', event => {
    const node = event.target.closest('[data-token]');
    if (!node || event.button !== 0 || drag) return;
    const token = Number(node.dataset.token);
    drag = { node, token, pointer: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
    node.setPointerCapture(event.pointerId);
  }, { signal });

  stageHost.addEventListener('pointermove', event => {
    if (event.pointerId !== drag?.pointer) return;
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 5) return;
    drag.moved = true;
    drag.node.dataset.dragging = 'true';
    drag.node.style.setProperty('--drag-x', `${dx}px`);
    drag.node.style.setProperty('--drag-y', `${dy}px`);
    stage.ghost(stage.slotAt(event.clientX, event.clientY));
  }, { signal });

  stageHost.addEventListener('pointerup', event => {
    if (event.pointerId !== drag?.pointer) return;
    if (!drag.moved) {
      stopDrag();
      return;
    }
    const token = drag.token;
    const next = stage.slotAt(event.clientX, event.clientY);
    skipClick = token;
    clearTimeout(clearClick);
    clearClick = setTimeout(() => { skipClick = null; }, 0);
    const old = state.indexOf(token);
    move(old, next ?? old);
  }, { signal });

  for (const type of ['pointercancel', 'lostpointercapture']) {
    stageHost.addEventListener(type, event => {
      if (event.pointerId === drag?.pointer) stopDrag();
    }, { signal });
  }

  stageHost.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      stopDrag();
      picked = source = null;
      draw();
      return;
    }
    const offsets = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    if (!Object.hasOwn(offsets, event.key)) return;
    const [dx, dy] = offsets[event.key];
    if (event.target === q('atlas')) {
      event.preventDefault();
      selectSample(stage.shiftSample(atlasSample, dx, dy));
    } else if (event.target.hasAttribute('data-token')) {
      event.preventDefault();
      const from = state.indexOf(Number(event.target.dataset.token));
      const x = from % 2 + dx, y = Math.floor(from / 2) + dy;
      if (x >= 0 && x < 2 && y >= 0 && y < 2) move(from, x + 2 * y);
    }
  }, { signal });

  await changeLevel();
  root.dataset.ready = 'true';
  return () => {
    events.abort();
    resize.disconnect();
    clearTimeout(clearClick);
    stopDrag();
    for (const flight of flights) flight.cancel();
  };
}
