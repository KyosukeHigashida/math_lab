import { atlas, fits, maximum, occupied, positions } from './model.js';

const tileName = size => size === 1 ? '一マス' : '二マス';
const signature = tiles => tiles.join('');
const readTiling = tiling => tiling.length ? tiling.map(tileName).join('、') : '空の敷き詰め';

const atlasSteps = [
  ['全配置', 'どの形が先頭に来ていますか。標本を押すと選んだ形に枠が付きます。'],
  ['二つに分ける', '先頭が一マスの群と二マスの群。各群の中で順番を保ちます。'],
  ['先頭を外す', '各標本から、先頭の一枚だけが外れます。'],
  ['左端をそろえる', '残りを、形と縮尺を保ったまま短い盤へ移します。'],
  ['短い盤と重ねる', '短い盤で列挙した標本の輪郭が、残った形に一枚ずつ重なります。'],
  ['個数を比べる', '各群の個数は、対応する短い盤の全配置の個数と同じです。'],
];

function miniatures(length, member) {
  if (!member.tiles.length) return '<span class="ft-miniature"><em>空</em></span>';
  const piece = ({ start, size }, extra = '') => `<i class="ft-piece ft-piece-${size} ${extra}" style="grid-column:${start+1}/span ${size}"></i>`;
  const [head, ...tail] = positions(member.tiles);
  if (member.target === undefined) return `<span class="ft-miniature"><span class="ft-mini-lane">${piece(head)}</span></span>`;
  const target = positions(member.target);
  const board = '<i></i>'.repeat(length - member.head);
  return `<span class="ft-miniature" style="--shift:${-member.head/length*100}%">
    <span class="ft-mini-lane ft-mini-origin">${positions(member.tiles).map(tile => piece(tile)).join('')}</span>
    <span class="ft-mini-lane ft-mini-board">${board || '<em>空</em>'}</span>
    <span class="ft-mini-lane ft-mini-tail">${tail.map(tile => piece(tile)).join('')}</span>
    <span class="ft-mini-lane">${piece(head, 'ft-mini-head')}</span>
    <span class="ft-mini-lane ft-mini-target" data-target="${signature(member.target)}">${target.map(tile => piece(tile)).join('') || '<em>空</em>'}</span>
  </span>`;
}

