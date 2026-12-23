import { SIDE, colour, createStudyBoard, pieceAt, adjacent, isIsolated, place, rotate, remove, cut, remaining, isStuck } from './model.js';

const STEP = 60;
const label = ['白', '黒'];
const geometry = (cell, side) => [cell % side * STEP, Math.floor(cell / side) * STEP];
const center = (cell, side) => geometry(cell, side).map(value => value + STEP / 2);
const examples = { whole: '普通の盤', corners: '角を抜いた盤', pocket: '穴のある盤' };
const unit = (a, b) => Math.min(a, b);

function domino([a, b], side, className = '') {
  const [x, y] = geometry(unit(a, b), side);
  const horizontal = Math.abs(a - b) === 1;
  const [width, height] = horizontal ? [STEP * 2, STEP] : [STEP, STEP * 2];
  const pips = [a, b].map(cell => {
    const [cx, cy] = center(cell, side);
    return `<circle class="mc-pip c${colour(cell, side)}" cx="${cx}" cy="${cy}" r="7"/>`;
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
  let board, selected = null, active = 0, gesture = null;
  let side = 4, example = 'whole', cells = [], beads = [];
  let colourOpen = false, comparing = false;
  let rotationFrame = 0, lastPair = null, lastChange = null;
  const boards = new Map();
  const flightAnimations = new Map();
  root.classList.add('mc-lab');
  root.innerHTML = `
    <div class="mc-scenes" role="group" aria-label="盤の例">
      ${Object.entries(examples).map(([value, text]) => `<button type="button" data-example-choice="${value}" aria-pressed="${value === example}">${text}</button>`).join('')}
    </div>
    <div class="mc-stage">
      <div>
        <div class="mc-tray" data-work-surface="ドミノを置く盤">
          <svg class="mc-board" role="grid">
            <g data-cells></g>
            <g class="mc-ink" aria-hidden="true"><g data-holes></g><g data-pieces></g><g data-marks></g><g data-turn></g><g data-ghost></g></g>
          </svg>
        </div>
        <p class="mc-next" data-next aria-live="polite"></p>
      </div>
      <div class="mc-investigate">
        <button class="mc-disclosure" type="button" data-colour aria-expanded="false">色ごとの残りを見る</button>
        <div class="mc-record" data-record aria-label="まだ覆っていないマス" hidden>
          ${label.map((text, index) => `<div class="mc-ledger c${index}">
            <div class="mc-ledger-title"><span><i aria-hidden="true"></i>${text}</span><b data-count="${index}"></b></div>
            <div class="mc-beads" data-beads="${index}" aria-hidden="true"></div>
          </div>`).join('')}
          <button class="mc-disclosure" type="button" data-compare aria-expanded="false">二色の差を比べる</button>
          <p class="mc-balance" data-balance aria-live="polite" hidden></p>
        </div>
        <div class="mc-tools">
          <label>盤の広さ <select data-size><option value="4">4 × 4</option><option value="8">8 × 8</option></select></label>
          <label class="mc-edit"><input type="checkbox" data-cut> マスの切り取り</label>
          <button type="button" data-reset>やり直す</button>
        </div>
      </div>
      <div class="mc-flights" aria-hidden="true"></div>
    </div>
    <details><summary>操作とキーボード</summary>
      <p>矢印キーでマスを選び、Enter で隣り合う二つのマスを順に押すとドミノを置けます。置いたドミノの片端を押すと、そこを軸に直角に回せる位置が現れます。端をもう一度押すか Delete キーを押すと、ドミノを外します。軸から行き先へなぞって回すこともできます。「マスの切り取り」を選ぶと、空きマスを押して切り取り、もう一度押して戻せます。Esc で選択を解除します。</p>
    </details>
    `;
  const q = selector => root.querySelector(selector);
  const svg = q('.mc-board'), stage = q('.mc-stage'), announce = q('[data-next]');
  const cutMode = q('[data-cut]'), sizeChoice = q('[data-size]');
  const counters = label.map((_, i) => q(`[data-count="${i}"]`));
  const sceneButtons = [...root.querySelectorAll('[data-example-choice]')];

  function buildGrid() {
    const span = side * STEP;
    svg.setAttribute('viewBox', `0 0 ${span} ${span}`);
    svg.setAttribute('aria-label', `${side} 行 ${side} 列のチェス盤`);
    q('[data-cells]').innerHTML = Array.from({ length: side }, (_, row) =>
      `<g role="row">${Array.from({ length: side }, (_, col) => {
        const cell = row * side + col;
        const [x, y] = geometry(cell, side);
        return `<rect class="mc-cell c${colour(cell, side)}" x="${x}" y="${y}" width="${STEP}" height="${STEP}" data-cell="${cell}" role="gridcell" tabindex="-1"/>`;
      }).join('')}</g>`).join('');
    cells = [...svg.querySelectorAll('[data-cell]')];
    active = 0;
    beads = label.map((_, tone) => {
      const rack = q(`[data-beads="${tone}"]`);
      rack.style.setProperty('--mc-columns', side === 4 ? '8' : '16');
      rack.innerHTML = Array.from({ length: side * side / 2 }, () => '<i></i>').join('');
      return [...rack.children];
    });
  }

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
    boards.set(`${example}-${side}`, board);
    root.dataset.side = side;
    root.dataset.exampleCase = example;
    root.dataset.editing = cutMode.checked;
    root.dataset.difference = comparing && colourOpen;
    q('[data-colour]').setAttribute('aria-expanded', colourOpen);
    q('[data-record]').hidden = !colourOpen;
    q('[data-compare]').setAttribute('aria-expanded', comparing);
    q('[data-balance]').hidden = !comparing;
    root.dataset.remaining = `${white},${black}`;
    root.dataset.pieces = board.pieces.length;
    root.dataset.cuts = board.holes.size;
    root.dataset.outcome = diff ? 'different' : total ? 'equal' : board.holes.size === side * side ? 'empty' : 'covered';
    const paired = Math.min(white, black);
    counters.forEach((counter, i) => {
      counter.textContent = counts[i];
      const excess = counts[i] - paired;
      beads[i].forEach((bead, index) => {
        const unpaired = comparing && index >= beads[i].length - excess;
        bead.dataset.on = unpaired || index < (comparing ? paired : counts[i]);
        bead.dataset.unpaired = unpaired;
      });
    });
    const balance = q('[data-balance]');
    if (!total) balance.textContent = board.holes.size ? '残りは両方ともゼロ。' : '白黒ともに残りなし。';
    else if (diff) {
      const explanation = lastChange === 'cut' ? '盤の形を変えると差も変わる。'
        : lastChange === 'piece' ? 'ドミノを動かしても差は同じ。' : '片方の色が余る。';
      balance.textContent = `${label[diff > 0 ? 0 : 1]}が ${Math.abs(diff)} マス多い。 ${explanation} 敷き詰めるには差が 0 である必要がある。`;
    } else balance.textContent = lastChange === 'cut'
      ? '差は 0。盤を変えると差も変わることがある。'
      : '差は 0。各マスに隣があるか見てみよう。';
    const occupied = new Map(board.pieces.flatMap(piece => piece.map(cell => [cell, piece])));
    cells.forEach((area, cell) => {
      const category = board.holes.has(cell) ? '切り抜き' : occupied.has(cell) ? 'ドミノの端' : '空き';
      area.dataset.kind = category;
      area.setAttribute('aria-label', `${Math.floor(cell / side) + 1} 行 ${cell % side + 1} 列、${label[colour(cell, side)]}、${category}`);
      area.setAttribute('aria-selected', String(selected === cell));
    });
    q('[data-holes]').innerHTML = [...board.holes].map(cell => {
      const [x, y] = geometry(cell, side);
      return `<path class="mc-hole" d="M${x + 24},${y + 24}l12 12m0-12-12 12"/>`;
    }).join('');
    q('[data-pieces]').innerHTML = board.pieces.filter(piece => piece !== spinPiece).map(piece => domino(piece, side)).join('');

    const chosenPiece = selected === null ? undefined : pieceAt(board, selected);
    const marks = selected === null ? [] : cells.flatMap((_, cell) => {
      if (!adjacent(selected, cell, side)) return [];
      const legal = chosenPiece ? rotate(board, selected, cell) : place(board, selected, cell);
      if (!legal) return [];
      const [cx, cy] = center(cell, side);
      return [`<circle cx="${cx}" cy="${cy}" r="10" class="mc-target"/>`];
    });
    if (selected !== null) {
      const [x, y] = geometry(selected, side);
      marks.push(`<rect x="${x + 3}" y="${y + 3}" width="54" height="54" rx="7" class="mc-selected"/>`);
    }
    if (selected !== null && isIsolated(board, selected)) {
      const [x, y] = center(selected, side);
      marks.push(`<circle cx="${x}" cy="${y}" r="15" class="mc-isolated"/>`);
    }
    if (colourOpen) cells.forEach((_, cell) => {
      const [cx, cy] = center(cell, side);
      const tone = colour(cell, side);
      if (!board.holes.has(cell) && !occupied.has(cell)) {
        marks.push('<circle class="mc-counted c'+tone+'" data-counted="'+cell+'" cx="'+cx+'" cy="'+cy+'" r="5"/>');
      }
      if (lastPair?.includes(cell) && occupied.has(cell)) {
        marks.push('<circle class="mc-just-covered c'+tone+'" data-consumed="'+cell+'" cx="'+cx+'" cy="'+cy+'" r="15"/>');
      }
    });
    q('[data-marks]').innerHTML = marks.join('');
    if (message) announce.textContent = message;
  }

  function deadEnd() {
    const [white, black] = remaining(board);
    const rest = [white && `白 ${white} マス`, black && `黒 ${black} マス`].filter(Boolean).join('と');
    return white === black
      ? `もう置けない。残ったのは${rest}。ドミノを外して並べ直すと、埋まるだろうか。`
      : `もう置けない。残ったのは${rest}。別の並べ方なら、${white > black ? '白' : '黒'}の余りは減るだろうか。`;
  }

  function showConsumption(pair) {
    if (reduced.matches || !colourOpen) return;
    const base = stage.getBoundingClientRect();
    const counts = remaining(board);
    for (const cell of pair) {
      const tone = colour(cell, side);
      const source = cells[cell].getBoundingClientRect();
      const bead = beads[tone][comparing ? Math.min(...counts) : counts[tone]];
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
    const [x, y] = center(pivot, side), [a, b] = center(end, side), [c, d] = center(target, side);
    const direction = Math.sign((a - x) * (d - y) - (b - y) * (c - x));
    const turning = q('[data-turn]');
    turning.innerHTML = domino(oldPiece, side);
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
      if (result) {
        cancelFlights();
        board = result;
        lastChange = 'cut';
        lastPair = null;
      }
      selected = null;
      render(!result ? 'このマスのドミノを外してから切り取ります。'
        : board.holes.has(to) ? `${label[colour(to, side)]}マスを一つ切り抜いた。` : `${label[colour(to, side)]}マスを一つ戻した。`);
      return;
    }
    const anchor = from !== to ? from : selected;
    const oldPiece = pieceAt(board, anchor);
    if (from !== to && board.holes.has(from)) {
      render('切り抜いたマスにはドミノを置けません。');
      return;
    }
    if (oldPiece && anchor === to) {
      cancelFlights();
      board = remove(board, to);
      lastChange = 'piece';
      lastPair = null;
      selected = null;
      render(colourOpen ? 'ドミノを外した。白と黒が一マスずつ戻る。' : 'ドミノを外した。');
    } else if (anchor !== null && anchor !== to && !board.holes.has(to) && !pieceAt(board, to)) {
      const next = oldPiece ? rotate(board, anchor, to) : place(board, anchor, to);
      if (next) {
        cancelFlights();
        board = next;
        lastChange = 'piece';
        lastPair = oldPiece ? null : [anchor, to];
        selected = null;
        const turning = oldPiece && !reduced.matches;
        const message = oldPiece ? '直角に回した。' : colourOpen ? '白と黒を一マスずつ覆った。' : 'ドミノを一枚置いた。';
        const covered = !remaining(board).some(Boolean);
        const stuck = !covered && isStuck(board);
        // The first dead end opens the tally: from then on, both rows shrink
        // together while the unmatched beads stay where they are.
        if (stuck) colourOpen = comparing = true;
        render(covered ? 'すべてのマスを覆いました。' : stuck ? deadEnd() : message, turning ? pieceAt(board, anchor) : null);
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
      const message = isIsolated(board, to) ? 'このマスの上下左右は、穴か盤の外。ドミノのもう片端を置けません。'
        : pieceAt(board, to) ? '金色の丸へ回すか、同じ端を押して外します。'
        : '金色の丸を押して置きます。';
      render(message);
    }
  }

  function hit(event) {
    const box = svg.getBoundingClientRect();
    const x = Math.floor(side * (event.clientX - box.x) / box.width);
    const y = Math.floor(side * (event.clientY - box.y) / box.height);
    return x >= 0 && x < side && y >= 0 && y < side ? y * side + x : null;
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
    q('[data-ghost]').innerHTML = valid ? domino([from, to], side, 'mc-ghost') : '';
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
      ArrowUp: from >= side ? from - side : from,
      ArrowDown: from < side * (side - 1) ? from + side : from,
      ArrowLeft: from % side ? from - 1 : from,
      ArrowRight: from % side < side - 1 ? from + 1 : from,
    };
    if (event.key in moves) focusCell(moves[event.key], true);
    else if (event.key === 'Enter' || event.key === ' ') activate(from);
    else if (event.key === 'Delete' || event.key === 'Backspace') {
      const next = remove(board, from);
      if (next) {
        endTurn();
        cancelFlights();
        board = next;
        lastChange = 'piece';
        lastPair = null;
        selected = null;
        render(colourOpen ? 'ドミノを外した。白と黒が一マスずつ戻る。' : 'ドミノを外した。');
      }
    } else if (event.key === 'Escape') {
      endTurn();
      selected = null;
      render('選択を解除した。');
    } else return;
    event.preventDefault();
  });

  function cancelFlights() {
    for (const [bead, flight] of flightAnimations) {
      flight.cancel();
      delete bead.dataset.arriving;
    }
    flightAnimations.clear();
    q('.mc-flights').replaceChildren();
  }

  function openBoard(reset = false) {
    endTurn();
    clearGesture();
    cancelFlights();
    const previousSide = board?.side;
    const key = `${example}-${side}`;
    board = (!reset && boards.get(key)) || createStudyBoard(example, side);
    lastChange = null;
    lastPair = null;
    selected = null;
    cutMode.checked = false;
    if (side !== previousSide) buildGrid();
    sceneButtons.forEach(button => button.setAttribute('aria-pressed', button.dataset.exampleChoice === example));
    focusCell(example === 'corners' ? 1 : 0);
    const question = {
      whole: 'どんな並べ方なら残りを覆えるだろう。',
      corners: '角が二つ欠けた盤でも、同じように置いてみよう。',
      pocket: '穴の近くで、ドミノが置ける相手を探そう。',
    };
    render(question[example]);
  }
  on(q('[data-reset]'), 'click', () => openBoard(true));
  for (const button of sceneButtons) on(button, 'click', () => {
    if (example === button.dataset.exampleChoice) return;
    example = button.dataset.exampleChoice;
    openBoard();
  });
  on(sizeChoice, 'change', () => {
    side = Number(sizeChoice.value) === SIDE ? SIDE : 4;
    openBoard();
  });
  on(q('[data-colour]'), 'click', () => {
    colourOpen = !colourOpen;
    cancelFlights();
    render();
    if (colourOpen && lastPair && board.pieces.some(piece => piece[0] === lastPair[0] && piece[1] === lastPair[1])) {
      showConsumption(lastPair);
    }
  });
  on(q('[data-compare]'), 'click', () => {
    comparing = !comparing;
    cancelFlights();
    render();
  });
  on(cutMode, 'change', () => {
    endTurn();
    selected = null;
    render(cutMode.checked ? '空きマスを押して切り抜く。穴を押すと戻せます。' : '隣り合う二マスにドミノを置く。');
  });
  on(reduced, 'change', () => {
    if (!reduced.matches) return;
    endTurn();
    cancelFlights();
    render();
  });
  openBoard();
  await math.render(root);
  root.dataset.ready = 'true';
  return { destroy() {
    events.abort();
    endTurn();
    cancelFlights();
    root.replaceChildren();
    delete root.dataset.ready;
  } };
}
