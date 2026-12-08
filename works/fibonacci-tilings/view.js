import { enumerate, fits, maximum, occupied, positions } from './model.js';

const tileName = size => size === 1 ? '一マス' : '二マス';
const signature = tiles => tiles.join('');
const readTiling = tiling => tiling.length ? tiling.map(tileName).join('、') : '空の敷き詰め';

function strip(length, tiles) {
  return `<span aria-hidden="true" class="ft-strip" style="--columns:${Math.max(1, length)}">${positions(tiles).map(({start, size}) => `<b class="ft-piece ft-piece-${size}" style="grid-column:${start + 1}/span ${size}"></b>`).join('')}${length ? '' : '<em>空</em>'}</span>`;
}

export async function mount(root, { math = window.SiteMath } = {}) {
  await math.ready;
  const listeners = new AbortController();
  const { signal } = listeners;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let length = 5, tiles = [], size = 1, drag = null, choices = enumerate(length);
  let selection = choices[0], timers = [];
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
      <summary>すべての敷き詰め <span data-total></span></summary>
      <section class="ft-demonstration" aria-label="先頭を外す実験">
        <p data-proof-caption>先頭の一枚を押すと、残りが短い盤に移ります。</p>
        <div class="ft-proof" data-proof></div>
        <div class="ft-observe"><span data-proof-note role="status"></span><button type="button" data-restore hidden>先頭を戻す</button></div>
      </section>
      <div class="ft-groups" data-groups></div>
    </details>
    <details class="ft-explanation">
      <summary>数がつながる理由</summary>
      <p>先頭が一マスなら、外したあとに残るのは一マス短い盤の敷き詰め。先頭が二マスなら、二マス短い盤の敷き詰め。外した種類のタイルを付け直せば、元の敷き詰めへ戻れます。</p>
      <div data-tex="a_n=a_{n-1}+a_{n-2}\\quad(n\\ge 2)" data-display="true"></div>
      <p>空の盤は、何も置かない一通りで埋まります。一マスの盤も一通りです。この二つを初めとして、盤の敷き詰めの数には次の関係が成り立ちます。</p>
      <div data-tex="a_0=a_1=1,\\qquad a_n=F_{n+1}" data-display="true"></div>
    </details>
  </section>`;
  const find = selector => root.querySelector(selector);
  const board = find('[data-board]'), state = find('[data-state]'), floating = find('[data-float]');
  const proof = find('[data-proof]'), note = find('[data-proof-note]'), restore = find('[data-restore]');
  const groups = find('[data-groups]');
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
    if (layer) layer.innerHTML = tiles.map(tile => `<span class="ft-piece ft-piece-${tile.size}" style="grid-column:${tile.start + 1}/span ${tile.size}"></span>`).join('');
    const remaining = length - tiles.reduce((sum, tile) => sum + tile.size, 0);
    root.dataset.remaining = remaining;
    state.textContent = message ?? (remaining
      ? `あと ${remaining} マス${tiles.length ? '。置いたタイルは押すと外せます。' : ''}`
      : '隙間なく埋まりました。');
    const completed = remaining === 0 ? signature([...tiles].sort((a,b) => a.start - b.start).map(tile => tile.size)) : null;
    groups.querySelectorAll('[data-tiling]').forEach(row => {
      row.classList.toggle('ft-your-row', row.dataset.tiling === completed);
    });
  }

  function place(start, tileSize, canRemove) {
    const existing = occupied(tiles, start);
    if (existing && canRemove) {
      tiles = tiles.filter(tile => tile !== existing);
      updateBoard();
    } else if (fits(length, tiles, start, tileSize)) {
      tiles = [...tiles, { start, size: tileSize }];
      updateBoard();
    } else {
      updateBoard(`${tileName(tileSize)}のタイルが入る空きマスを選んでください。`);
    }
  }

  function renderGroups() {
    choices = enumerate(length);
    find('[data-total]').textContent = `${choices.length} 通り`;
    const groupSizes = length === 0 ? [0] : [1, 2].filter(group => group <= length);
    groups.innerHTML = groupSizes.map(group => {
      const members = choices.filter(choice => (choice[0] ?? 0) === group);
      return `<section class="ft-group" aria-label="${group ? tileName(group) + 'から始まる' : '空の敷き詰め'}">
        <h3>${group ? `先頭が${tileName(group)}` : '空の敷き詰め'}<span>${members.length} 通り</span></h3>
        <div class="ft-specimens" style="--length:${Math.max(1,length)}">${members.map(tiling => `<button type="button" data-tiling="${signature(tiling)}" aria-label="${readTiling(tiling)}" aria-pressed="false">${strip(length, tiling)}</button>`).join('')}</div>
      </section>`;
    }).join('');
    selection = choices[0];
    renderProof();
    updateBoard();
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
      updateBoard();
    }
    if (button.matches('[data-resize]')) {
      length += +button.dataset.resize;
      tiles = tiles.filter(tile => tile.start + tile.size <= length);
      resizeControls();
      renderBoard();
      renderGroups();
    }
    if (button.matches('[data-tiling]')) {
      selection = choices.find(choice => signature(choice) === button.dataset.tiling);
      renderProof();
      const first = proof.querySelector('[data-head]');
      if (first) first.focus();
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

  const atlas = find('.ft-atlas');
  atlas.addEventListener('toggle', () => {
    if (!atlas.open) renderProof();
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
