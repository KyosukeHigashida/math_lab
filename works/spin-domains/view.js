import {
  FIELD_SIZE as N, applyProposal, brushCells, decideProposal, energy, neighbors,
  nextProposal, random, seedField, updateBoth,
} from './model.js';

let mountNumber = 0;
const lensSize = 15;
const lensHalf = Math.floor(lensSize / 2);
const scale = 24;
const defaults = [1.5, 3.8];
const wrap = value => (value + N) % N;
const initialLens = { x: 80, y: 53 };
const cursorKeys = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
const palette = { 1: [18, 70, 67, 255], '-1': [245, 231, 206, 255] };

const field = index => `
  <figure class="spin-field" ${index === 1 ? 'data-reference hidden' : ''}>
    <figcaption class="spin-field-head">
      <label><span>${index === 0 ? '観察盤' : '比較盤'}の温度 <output>${defaults[index].toFixed(1)}</output></span>
        <input type="range" name="temp-${index}" min="0" max="5" step="0.1" value="${defaults[index]}" aria-label="${index === 0 ? '観察盤' : '比較盤'}の温度">
      </label>
    </figcaption>
    <div class="spin-surface" data-work-surface="スピン格子の枠">
      <canvas data-work-surface="スピン格子" width="${N}" height="${N}" tabindex="0" role="application"
        aria-label="${index === 0 ? '観察盤' : '比較盤'}のスピン格子" aria-description="矢印で位置を選択し、スペースで編集します。ピリオドで一手進めます。"></canvas>
      <span class="spin-reticle" aria-hidden="true" hidden></span>
    </div>
    <p class="spin-boundaries">逆向きに接する辺 <output aria-live="off"></output></p>
    <div class="spin-decision" hidden>
      <div class="spin-neighborhood" aria-hidden="true">${['up', 'left', 'site', 'right', 'down'].map(position => `<span data-neighbor="${position}"></span>`).join('')}</div>
      <div><strong data-verdict></strong><div data-local-summary></div></div>
    </div>
  </figure>`;

