import { burningAddition, burningTest, composeSand, fireOne, firingWave, sandIdentity } from '../model.js';

const COLORS = ['#27353a', '#4a696a', '#85a08a', '#d1bf83', '#f4e2a9'];
const SAME = (a, b) => a.every((value, index) => value === b[index]);

function drawBoard(canvas, board, side, { active = [], cursor = -1, marked, differences } = {}) {
  const context = canvas.getContext('2d');
  const pitch = canvas.width / side;
  const firing = new Set(active);
  for (let index = 0; index < board.length; index++) {
    const x = (index % side) * pitch;
    const y = Math.floor(index / side) * pitch;
    context.fillStyle = COLORS[Math.min(4, board[index])];
    context.fillRect(x, y, pitch - 3, pitch - 3);
    if (!marked || marked.has(index)) {
      context.fillStyle = board[index] <= 1 ? '#f8f5e8' : '#283132';
      for (let grain = 0; grain < Math.min(board[index], 4); grain++) {
        const px = x + pitch * (0.36 + (grain % 2) * 0.25);
        const py = y + pitch * (0.36 + Math.floor(grain / 2) * 0.25);
        context.beginPath();
        context.arc(px, py, pitch * 0.052, 0, 2 * Math.PI);
        context.fill();
      }
    } else {
      context.fillStyle = '#11141a92';
      context.fillRect(x, y, pitch - 3, pitch - 3);
    }
    if (firing.has(index) || index === cursor || differences?.has(index)) {
      context.strokeStyle = firing.has(index) ? '#fff9e7'
        : index === cursor ? '#172933' : '#da783d';
      context.lineWidth = pitch * (index === cursor ? 0.075 : 0.045);
      context.strokeRect(x + 5, y + 5, pitch - 13, pitch - 13);
    }
  }
}

function pointerCell(event, canvas, side) {
  const bounds = canvas.getBoundingClientRect();
  const col = Math.max(0, Math.min(side - 1, Math.floor((event.clientX - bounds.left) * side / bounds.width)));
  const row = Math.max(0, Math.min(side - 1, Math.floor((event.clientY - bounds.top) * side / bounds.height)));
  return row * side + col;
}

function activateBoard(canvas, side, update, inspect, signal) {
  let cursor = Math.floor(side * side / 2);
  canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    cursor = pointerCell(event, canvas, side);
    update(cursor);
  }, { signal });
  canvas.addEventListener('keydown', (event) => {
    const col = cursor % side, row = Math.floor(cursor / side);
    const directions = { ArrowUp: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowDown: [0, 1] };
    if (event.key === 'Enter' || event.key === ' ') update(cursor);
    else if (directions[event.key]) {
      const [dx, dy] = directions[event.key];
      const a = Math.max(0, Math.min(side - 1, col + dx));
      const b = Math.max(0, Math.min(side - 1, row + dy));
      cursor = b * side + a;
      inspect(cursor);
    } else return;
    event.preventDefault();
  }, { signal });
}

