import { step, carDestination, carTrail, jamTails, presentCar } from './model.js';

const CELLS = 36;
const CELL = 20;
const ROAD_Y = 20;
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
    <div class="traffic-start">
      <button data-play type="button">走らせる</button>
      <span data-history-hint>走らせると、下に一拍ずつ履歴がたまります。</span>
    </div>
    <canvas width="1440" height="${HEIGHT * 2}" tabindex="0" aria-label="環状道路と時空図。上下キーで過去の行を調べる" aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown Enter Space Shift+ArrowLeft Shift+ArrowRight T"
      data-road></canvas>
    <p class="traffic-legend"><span data-leg="car">青い輪と線 · 同じ一台</span><span data-leg="jam">橙の三角 · 車列の最後尾</span></p>
    <p class="traffic-hint">下の時空図を押すか、なぞって、過去の車と最後尾を調べられます。</p>
    <p data-observation role="status"></p>
    <div class="traffic-controls">
      <label>速さ <select data-speed aria-label="速さ"><option value="900">ゆっくり</option><option value="440" selected>ふつう</option><option value="210">はやく</option></select></label>
      <button data-reset type="button">初期配置</button>
    </div>
    <details><summary>道路と時空図の読み方</summary>
      <p>上の道路は右端から左端へつながっています。淡い茶色はすぐ前に車がいて今の拍では動けない車です。下の一列は一拍の配置で、上が新しく、下が過去です。青い線は、押した一台の実際の移動です。橙色の印は、後ろが空きで前に車がいる車の位置です。渋滞の最後尾は、その役割を別の車が受け取るたびに後ろへ移り得ます。集団の合流・分裂で印が増減するため、橙の印は線では結びません。</p>
      <p>時空図のマスを押すか上下左右キーで移ると、その拍を調べられます。車がいた場所を選ぶと、同じ車を今まで青い線で追います。橙の三角はその拍で車列の最後尾だった場所です。最新行より上へ移ると道路の編集に戻ります。</p>
      <p>走行中は車を押して追跡し、停止中は空きに車を置いたり、車をつかんで動かしたりできます。キーボードは左右矢印で場所を選び、Tで追跡、Enterで置く・除く。Shiftと左右矢印で車を移します。Spaceで一拍進みます。</p>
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
  const historyHint = root.querySelector('[data-history-hint]');
  const speed = root.querySelector('[data-speed]');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const events = new AbortController();
  let row = start();
  let history = [row];
  let tracked = 20;
  let probe = null;
  let cursor = 12;
  let pointer = null;
  let running = false;
  let tick = 0;
  let frame = 0;
  let elapsed = 0;
  let beatMs = Number(speed.value);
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
    historyHint.hidden = history.length > 1;
    const progress = reduced.matches ? 0 : Math.min(1, elapsed / beatMs);

    const tails = jamTails(row);
    context.fillStyle = '#e89356';
    for (const tail of tails) {
      const x = tail * CELL;
      context.beginPath();
      context.moveTo(x, ROAD_Y + ROAD_H - 6);
      context.lineTo(x + 10, ROAD_Y + ROAD_H - 2);
      context.lineTo(x + 10, ROAD_Y + ROAD_H - 10);
      context.closePath();
      context.fill();
    }
    for (let index = 0; index < CELLS; index++) {
      context.fillStyle = '#395255';
      context.fillRect(index * CELL, ROAD_Y, 0.6, ROAD_H);
      if (!row[index]) continue;
      const canMove = moving(row, index);
      const x = (index + (canMove ? progress : 0)) * CELL;
      context.fillStyle = canMove ? '#79aaa8' : '#bca383';
      context.fillRect(x + 2, ROAD_Y + 13, CELL - 4, 29);
      if (x + CELL > 720) context.fillRect(x - 720 + 2, ROAD_Y + 13, CELL - 4, 29);
      if (index === tracked) {
        context.strokeStyle = '#b6e7ff';
        context.lineWidth = 2.8;
        context.strokeRect(x + 3, ROAD_Y + 13, CELL - 6, 28);
        if (x + CELL > 720) context.strokeRect(x - 720 + 3, ROAD_Y + 13, CELL - 6, 28);
        // The dot stays on the same car through intermediate display positions.
        context.fillStyle = '#d6f3ff';
        context.beginPath();
        context.arc((x + CELL / 2) % 720, ROAD_Y + 27, 3.6, 0, 2 * Math.PI);
        context.fill();
      }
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
        context.fillStyle = moving(state, index) ? '#6f9391' : '#9a8374';
        context.fillRect(index * CELL + 0.4, HISTORY_Y + age * HISTORY_ROW_H, CELL - 0.8, HISTORY_ROW_H - 0.55);
      }
    }
    // The newest row uses the committed model positions. Guides have no
    // bearing on the fractional positions shown on the road above it.
    context.strokeStyle = '#91887555';
    context.lineWidth = 0.7;
    for (let age = 5; age < history.length; age += 5) {
      const y = HISTORY_Y + age * HISTORY_ROW_H;
      context.beginPath();
      context.moveTo(0, y);
      context.lineTo(720, y);
      context.stroke();
    }
    const track = tracked === null ? [] : carTrail(history, tracked);
    track.forEach((cell, age) => {
      const x = (cell + 0.5) * CELL, y = HISTORY_Y + (age + 0.5) * HISTORY_ROW_H;
      if (age && Math.abs(cell - track[age - 1]) < 2) {
        context.beginPath();
        context.moveTo((track[age - 1] + 0.5) * CELL, y - HISTORY_ROW_H);
        context.lineTo(x, y);
        context.strokeStyle = '#0d4266';
        context.lineWidth = 3;
        context.stroke();
      }
      context.fillStyle = '#c5eaff';
      context.strokeStyle = '#0d4266';
      context.lineWidth = 1.1;
      context.beginPath();
      context.arc(x, y, 3.3, 0, 2 * Math.PI);
      context.fill();
      context.stroke();
    });
    for (const [age, state] of history.entries()) for (const tail of jamTails(state)) {
      const left = tail * CELL + 1;
      const middle = HISTORY_Y + (age + .5) * HISTORY_ROW_H;
      context.fillStyle = '#a8421b';
      context.beginPath();
      context.moveTo(left, middle);
      context.lineTo(left + 8, middle - 4);
      context.lineTo(left + 8, middle + 4);
      context.closePath();
      context.fill();
    }
    if (probe) {
      const y = HISTORY_Y + probe.age * HISTORY_ROW_H;
      const x = probe.cell * CELL;
      context.strokeStyle = '#5a4474';
      context.lineWidth = 1.3;
      context.beginPath();
      context.moveTo(0, y);
      context.lineTo(720, y);
      context.stroke();
      context.strokeStyle = '#f9f0ff';
      context.lineWidth = 3.4;
      context.strokeRect(x + 1, y + 1, CELL - 2, HISTORY_ROW_H - 2);
      context.strokeStyle = '#5a4474';
      context.lineWidth = 1.6;
      context.strokeRect(x + 1, y + 1, CELL - 2, HISTORY_ROW_H - 2);
    }
    context.fillStyle = '#405753';
    context.font = '600 13px system-ui';
    context.fillText('右へ走る →', 4, 12);
    context.fillText('最新の一拍', 4, 90);
    context.textAlign = 'right';
    context.fillText('下ほど古い時刻 ↓', 716, 90);
    context.textAlign = 'start';
    root.dataset.tick = String(tick);
    root.dataset.cars = String(row.reduce((sum, car) => sum + car, 0));
    root.dataset.playing = String(running);
    root.dataset.trackedCar = tracked === null ? '' : String(tracked);
    root.dataset.jamTails = tails.join(',');
    root.dataset.trackLength = String(track.length);
    root.dataset.beatProgress = String(progress);
    root.dataset.probeAge = probe ? String(probe.age) : '';
    root.dataset.probeCell = probe ? String(probe.cell) : '';
    root.dataset.probeKind = probe?.kind ?? '';
  }

  function advance() {
    probe = null;
    const result = step(row);
    if (tracked !== null) tracked = carDestination(row, tracked);
    row = result.row;
    history = [row, ...history].slice(0, HISTORY_ROWS);
    tick++;
    if (tick === 1 || !running) {
      announce(result.moves ? '同じ車は右へ。橙の最後尾は別の車に引き継がれます。' : '前に空きがなく、今の拍では車が進みません。');
    }
  }

  function stop({ align = false } = {}) {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    last = null;
    if (align) elapsed = 0;
    running = false;
    play.textContent = '走らせる';
    draw();
  }

  function animate(time) {
    if (!running) return;
    elapsed += last === null ? 0 : Math.min(time - last, 100);
    last = time;
    if (elapsed >= beatMs) {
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
    probe = null;
    running = true;
    play.textContent = '停止';
    announce('走行中。道路の車を押すと、その車の軌跡が青く残ります。');
    draw();
    frame = requestAnimationFrame(animate);
  }

  function edit(origin, target) {
    probe = null;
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
    if (origin === tracked) tracked = origin === target ? null : target;
    row = next;
    history = [row];
    tick = 0;
    draw();
  }

  function trackCell(cell) {
    if (!row[cell]) { announce('車を選ぶと、その車が走った青い線をたどれます。'); return; }
    tracked = cell;
    announce('この車を追跡中。橙の最後尾が動いても、青線は選んだ一台だけをたどります。');
    draw();
  }

  function inspect(cell, age) {
    if (age < 0 || age >= history.length) return;
    const snapshot = history[age];
    const isCar = Boolean(snapshot[cell]);
    const tail = jamTails(snapshot).includes(cell);
    tracked = presentCar(history, age, cell);
    const kind = tail ? 'tail' : isCar ? 'car' : 'empty';
    probe = { cell, age, kind };
    cursor = cell;
    const time = age === 0 ? '最新の拍' : `${age}拍前`;
    const place = tail ? 'ここは車列の最後尾でした。青線はその場所にいた一台を追います。'
      : isCar ? 'ここにいた車の動きが青線です。' : 'この場所は空いていました。';
    announce(`${time} · ${cell + 1}番目。${place}`);
    draw();
  }

  function position(event) {
    const bounds = canvas.getBoundingClientRect();
    return {
      cell: Math.max(0, Math.min(CELLS - 1, Math.floor((event.clientX - bounds.left) * CELLS / bounds.width))),
      x: (event.clientX - bounds.left) * 720 / bounds.width,
      y: (event.clientY - bounds.top) * HEIGHT / bounds.height,
    };
  }

  canvas.addEventListener('pointerdown', (event) => {
    const target = position(event);
    if (event.button !== 0 || pointer) return;
    const age = Math.floor((target.y - HISTORY_Y) / HISTORY_ROW_H);
    if (age >= 0 && age < history.length) {
      stop();
      pointer = { id: event.pointerId, mode: 'history' };
      canvas.setPointerCapture(event.pointerId);
      inspect(target.cell, age);
      return;
    }
    if (target.y < ROAD_Y || target.y > ROAD_Y + ROAD_H) return;
    if (running || event.shiftKey) {
      const progress = reduced.matches ? 0 : Math.min(1, elapsed / beatMs);
      const car = row.findIndex((present, index) => {
        if (!present) return false;
        const x = (index + (moving(row, index) ? progress : 0)) * CELL;
        return (target.x - x + 720) % 720 < CELL;
      });
      trackCell(car >= 0 ? car : target.cell);
      return;
    }
    stop({ align: true });
    cursor = target.cell;
    probe = null;
    pointer = { id: event.pointerId, origin: cursor, mode: 'road' };
    canvas.setPointerCapture(event.pointerId);
    draw();
  }, { signal: events.signal });
  canvas.addEventListener('pointermove', (event) => {
    if (pointer?.id !== event.pointerId) return;
    const target = position(event);
    if (pointer.mode === 'history') {
      inspect(target.cell, Math.floor((target.y - HISTORY_Y) / HISTORY_ROW_H));
      return;
    }
    cursor = target.cell;
    draw();
  }, { signal: events.signal });
  canvas.addEventListener('pointerup', (event) => {
    if (pointer?.id !== event.pointerId) return;
    if (pointer.mode === 'history') { pointer = null; draw(); return; }
    const origin = pointer.origin;
    cursor = position(event).cell;
    pointer = null;
    edit(origin, cursor);
  }, { signal: events.signal });
  canvas.addEventListener('lostpointercapture', () => { pointer = null; draw(); }, { signal: events.signal });
  canvas.addEventListener('keydown', (event) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Enter', ' ', 't', 'T'].includes(event.key)) return;
    event.preventDefault();
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      stop();
      const age = (probe?.age ?? -1) + (event.key === 'ArrowUp' ? -1 : 1);
      if (age < 0) {
        probe = null;
        announce('道路に戻りました。左右で選び、Enterで車を置くか除きます。');
        draw();
      } else inspect(cursor, Math.min(history.length - 1, age));
      return;
    }
    if (probe && ['ArrowLeft', 'ArrowRight', 'Enter', 't', 'T'].includes(event.key)) {
      const offset = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
      inspect((probe.cell + offset + CELLS) % CELLS, probe.age);
      return;
    }
    if (event.key.toLowerCase() === 't') { trackCell(cursor); return; }
    stop({ align: true });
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
  speed.addEventListener('change', () => {
    const next = Number(speed.value);
    elapsed = (elapsed / beatMs) * next;
    beatMs = next;
    draw();
  }, { signal: events.signal });
  root.querySelector('[data-reset]').addEventListener('click', () => {
    stop({ align: true });
    row = start();
    history = [row];
    tick = 0;
    cursor = 12;
    tracked = 20;
    probe = null;
    announce('最初の渋滞に戻りました。');
    draw();
  }, { signal: events.signal });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); }, { signal: events.signal });
  reduced.addEventListener('change', () => stop({ align: true }), { signal: events.signal });
  announce('走らせると、選んだ車の青い跡と、渋滞の最後尾の橙の跡を比べられます。');
  draw();
  root.dataset.ready = 'true';
  return { destroy() { stop(); events.abort(); root.replaceChildren(); delete root.dataset.ready; } };
}
