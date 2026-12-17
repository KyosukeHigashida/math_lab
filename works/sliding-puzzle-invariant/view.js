import { arrowSource, exchange, neighbors, opening, readingTrace, standardGoal, stateCount, stateId, world } from './model.js';
import { edgeId, walkSource } from './media/explore.js';
import { mapView, miniature } from './media/map.js';
import { readingView } from './media/reading.js';

const slot = (cell, width) => `translate(${100 * (cell % width)}%, ${100 * Math.floor(cell / width)}%)`;
const label = board => board.map(tile => tile || '空白').join('、');
const pace = { tile: 215, travel: 170, recenter: 205, interval: 310 };

function panelMarkup(index) {
  return `<section class="sw-station" data-panel="${index}" aria-label="盤 ${index + 1}">
    <header class="sw-caption"><h2>盤 ${index + 1}</h2><span class="sw-world" data-world-label></span><span data-solved>目標到着</span></header>
    <div class="sw-stage">
    <div class="sw-board" data-board data-work-surface="タイル盤と空白を区別する盤面" role="group" aria-label="盤 ${index + 1}。矢印キーで空白を動かす" tabindex="0"></div>
    <div class="sw-map-title"><span data-map-title></span><span data-map-key></span></div>
    <svg class="sw-map" data-map viewBox="0 0 360 332" role="group" aria-label="合法手でつながる配置">
      <g data-edges aria-hidden="true"></g><line data-track aria-hidden="true"/>
      <g data-nodes></g>
      <g data-marker aria-hidden="true"><path d="M0 -5 5 0 0 5 -5 0Z"/></g>
    </svg>
    </div>
    <div class="sw-map-note" data-map-note>
      <span data-map-copy></span>
      <svg data-peek-plate data-work-surface="選んだ配置の番号を読める小盤" viewBox="0 0 104 104" role="img"><g transform="translate(52 52)" data-peek></g></svg>
    </div>
    <div class="sw-operate">
      <label>自動操作 <select data-action><option value="tour">自動巡回</option><option value="walk">ランダムウォーク</option><option value="solve">自動ソルブ</option></select></label>
      <div class="sw-transport">
        <button type="button" data-start>再生</button>
        <button type="button" data-pause aria-pressed="false" disabled>一時停止</button>
        <button type="button" data-stop disabled>停止</button>
        <button type="button" data-swap aria-pressed="false">二枚交換</button>
      </div>
    </div>
    <p class="sw-notice" data-message>空白の隣を押すと一手進みます。</p>
    <span class="sw-sr" role="status" data-live></span>
  </section>`;
}