export async function mount(root, { math = window.SiteMath } = {}) {
  await math.ready;
  const listeners = new AbortController();
  const { signal } = listeners;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let length = 5, tiles = [], size = 1, drag = null, collection, stage = 0;
  let removedHead = null;
  let selection, timers = [], specimens = new Map();
  root.innerHTML = `<section class="ft">
    <section class="ft-table" aria-label="自分で敷き詰める">
      <div class="ft-tray" role="group" aria-label="置くタイル">
        <button type="button" class="ft-piece ft-piece-1" data-pick="1" aria-pressed="true" aria-label="一マスのタイル"></button>
        <button type="button" class="ft-piece ft-piece-2" data-pick="2" aria-pressed="false" aria-label="二マスのタイル"></button>
      </div>
      <div class="ft-board" data-board aria-label="タイルを置く盤"></div>
      <p class="ft-state" data-state role="status"></p>
      <div class="ft-settings">
        <span>盤の長さ <output data-length></output></span>
        <button type="button" data-resize="-1" aria-label="盤を一マス短くする">−</button>
        <button type="button" data-resize="1" aria-label="盤を一マス長くする">＋</button>
        <button type="button" data-reset>空に戻す</button>
      </div>
      <div class="ft-float ft-piece" data-float hidden aria-hidden="true"></div>
    </section>
    <details class="ft-atlas">
      <summary>すべての敷き詰め <span data-total hidden></span></summary>
      <div class="ft-experiment" data-experiment>
        <div class="ft-stage-controls" aria-label="全配置の観察を進める">
          <button type="button" data-step="-1">戻る</button>
          <div aria-live="polite"><strong data-stage-name></strong><p data-atlas-note></p></div>
          <button type="button" data-step="1"></button>
        </div>
        <div class="ft-groups" data-groups></div>
        <div class="ft-equivalence" data-equivalence hidden>
          <p data-counts></p>
          <div data-tex="T_n\\cong T_{n-1}\\sqcup T_{n-2}" data-display="true"></div>
          <p>別々の群として合わせます。短い盤から戻るときは、各群が外したタイルを一枚ずつ付けます。</p>
        </div>
      </div>
      <details class="ft-individual">
        <summary>選んだ一枚を調べる</summary>
        <section class="ft-demonstration" aria-label="先頭を外す実験">
          <p data-proof-caption>先頭の一枚を押すと、残りが短い盤に移ります。</p>
          <div class="ft-proof" data-proof></div>
          <div class="ft-observe"><span data-proof-note role="status"></span><button type="button" data-restore hidden>先頭を戻す</button></div>
        </section>
      </details>
    </details>
    <details class="ft-explanation">
      <summary>数がつながる理由</summary>
      <p>先頭が一マスなら、外したあとに残るのは一マス短い盤の敷き詰め。先頭が二マスなら、二マス短い盤の敷き詰め。外した種類のタイルを付け直せば、元の敷き詰めへ戻れます。</p>
      <div data-tex="a_n=a_{n-1}+a_{n-2}\\quad(n\\ge 2)" data-display="true"></div>
      <p>空の盤は、何も置かない一通りで埋まります。一マスの盤も一通りです。この二つを初めとして、盤の敷き詰めの数には次の関係が成り立ちます。</p>
      <div data-tex="\\begin{gathered}a_0=a_1=1,\\qquad a_n=F_{n+1}\\\\ F_0=0,\\qquad F_1=1\\end{gathered}" data-display="true"></div>
    </details>
  </section>`;
  const find = selector => root.querySelector(selector);
  const board = find('[data-board]'), state = find('[data-state]'), floating = find('[data-float]');
  const proof = find('[data-proof]'), note = find('[data-proof-note]'), restore = find('[data-restore]');
  const groups = find('[data-groups]'), experiment = find('[data-experiment]');
  const previous = find('[data-step="-1"]'), next = find('[data-step="1"]');
  const picks = [...root.querySelectorAll('[data-pick]')];
  const cells = () => [...board.querySelectorAll('[data-cell]')];

  function selectSize(value) {
    size = value;
    picks.forEach(pick => pick.setAttribute('aria-pressed', String(+pick.dataset.pick === size)));
  }

  function renderBoard() {
    board.style.setProperty('--length', Math.max(1, length));
    board.innerHTML = length ? Array.from({ length }, (_, i) => `<button type="button" data-cell="${i}"></button>`).join('')
      + '<div class="ft-board-tiles" aria-hidden="true"></div>' : '<span class="ft-empty">空の盤</span>';
    updateBoard();
  }

  function updateBoard(message) {
    cells().forEach((cell, i) => {
      const tile = occupied(tiles, i);
      cell.setAttribute('aria-label', tile ? `${i + 1}マス目、${tileName(tile.size)}のタイルを外す` : `${i + 1}マス目に置く`);
    });
    const layer = board.querySelector('.ft-board-tiles');
    const remaining = length - tiles.reduce((sum, tile) => sum + tile.size, 0);
    if (layer) layer.innerHTML = tiles.map(tile => `<span class="ft-piece ft-piece-${tile.size}" ${remaining === 0 && tile.start === 0 ? "data-board-head" : ""} style="grid-column:${tile.start + 1}/span ${tile.size}"></span>`).join('');
    if (layer && removedHead !== null && removedHead < length) {
      layer.insertAdjacentHTML('beforeend','<span data-board-tail style="grid-column:'+(removedHead+1)+'/span '+(length-removedHead)+'"></span>');
    }
    root.dataset.remaining = remaining;
    state.textContent = message ?? (remaining
      ? removedHead !== null ? `先頭を外しました。枠の内側が残りの ${length-removedHead} マスです。` : `あと ${remaining} マス${tiles.length ? '。置いたタイルは押すと外せます。' : ''}`
      : length ? '隙間なく埋まりました。枠の付いた先頭を押して外してみよう。' : '空の盤です。');
    const completed = remaining === 0 ? signature([...tiles].sort((a,b) => a.start - b.start).map(tile => tile.size)) : null;
    groups.querySelectorAll('[data-tiling]').forEach(row => {
      row.classList.toggle('ft-your-row', row.dataset.tiling === completed);
    });
  }

  function place(start, tileSize, canRemove) {
    const existing = occupied(tiles, start);
    if (existing && canRemove) {
      removedHead = existing.start === 0 && Number(root.dataset.remaining) === 0 ? existing.size : null;
      tiles = tiles.filter(tile => tile !== existing);
      updateBoard();
    } else if (fits(length, tiles, start, tileSize)) {
      removedHead = null;
      tiles = [...tiles, { start, size: tileSize }];
      updateBoard();
    } else {
      updateBoard(`${tileName(tileSize)}のタイルが入る空きマスを選んでください。`);
    }
  }

  function renderGroups() {
    collection = atlas(length);
    stage = 0;
    selection = collection.original[0].tiles;
    specimens = new Map(collection.original.map(member => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.tiling = member.id;
      button.innerHTML = miniatures(length, member);
      return [member.id, button];
    }));
    groups.style.setProperty('--columns', Math.max(1, length));
    arrangeAtlas(true);
    renderProof();
    updateBoard();
  }

  function arrangeAtlas(rebuild) {
    if (rebuild) {
      const focused = document.activeElement;
      groups.replaceChildren();
      const columns = stage ? collection.groups : [{ head: 0, members: collection.original }];
      for (const { head, members, target } of columns) {
        const group = document.createElement('section');
        group.className = 'ft-group';
        group.dataset.group = head;
        if (head) {
          group.innerHTML = `<h3>先頭が${tileName(head)}<span data-short-length>残り ${length-head} マス</span><span data-group-count>${target.length} 通り</span></h3>`;
        }
        const grid = document.createElement('div');
        grid.className = 'ft-specimens';
        grid.append(...members.map(member => specimens.get(member.id)));
        group.append(grid);
        groups.append(group);
      }
      if (focused?.matches('[data-tiling]') && groups.contains(focused)) focused.focus({preventScroll:true});
    }
    groups.querySelectorAll('[data-short-length]').forEach(label => { label.hidden = stage < 3; });
    groups.querySelectorAll('[data-group-count]').forEach(label => { label.hidden = stage < 5; });
    for (const member of collection.original) {
      const whole = readTiling(member.tiles);
      const label = stage >= 4 ? `${whole}。短い盤の対応: ${readTiling(member.target)}` : whole;
      specimens.get(member.id).setAttribute('aria-label', label);
    }

    experiment.dataset.stage = stage;
    experiment.toggleAttribute('data-removed', stage >= 2);
    experiment.toggleAttribute('data-aligned', stage >= 3);
    experiment.toggleAttribute('data-overlaid', stage >= 4);
    const boundary = length < 2;
    find('[data-stage-name]').textContent = atlasSteps[stage][0];
    find('[data-atlas-note]').textContent = boundary
      ? (length ? '一マスの盤には、一マスのタイルを置く一通り。' : '空の盤は、何も置かない一通り。')
      : atlasSteps[stage][1];
    previous.hidden = next.hidden = boundary;
    previous.setAttribute('aria-disabled', String(!stage));
    previous.textContent = stage === 2 ? '先頭を戻す' : '戻る';
    next.setAttribute('aria-disabled', String(stage === atlasSteps.length - 1));
    next.textContent = atlasSteps[stage + 1]?.[0] ?? '完了';
    find('[data-total]').hidden = !boundary && stage < 5;
    find('[data-total]').textContent = `${collection.original.length} 通り`;
    find('[data-equivalence]').hidden = stage !== 5;
    if (stage === 5) {
      find('[data-counts]').textContent = `全 ${collection.original.length} 通り ＝ ${collection.groups[0].target.length} 通り ＋ ${collection.groups[1].target.length} 通り`;
    }
  }

  function moveStage(direction) {
    const nextStage = stage + direction;
    if (length < 2 || nextStage < 0 || nextStage >= atlasSteps.length) return;
    const regroup = stage === 0 || nextStage === 0;
    const reflow = regroup && !reduced.matches;
    const before = reflow ? Array.from(specimens.values(), node => [node, node.getBoundingClientRect()]) : [];
    for (const node of specimens.values()) for (const animation of node.getAnimations()) animation.cancel();
    stage = nextStage;
    arrangeAtlas(regroup);
    for (const [node, rect] of before) {
      const { x, y } = node.getBoundingClientRect();
      node.animate([{transform:`translate(${rect.x-x}px,${rect.y-y}px)`}, {transform:'none'}], {
        duration: 420, easing: 'cubic-bezier(.2,.75,.3,1)',
      });
    }
  }

  function clearTimers() {
    timers.forEach(clearTimeout);
    timers = [];
  }

  function renderProof() {
    clearTimers();
    proof.dataset.phase = 'ready';
    restore.hidden = true;
    note.textContent = '';
    groups.querySelectorAll('[data-tiling]').forEach(row => row.setAttribute('aria-pressed', String(row.dataset.tiling === signature(selection))));
    const head = selection[0];
    find('[data-proof-caption]').textContent = head ? '先頭の一枚を押すと、残りが短い盤に移ります。' : '空の盤を埋める方法は、何も置かない一通りです。';
    if (!head) {
      proof.innerHTML = '<div class="ft-empty">空の敷き詰め</div>';
      return;
    }
    const frame = count => count ? '<i></i>'.repeat(count) : '<em class="ft-short-empty">空</em>';
    proof.style.setProperty('--length', length);
    const [first, ...tail] = positions(selection);
    const column = ({ start, size }) => `grid-column:${start + 1}/span ${size}`;
    proof.innerHTML = `<div class="ft-proof-lane" aria-label="${length}マスの盤">${frame(length)}</div>
      <div class="ft-proof-lane ft-short-lane" aria-label="${length - head}マスの盤">${frame(length - head)}</div>
      <div class="ft-proof-origin" aria-hidden="true">${[first, ...tail].map(tile => `<i style="${column(tile)}"></i>`).join('')}</div>
      <div class="ft-proof-pieces" data-tail-group style="--shift:${-head / length * 100}%">${tail.map(tile => `<span class="ft-piece ft-piece-${tile.size}" style="${column(tile)}" data-tail aria-hidden="true"></span>`).join('')}</div>
      <div class="ft-proof-pieces"><button type="button" class="ft-piece ft-piece-${head}" style="${column(first)}" data-head aria-label="先頭の${tileName(head)}を外す"></button></div>`;
  }

  function phase(value, message) {
    proof.dataset.phase = value;
    note.textContent = message;
  }

  function removeHead() {
    if (proof.dataset.phase !== 'ready') return;
    const head = selection[0], remainder = length - head;
    const button = proof.querySelector('[data-head]');
    button.setAttribute('aria-disabled', 'true');
    button.tabIndex = -1;
    const target = remainder ? `残った形を保ったまま、${remainder} マスの盤にそろえました。` : '短い盤は空です。何も置かない敷き詰めに対応します。';
    const align = () => {
      phase('aligned', target);
      restore.hidden = false;
      if (document.activeElement === button) restore.focus({ preventScroll: true });
    };
    if (reduced.matches) align();
    else {
      phase('removed', `先頭の${tileName(head)}が外れました。`);
      timers.push(setTimeout(align, 300));
    }
  }

  function dragPosition(event) {
    const cell = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-cell]');
    const index = cell && board.contains(cell) ? +cell.dataset.cell : null;
    cells().forEach(cell => {
      cell.classList.toggle('ft-drop', index !== null && +cell.dataset.cell >= index && +cell.dataset.cell < index + drag.size);
      cell.classList.toggle('ft-drop-blocked', index !== null && !fits(length, tiles, index, drag.size));
    });
    floating.style.left = `${event.clientX}px`;
    floating.style.top = `${event.clientY}px`;
    return index;
  }

  function finishDrag(event) {
    if (!drag || event.pointerId !== drag.id) return;
    if (drag.moving) {
      const start = event.type === 'pointerup' ? dragPosition(event) : null;
      if (start !== null) place(start, drag.size, false);
    }
    cells().forEach(cell => cell.classList.remove('ft-drop', 'ft-drop-blocked'));
    floating.hidden = true;
    drag = null;
  }

  root.addEventListener('pointerdown', event => {
    const pick = event.target.closest('[data-pick]');
    if (!pick || event.button !== 0 || drag) return;
    drag = { size: +pick.dataset.pick, id: event.pointerId, x: event.clientX, y: event.clientY, moving: false };
    pick.setPointerCapture(event.pointerId);
  }, { signal });

  root.addEventListener('pointermove', event => {
    if (!drag || event.pointerId !== drag.id) return;
    if (!drag.moving && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 6) return;
    drag.moving = true;
    selectSize(drag.size);
    floating.className = `ft-piece ft-piece-${drag.size} ft-float`;
    floating.style.width = `${drag.size * board.clientWidth / Math.max(1, length)}px`;
    floating.hidden = false;
    dragPosition(event);
  }, { signal });

  for (const name of ['pointerup','pointercancel','lostpointercapture']) root.addEventListener(name, finishDrag, { signal });
  root.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.matches('[data-pick]')) selectSize(+button.dataset.pick);
    if (button.matches('[data-cell]')) place(+button.dataset.cell, size, true);
    if (button.matches('[data-reset]')) {
      tiles = [];
      removedHead = null;
      renderGroups();
    }
    if (button.matches('[data-resize]')) {
      removedHead = null;
      length += +button.dataset.resize;
      tiles = tiles.filter(tile => tile.start + tile.size <= length);
      resizeControls();
      renderBoard();
      renderGroups();
    }
    if (button.matches('[data-step]')) moveStage(+button.dataset.step);
    if (button.matches('[data-tiling]')) {
      selection = collection.original.find(member => member.id === button.dataset.tiling).tiles;
      renderProof();
    }
    if (button.matches('[data-head]')) removeHead();
    if (button.matches('[data-restore]')) {
      renderProof();
      proof.querySelector('[data-head]').focus();
    }
  }, { signal });
  board.addEventListener('keydown', event => {
    const cell = event.target.closest('[data-cell]');
    if (!cell || !['ArrowRight','ArrowLeft'].includes(event.key)) return;
    event.preventDefault();
    cells()[+cell.dataset.cell + (event.key === 'ArrowRight' ? 1 : -1)]?.focus();
  }, { signal });

  const atlasPanel = find('.ft-atlas');
  atlasPanel.addEventListener('toggle', () => {
    if (!atlasPanel.open) renderProof();
  }, { signal });

  function resizeControls() {
    find('[data-length]').textContent = length;
    find('[data-resize="-1"]').disabled = length === 0;
    find('[data-resize="1"]').disabled = length === maximum;
  }

  resizeControls();
  renderBoard();
  renderGroups();
  await math.render(root);
  root.dataset.ready = 'true';
  return { destroy() { clearTimers(); listeners.abort(); root.replaceChildren(); delete root.dataset.ready; } };
}
