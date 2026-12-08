import { SIDE, AREA, colour, createBoard, pieceAt, adjacent, place, rotate, remove, cut, remaining } from './model.js';

const STEP = 60;
const span = SIDE * STEP;
const label = ['白', '黒'];
const geometry = cell => [cell % SIDE * STEP, Math.floor(cell / SIDE) * STEP];
const center = cell => geometry(cell).map(value => value + STEP / 2);
const unit = (a, b) => Math.min(a, b);

function domino([a, b], className = '') {
  const [x, y] = geometry(unit(a, b));
  const horizontal = Math.abs(a - b) === 1;
  const [width, height] = horizontal ? [STEP * 2, STEP] : [STEP, STEP * 2];
  const pips = [a, b].map(cell => {
    const [cx, cy] = center(cell);
    return `<circle class="mc-pip c${colour(cell)}" cx="${cx}" cy="${cy}" r="7"/>`;
  }).join('');
  return `<g class="mc-piece ${className}">
    <rect x="${x + 4}" y="${y + 4}" width="${width - 8}" height="${height - 8}" rx="8"/>
    <line x1="${x + (horizontal ? STEP : 11)}" y1="${y + (horizontal ? 11 : STEP)}" x2="${x + (horizontal ? STEP : STEP - 11)}" y2="${y + (horizontal ? STEP - 11 : STEP)}"/>
    ${pips}
  </g>`;
}

