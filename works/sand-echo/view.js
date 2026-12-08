import { firingWave } from './model.js';

const SIDE = 41;
const PITCH = 16;
const EDGE = SIDE * PITCH;
const GRAINS = ['#232e32', '#496158', '#aa995c', '#debd7e', '#f9e0a5'];
const TRACES = ['#242f36', '#3f5a61', '#549893', '#8fcfaa', '#efe0a8'];

function startingField(patterned) {
  const middle = Math.floor(SIDE / 2);
  return Array.from({ length: SIDE ** 2 }, (_, index) => {
    if (!patterned) return 3;
    const row = Math.floor(index / SIDE) - middle;
    const col = index % SIDE - middle;
    return 3 - Math.abs(Math.round(Math.sin(Math.hypot(row, col) * .48)));
  });
}

export async function mount(root, { math = window.SiteMath } = {}) {
  root.classList.add('sand-landscape');
  root.innerHTML = `
    <canvas width="${EDGE * 2}" height="${EDGE * 2}" data-field tabindex="0" aria-label="砂の地面"
      aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown Enter Space"></canvas>
    <p role="status" data-sand-note></p>
    <div class="sand-controls">
      <button type="button" data-pause>止める</button>
      <label>刻み <select data-pace aria-label="刻み"><option value="160">ゆっくり</option><option value="75" selected>ふつう</option><option value="24">はやく</option></select></label>
      <label>色 <select data-map aria-label="色"><option value="surface">粒の高さ</option><option value="trace">崩れた回数</option></select></label>
      <label>地面 <select data-terrain aria-label="地面"><option value="level">平ら</option><option value="rings">輪模様</option></select></label>
      <button type="button" data-reset>地面を戻す</button>
    </div>
    <details><summary>崩れ方と色の意味</summary>
      <p>地面を押すか、なぞって砂を落とします。矢印キーでマスを選び、Enterで一粒、Spaceで一波進められます。白い縁取りは直前の波で崩れたマスです。色を「崩れた回数」にすると、波の痕跡をたどれます。</p>
      <p>四粒以上のマスは四粒を放ち、上下左右へ一粒ずつ渡します。地面の外に出た粒は戻りません。一波では、波の開始時に崩れられるマスだけを一度ずつ崩します。</p>
      <p>同じところへ同じ粒数を置いて安定するまで続けると、合法な崩し順が異なっても、最終配置と各マスの崩壊回数が一致します。波の速さは観察用です。</p>
      <p data-display="true" data-tex="h(v)\\geq 4\\ \\Longrightarrow\\ h(v)\\gets h(v)-4"></p>
    </details>`;

  await math.ready;
  await math.render(root);
  const canvas = root.querySelector('canvas');
  const context = canvas.getContext('2d');
  const controls = root.querySelector('.sand-controls');
  const terrain = controls.querySelector('[data-terrain]');
  const pace = controls.querySelector('[data-pace]');
  const map = controls.querySelector('[data-map]');
  const pause = controls.querySelector('[data-pause]');
  const note = root.querySelector('[data-sand-note]');
  const events = new AbortController();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let board = startingField(false);
  let counts = Array(board.length).fill(0);
  let frontier = [];
  let cursor = Math.floor(board.length / 2);
  let timer = 0;
  let waves = 0;
  let escaped = 0;
  let totalDrops = 0;
  let painting = null;
  let paused = reduced.matches;
  let stepPending = false;

  function draw() {
    context.setTransform(2, 0, 0, 2, 0, 0);
    const trace = map.value === 'trace';
    for (let index = 0; index < board.length; index++) {
      const value = trace ? Math.min(4, Math.floor(Math.log2(1 + counts[index]))) : Math.min(4, board[index]);
      const x = (index % SIDE) * PITCH;
      const y = Math.floor(index / SIDE) * PITCH;
      context.fillStyle = (trace ? TRACES : GRAINS)[value];
      context.fillRect(x, y, PITCH, PITCH);
      if (!trace && board[index] >= 3) {
        context.fillStyle = '#ffffff29';
        context.fillRect(x + 7, y + 7, 2, 2);
      }
    }
    context.strokeStyle = '#fff1c5';
    context.lineWidth = 1.3;
    for (const index of frontier) {
      context.strokeRect(index % SIDE * PITCH + 2, Math.floor(index / SIDE) * PITCH + 2, PITCH - 4, PITCH - 4);
    }
    context.strokeStyle = '#fff';
    context.lineWidth = canvas.matches(':focus-visible') ? 3 : 1;
    const x = cursor % SIDE * PITCH;
    const y = Math.floor(cursor / SIDE) * PITCH;
    context.strokeRect(x + 1, y + 1, PITCH - 2, PITCH - 2);
    root.dataset.wave = String(waves);
    root.dataset.stable = String(!stepPending);
    root.dataset.drops = String(totalDrops);
    root.dataset.paused = String(paused);
    root.dataset.escaped = String(escaped);
  }

  function setPause(value) {
    paused = value;
    pause.textContent = value ? '波を進める' : '止める';
    clearTimeout(timer);
    timer = 0;
    if (!paused) schedule();
    draw();
  }

  function advance() {
    const result = firingWave(board, SIDE);
    if (result.fired.length) {
      board = result.board;
      for (const cell of result.fired) counts[cell]++;
      frontier = result.fired;
      escaped += result.lost;
      waves++;
    }
    stepPending = board.some((height) => height >= 4);
    if (!stepPending) {
      note.textContent = totalDrops ? `安定しました。波 ${waves} 回、外へ出た砂 ${escaped} 粒。` : '地面を押すと砂を落とせます。';
    } else if (waves === 1 || paused) {
      note.textContent = '白く縁取ったマスから、上下左右に砂が渡りました。';
    }
    draw();
  }

  function schedule() {
    if (paused || timer || !stepPending) return;
    timer = setTimeout(() => {
      timer = 0;
      advance();
      schedule();
    }, Number(pace.value));
  }

  function deposit(index) {
    cursor = index;
    board[index]++;
    totalDrops++;
    stepPending ||= board[index] >= 4;
    note.textContent = stepPending
      ? (paused ? '砂が崩れる高さに達しました。Spaceで一波、または「波を進める」。' : '砂が崩れます。白い波の先を追ってみましょう。')
      : `このマスは ${board[index]} 粒。四粒になると崩れます。`;
    draw();
    schedule();
  }

  function point(event) {
    const box = canvas.getBoundingClientRect();
    const col = Math.floor((event.clientX - box.left) * SIDE / box.width);
    const row = Math.floor((event.clientY - box.top) * SIDE / box.height);
    return row >= 0 && row < SIDE && col >= 0 && col < SIDE ? row * SIDE + col : null;
  }

  canvas.addEventListener('pointerdown', (event) => {
    const index = point(event);
    if (event.button !== 0 || painting || index === null) return;
    canvas.setPointerCapture(event.pointerId);
    painting = { id: event.pointerId, last: index };
    deposit(index);
  }, { signal: events.signal });
  canvas.addEventListener('pointermove', (event) => {
    if (painting?.id !== event.pointerId) return;
    const index = point(event);
    if (index === null || index === painting.last) return;
    painting.last = index;
    deposit(index);
  }, { signal: events.signal });
  canvas.addEventListener('lostpointercapture', () => { painting = null; }, { signal: events.signal });
  canvas.addEventListener('keydown', (event) => {
    const x = cursor % SIDE;
    const y = Math.floor(cursor / SIDE);
    if (event.key === 'Enter') deposit(cursor);
    else if (event.key === ' ') {
      setPause(true);
      advance();
    } else {
      const directions = {
        ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
      };
      const direction = directions[event.key];
      if (!direction) return;
      const a = Math.max(0, Math.min(SIDE - 1, x + direction[0]));
      const b = Math.max(0, Math.min(SIDE - 1, y + direction[1]));
      cursor = b * SIDE + a;
      note.textContent = `${b + 1}行${a + 1}列、${board[cursor]} 粒。`;
      draw();
    }
    event.preventDefault();
  }, { signal: events.signal });

  function reset() {
    clearTimeout(timer);
    timer = 0;
    board = startingField(terrain.value === 'rings');
    counts = Array(board.length).fill(0);
    frontier = [];
    waves = 0;
    totalDrops = 0;
    escaped = 0;
    stepPending = false;
    cursor = Math.floor(board.length / 2);
    note.textContent = '地面を押すと砂を落とせます。中心から落として波の広がりを比べてみましょう。';
    setPause(reduced.matches);
  }

  canvas.addEventListener('focus', draw, { signal: events.signal });
  canvas.addEventListener('blur', draw, { signal: events.signal });
  pause.addEventListener('click', () => setPause(!paused), { signal: events.signal });
  map.addEventListener('change', draw, { signal: events.signal });
  terrain.addEventListener('change', reset, { signal: events.signal });
  root.querySelector('[data-reset]').addEventListener('click', reset, { signal: events.signal });
  reduced.addEventListener('change', () => { if (reduced.matches) setPause(true); }, { signal: events.signal });
  document.addEventListener('visibilitychange', () => { if (document.hidden) setPause(true); }, { signal: events.signal });
  reset();
  root.dataset.ready = 'true';

  return { destroy() { clearTimeout(timer); events.abort(); root.replaceChildren(); delete root.dataset.ready; } };
}