export function orderLaboratory(root, signal, reduced) {
  const side = 7;
  const field = root.querySelector('[data-order-input]');
  const left = root.querySelector('[data-order-left]');
  const right = root.querySelector('[data-order-right]');
  const note = root.querySelector('[data-order-note]');
  const play = root.querySelector('[data-order-play]');
  const oneStep = root.querySelector('[data-order-step]');
  const seed = () => Array(side ** 2).fill(3).map((height, index) => height + Number(index === 24));
  let board = seed(), a, b, countsA, countsB, selected = 24;
  let firedA = -1, firedB = -1, lostA = 0, lostB = 0;
  let playing = false, timer = 0, hasDiverged = false;

  function paint() {
    const differences = new Set(a.flatMap((height, index) => height !== b[index] ? [index] : []));
    drawBoard(field, board, side, { cursor: selected });
    drawBoard(left, a, side, { active: [firedA], differences });
    drawBoard(right, b, side, { active: [firedB], differences });
    const finished = !a.some(v => v >= 4) && !b.some(v => v >= 4);
    root.dataset.orderState = finished ? 'finished' : 'pending';
    root.dataset.orderSame = finished ? String(!differences.size && SAME(countsA, countsB) && lostA === lostB) : '';
    if (finished) {
      note.textContent = root.dataset.orderSame === 'true'
        ? '安定後、配置・各マスの崩れた回数・流出した砂がすべて一致しました。'
        : '比較の結果が一致しません。';
    } else if (differences.size) {
      hasDiverged = true;
      note.textContent = '橙枠のマスは、途中の配置が異なる場所です。';
    }
    root.dataset.orderDiverged = String(hasDiverged);
    return finished;
  }

  function setPlaying(value) {
    playing = value;
    clearTimeout(timer);
    play.textContent = value ? '比較を止める' : '二つの順で崩す';
  }

  function reset() {
    setPlaying(false);
    a = b = board;
    countsA = board.map(() => 0);
    countsB = board.map(() => 0);
    firedA = firedB = -1;
    lostA = lostB = 0;
    hasDiverged = false;
    note.textContent = '中央には一粒落としてあります。好きな場所にも砂を置けます。';
    paint();
  }

  function tick() {
    const first = fireOne(a, side);
    const second = fireOne(b, side, true);
    a = first.board;
    b = second.board;
    firedA = first.fired;
    firedB = second.fired;
    if (firedA >= 0) countsA[firedA]++;
    if (firedB >= 0) countsB[firedB]++;
    lostA += first.lost;
    lostB += second.lost;
  }

  function run() {
    // Eight legal choices remain individually ordered, but only the
    // last is outlined per drawn frame. One Step exposes every choice.
    for (let i = 0; i < 8; i++) tick();
    if (paint()) setPlaying(false);
    if (playing) timer = setTimeout(run, 70);
  }

  play.addEventListener('click', () => {
    if (playing) { setPlaying(false); return; }
    if (root.dataset.orderState === 'finished') reset();
    if (reduced.matches) {
      while (a.some(v => v >= 4) || b.some(v => v >= 4)) {
        tick();
        hasDiverged ||= !SAME(a, b);
      }
      paint();
      return;
    }
    setPlaying(true);
    run();
  }, { signal });
  oneStep.addEventListener('click', () => {
    if (root.dataset.orderState === 'finished') reset();
    setPlaying(false);
    tick();
    paint();
  }, { signal });
  root.querySelector('[data-order-reset]').addEventListener('click', () => { board = seed(); reset(); }, { signal });
  activateBoard(field, side, (cell) => {
    board = board.map((value, index) => index === cell ? value + 1 : value);
    selected = cell;
    reset();
    note.textContent = '選んだマスに一粒加えました。二つの順の出発点は同じです。';
  }, (cell) => {
    selected = cell;
    paint();
    note.textContent = `${Math.floor(cell / side) + 1}行${cell % side + 1}列 · ${board[cell]}粒`;
  }, signal);
  reset();
  return () => setPlaying(false);
}