export async function mount(root, { math = window.SiteMath } = {}) {
  await math.ready;
  const events = new AbortController();
  const on = (element, type, handler) => element.addEventListener(type, handler, { signal: events.signal });
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let board = createBoard(), selected = null, active = 1, gesture = null;
  let rotationFrame = 0, observed = false;
  const flightAnimations = new Map();
  root.classList.add('mc-lab');
  root.innerHTML = `
    <div class="mc-stage">
      <div class="mc-tray">
        <svg class="mc-board" viewBox="0 0 ${span} ${span}" role="grid" aria-label="8 行 8 列のチェス盤">
          ${Array.from({ length: SIDE }, (_, row) => `<g role="row">${Array.from({ length: SIDE }, (_, col) => {
            const cell = row * SIDE + col;
            const [x, y] = geometry(cell);
            return `<rect class="mc-cell c${colour(cell)}" x="${x}" y="${y}" width="${STEP}" height="${STEP}" data-cell="${cell}" role="gridcell" tabindex="-1"/>`;
          }).join('')}</g>`).join('')}
          <g class="mc-ink" aria-hidden="true"><g data-holes></g><g data-pieces></g><g data-marks></g><g data-turn></g><g data-ghost></g></g>
        </svg>
      </div>
      <div class="mc-record" aria-label="まだ覆っていないマス">
        <div class="mc-record-title">残りのマス</div>
        ${label.map((text, index) => `<div class="mc-ledger c${index}">
          <div class="mc-ledger-title"><span><i aria-hidden="true"></i>${text}</span><b data-count="${index}"></b></div>
          <div class="mc-beads" aria-hidden="true">${Array.from({ length: AREA / 2 }, (_, cell) => `<i data-bead="${index}-${cell}"></i>`).join('')}</div>
        </div>`).join('')}
        <p class="mc-balance" data-balance></p>
      </div>
      <div class="mc-flights" aria-hidden="true"></div>
    </div>
    <p class="mc-next" data-next aria-live="polite"></p>
    <div class="mc-tools">
      <label>盤面 <select data-example-choice><option value="corners">対角の二マスを切る</option><option value="whole">切れ目のない盤</option><option value="pocket">白黒同数の切り抜き</option></select></label>
      <label><input type="checkbox" data-cut> マスの切り取り</label>
      <button type="button" data-reset>やり直す</button>
    </div>
    <details><summary>操作とキーボード</summary>
      <p>矢印キーでマスを選び、Enter で隣り合う二つのマスを順に押すとドミノを置けます。置いたドミノの片端を押すと、そこを軸に直角に回せる位置が現れます。端をもう一度押すか Delete キーを押すと、ドミノを外します。軸から行き先へなぞって回すこともできます。「マスの切り取り」を選ぶと、空きマスを押して切り取り、もう一度押して戻せます。Esc で選択を解除します。</p>
    </details>
    <details><summary>白黒の差から何が分かる？</summary>
      <p>ドミノは辺を共有する二マスだけを覆います。どちら向きでも白と黒を一マスずつ取り除くので、残りの白マス数と黒マス数の差は変わりません。敷き詰めた最後には両方がゼロです。始めの差がゼロでない盤では、どんな順序で置いてもそこへ到達できません。</p>
      <p data-tex="(W-1)-(B-1)=W-B" data-display="true"></p>
      <p>白黒が同数の盤でも、置けるとは限りません。「白黒同数の切り抜き」では左上のマスが孤立しています。隣へつながる場所を切ったり戻したりすると、盤の形も条件になることが分かります。</p>
    </details>`;
  const q = selector => root.querySelector(selector);
  const svg = q('.mc-board'), stage = q('.mc-stage'), announce = q('[data-next]');
  const cutMode = q('[data-cut]'), choice = q('[data-example-choice]');
  const cells = Array.from(svg.querySelectorAll('[data-cell]'));
  const counters = label.map((_, i) => q(`[data-count="${i}"]`));
  const beads = label.map((_, i) => Array.from(root.querySelectorAll(`[data-bead^="${i}-"]`)));

  function focusCell(cell, focus = false) {
    cells[active].tabIndex = -1;
    active = cell;
    cells[cell].tabIndex = 0;
    if (focus) cells[cell].focus({ preventScroll: true });
  }

  function render(message, spinPiece) {
    const counts = remaining(board);
    const [white, black] = counts;
    const total = white + black;
    const diff = white - black;
    root.dataset.remaining = `${white},${black}`;
    root.dataset.pieces = board.pieces.length;
    root.dataset.cuts = board.holes.size;
    root.dataset.outcome = diff ? 'different' : total ? 'equal' : board.holes.size === AREA ? 'empty' : 'covered';
    counters.forEach((counter, i) => {
      counter.textContent = counts[i];
      beads[i].forEach((bead, index) => bead.dataset.on = index < counts[i]);
    });
    q('[data-balance]').textContent = diff ? `${label[diff > 0 ? 0 : 1]}が ${Math.abs(diff)} マス多い${observed ? ' · 敷き詰められない' : ''}`
      : total ? '白黒同数 · 形も確かめよう' : board.holes.size === AREA ? '盤にマスがありません' : 'すべてのマスを覆いました';
    const occupied = new Map(board.pieces.flatMap(piece => piece.map(cell => [cell, piece])));
    cells.forEach((area, cell) => {
      const category = board.holes.has(cell) ? '切り抜き' : occupied.has(cell) ? 'ドミノの端' : '空き';
      area.dataset.kind = category;
      area.setAttribute('aria-label', `${Math.floor(cell / SIDE) + 1} 行 ${cell % SIDE + 1} 列、${label[colour(cell)]}、${category}`);
      area.setAttribute('aria-selected', String(selected === cell));
    });
    q('[data-holes]').innerHTML = [...board.holes].map(cell => {
      const [x, y] = geometry(cell);
      return `<path class="mc-hole" d="M${x + 24},${y + 24}l12 12m0-12-12 12"/>`;
    }).join('');
    q('[data-pieces]').innerHTML = board.pieces.filter(piece => piece !== spinPiece).map(piece => domino(piece)).join('');

    const chosenPiece = selected === null ? undefined : pieceAt(board, selected);
    const marks = selected === null ? [] : cells.flatMap((_, cell) => {
      if (!adjacent(selected, cell)) return [];
      const legal = chosenPiece ? rotate(board, selected, cell) : place(board, selected, cell);
      if (!legal) return [];
      const [cx, cy] = center(cell);
      return [`<circle cx="${cx}" cy="${cy}" r="10" class="mc-target"/>`];
    });
    if (selected !== null) {
      const [x, y] = geometry(selected);
      marks.push(`<rect x="${x + 3}" y="${y + 3}" width="54" height="54" rx="7" class="mc-selected"/>`);
    }
    q('[data-marks]').innerHTML = marks.join('');
    if (message) announce.textContent = message;
  }

  function showConsumption(pair) {
    if (reduced.matches) return;
    const base = stage.getBoundingClientRect();
    const counts = remaining(board);
    for (const cell of pair) {
      const tone = colour(cell);
      const source = cells[cell].getBoundingClientRect();
      const bead = beads[tone][counts[tone]];
      const sink = bead.getBoundingClientRect();
      const object = document.createElement('i');
      object.className = `mc-flying c${tone}`;
      object.style.left = `${source.x + source.width / 2 - base.x}px`;
      object.style.top = `${source.y + source.height / 2 - base.y}px`;
      q('.mc-flights').append(object);
      const dx = sink.x + sink.width / 2 - source.x - source.width / 2;
      const dy = sink.y + sink.height / 2 - source.y - source.height / 2;
      const turn = tone === 0 ? -16 : 16;
      const flight = object.animate([
        { transform: 'translate(-50%,-50%) scale(1)', opacity: 1 },
        { transform: `translate(calc(-50% + ${dx * .55}px),calc(-50% + ${dy * .52 + turn}px)) scale(.8)`, opacity: 1, offset: .65 },
        { transform: `translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px)) scale(.45)`, opacity: 0 },
      ], { duration: 530, easing: 'ease-in-out' });
      flightAnimations.get(bead)?.cancel();
      flightAnimations.set(bead, flight);
      bead.dataset.arriving = 'true';
      const finish = () => {
        object.remove();
        if (flightAnimations.get(bead) === flight) {
          flightAnimations.delete(bead);
          delete bead.dataset.arriving;
        }
      };
      flight.onfinish = flight.oncancel = finish;
    }
  }

  function endTurn() {
    cancelAnimationFrame(rotationFrame);
    rotationFrame = 0;
    q('[data-turn]').replaceChildren();
  }

  function showTurn(oldPiece, pivot, target) {
    const end = oldPiece.find(cell => cell !== pivot);
    const [x, y] = center(pivot), [a, b] = center(end), [c, d] = center(target);
    const direction = Math.sign((a - x) * (d - y) - (b - y) * (c - x));
    const turning = q('[data-turn]');
    turning.innerHTML = domino(oldPiece);
    const moving = turning.firstElementChild;
    const started = performance.now();
    function frame(now) {
      const progress = Math.min((now - started) / 210, 1);
      moving.setAttribute('transform', `rotate(${direction * 90 * (1 - (1 - progress) ** 2)},${x},${y})`);
      if (progress < 1) rotationFrame = requestAnimationFrame(frame);
      else { endTurn(); render(); }
    }
    rotationFrame = requestAnimationFrame(frame);
  }

  function activate(from, to = from) {
    endTurn();
    focusCell(to);
    if (cutMode.checked) {
      const result = cut(board, to);
      if (result) { board = result; observed = true; }
      selected = null;
      render(!result ? 'このマスのドミノを外してから切り取ります。'
        : board.holes.has(to) ? `${label[colour(to)]}マスを一つ切り抜いた。` : `${label[colour(to)]}マスを一つ戻した。`);
      return;
    }
    const anchor = from !== to ? from : selected;
    const oldPiece = pieceAt(board, anchor);
    if (from !== to && board.holes.has(from)) {
      render('切り抜いたマスにはドミノを置けません。');
      return;
    }
    if (oldPiece && anchor === to) {
      board = remove(board, to);
      selected = null;
      render('ドミノを外した。白と黒が一マスずつ戻る。');
    } else if (anchor !== null && anchor !== to && !board.holes.has(to) && !pieceAt(board, to)) {
      const next = oldPiece ? rotate(board, anchor, to) : place(board, anchor, to);
      if (next) {
        board = next;
        observed = true;
        selected = null;
        const turning = oldPiece && !reduced.matches;
        render(oldPiece ? '直角に回した。残りのマス数は同じ。' : '白と黒を一マスずつ覆った。', turning ? pieceAt(board, anchor) : null);
        if (turning) showTurn(oldPiece, anchor, to);
        if (!oldPiece) showConsumption([anchor, to]);
      } else {
        selected = anchor;
        render(oldPiece ? '金色の丸で示したマスへ回せます。' : '辺で接するマスを選びます。');
      }
    } else if (board.holes.has(to)) {
      render('切り抜いたマスです。');
    } else if (anchor === to && !oldPiece) {
      selected = null;
      render('選択を解除した。');
    } else {
      selected = to;
      render(pieceAt(board, to) ? '金色の丸へ回すか、同じ端を押して外します。' : '金色の丸を押して置きます。');
    }
  }

  function hit(event) {
    const box = svg.getBoundingClientRect();
    const x = Math.floor(SIDE * (event.clientX - box.x) / box.width);
    const y = Math.floor(SIDE * (event.clientY - box.y) / box.height);
    return x >= 0 && x < SIDE && y >= 0 && y < SIDE ? y * SIDE + x : null;
  }
  on(svg, 'pointerdown', event => {
    const from = hit(event);
    if (!event.isPrimary || event.button !== 0 || from === null) return;
    event.preventDefault();
    gesture = { from, id: event.pointerId };
    svg.setPointerCapture(event.pointerId);
  });
  on(svg, 'pointermove', event => {
    if (gesture?.id !== event.pointerId || cutMode.checked) return;
    const to = hit(event);
    const { from } = gesture;
    const valid = to !== null && (pieceAt(board, from) ? rotate(board, from, to) : place(board, from, to));
    q('[data-ghost]').innerHTML = valid ? domino([from, to], 'mc-ghost') : '';
  });
  function clearGesture() {
    gesture = null;
    q('[data-ghost]').replaceChildren();
  }
  on(svg, 'pointerup', event => {
    if (gesture?.id !== event.pointerId) return;
    const to = hit(event);
    const { from } = gesture;
    clearGesture();
    if (to !== null) activate(from, to);
  });
  on(svg, 'pointercancel', clearGesture);
  on(svg, 'click', event => {
    const cell = event.target.dataset.cell;
    if (event.detail === 0 && cell !== undefined) activate(Number(cell));
  });
  on(svg, 'keydown', event => {
    const from = Number(event.target.dataset.cell);
    if (!Number.isInteger(from)) return;
    const moves = {
      ArrowUp: from >= SIDE ? from - SIDE : from,
      ArrowDown: from < AREA - SIDE ? from + SIDE : from,
      ArrowLeft: from % SIDE ? from - 1 : from,
      ArrowRight: from % SIDE < SIDE - 1 ? from + 1 : from,
    };
    if (event.key in moves) focusCell(moves[event.key], true);
    else if (event.key === 'Enter' || event.key === ' ') activate(from);
    else if (event.key === 'Delete' || event.key === 'Backspace') {
      const next = remove(board, from);
      if (next) {
        endTurn();
        board = next;
        selected = null;
        render('ドミノを外した。白と黒が一マスずつ戻る。');
      }
    } else if (event.key === 'Escape') {
      endTurn();
      selected = null;
      render('選択を解除した。');
    } else return;
    event.preventDefault();
  });

  function reset() {
    endTurn();
    clearGesture();
    board = createBoard(choice.value);
    observed = false;
    selected = null;
    cutMode.checked = false;
    for (const flight of flightAnimations.values()) flight.cancel();
    focusCell(choice.value === 'corners' ? 1 : 0);
    render('一枚置くと、白と黒の残りはどう変わる？');
  }
  on(q('[data-reset]'), 'click', reset);
  on(choice, 'change', reset);
  on(cutMode, 'change', () => {
    endTurn();
    selected = null;
    render(cutMode.checked ? '空きマスを押して切り抜く。穴を押すと戻せます。' : '隣り合う二マスにドミノを置く。');
  });
  on(reduced, 'change', () => {
    if (!reduced.matches) return;
    endTurn();
    for (const flight of flightAnimations.values()) flight.cancel();
    render();
  });
  reset();
  await math.render(root);
  root.dataset.ready = 'true';
  return { destroy() {
    events.abort();
    endTurn();
    for (const flight of flightAnimations.values()) flight.cancel();
    root.replaceChildren();
    delete root.dataset.ready;
  } };
}