export async function mount(root, { math = window.SiteMath } = {}) {
  await math.ready;
  const lifetime = new AbortController(), { signal } = lifetime;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const on = (node, name, handler) => node.addEventListener(name, handler, { signal });
  root.classList.add('slide-worlds');
  root.innerHTML = `
    <div class="sw-settings">
      <label>盤の大きさ <select data-width>${[2, 3, 4, 5, 6].map(n => `<option value="${n}">${n} × ${n}</option>`).join('')}</select></label>
      <button type="button" data-reset>この問題に戻す</button>
      <details class="sw-options"><summary>別の問題・速度</summary>
        <div><label>シャッフル手数 <select data-shuffle><option value="12">12 手</option><option value="32">32 手</option><option value="80">80 手</option></select></label>
        <button type="button" data-new>新しい問題</button>
        <label>速度 <select data-speed><option value=".65">ゆっくり</option><option value="1" selected>標準</option><option value="2">速く</option></select></label></div>
      </details>
    </div>
    <div class="sw-index">
      <div class="sw-target"><span>標準目標</span><svg data-goal data-work-surface="標準目標を表す小盤" viewBox="0 0 60 60" role="img"><g transform="translate(30 30)"></g></svg></div>
      <p><span data-total></span><span data-component></span></p>
    </div>
    <div class="sw-pair">${panelMarkup(0)}${panelMarkup(1)}</div>
    <details class="sw-observation">
      <summary>一手を読み解く</summary>
      <div class="sw-reading-controls">
        <label>観察する盤 <select data-reading-panel><option value="0">盤 1</option><option value="1">盤 2</option></select></label>
        <button type="button" data-read-next>次の段階</button><button type="button" data-read-replay>最初の段階</button>
      </div>
      <p data-read-stage></p><svg data-reading viewBox="0 0 650 252" role="group" aria-label="盤から列への展開と反転の弧"></svg>
      <p class="sw-reading-values"><span data-read-count></span><span data-read-result></span></p>
      <p data-read-pairs></p>
      <p class="sw-exact" data-exact></p>
      <p class="sw-reading-key">太い実線は増えた反転、破線は消えた反転。仮の列は途中の並びです。5×5と6×6では、動かしたタイルか選んだタイルに関わる弧だけを表示します。</p>
    </details>`;
  const q = name => root.querySelector(`[data-${name}]`);
  const observer = readingView(root);
  let width = 2, initial = opening(width), speed = 1;
  const panels = [...root.querySelectorAll('[data-panel]')].map((element, index) => {
    const pick = name => element.querySelector(`[data-${name}]`);
    return { element, index, pick, boardArea: pick('board'), graph: mapView(pick('map'), reduced) };
  });
  const fixedWorld = panel => panel.index ? "B" : "A";
  const mapFor = panel => width === 2 ? panels[world(panel.board) === "A" ? 0 : 1] : panel;
  const selectedReader = () => panels[Number(q('reading-panel').value)];
  function updateReading(panel) {
    if (selectedReader() === panel) observer.setup(panel.trace?.before ?? panel.board, panel.trace);
  }
  function say(panel, text) {
    const live = panel.pick('live'), notice = panel.pick('message');
    notice.textContent = text;
    if (live.textContent !== text) live.textContent = text;
  }
  function controls(panel) {
    const active = Boolean(panel.run), swap = panel.exchange !== null;
    panel.pick('start').disabled = active || swap || Boolean(panel.move);
    panel.pick('pause').disabled = !active || Boolean(panel.worker);
    panel.pick('stop').disabled = !active;
    panel.pick('pause').textContent = panel.run?.paused ? '再開' : '一時停止';
    panel.pick('pause').setAttribute('aria-pressed', String(Boolean(panel.run?.paused)));
    panel.pick('swap').setAttribute('aria-pressed', String(swap));
    panel.element.dataset.playing = panel.worker ? 'searching' : active ? panel.run.paused ? 'paused' : 'running' : 'idle';
  }
  function paintBoard(panel) {
    const blank = panel.board.indexOf(0);
    const legal = neighbors(blank, width);
    panel.tiles.forEach(button => {
      const tile = Number(button.dataset.tile), index = panel.board.indexOf(tile);
      button.style.transform = slot(index, width);
      button.dataset.legal = String(legal.includes(index));
      button.setAttribute('aria-disabled', String(panel.exchange === null && !legal.includes(index)));
      button.setAttribute('aria-pressed', String(panel.exchange === tile));
      button.setAttribute('aria-label', `${tile}、${Math.floor(index / width) + 1}行${index % width + 1}列${legal.includes(index) ? '、空白に隣接' : ''}`);
      button.tabIndex = panel.exchange !== null || legal.includes(index) ? 0 : -1;
    });
    panel.pick('world-label').textContent = '世界 ' + world(panel.board);
    panel.element.dataset.world = world(panel.board);
    panel.element.dataset.state = stateId(panel.board);
    panel.element.dataset.exchange = String(panel.exchange !== null);
    panel.pick('solved').style.visibility = stateId(panel.board) === stateId(standardGoal(width)) ? 'visible' : 'hidden';
    controls(panel);
  }
  function peek(panel, board) {
    if (width < 4) return;
    panel.pick('peek').innerHTML = miniature(board, width, 100);
    panel.pick('peek-plate').setAttribute('aria-label', label(board));
    panel.pick('peek-plate').dataset.peekState = stateId(board);
  }
  function chart(panel, animate = false) {
    if (width === 2) {
      for (const display of panels) {
        const key = fixedWorld(display);
        const residents = panels.filter(item => world(item.board) === key);
        const primary = residents.includes(display) ? display : residents[0];
        const visited = new Set(residents.flatMap(item => [...item.visited]));
        const traveled = new Set(residents.flatMap(item => [...item.traveled]));
        display.graph.draw(primary?.board, width, key, visited, traveled, false,
          residents.map(item => [stateId(item.board), item.index + 1]));
      }
      return;
    }
    panel.graph.draw(panel.board, width, world(panel.board), panel.visited, panel.traveled, animate);
    peek(panel, panel.board);
  }
  function stop(panel) {
    clearTimeout(panel.timer);
    panel.worker?.terminate();
    panel.worker = null;
    panel.run = null;
    controls(panel);
  }
  function requestStop(panel) {
    if (!panel.run) return;
    stop(panel);
    if (panel.move) panel.stopping = true;
    else {
      say(panel, '自動操作を停止しました。');
      updateReading(panel);
    }
  }
  function delay(duration, stopSignal) {
    return new Promise(resolve => {
      const timer = setTimeout(done, duration);
      function done() {
        clearTimeout(timer);
        stopSignal.removeEventListener('abort', done);
        resolve();
      }
      stopSignal.addEventListener('abort', done, { once: true });
    });
  }
  async function travel(panel, source, manual) {
    if (panel.move || panel.exchange !== null) return;
    if (manual) stop(panel);
    const trace = readingTrace(panel.board, source);
    if (!trace) return;
    const before = panel.board;
    const from = stateId(before), to = stateId(trace.next);
    const display = mapFor(panel);
    const motion = new AbortController();
    panel.move = motion;
    panel.element.dataset.phase = 'slide';
    controls(panel);
    const tile = panel.tiles.find(button => Number(button.dataset.tile) === trace.tile);
    if (!reduced.matches) {
      const animation = tile.animate([{ transform: slot(source, width) }, { transform: slot(before.indexOf(0), width) }],
        { duration: pace.tile / speed, easing: 'cubic-bezier(.2,.65,.27,1)', fill: 'forwards' });
      const cancel = () => animation.cancel();
      motion.signal.addEventListener('abort', cancel, { once: true });
      try { await animation.finished; } catch { return; }
      finally { motion.signal.removeEventListener('abort', cancel); }
      tile.style.transform = slot(before.indexOf(0), width);
      animation.cancel();
    }
    if (motion.signal.aborted) return;
    panel.board = trace.next;
    panel.trace = { ...trace, before };
    panel.previous = before.indexOf(0);
    panel.visited.add(to);
    panel.traveled.add(edgeId(from, to));
    paintBoard(panel);
    panel.element.dataset.phase = 'travel';
    if (!reduced.matches) await display.graph.travel(from, to, pace.travel / speed, motion.signal);
    if (motion.signal.aborted) return;
    panel.element.dataset.phase = 'recenter';
    chart(panel, !reduced.matches);
    if (width > 2 && !reduced.matches) await delay(pace.recenter, motion.signal);
    if (motion.signal.aborted) return;
    panel.move = null;
    panel.element.dataset.phase = 'rest';
    controls(panel);
    const atGoal = to === stateId(standardGoal(width));
    if (panel.stopping) {
      panel.stopping = false;
      say(panel, '自動操作を停止しました。');
    } else if (manual || !panel.run) {
      say(panel, atGoal ? '標準目標に着きました。' : `${trace.tile} が滑りました。世界 ${world(panel.board)}。`);
    }
    if (manual || !panel.run) updateReading(panel);
    if (panel.run) schedule(panel);
  }

  function schedule(panel, wait = pace.interval / speed) {
    clearTimeout(panel.timer);
    if (!panel.run || panel.run.paused || panel.move) return;
    if (panel.run.left === 0 || (panel.run.path && panel.run.path.length === 0)) {
      stop(panel);
      updateReading(panel);
      say(panel, stateId(panel.board) === stateId(standardGoal(width)) ? '標準目標に着きました。' : '巡回が終わりました。');
      return;
    }
    panel.timer = setTimeout(() => {
      if (!panel.run || panel.run.paused) return;
      const source = panel.run.path ? panel.run.path.shift() : walkSource(panel.board, panel.previous);
      if (Number.isFinite(panel.run.left)) panel.run.left--;
      travel(panel, source, false);
    }, wait);
  }

  function start(panel) {
    if (panel.move || panel.run || panel.exchange !== null) return;
    const mode = panel.pick('action').value;
    if (mode === 'solve' && world(panel.board) === 'B') {
      say(panel, '世界 B から標準目標への合法経路はありません。');
      return;
    }
    if (mode === 'solve' && stateId(panel.board) === stateId(standardGoal(width))) {
      say(panel, 'すでに標準目標にいます。');
      return;
    }
    panel.previous = -1;
    panel.run = { paused: false, left: mode === 'tour' ? width === 2 ? 12 : 20 : Infinity };
    if (mode === 'solve') {
      const worker = new Worker(new URL('./media/solver-worker.js', import.meta.url), { type: 'module' });
      panel.worker = worker;
      say(panel, '標準目標までの経路を計算中。');
      function finish(path) {
        if (panel.worker !== worker) return;
        worker.terminate();
        panel.worker = null;
        if (!path) { stop(panel); say(panel, '経路を取得できませんでした。'); return; }
        panel.run.path = path;
        controls(panel);
        say(panel, `${path.length} 手の経路を再生します。`);
        schedule(panel, 40);
      }
      worker.onmessage = ({ data }) => finish(data.path);
      worker.onerror = () => finish(null);
      worker.postMessage(panel.board);
    } else schedule(panel, 25);
    controls(panel);
  }

  function chooseTile(panel, tile) {
    if (panel.move) { requestStop(panel); return; }
    if (panel.exchange === null) {
      if (neighbors(panel.board.indexOf(0), width).includes(panel.board.indexOf(tile))) travel(panel, panel.board.indexOf(tile), true);
      return;
    }
    if (panel.exchange === 0 || tile === panel.exchange) {
      panel.exchange = panel.exchange === tile ? 0 : tile;
      paintBoard(panel);
      return;
    }
    const selected = panel.exchange;
    const opposite = exchange(panel.board, selected, tile);
    panel.board = opposite;
    panel.exchange = null;
    panel.previous = -1;
    panel.trace = null;
    panel.visited = new Set([stateId(opposite)]);
    panel.traveled.clear();
    paintBoard(panel);
    chart(panel);
    updateReading(panel);
    if (!reduced.matches) {
      panel.pick('world-label').animate([{ opacity: .48 }, { opacity: 1 }], { duration: 300 });
      for (const button of panel.tiles) if ([selected, tile].includes(Number(button.dataset.tile))) {
        button.animate([{ outline: '2px dashed currentColor', outlineOffset: '-3px' },
          { outline: '1px dashed transparent', outlineOffset: '-3px' }], { duration: 430 });
      }
    }
    say(panel, `二枚交換で世界 ${world(opposite)} へ。合法手の辺は通りません。`);
  }
  function useNode(event, display) {
    const node = event.target.closest('[data-node]');
    if (!node) return;
    if (event.type === 'keydown' && !['Enter', ' '].includes(event.key)) return;
    event.preventDefault();
    const key = node.dataset.node;
    const target = display.graph.boardFor(key);
    peek(display, target);
    const candidates = width === 2 ? [display, panels[1 - display.index]] : [display];
    const panel = candidates.find(item => item.exchange === null && mapFor(item) === display &&
      display.graph.isEdge(stateId(item.board), key));
    if (panel?.move) requestStop(panel);
    else if (panel) travel(panel, target.indexOf(0), true);
  }

  for (const panel of panels) {
    on(panel.boardArea, 'click', event => {
      const tile = event.target.closest('[data-tile]');
      if (tile) chooseTile(panel, Number(tile.dataset.tile));
    });
    on(panel.boardArea, 'keydown', event => {
      if (!event.key.startsWith('Arrow') || panel.exchange !== null) return;
      event.preventDefault();
      const source = arrowSource(panel.board.indexOf(0), event.key, width);
      if (panel.move) requestStop(panel);
      else if (source !== null) travel(panel, source, true);
    });
    const map = panel.pick('map');
    on(map, 'click', event => useNode(event, panel));
    on(map, 'keydown', event => useNode(event, panel));
    for (const type of ['pointerover', 'focusin']) on(map, type, event => {
      const key = event.target.closest('[data-node]')?.dataset.node;
      if (key && !panel.move) peek(panel, panel.graph.boardFor(key));
    });
    on(panel.pick('start'), 'click', () => start(panel));
    on(panel.pick('stop'), 'click', () => requestStop(panel));
    on(panel.pick('pause'), 'click', () => {
      if (!panel.run) return;
      panel.run.paused = !panel.run.paused;
      clearTimeout(panel.timer);
      controls(panel);
      if (!panel.run.paused) schedule(panel, 0);
    });
    on(panel.pick('swap'), 'click', () => {
      if (panel.move) return;
      stop(panel);
      panel.exchange = panel.exchange === null ? 0 : null;
      paintBoard(panel);
      say(panel, panel.exchange === null ? '空白の隣を押すと一手進みます。' : '番号のタイルを二枚選びます。特別な操作です。');
    });
  }

  function reset() {
    root.dataset.width = width;
    const handCounts = width === 2 ? [2, 4, 6] : [12, 32, 80];
    if (Number(q('shuffle').options[0].value) !== handCounts[0]) {
      q('shuffle').replaceChildren(...handCounts.map(count => new Option(count + ' 手', String(count))));
    }
    const goal = standardGoal(width);
    q('goal').setAttribute('aria-label', '標準目標、' + label(goal));
    q('goal').firstElementChild.innerHTML = miniature(goal, width, 56);
    q('exact').textContent = '全配置 ' + stateCount(width).toLocaleString('ja-JP') + ' ／ 各世界 ' + (stateCount(width) / 2n).toLocaleString('ja-JP');
    q('total').textContent = width === 2 ? '全24配置・24辺' : `全配置 ${width ** 2}! 通り`;
    q('component').textContent = width < 4 ? `各世界 ${(stateCount(width) / 2n).toLocaleString('ja-JP')} 配置` : '二つの世界に半分ずつ';
    for (const panel of panels) {
      stop(panel);
      panel.move?.abort();
      panel.move = null;
      panel.stopping = false;
      panel.element.dataset.phase = 'rest';
      panel.board = initial[panel.index].slice();
      panel.trace = null;
      panel.exchange = null;
      panel.previous = -1;
      panel.visited = new Set([stateId(panel.board)]);
      panel.traveled = new Set();
      panel.boardArea.style.setProperty('--width', width);
      if (panel.tiles?.length !== goal.length - 1) {
        panel.boardArea.innerHTML = goal.slice(0, -1).map(tile => `<button type="button" data-tile="${tile}">${tile}</button>`).join('');
        panel.tiles = [...panel.boardArea.children];
      }
      panel.pick('map-key').textContent = width === 2 ? '太枠は現在地　点線は目標' : '◆ 現在地　点線は目標';
      panel.pick('map-title').textContent = width === 2 ? `世界 ${fixedWorld(panel)}　12 配置の環` : '現在地から二手以内';
      panel.pick('map-copy').textContent = width === 2 ? '環の外の数字は、その配置にいる盤の番号。' : width >= 4
        ? '点を選ぶと、正確な盤をここで読めます。' : 'ここから先にも配置は続きます。';
      paintBoard(panel);
      say(panel, '空白の隣を押すと一手進みます。');
    }
    for (const panel of panels) chart(panel);
    updateReading(selectedReader());
  }
  on(q('width'), 'change', () => { width = Number(q('width').value); initial = opening(width); reset(); });
  on(q('new'), 'click', () => { initial = opening(width, Number(q('shuffle').value)); reset(); });
  on(q('reset'), 'click', reset);
  on(q('speed'), 'change', () => { speed = Number(q('speed').value); });
  on(q('reading-panel'), 'change', () => updateReading(selectedReader()));
  on(document, 'visibilitychange', () => {
    if (document.hidden) for (const panel of panels) if (panel.run && !panel.worker) {
      panel.run.paused = true;
      clearTimeout(panel.timer);
      controls(panel);
    }
  });
  const resize = new ResizeObserver(() => { if (q('reading').clientWidth) observer.draw(); });
  resize.observe(q('reading'));
  reset();
  root.dataset.ready = 'true';
  return { destroy() {
    for (const panel of panels) { stop(panel); panel.move?.abort(); panel.graph.destroy(); }
    resize.disconnect();
    lifetime.abort();
    delete root.dataset.ready;
    root.classList.remove('slide-worlds');
    root.replaceChildren();
  } };
}