export async function mount(root, { math = window.SiteMath } = {}) {
  await math.ready;
  const events = new AbortController();
  const listen = { signal: events.signal };
  root.classList.add('spin-domains');
  const controlsId = `spin-${++mountNumber}`;
  root.innerHTML = `
    <section class="spin-locator" hidden aria-label="拡大位置">
      <canvas data-work-surface="スピン格子" width="${N}" height="${N}" tabindex="0" role="application" aria-label="拡大位置の見取り図" aria-description="クリックか矢印キーで、拡大する位置を移します。比較盤も同じ位置を表示します。"></canvas>
      <p>小さな見取り図で場所を選び、拡大盤で一マスずつ描けます。</p>
    </section>
    <div class="spin-run" role="group" aria-label="時間操作">
      <button type="button" data-act="play">再生</button>
      <button type="button" data-act="step">一掃進める</button>
    </div>
    <div class="spin-comparison" hidden>
      <span>一盤だけを見ている間も比較盤は進みます。温度だけをそろえても、模様の違いは残ります。</span>
      <button type="button" data-act="copy">観察盤の模様を比較盤に写す</button>
    </div>
    <div class="spin-fields">${field(0)}${field(1)}</div>
    <p class="spin-observation" role="status"></p>
    <div class="spin-secondary">    <div class="spin-primary" role="group" aria-label="筆の設定">
      <label>筆の色 <select data-brush-color><option value="auto">触れた点の逆</option><option value="1">濃緑</option><option value="-1">砂色</option></select></label><label>太さ <select data-brush-width><option value="2">細</option><option value="4" selected>中</option><option value="7">太</option></select></label><button type="button" data-plain>無地から描く</button>
    </div>
    <div class="spin-setting">
      <fieldset><legend>盤の表示</legend><label><input name="${controlsId}-mode" type="radio" value="one" checked>一盤を観察</label><label><input name="${controlsId}-mode" type="radio" value="pair">二盤を比較</label></fieldset>
      <fieldset><legend>見る範囲</legend><label><input name="${controlsId}-scale" type="radio" value="whole" checked>全体</label><label><input name="${controlsId}-scale" type="radio" value="lens">拡大</label></fieldset>
    </div>
</div>
    <div class="spin-transport" role="group" aria-label="時間発展の設定">
      <label>速さ <select name="speed"><option value="0.5">ゆっくり</option><option value="1" selected>標準</option><option value="2">速く</option></select></label>
      <button type="button" data-act="reset">初期状態へ</button>
    </div>
    <p class="spin-key">濃緑と砂色は逆向きのスピン。盤の端は反対側につながります。盤のキー操作は矢印で位置、スペースで編集、ピリオドで一手。</p>
    `;

  const figures = [...root.querySelectorAll('.spin-field')].map(element => {
    const canvas = element.querySelector('canvas');
    const ctx = canvas.getContext('2d', { alpha: false });
    return { element, canvas, ctx, image: ctx.createImageData(N, N), reticle: element.querySelector('.spin-reticle'),
      temperature: element.querySelector('input'), tempReadout: element.querySelector('label output'),
      boundaryReadout: element.querySelector('.spin-boundaries output'),
      decision: element.querySelector('.spin-decision'),
      neighborhood: [...element.querySelectorAll('[data-neighbor]')],
      verdict: element.querySelector('[data-verdict]'), localSummary: element.querySelector('[data-local-summary]') };
  });
  const locator = root.querySelector('.spin-locator');
  const map = locator.querySelector('canvas');
  const mapCtx = map.getContext('2d');
  const overview = mapCtx.createImageData(N, N);
  const observation = root.querySelector('.spin-observation');
  const comparison = root.querySelector('.spin-comparison');
  const play = root.querySelector('[data-act=play]');
  const step = root.querySelector('[data-act=step]');
  const speed = root.querySelector('[name=speed]');
  const brushColor = root.querySelector('[data-brush-color]');
  const brushWidth = root.querySelector('[data-brush-width]');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let boards, rng, proposals, temperatures, point, center, pending, inspection;
  let sweep = null, sweepTimer;
  function clearSweep() {
    clearTimeout(sweepTimer);
    sweep = null;
    delete root.dataset.sweepChanged;
  }
  let compare = false, zoomed = false, stroke = null, playing = false, frame = 0, lastStep = 0;

  function report(message) { if (observation.textContent !== message) observation.textContent = message; }
  function hint() {
    report(zoomed ? '橙の枠が反転候補。次の提案で、周りの四マスがどう関わるか見てみよう。'
      : compare ? '二つの盤で同じマスと乱数を使います。境目の動きを見比べましょう。'
        : '盤面をなぞって境目を描こう。描いた形がどうほどけるか、再生して見てみよう。');
  }
  function inLens(index) {
    const x = wrap(index % N - center.x + lensHalf);
    const y = wrap(Math.floor(index / N) - center.y + lensHalf);
    return x < lensSize && y < lensSize ? { x, y } : null;
  }
  function fromLens(x, y) { return { x: wrap(center.x - lensHalf + x), y: wrap(center.y - lensHalf + y) }; }
  function fillImage(image, board) {
    for (let i = 0; i < board.length; i++) image.data.set(palette[board[i]], i * 4);
  }
  function drawLens(ctx, board, result) {
    for (let y = 0; y < lensSize; y++) {
      for (let x = 0; x < lensSize; x++) {
        const p = fromLens(x, y);
        ctx.fillStyle = board[p.y * N + p.x] === 1 ? '#124643' : '#f5e7ce';
        ctx.fillRect(x * scale, y * scale, scale, scale);
        ctx.strokeStyle = '#867c6b'; ctx.lineWidth = .6;
        ctx.strokeRect(x * scale + .3, y * scale + .3, scale - .6, scale - .6);
      }
    }
    if (!inspection) return;
    for (const neighbor of neighbors(inspection.index, N)) {
      const p = inLens(neighbor);
      if (!p) continue;
      const x = p.x * scale, y = p.y * scale;
      ctx.save();
      ctx.strokeStyle = '#292820'; ctx.lineWidth = 2.6;
      ctx.strokeRect(x + 2.5, y + 2.5, scale - 5, scale - 5);
      ctx.strokeStyle = '#fff9ea'; ctx.lineWidth = 1.35;
      ctx.setLineDash([3, 2]); ctx.strokeRect(x + 2.5, y + 2.5, scale - 5, scale - 5);
      ctx.restore();
    }
    const p = inLens(inspection.index);
    if (!p) return;
    const x = p.x * scale, y = p.y * scale;
    ctx.strokeStyle = '#5a321b'; ctx.lineWidth = 5;
    ctx.strokeRect(x + 2.3, y + 2.3, scale - 4.6, scale - 4.6);
    ctx.strokeStyle = '#ffd58e'; ctx.lineWidth = 3;
    ctx.strokeRect(x + 1.75, y + 1.75, scale - 3.5, scale - 3.5);
    if (inspection.phase === 'result') {
      ctx.fillStyle = '#ffecb9'; ctx.beginPath(); ctx.arc(x + 12, y + 12, 7, 0, 2 * Math.PI); ctx.fill();
      ctx.fillStyle = '#3b3128'; ctx.font = 'bold 12px system-ui'; ctx.textAlign = 'center';
      ctx.fillText(result.accepted ? '✓' : '×', x + 12, y + 16);
    }
  }
  function drawMap() {
    fillImage(overview, boards[0]); mapCtx.putImageData(overview, 0, 0);
    mapCtx.strokeStyle = '#edb977'; mapCtx.lineWidth = 2;
    for (const dx of [-N, 0, N]) for (const dy of [-N, 0, N]) {
      mapCtx.strokeRect(center.x - lensHalf + dx, center.y - lensHalf + dy, lensSize, lensSize);
    }
  }
  function updateDecision(f, board, result) {
    f.decision.hidden = !zoomed;
    f.decision.dataset.empty = String(!inspection);
    if (!inspection || !zoomed) return;
    const [right, left, down, up] = neighbors(inspection.index, N);
    const cross = [up, left, inspection.index, right, down];
    f.neighborhood.forEach((site, i) => { site.dataset.spin = board[cross[i]] === 1 ? 'dark' : 'light'; });
    const outcome = inspection.phase === 'result' ? result.accepted ? 'accepted' : 'rejected' : 'candidate';
    f.decision.dataset.verdict = outcome;
    f.neighborhood[2].textContent = outcome === 'candidate' ? '•' : outcome === 'accepted' ? '✓' : '×';
    f.verdict.textContent = outcome === 'candidate' ? '反転候補' : outcome === 'accepted' ? '反転した' : 'そのまま';
    f.localSummary.textContent = `同向き ${2 + result.change / 4}/4 · 反転確率 ${(result.probability * 100).toFixed(1)}%`;
  }
  function draw() {
    const dims = zoomed ? lensSize * scale : N;
    for (const [i, f] of figures.entries()) {
      f.element.hidden = i === 1 && !compare;
      if (f.element.hidden) continue;
      if (f.canvas.width !== dims) { f.canvas.width = dims; f.canvas.height = dims; }
      if (zoomed) drawLens(f.ctx, boards[i], inspection?.results[i]);
      else { fillImage(f.image, boards[i]); f.ctx.putImageData(f.image, 0, 0); }
      if (!zoomed && sweep) {
        f.ctx.fillStyle = '#ffcf81';
        for (const index of sweep[i]) f.ctx.fillRect(index % N + .15, Math.floor(index / N) + .15, .7, .7);
      }
      const cursor = point && (zoomed ? inLens(point.y * N + point.x) : point);
      f.reticle.hidden = !cursor;
      if (cursor) {
        const count = zoomed ? lensSize : N;
        f.reticle.style.left = `${(cursor.x + .5) / count * 100}%`;
        f.reticle.style.top = `${(cursor.y + .5) / count * 100}%`;
      }
      const bonds = 2 * N * N;
      f.boundaryReadout.value = `${((energy(boards[i], N) + bonds) * 100 / (2 * bonds)).toFixed(1)}%`;
      updateDecision(f, boards[i], inspection?.results[i]);
    }
    comparison.hidden = !compare;
    locator.hidden = !zoomed;
    if (zoomed) drawMap();
    root.dataset.result = String(proposals);
    root.dataset.mode = compare ? 'pair' : 'one';
    root.dataset.scale = zoomed ? 'lens' : 'whole';
    root.dataset.phase = inspection?.phase ?? '';
    root.dataset.candidate = inspection?.index ?? '';
    step.textContent = !zoomed ? '一掃進める' : inspection?.phase === 'proposal' ? '結果を見る' : '次の局所提案';
  }
  function consume(proposal) { applyProposal(boards, temperatures, proposal, N); proposals++; }
  function advance(count) {
    if (pending) { consume(pending); pending = null; count--; }
    updateBoth(boards, temperatures, rng, count, N);
    proposals += count;
    inspection = null;
  }
  function inspect(announce = true) {
    if (pending && inspection?.phase === 'proposal') {
      consume(pending);
      pending = null;
      inspection.phase = 'result';
    } else {
      if (pending && !inLens(pending.index)) { consume(pending); pending = null; }
      for (let k = 0; !pending && k < 4096; k++) {
        const proposal = nextProposal(rng, N);
        if (inLens(proposal.index)) pending = proposal;
        else consume(proposal);
      }
      if (!pending) { inspection = null; report('範囲外の提案を進めました。次の局所提案を待ちます。'); return; }
      inspection = { ...pending, phase: 'proposal', results: boards.map((board, i) => decideProposal(board, temperatures[i], pending, N)) };
    }
    if (!announce) return;
    if (inspection.phase === 'proposal') {
      report(compare ? '同じマスを選びました。各盤の「同じ向きの隣」と反転確率を見比べよう。' : '同じ向きの隣を数えて、反転するか予想してみよう。');
    } else if (compare) {
      const accepted = inspection.results.map(result => result.accepted);
      report(accepted[0] === accepted[1]
        ? (accepted[0] ? '同じ乱数で、両盤とも反転しました。' : '同じ乱数で、両盤ともそのままです。')
        : `同じ乱数でも、${accepted[0] ? '観察盤' : '比較盤'}だけが反転しました。`);
    } else {
      report(inspection.results[0].accepted ? '橙の枠の一マスが反転しました。' : '今回は反転せず、橙の枠の一マスはそのままです。');
    }
  }
  function tick(now) {
    if (!playing) return;
    const rate = Number(speed.value);
    if (!lastStep || now - lastStep >= (zoomed ? 680 / rate : 62)) {
      if (zoomed) inspect(false); else advance(Math.round(N * N * .14 * rate));
      lastStep = now;
      draw();
    }
    frame = requestAnimationFrame(tick);
  }
  function playback(next) {
    clearSweep();
    playing = next && !document.hidden;
    root.dataset.playing = String(playing);
    play.textContent = playing ? '一時停止' : '再生';
    observation.setAttribute('aria-live', playing ? 'off' : 'polite');
    cancelAnimationFrame(frame);
    if (playing) { lastStep = performance.now(); frame = requestAnimationFrame(tick); }
  }
  function prepare(seed) {
    playback(false);
    stroke = point = pending = inspection = null;
    boards = [[...seed], [...seed]];
    rng = random(); proposals = 0;
  }
  function reset() {
    prepare(seedField());
    temperatures = [...defaults];
    brushColor.value = 'auto'; brushWidth.value = '4';
    center = { ...initialLens };
    speed.value = '1';
    for (const [i, f] of figures.entries()) {
      f.temperature.value = temperatures[i]; f.tempReadout.value = temperatures[i].toFixed(1);
    }
    hint(); draw();
  }
  function coordinates(event, canvas, size) {
    const bounds = canvas.getBoundingClientRect();
    const clamp = value => Math.max(0, Math.min(size - 1, Math.floor(value * size)));
    return { x: clamp((event.clientX - bounds.left) / bounds.width), y: clamp((event.clientY - bounds.top) / bounds.height) };
  }
  function chosenSpin(previous) { return brushColor.value === 'auto' ? -previous : Number(brushColor.value); }
  function edit(from, to, spin) {
    const size = zoomed ? lensSize : N;
    for (const i of brushCells(from, to, zoomed ? 0 : Number(brushWidth.value), size)) {
      const cell = zoomed ? fromLens(i % size, Math.floor(i / size)) : { x: i % size, y: Math.floor(i / size) };
      const index = cell.y * N + cell.x;
      boards[0][index] = spin;
      boards[1][index] = spin;
    }
    point = zoomed ? fromLens(to.x, to.y) : to;
    inspection = null;

    draw();
  }
  function stepOnce() {
    playback(false);
    if (zoomed) inspect();
    else {
      const previous = boards.map(board => board.slice());
      advance(N * N);
      sweep = boards.map((board, i) => board.flatMap((spin, index) => spin === previous[i][index] ? [] : [index]));
      root.dataset.sweepChanged = sweep.map(cells => cells.length).join(',');
      const counts = sweep.map(cells => `${(cells.length / (N * N) * 100).toFixed(1)}%`);
      report(`直前の一掃で向きが変わったマス ${counts[0]}${compare ? `／比較盤 ${counts[1]}` : ''}。金色の点で示します。`);
      sweepTimer = setTimeout(() => { clearSweep(); draw(); }, 1350);
    }
    draw();
  }
  for (const [i, f] of figures.entries()) {
    f.canvas.addEventListener('pointerdown', event => {
      if (stroke || event.button !== 0) return;
      f.canvas.focus({ preventScroll: true });
      const start = coordinates(event, f.canvas, zoomed ? lensSize : N);
      const boardCell = zoomed ? fromLens(start.x, start.y) : start;
      const spin = chosenSpin(boards[i][boardCell.y * N + boardCell.x]);
      stroke = { id: event.pointerId, start, spin, resume: playing };
      playback(false); f.canvas.setPointerCapture(event.pointerId);
      edit(start, start, spin);
    }, listen);
    f.canvas.addEventListener('pointermove', event => {
      if (stroke?.id !== event.pointerId) return;
      const next = coordinates(event, f.canvas, zoomed ? lensSize : N);
      if (next.x === stroke.start.x && next.y === stroke.start.y) return;
      edit(stroke.start, next, stroke.spin); stroke.start = next;
    }, listen);
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) f.canvas.addEventListener(type, event => {
      if (stroke?.id !== event.pointerId) return;
      const resume = stroke.resume; stroke = null;
      if (resume) playback(true);
      else if (event.type === 'pointerup') report('筆跡を格子に描きました。');
    }, listen);
    f.canvas.addEventListener('keydown', event => {
      if (!Object.hasOwn(cursorKeys, event.key) && ![' ', 'Enter', '.'].includes(event.key)) return;
      event.preventDefault();
      if (event.key === '.') { stepOnce(); return; }
      playback(false);
      point = zoomed ? (point && inLens(point.y * N + point.x) ? point : { ...center }) : point ?? { ...center };
      if (event.key === ' ' || event.key === 'Enter') {
        const current = zoomed ? inLens(point.y * N + point.x) : point;
        edit(current, current, chosenSpin(boards[i][point.y * N + point.x]));
        return;
      }
      const [dx, dy] = cursorKeys[event.key];
      const next = { x: wrap(point.x + dx), y: wrap(point.y + dy) };
      if (!zoomed || inLens(next.y * N + next.x)) point = next;
      draw();
    }, listen);
    f.temperature.addEventListener('input', () => {
      temperatures[i] = Number(f.temperature.value);
      f.tempReadout.value = temperatures[i].toFixed(1);
      inspection = null; hint(); draw();
    }, listen);
  }
  function relocate(next) { center = next; point = inspection = null; hint(); draw(); }
  map.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    relocate(coordinates(event, map, N));
  }, listen);
  map.addEventListener('keydown', event => {
    if (!Object.hasOwn(cursorKeys, event.key)) return;
    event.preventDefault();
    const [x, y] = cursorKeys[event.key];
    relocate({ x: wrap(center.x + x), y: wrap(center.y + y) });
  }, listen);
  root.querySelectorAll('.spin-setting input').forEach(control => control.addEventListener('change', () => {
    playback(false);
    stroke = null;
    if (control.name.endsWith('-mode')) compare = control.value === 'pair';
    else {
      inspection = null;
      zoomed = control.value === 'lens';
      if (zoomed && point) center = { ...point };
    }
    if (!inspection) hint();
    else report(compare ? '両盤に同じ提案を表示しています。' : '同じ候補を観察盤で追っています。');
    draw();
  }, listen));

  comparison.querySelector('[data-act=copy]').addEventListener('click', () => {
    playback(false);
    stroke = null;
    boards[1] = boards[0].slice();
    // Keep the shared random stream, including any proposed but unapplied move.
    const showProposal = inspection?.phase === 'proposal';
    inspection = null;
    if (showProposal) inspect(false);
    report(temperatures[0] === temperatures[1]
      ? '模様をそろえました。温度も乱数も同じなので、このまま進めると二つの盤は一致し続けます。'
      : '模様をそろえました。温度はそのままです。次の一手から違いを見比べましょう。');
    draw();
  }, listen);
  play.addEventListener('click', () => playback(!playing), listen);
  root.querySelector('[data-plain]').addEventListener('click', () => {
    prepare(Array(N * N).fill(-1));
    brushColor.value = '1';
    report('砂色の無地にしました。濃緑で文字や模様を描き、再生して輪郭の変化を見てみよう。');
    draw();
  }, listen);
  step.addEventListener('click', stepOnce, listen);
  root.querySelector('[data-act=reset]').addEventListener('click', reset, listen);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (stroke) stroke.resume = false; playback(false); }
  }, listen);
  motion.addEventListener('change', () => {
    if (motion.matches) { if (stroke) stroke.resume = false; playback(false); }
  }, listen);
  reset();
  await math.render(root);
  if (!motion.matches) playback(true);
  root.dataset.ready = 'true';
  return { destroy() { playback(false); events.abort(); root.replaceChildren(); delete root.dataset.ready; } };
}
