import { step } from './model.js';

const CELLS = 36;
const CELL = 20;
const ROAD_Y = 18;
const ROAD_H = 55;
const HISTORY_Y = 98;
const HISTORY_ROWS = 27;
const HISTORY_ROW_H = 10;
const HEIGHT = HISTORY_Y + HISTORY_ROWS * HISTORY_ROW_H;
const start = () => Array.from({ length: CELLS }, (_, index) => Number(
  (index >= 7 && index <= 20) || [1, 24, 28, 31, 34].includes(index),
));

export async function mount(root, { math = window.SiteMath } = {}) {
  root.classList.add('traffic-workshop');
  root.innerHTML = `
    <canvas width="1440" height="${HEIGHT * 2}" tabindex="0" aria-label="環状道路と時空図" aria-keyshortcuts="ArrowLeft ArrowRight Enter Space Shift+ArrowLeft Shift+ArrowRight"
      data-road></canvas>
    <p data-observation role="status"></p>
    <div class="traffic-controls">
      <button data-play type="button">走らせる</button>
      <label>速さ <select data-speed aria-label="速さ"><option value="900">ゆっくり</option><option value="440" selected>ふつう</option><option value="210">はやく</option></select></label>
      <button data-reset type="button">初期配置</button>
    </div>
    <details><summary>道路と時空図の読み方</summary>
      <p>上の道路は右端から左端へつながっています。橙色はすぐ前に車がいて今の拍では動けない車です。下の一列は一拍の配置で、上が新しく、下が過去です。車の軌跡と、橙色の渋滞の境目を別々に追ってみましょう。</p>
      <p>道路を押して車を置く・除く。車をつかんで空きに動かせます。キーボードは左右矢印で場所を選び、Enterで置く・除く。Shiftと左右矢印で車を移します。Spaceで一拍進みます。</p>
      <p>一拍は、全員が同時に右隣を調べ、空いている車だけが移る規則です。滑らかな移動は、その一拍の前後を結ぶ表示です。道路を編集すると、そこから新しい実験として時空図を描き直します。</p>
      <p>十分な時間が経ったとき、車の密度 <span data-tex="\\rho"></span> と、一拍・一マス当たりの通過数 <span data-tex="J"></span> の関係は
        <span data-tex="J=\\min(\\rho,1-\\rho)"></span> です。</p>
    </details>`;
  await math.ready;
  await math.render(root);
  const canvas = root.querySelector('canvas');
  const context = canvas.getContext('2d');
  const observation = root.querySelector('[data-observation]');
  const play = root.querySelector('[data-play]');
  const speed = root.querySelector('[data-speed]');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const events = new AbortController();
  let row = start();
  let history = [row];
  let cursor = 12;
  let pointer = null;
  let running = false;
  let tick = 0;
  let frame = 0;
  let elapsed = 0;
  let last = null;

  const occupied = (state, index) => state[(index + CELLS) % CELLS];
  const moving = (state, index) => !occupied(state, index + 1);
  const announce = (text) => { observation.textContent = text; };

  function draw() {
    context.setTransform(2, 0, 0, 2, 0, 0);
    context.fillStyle = '#f7f3e9';
    context.fillRect(0, 0, 720, HEIGHT);
    context.fillStyle = '#162d32';
    context.fillRect(0, ROAD_Y, 720, ROAD_H);
    context.fillStyle = '#ded8c9';
    context.fillRect(0, HISTORY_Y, 720, HEIGHT - HISTORY_Y);
    const progress = reduced.matches ? 0 : Math.min(1, elapsed / Number(speed.value));

    for (let index = 0; index < CELLS; index++) {
      context.fillStyle = '#395255';
      context.fillRect(index * CELL, ROAD_Y, 0.6, ROAD_H);
      if (!row[index]) continue;
      const canMove = moving(row, index);
      const x = (index + (canMove ? progress : 0)) * CELL;
      context.fillStyle = canMove ? '#7cc4b9' : '#efa66e';
      context.fillRect(x + 2, ROAD_Y + 13, CELL - 4, 29);
      if (x + CELL > 720) context.fillRect(x - 720 + 2, ROAD_Y + 13, CELL - 4, 29);
    }
    if (canvas.matches(':focus-visible') || pointer) {
      context.strokeStyle = '#fff8da';
      context.lineWidth = 2;
      context.strokeRect(cursor * CELL + 1, ROAD_Y + 4, CELL - 2, ROAD_H - 8);
    }
    if (pointer?.origin !== cursor && pointer && row[pointer.origin] && !row[cursor]) {
      context.fillStyle = '#fff8da';
      context.fillRect(cursor * CELL + 4, ROAD_Y + 18, CELL - 8, 19);
    }
    for (const [age, state] of history.entries()) {
      for (let index = 0; index < CELLS; index++) {
        if (!state[index]) continue;
        context.fillStyle = moving(state, index) ? '#33676b' : '#ac5030';
        context.fillRect(index * CELL + 0.4, HISTORY_Y + age * HISTORY_ROW_H, CELL - 0.8, HISTORY_ROW_H - 0.55);
      }
    }
    context.fillStyle = '#405753';
    context.font = '600 13px system-ui';
    context.fillText('右へ走る →', 4, 12);
    context.fillText('新しい配置  ↓  過去の配置', 4, 90);
    root.dataset.tick = String(tick);
    root.dataset.cars = String(row.reduce((sum, car) => sum + car, 0));
    root.dataset.playing = String(running);
  }

  function advance() {
    const result = step(row);
    row = result.row;
    history = [row, ...history].slice(0, HISTORY_ROWS);
    tick++;
    if (tick === 1 || !running) {
      announce(result.moves ? '車は右へ。橙の列の境目を下の時空図で追えます。' : '前に空きがなく、今の拍では車が進みません。');
    }
  }

  function stop() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    last = null;
    elapsed = 0;
    running = false;
    play.textContent = '走らせる';
    draw();
  }

  function animate(time) {
    if (!running) return;
    elapsed += last === null ? 0 : Math.min(time - last, 100);
    last = time;
    if (elapsed >= Number(speed.value)) {
      elapsed = 0;
      advance();
    }
    draw();
    frame = requestAnimationFrame(animate);
  }

  function toggle() {
    if (running) {
      stop();
      announce('停止中。道路の車を動かせます。');
      return;
    }
    running = true;
    play.textContent = '停止';
    announce('走行中。道路を触ると止めて編集できます。');
    draw();
    frame = requestAnimationFrame(animate);
  }

  function edit(origin, target) {
    const next = [...row];
    if (origin === target) {
      next[target] = 1 - next[target];
      announce(next[target] ? '車を置きました。' : '車を除きました。');
    } else if (next[origin] && !next[target]) {
      next[origin] = 0;
      next[target] = 1;
      announce('車の場所を移しました。');
    } else {
      announce('車を選び、空いている場所へ移せます。');
      draw();
      return;
    }
    row = next;
    history = [row];
    tick = 0;
    draw();
  }

  function position(event) {
    const bounds = canvas.getBoundingClientRect();
    return {
      cell: Math.max(0, Math.min(CELLS - 1, Math.floor((event.clientX - bounds.left) * CELLS / bounds.width))),
      y: (event.clientY - bounds.top) * HEIGHT / bounds.height,
    };
  }

  canvas.addEventListener('pointerdown', (event) => {
    const target = position(event);
    if (event.button !== 0 || pointer || target.y < ROAD_Y || target.y > ROAD_Y + ROAD_H) return;
    stop();
    cursor = target.cell;
    pointer = { id: event.pointerId, origin: cursor };
    canvas.setPointerCapture(event.pointerId);
    draw();
  }, { signal: events.signal });
  canvas.addEventListener('pointermove', (event) => {
    if (pointer?.id !== event.pointerId) return;
    cursor = position(event).cell;
    draw();
  }, { signal: events.signal });
  canvas.addEventListener('pointerup', (event) => {
    if (pointer?.id !== event.pointerId) return;
    const origin = pointer.origin;
    cursor = position(event).cell;
    pointer = null;
    edit(origin, cursor);
  }, { signal: events.signal });
  canvas.addEventListener('lostpointercapture', () => { pointer = null; draw(); }, { signal: events.signal });
  canvas.addEventListener('keydown', (event) => {
    if (!['ArrowLeft', 'ArrowRight', 'Enter', ' '].includes(event.key)) return;
    event.preventDefault();
    stop();
    if (event.key === 'Enter') edit(cursor, cursor);
    else if (event.key === ' ') { advance(); draw(); }
    else {
      const origin = cursor;
      cursor = (cursor + (event.key === 'ArrowLeft' ? CELLS - 1 : 1)) % CELLS;
      if (event.shiftKey) edit(origin, cursor);
      else announce(`${cursor + 1}番目。 ${row[cursor] ? '車あり' : '空き'}。`);
      draw();
    }
  }, { signal: events.signal });
  canvas.addEventListener('focus', draw, { signal: events.signal });
  canvas.addEventListener('blur', draw, { signal: events.signal });
  play.addEventListener('click', toggle, { signal: events.signal });
  speed.addEventListener('change', () => { elapsed = 0; draw(); }, { signal: events.signal });
  root.querySelector('[data-reset]').addEventListener('click', () => {
    stop();
    row = start();
    history = [row];
    tick = 0;
    cursor = 12;
    announce('最初の渋滞に戻りました。');
    draw();
  }, { signal: events.signal });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); }, { signal: events.signal });
  reduced.addEventListener('change', stop, { signal: events.signal });
  announce('道路の車を動かして、流れ方を変えられます。');
  draw();
  root.dataset.ready = 'true';
  return { destroy() { stop(); events.abort(); root.replaceChildren(); delete root.dataset.ready; } };
}