export function groupLaboratory(root, signal, reduced) {
  const side = 5;
  const empty = Array(side ** 2).fill(0);
  const identity = sandIdentity(side);
  const maximum = empty.map(() => 3);
  const candidateBoard = root.querySelector('[data-burn-board]');
  const aBoard = root.querySelector('[data-group-a]');
  const bBoard = root.querySelector('[data-group-b]');
  const resultBoard = root.querySelector('[data-group-result]');
  const candidateChoice = root.querySelector('[data-burn-kind]');
  const burnNote = root.querySelector('[data-burn-note]');
  const groupNote = root.querySelector('[data-group-note]');
  const resultCaption = root.querySelector('[data-composition-caption]');
  const burnButton = root.querySelector('[data-burn]');
  const composeButton = root.querySelector('[data-compose]');
  let a = maximum, b = identity, result, candidate = identity;
  let burnTimer = 0, groupTimer = 0, aCursor = -1, bCursor = -1;

  function stopBurn() {
    clearTimeout(burnTimer);
    burnTimer = 0;
    burnButton.textContent = '境界から判定';
  }

  function stopGroup() {
    clearTimeout(groupTimer);
    groupTimer = 0;
    composeButton.textContent = '重ねて安定化';
  }

  function displayCandidate() {
    stopBurn();
    candidate = candidateChoice.value === 'empty' ? empty : candidateChoice.value === 'maximum' ? maximum : identity;
    drawBoard(candidateBoard, candidate, side);
    root.dataset.burning = 'ready';
    burnNote.textContent = '縁から砂を加え、崩壊が盤の隅々まで届くか見ます。';
  }

  function showInputs() {
    stopGroup();
    result = a.map((height, index) => height + b[index]);
    drawBoard(aBoard, a, side, { cursor: aCursor });
    drawBoard(bBoard, b, side, { cursor: bCursor });
    resultCaption.textContent = '重ね合わせ';
    drawBoard(resultBoard, empty, side, { marked: new Set() });
    root.dataset.groupResult = 'layered';
    groupNote.textContent = '二つの盤の同じ場所を重ねると、粒数が足されます。';
  }

  function revealBurn() {
    if (burnTimer) {
      stopBurn();
      root.dataset.burning = 'paused';
      burnNote.textContent = '判定を止めました。同じ盤を境界からもう一度試せます。';
      return;
    }
    const test = burningTest(candidate, side);
    const marked = new Set();
    const boundary = burningAddition(side);
    const initial = candidate.map((value, index) => value + boundary[index]);
    let layer = 0;
    function finish() {
      stopBurn();
      root.dataset.burning = test.recurrent ? 'recurrent' : 'transient';
      burnNote.textContent = test.recurrent
        ? '各マスがちょうど一回崩れ、元の配置に戻りました。これは再帰配置です。'
        : `崩れた場所は ${marked.size} / ${side ** 2} マス。この安定配置は再帰配置ではありません。`;
    }

    function show() {
      const wave = test.layers[layer++];
      if (!wave) { finish(); return; }
      for (const cell of wave) marked.add(cell);
      drawBoard(candidateBoard, candidate, side, { marked, active: wave });
      burnTimer = setTimeout(show, 170);
    }

    root.dataset.burning = 'running';
    if (reduced.matches) {
      for (const wave of test.layers) for (const cell of wave) marked.add(cell);
      drawBoard(candidateBoard, candidate, side, { marked });
      finish();
    } else {
      drawBoard(candidateBoard, initial, side);
      burnButton.textContent = '判定を止める';
      burnNote.textContent = 'まず地面の外とつながる辺から、一辺につき一粒を入れました。';
      burnTimer = setTimeout(() => {
        drawBoard(candidateBoard, candidate, side, { marked });
        show();
      }, 240);
    }
  }

  function compose() {
    if (groupTimer) {
      stopGroup();
      root.dataset.groupResult = 'paused';
      groupNote.textContent = '安定化を止めました。今の重ね合わせから続きを進められます。';
      return;
    }
    if (root.dataset.groupResult === 'recurrent') showInputs();
    const fresh = root.dataset.groupResult === 'layered';
    root.dataset.groupResult = fresh ? 'addition' : 'running';
    function finish() {
      stopGroup();
      const recurrent = burningTest(result, side).recurrent;
      const unchanged = SAME(a, result);
      const unit = SAME(b, identity);
      root.dataset.groupResult = recurrent ? 'recurrent' : 'transient';
      resultCaption.textContent = '安定した模様';
      root.dataset.groupIdentity = String(unit && unchanged);
      groupNote.textContent = unit && unchanged
        ? '単位元を重ねて崩すと、左の配置に戻りました。単位元にも砂があります。'
        : '安定した結果も再帰配置になりました。左右を作り替えて試せます。';
      drawBoard(resultBoard, result, side);
    }
    if (reduced.matches) { result = composeSand(a, b, side); finish(); return; }
    composeButton.textContent = '安定化を止める';
    function run() {
      resultCaption.textContent = '崩れ方';
      root.dataset.groupResult = 'running';
      const wave = firingWave(result, side);
      if (!wave.fired.length) { finish(); return; }
      result = wave.board;
      drawBoard(resultBoard, result, side, { active: wave.fired });
      groupTimer = setTimeout(run, 100);
    }
    if (fresh) {
      resultCaption.textContent = '重ねた瞬間';
      groupNote.textContent = '同じマスの粒が足され、四粒以上のところから崩れます。';
      drawBoard(resultBoard, result, side, { active: result.flatMap((height, index) => height >= 4 ? [index] : []) });
      groupTimer = setTimeout(run, 480);
    } else run();
  }

  burnButton.addEventListener('click', revealBurn, { signal });
  candidateChoice.addEventListener('change', displayCandidate, { signal });
  composeButton.addEventListener('click', compose, { signal });
  root.querySelector('[data-group-reset]').addEventListener('click', () => {
    b = identity;
    bCursor = -1;
    root.dataset.groupIdentity = '';
    showInputs();
  }, { signal });
  function add(board, cell) {
    const pulse = empty.map((_, index) => Number(index === cell));
    return composeSand(board, pulse, side);
  }
  activateBoard(aBoard, side, (cell) => { aCursor = cell; a = add(a, cell); showInputs(); },
    (cell) => { aCursor = cell; drawBoard(aBoard, a, side, { cursor: cell }); groupNote.textContent = `左の選択マスに ${a[cell]} 粒。`; }, signal);
  activateBoard(bBoard, side, (cell) => { bCursor = cell; b = add(b, cell); showInputs(); },
    (cell) => { bCursor = cell; drawBoard(bBoard, b, side, { cursor: cell }); groupNote.textContent = `右の選択マスに ${b[cell]} 粒。`; }, signal);

  function stop() {
    if (burnTimer) revealBurn();
    if (groupTimer) compose();
    stopBurn();
    stopGroup();
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); }, { signal });
  reduced.addEventListener('change', () => { if (reduced.matches) stop(); }, { signal });
  displayCandidate();
  showInputs();
  return stop;
}
