import { advanceSparseWave, expandOctant } from './model.js';
import { IDENTITY_257 } from './media/identity257.js';
import { orderLaboratory, groupLaboratory } from './media/laboratory.js';

const LARGE = 257;
const STUDY = 65;
const VIEW_PIXELS = 1260;
const IDENTITY = [...IDENTITY_257].map(Number);
const LOCAL_SIDE = 9;
const LOCAL_PITCH = 21;
const PITCH = 12;
const GRAINS = ['#232e32', '#496158', '#aa995c', '#debd7e', '#f9e0a5'];
const TRACES = ['#242f36', '#3f5a61', '#549893', '#8fcfaa', '#efe0a8'];
const OUTGOING = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const WINDOW_COLOR = '#7be7dc';
const OUTFLOW_COLOR = '#ff8b59';

function startingField(side, terrain) {
  if (terrain === 'identity') return expandOctant(IDENTITY, side);
  if (terrain === 'empty-large') return new Float64Array(side * side);
  const patterned = terrain === 'rings';
  const middle = Math.floor(side / 2);
  return Float64Array.from({ length: side ** 2 }, (_, index) => {
    if (!patterned) return 3;
    const row = Math.floor(index / side) - middle;
    const col = index % side - middle;
    return 3 - Math.abs(Math.round(Math.sin(Math.hypot(row, col) * .48)));
  });
}

export async function mount(root, { math = window.SiteMath } = {}) {
  root.classList.add('sand-landscape');
  root.innerHTML = `
    <div class="sand-observe">
    <figure><figcaption data-scale-caption></figcaption><canvas width="${VIEW_PIXELS}" height="${VIEW_PIXELS}" data-field tabindex="0" aria-label="砂の地面"
      aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown Enter Space"></canvas></figure>
    <figure class="sand-lens"><figcaption>選んだ場所の近く</figcaption>
      <canvas width="${LOCAL_SIDE * LOCAL_PITCH * 2}" height="${LOCAL_SIDE * LOCAL_PITCH * 2}" data-lens aria-label="選んだマス周辺の拡大図。押すと砂を置けます。"></canvas>
      <p data-focus-info></p>
      <p class="sand-caption">○は落点、◇はその投下で最初に崩れたマス。白枠は直前の波です。</p>
    </figure></div>
    <div class="sand-reading">
      <p role="status" data-sand-note></p>
      <p class="sand-loss"><span aria-hidden="true">▰</span> 外へ出た砂 <output data-sink aria-live="off">0</output>粒</p>
    </div>
    <div class="sand-controls">
      <button type="button" data-pause>止める</button>
      <button type="button" data-fast>一気に安定</button>
      <label>投下量 <select data-amount aria-label="投下量"><option value="1">一粒</option><option value="4" selected>四粒</option><option value="32">32粒</option><option value="1024">1024粒</option></select></label>
      <label>刻み <select data-pace aria-label="刻み"><option value="160">ゆっくり</option><option value="75" selected>ふつう</option><option value="24">はやく</option></select></label>
      <label>色 <select data-map aria-label="色"><option value="surface">粒の高さ</option><option value="trace">崩れた回数</option></select></label>
      <label>地面 <select data-terrain aria-label="地面"><option value="identity">257行の単位元</option><option value="plain-large">257行の平面</option><option value="empty-large">257行の空の盤</option><option value="level">65行の平面</option><option value="rings">65行の輪模様</option></select></label>
      <button type="button" data-reset>地面を戻す</button>
    </div>
    <p class="sand-caption">「一気に安定」は途中の波を省略し、同じ合法な崩壊をまとめて計算します。1024粒の投下は一か所ずつ行えます。</p>
    <section class="sand-overlay">
      <div>
        <h2>作った模様を重ねる</h2>
        <p>空の盤で描いて安定させたら、このページで一枚控えておけます。別の安定した盤に重ねてみましょう。ここでは任意の安定配置を重ね、下の砂山群の実験では再帰配置を重ねます。</p>
        <div class="sand-controls">
          <button type="button" data-remember>安定した盤を控える</button>
          <button type="button" data-overlay disabled>控えた盤を重ねる</button>
        </div>
        <p data-overlay-note role="status"></p>
      </div>
      <figure><figcaption>控えた盤</figcaption>
        <canvas data-saved-board width="280" height="280" role="img" aria-label="控えた砂の配置"></canvas>
      </figure>
    </section>
    <section class="sand-section">
      <h2>どこから崩すと結果が変わる？</h2>
      <p>左の地面に砂を足し、左上側から崩す順と、右下側から崩す順を比べましょう。</p>
      <div class="sand-experiment">
        <figure><figcaption>共通の出発点</figcaption><canvas width="336" height="336" data-order-input tabindex="0" aria-label="比較の出発点。押すか、矢印キーとEnterで砂を足せます。"></canvas></figure>
        <figure><figcaption>左上の候補から</figcaption><canvas width="336" height="336" data-order-left role="img" aria-label="左上の候補から崩した途中の盤"></canvas></figure>
        <figure><figcaption>右下の候補から</figcaption><canvas width="336" height="336" data-order-right role="img" aria-label="右下の候補から崩した途中の盤"></canvas></figure>
      </div>
      <p data-order-note role="status"></p>
      <div class="sand-controls"><button type="button" data-order-play>二つの順で崩す</button><button type="button" data-order-step>一手ずつ</button><button type="button" data-order-reset>出発点を戻す</button></div>
    </section>
    <section class="sand-section">
      <h2>安定した地面、戻ってくる地面</h2>
      <div class="sand-burning">
        <figure><figcaption>境界から崩す判定</figcaption><canvas width="240" height="240" data-burn-board role="img" aria-label="境界からの崩壊が届いた範囲"></canvas></figure>
        <div><div class="sand-controls"><label>地面 <select data-burn-kind aria-label="判定する地面"><option value="identity">単位元の地面</option><option value="empty">砂のない地面</option><option value="maximum">三粒ずつの地面</option></select></label><button type="button" data-burn>境界から判定</button></div>
        <p data-burn-note role="status"></p><p class="sand-caption">明るく残るのは、判定で一度でも崩れたマスです。</p></div>
      </div>
      <h3>重ねて、崩して、模様を読む</h3>
      <p>二つの模様を重ねると、対応するマスの粒が足されます。右の地面を単位元に戻し、左の模様が戻るか確かめましょう。</p>
      <div class="sand-experiment sand-composition">
        <figure><figcaption>左の再帰配置</figcaption><canvas width="240" height="240" data-group-a tabindex="0" aria-label="左の再帰配置。押すか、矢印キーとEnterで砂を足せます。"></canvas></figure>
        <figure><figcaption>右の再帰配置</figcaption><canvas width="240" height="240" data-group-b tabindex="0" aria-label="右の再帰配置。押すか、矢印キーとEnterで砂を足せます。"></canvas></figure>
        <figure><figcaption data-composition-caption>重ね合わせ</figcaption><canvas width="240" height="240" data-group-result role="img" aria-label="再帰配置を重ねて崩した配置"></canvas></figure>
      </div>
      <p data-group-note role="status"></p><div class="sand-controls"><button type="button" data-compose>重ねて安定化</button><button type="button" data-group-reset>右を単位元に戻す</button></div>
    </section>
    <details><summary>崩れ方と砂山群の仕組み</summary>
      <p>地面を押すか、なぞって砂を落とします。矢印キーでマスを選び、Enterで一粒、Spaceで一波進められます。白い縁取りは直前の波で崩れたマスです。色を「崩れた回数」にすると、波の痕跡をたどれます。</p>
      <p>四粒以上のマスは四粒を放ち、上下左右へ一粒ずつ渡します。地面の外に出た粒は戻りません。一波では、波の開始時に崩れられるマスだけを一度ずつ崩します。</p>
      <p>同じところへ同じ粒数を置いて安定するまで続けると、合法な崩し順が異なっても、最終配置と各マスの崩壊回数が一致します。波の速さは観察用です。</p>
      <p>ここで使う盤は、有限の無向格子と、その外を一つにまとめた吸収点（シンク）からなる連結なグラフです。判定では、シンクと接する辺一本につき一粒を加え、合法に崩せるマスを崩します。全マスが一度ずつ崩れて元に戻る安定配置が再帰配置です。</p>
      <p>初期画面に広がる模様は、257行の盤の単位元です。外側へ出た粒を吸収する盤で、最大の安定配置を二つ重ねて安定させ、その結果を重ねた直後の高さから引いてもう一度安定させます。対称性を使って8分の1の範囲を計算し、盤全体へ広げています。</p>
      <p>再帰配置の間では、粒数をマスごとに足して安定させる演算がアーベル群になります。単位元と逆元もこの再帰配置の中にあります。砂のない盤は安定ですが、ここでは再帰配置でも単位元でもありません。</p>
      <p data-display="true" data-tex="h(v)\\geq 4\\ \\Longrightarrow\\ h(v)\\gets h(v)-4"></p>
    </details>`;

  await math.ready;
  await math.render(root);
  const canvas = root.querySelector('canvas');
  const context = canvas.getContext('2d');
  const lens = root.querySelector('[data-lens]');
  const lensContext = lens.getContext('2d');
  const focusInfo = root.querySelector('[data-focus-info]');
  const controls = root.querySelector('.sand-controls');
  const terrain = controls.querySelector('[data-terrain]');
  const pace = controls.querySelector('[data-pace]');
  const amount = controls.querySelector('[data-amount]');
  const fast = controls.querySelector('[data-fast]');
  const scale = root.querySelector('[data-scale-caption]');
  const remember = root.querySelector('[data-remember]');
  const overlay = root.querySelector('[data-overlay]');
  const overlayNote = root.querySelector('[data-overlay-note]');
  const savedView = root.querySelector('[data-saved-board]');
  const savedContext = savedView.getContext('2d');
  const atlas = document.createElement('canvas');
  const atlasContext = atlas.getContext('2d');
  let pixels;
  const palette = colors => colors.map(color => [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16)));
  const surfacePalette = palette(GRAINS);
  const tracePalette = palette(TRACES);
  const map = controls.querySelector('[data-map]');
  const pause = controls.querySelector('[data-pause]');
  const note = root.querySelector('[data-sand-note]');
  const sink = root.querySelector('[data-sink]');
  const events = new AbortController();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let side = LARGE;
  let edge = side * PITCH;
  let board = startingField(side, 'identity');
  let counts = new Float64Array(board.length);
  let active = new Set();
  let worker = null;
  let saved = null;
  let composition = '';
  let frontier = [];
  let cursor = Math.floor(board.length / 2);
  let timer = 0;
  let waves = 0;
  let escaped = 0;
  let totalDrops = 0;
  let painting = null;
  let paused = reduced.matches;
  let stepPending = false;
  let frontCells = new Set();
  let lastDeposit = -1;
  let firstTopple = -1;
  let waitingForTopple = false;
  let firstTimer = 0;

  function markDeposit(index) {
    clearTimeout(firstTimer);
    lastDeposit = index;
    firstTopple = -1;
    waitingForTopple = index >= 0 && active.has(index);
  }

  function drawMark(ctx, x, y, radius, diamond) {
    ctx.beginPath();
    if (diamond) {
      ctx.moveTo(x, y - radius);
      ctx.lineTo(x + radius, y);
      ctx.lineTo(x, y + radius);
      ctx.lineTo(x - radius, y);
      ctx.closePath();
    } else {
      ctx.arc(x, y, radius, 0, 2 * Math.PI);
    }
    ctx.strokeStyle = '#223439';
    ctx.lineWidth = radius * .29;
    ctx.stroke();
    ctx.strokeStyle = diamond ? '#ffd783' : '#fffefa';
    ctx.lineWidth = radius * .13;
    ctx.stroke();
  }
  let fluxStarted = 0;
  let lensFrame = 0;

  function sourceNeighbors() {
    // Keep only sources in or next to the lens, including the board edge.
    const radius = Math.floor(LOCAL_SIDE / 2) + 1;
    const cx = cursor % side, cy = Math.floor(cursor / side);
    const near = [];
    for (let y = Math.max(0, cy - radius); y <= Math.min(side - 1, cy + radius); y++) {
      for (let x = Math.max(0, cx - radius); x <= Math.min(side - 1, cx + radius); x++) {
        if (frontCells.has(y * side + x)) near.push({ x, y });
      }
    }
    // A single source makes the four destinations legible. All sources
    // still have the white wave outline on both scales.
    near.sort((a, b) => (Math.abs(a.x - cx) + Math.abs(a.y - cy)) - (Math.abs(b.x - cx) + Math.abs(b.y - cy)));
    return near.slice(0, 1);
  }

  function stopLens() {
    cancelAnimationFrame(lensFrame);
    lensFrame = 0;
  }

  function animateLens(now) {
    lensFrame = 0;
    const duration = Math.min(220, Number(pace.value));
    const t = Math.min(1, (now - fluxStarted) / duration);
    peek(t);
    if (t < 1) lensFrame = requestAnimationFrame(animateLens);
  }

  function peek(progress = 1) {
    const row = Math.floor(cursor / side);
    const col = cursor % side;
    const midpoint = Math.floor(LOCAL_SIDE / 2);
    lensContext.setTransform(2, 0, 0, 2, 0, 0);
    const localEdge = LOCAL_SIDE * LOCAL_PITCH;
    lensContext.fillStyle = '#283137';
    lensContext.fillRect(0, 0, localEdge, localEdge);
    for (let y = 0; y < LOCAL_SIDE; y++) for (let x = 0; x < LOCAL_SIDE; x++) {
      const a = col + x - midpoint;
      const b = row + y - midpoint;
      if (a < 0 || a >= side || b < 0 || b >= side) continue;
      const index = b * side + a;
      const height = board[index];
      const left = x * LOCAL_PITCH, top = y * LOCAL_PITCH;
      lensContext.fillStyle = GRAINS[Math.min(4, height)];
      lensContext.fillRect(left, top, LOCAL_PITCH - 1, LOCAL_PITCH - 1);
      lensContext.fillStyle = height < 2 ? '#fff5d4' : '#24353a';
      for (let grain = 0; grain < Math.min(4, height); grain++) {
        lensContext.beginPath();
        lensContext.arc(left + 7 + (grain % 2) * 6, top + 7 + Math.floor(grain / 2) * 6, 1.35, 0, 2 * Math.PI);
        lensContext.fill();
      }
      if (index === cursor || frontCells.has(index)) {
        lensContext.strokeStyle = index === cursor ? WINDOW_COLOR : '#fff8df';
        lensContext.lineWidth = index === cursor ? 1.7 : .8;
        lensContext.strokeRect(left + 1.5, top + 1.5, LOCAL_PITCH - 4, LOCAL_PITCH - 4);
      }
    }
    const windowLeft = col - midpoint, windowTop = row - midpoint;
    for (const source of sourceNeighbors()) {
      const x = (source.x - windowLeft + .5) * LOCAL_PITCH;
      const y = (source.y - windowTop + .5) * LOCAL_PITCH;
      for (const [dx, dy] of OUTGOING) {
        const outside = source.x + dx < 0 || source.x + dx >= side || source.y + dy < 0 || source.y + dy >= side;
        lensContext.fillStyle = outside ? OUTFLOW_COLOR : '#fff7cc';
        if (progress === 1) {
          // A short fixed mark remains readable when paused or motion is reduced.
          lensContext.fillRect(x + dx * 8 - 1.4, y + dy * 8 - 1.4, 2.8, 2.8);
        } else {
          lensContext.beginPath();
          lensContext.arc(x + dx * LOCAL_PITCH * progress, y + dy * LOCAL_PITCH * progress, 2.1, 0, Math.PI * 2);
          lensContext.fill();
        }
      }
    }
    for (const [index, diamond] of [[lastDeposit, false], [firstTopple, true]]) {
      if (index < 0) continue;
      const x = index % side - windowLeft, y = Math.floor(index / side) - windowTop;
      if (x >= 0 && x < LOCAL_SIDE && y >= 0 && y < LOCAL_SIDE) {
        drawMark(lensContext, (x + .5) * LOCAL_PITCH, (y + .5) * LOCAL_PITCH, diamond ? 9 : 5.8, diamond);
      }
    }
    focusInfo.textContent = `${row + 1}行${col + 1}列 · ${board[cursor]}粒 · 崩壊${counts[cursor]}回`;
  }

  function updateAtlas(source, trace) {
    const colors = trace ? tracePalette : surfacePalette;
    for (let index = 0; index < source.length; index++) {
      const value = trace ? Math.min(4, Math.floor(Math.log2(1 + source[index]))) : Math.min(4, source[index]);
      const offset = index * 4;
      const [r, g, b] = colors[value];
      pixels.data[offset] = r;
      pixels.data[offset + 1] = g;
      pixels.data[offset + 2] = b;
      pixels.data[offset + 3] = 255;
    }
    atlasContext.putImageData(pixels, 0, 0);
  }

  function markSettled() {
    if (composition !== 'sum' && composition !== 'settling') return;
    composition = 'settled';
    overlayNote.textContent = '重ねた盤が安定しました。この模様も控えて、次の盤と重ねられます。';
  }

  remember.addEventListener('click', () => {
    if (active.size || worker) return;
    saved = { board: board.slice(), side, mass: board.reduce((sum, value) => sum + value, 0) };
    updateAtlas(saved.board, false);
    savedContext.imageSmoothingEnabled = false;
    savedContext.drawImage(atlas, 0, 0, savedView.width, savedView.height);
    savedView.setAttribute('aria-label', `控えた${side}行の安定配置、合計${saved.mass}粒`);
    overlayNote.textContent = `${side}行の安定した盤を控えました。同じ大きさの別の盤と重ねられます。`;
    draw();
  }, { signal: events.signal });

  overlay.addEventListener('click', () => {
    if (!saved || saved.side !== side || active.size || worker) return;
    setPause(true);
    map.value = 'surface';
    frontier = [];
    frontCells.clear();
    markDeposit(-1);
    saved.board.forEach((height, index) => {
      board[index] += height;
      if (board[index] >= 4) active.add(index);
    });
    totalDrops += saved.mass;
    stepPending = active.size > 0;
    composition = 'sum';
    overlayNote.textContent = stepPending
      ? '同じ場所の高さを足しました。白金色のマスは四粒以上です。「波を進める」か「一気に安定」で続けられます。'
      : '同じ場所の高さを足しました。この和はすでに安定しています。';
    note.textContent = '控えた盤を重ねた直後を表示しています。';
    draw();
  }, { signal: events.signal });

  function draw() {
    const scaleFactor = canvas.width / edge;
    context.setTransform(scaleFactor, 0, 0, scaleFactor, 0, 0);
    const trace = map.value === 'trace';
    updateAtlas(trace ? counts : board, trace);
    context.imageSmoothingEnabled = false;
    context.drawImage(atlas, 0, 0, edge, edge);
    const pen = side === LARGE ? 2.8 : 1;
    context.strokeStyle = '#fff1c5';
    context.lineWidth = 1.3 * pen;
    for (const index of frontier) {
      context.strokeRect(index % side * PITCH + 2, Math.floor(index / side) * PITCH + 2, PITCH - 4, PITCH - 4);
    }
    // Orange ticks identify the open edges that received grains this wave.
    context.fillStyle = OUTFLOW_COLOR;
    for (const index of frontier) {
      const x = index % side, y = Math.floor(index / side);
      if (y === 0) context.fillRect(x * PITCH + 2, 0, PITCH - 4, 5);
      if (y === side - 1) context.fillRect(x * PITCH + 2, edge - 5, PITCH - 4, 5);
      if (x === 0) context.fillRect(0, y * PITCH + 2, 5, PITCH - 4);
      if (x === side - 1) context.fillRect(edge - 5, y * PITCH + 2, 5, PITCH - 4);
    }
    context.strokeStyle = '#fff';
    context.lineWidth = canvas.matches(':focus-visible') ? 3 : 1;
    const x = cursor % side * PITCH;
    const y = Math.floor(cursor / side) * PITCH;
    context.strokeRect(x + 1, y + 1, PITCH - 2, PITCH - 2);
    const middle = Math.floor(LOCAL_SIDE / 2);
    const col = cursor % side;
    const row = Math.floor(cursor / side);
    const a = Math.max(0, col - middle), b = Math.max(0, row - middle);
    const width = Math.min(side - a, col + middle + 1 - a);
    const height = Math.min(side - b, row + middle + 1 - b);
    context.lineWidth = 4 * pen;
    context.strokeStyle = '#293c41';
    context.strokeRect(a * PITCH + 1, b * PITCH + 1, width * PITCH - 2, height * PITCH - 2);
    context.lineWidth = 2 * pen;
    context.strokeStyle = WINDOW_COLOR;
    context.strokeRect(a * PITCH + 1, b * PITCH + 1, width * PITCH - 2, height * PITCH - 2);
    for (const [index, diamond] of [[lastDeposit, false], [firstTopple, true]]) {
      if (index < 0) continue;
      const cx = (index % side + .5) * PITCH, cy = (Math.floor(index / side) + .5) * PITCH;
      drawMark(context, cx, cy, (diamond ? 32 : 19) / scaleFactor, diamond);
    }
    root.dataset.depositCell = lastDeposit < 0 ? '' : String(lastDeposit);
    root.dataset.firstTopple = firstTopple < 0 ? '' : String(firstTopple);
    peek();
    root.dataset.focusCell = String(cursor);
    root.dataset.wave = String(waves);
    root.dataset.side = String(side);
    root.dataset.fast = worker ? 'running' : 'idle';
    root.dataset.saved = saved ? String(saved.side) : '';
    root.dataset.composition = composition;
    remember.disabled = active.size > 0 || Boolean(worker);
    overlay.disabled = !saved || saved.side !== side || remember.disabled;
    root.dataset.stable = String(!stepPending);
    root.dataset.drops = String(totalDrops);
    root.dataset.paused = String(paused);
    root.dataset.escaped = String(escaped);
    sink.value = String(escaped);
    root.dataset.outflow = String(frontier.reduce((total, cell) => total + Number(cell < side) + Number(cell >= (side - 1) * side) + Number(cell % side === 0) + Number(cell % side === side - 1), 0));
  }

  function setPause(value) {
    paused = value;
    if (paused) stopLens();
    pause.textContent = value ? '波を進める' : '止める';
    clearTimeout(timer);
    timer = 0;
    if (!paused && !worker) schedule();
    draw();
  }

  function advance() {
    stopLens();
    if (active.size) {
      if (composition === 'sum') composition = 'settling';
      frontier = [...active];
      frontCells = active;
      const result = advanceSparseWave(board, side, active, counts);
      active = result.next;
      if (waitingForTopple && frontCells.has(lastDeposit)) {
        waitingForTopple = false;
        firstTopple = lastDeposit;
        firstTimer = setTimeout(() => { firstTopple = -1; draw(); }, 850);
      }
      escaped += result.lost;
      waves++;
    }
    stepPending = active.size > 0;
    if (!stepPending) {
      markSettled();
      note.textContent = totalDrops ? `安定しました。波 ${waves} 回、外へ出た砂 ${escaped} 粒。` : '地面を押すと砂を落とせます。';
    } else if (waves === 1 || paused) {
      note.textContent = '白く縁取ったマスから、上下左右に砂が渡りました。';
    }
    draw();
    if (!paused && !reduced.matches && frontier.length) {
      fluxStarted = performance.now();
      lensFrame = requestAnimationFrame(animateLens);
    }
  }

  function schedule() {
    if (paused || timer || worker || !stepPending) return;
    timer = setTimeout(() => {
      timer = 0;
      advance();
      schedule();
    }, Number(pace.value));
  }

  function deposit(index) {
    if (worker) endWorker();
    cursor = index;
    const quantity = Number(amount.value);
    composition = '';
    board[index] += quantity;
    totalDrops += quantity;
    if (board[index] >= 4) active.add(index);
    markDeposit(index);
    stepPending = active.size > 0;
    note.textContent = stepPending
      ? (paused ? '砂が崩れる高さに達しました。Spaceで一波、または「波を進める」。' : '砂が崩れます。白い波の先を追ってみましょう。')
      : `このマスは ${board[index]} 粒。四粒になると崩れます。`;
    draw();
    schedule();
  }

  function point(event) {
    const box = canvas.getBoundingClientRect();
    const col = Math.floor((event.clientX - box.left - canvas.clientLeft) * side / canvas.clientWidth);
    const row = Math.floor((event.clientY - box.top - canvas.clientTop) * side / canvas.clientHeight);
    return row >= 0 && row < side && col >= 0 && col < side ? row * side + col : null;
  }

  canvas.addEventListener('pointerdown', (event) => {
    const index = point(event);
    if (event.button !== 0 || painting || index === null) return;
    canvas.setPointerCapture(event.pointerId);
    painting = { id: event.pointerId, last: index };
    deposit(index);
  }, { signal: events.signal });
  canvas.addEventListener('pointermove', (event) => {
    if (painting?.id !== event.pointerId || amount.value === '1024') return;
    const index = point(event);
    if (index === null || index === painting.last) return;
    const previous = painting.last;
    const x = previous % side, y = Math.floor(previous / side);
    const dx = index % side - x, dy = Math.floor(index / side) - y;
    const length = Math.max(Math.abs(dx), Math.abs(dy));
    painting.last = index;
    // Capture sparse pointer reports as a connected line on the grid.
    for (let i = 1; i <= length; i++) {
      const a = x + Math.round(dx * i / length), b = y + Math.round(dy * i / length);
      const cell = b * side + a;
      board[cell] += Number(amount.value);
      totalDrops += Number(amount.value);
      if (board[cell] >= 4) active.add(cell);
    }
    cursor = index;
    markDeposit(index);
    stepPending = active.size > 0;
    draw();
    schedule();
  }, { signal: events.signal });
  lens.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    const bounds = lens.getBoundingClientRect();
    const middle = Math.floor(LOCAL_SIDE / 2);
    const a = cursor % side + Math.floor((event.clientX - bounds.left - lens.clientLeft) * LOCAL_SIDE / lens.clientWidth) - middle;
    const b = Math.floor(cursor / side) + Math.floor((event.clientY - bounds.top - lens.clientTop) * LOCAL_SIDE / lens.clientHeight) - middle;
    if (a >= 0 && a < side && b >= 0 && b < side) deposit(b * side + a);
  }, { signal: events.signal });
  canvas.addEventListener('lostpointercapture', () => { painting = null; }, { signal: events.signal });
  canvas.addEventListener('keydown', (event) => {
    const x = cursor % side;
    const y = Math.floor(cursor / side);
    if (event.key === 'Enter') deposit(cursor);
    else if (event.key === ' ') {
      if (worker) endWorker();
      setPause(true);
      advance();
    } else {
      const directions = {
        ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
      };
      const direction = directions[event.key];
      if (!direction) return;
      const a = Math.max(0, Math.min(side - 1, x + direction[0]));
      const b = Math.max(0, Math.min(side - 1, y + direction[1]));
      cursor = b * side + a;
      note.textContent = `${b + 1}行${a + 1}列、${board[cursor]} 粒。`;
      draw();
    }
    event.preventDefault();
  }, { signal: events.signal });

  function endWorker() {
    worker?.terminate();
    worker = null;
    fast.textContent = '一気に安定';
  }

  function stabilizeNow() {
    if (worker) {
      endWorker();
      note.textContent = 'まとめ計算を止めました。この地面から再開できます。';
      draw();
      return;
    }
    if (!active.size) return;
    setPause(true);
    if (composition === 'sum') composition = 'settling';
    const job = new Worker(new URL('./media/stabilize-worker.js', import.meta.url), { type: 'module' });
    worker = job;
    fast.textContent = '計算を止める';
    note.textContent = '崩壊の波を省略して安定した模様を計算中。';
    draw();
    job.onmessage = ({ data }) => {
      if (worker !== job) return;
      endWorker();
      board = data.board;
      data.counts.forEach((value, index) => { counts[index] += value; });
      escaped += data.lost;
      active.clear();
      frontier = [];
      frontCells.clear();
      stepPending = false;
      markDeposit(-1);
      markSettled();
      note.textContent = '安定した模様です。さらに砂を足すか、色を崩壊回数に替えて観察できます。';
      draw();
    };
    job.onerror = () => {
      if (worker !== job) return;
      endWorker();
      note.textContent = 'まとめ計算を続けられませんでした。波を一つずつ進められます。';
      draw();
    };
    job.postMessage({ board, side });
  }

  function reset() {
    endWorker();
    clearTimeout(timer);
    timer = 0;
    side = ['identity', 'plain-large', 'empty-large'].includes(terrain.value) ? LARGE : STUDY;
    edge = side * PITCH;
    atlas.width = side;
    atlas.height = side;
    pixels = atlasContext.createImageData(side, side);
    board = startingField(side, terrain.value);
    counts = new Float64Array(board.length);
    active = new Set();
    composition = '';
    overlayNote.textContent = saved ? `${saved.side}行の控えた盤は残っています。` : 'まだ盤を控えていません。';
    scale.textContent = `地面全体 · ${side}行${side}列`;
    frontier = [];
    frontCells = new Set();
    markDeposit(-1);
    stopLens();
    waves = 0;
    totalDrops = 0;
    escaped = 0;
    stepPending = false;
    cursor = Math.floor(board.length / 2);
    note.textContent = '中央の枠を押し、落とした砂がどこまで届くか試せます。';
    setPause(reduced.matches);
  }

  canvas.addEventListener('focus', draw, { signal: events.signal });
  canvas.addEventListener('blur', draw, { signal: events.signal });
  fast.addEventListener('click', stabilizeNow, { signal: events.signal });
  pause.addEventListener('click', () => setPause(!paused), { signal: events.signal });
  map.addEventListener('change', draw, { signal: events.signal });
  terrain.addEventListener('change', reset, { signal: events.signal });
  root.querySelector('[data-reset]').addEventListener('click', reset, { signal: events.signal });
  reduced.addEventListener('change', () => { if (reduced.matches) setPause(true); }, { signal: events.signal });
  document.addEventListener('visibilitychange', () => { if (document.hidden) setPause(true); }, { signal: events.signal });
  savedContext.fillStyle = '#eee8d8';
  savedContext.fillRect(0, 0, savedView.width, savedView.height);
  reset();
  const stopOrder = orderLaboratory(root, events.signal, reduced);
  const stopGroup = groupLaboratory(root, events.signal, reduced);
  root.dataset.ready = 'true';

  return { destroy() { endWorker(); stopLens(); clearTimeout(timer); clearTimeout(firstTimer); stopOrder(); stopGroup(); events.abort(); root.replaceChildren(); delete root.dataset.ready; } };
}
