import { initial, centroid, step, spread, modePair, modeNorm, contraction } from './model.js';

const modes = [{ k: 1, name: 'ゆるやかな波' }, { k: 2, name: '細かな波' }];
const palette = ['#a34d28', '#1f6d80', '#856619', '#815c87', '#2d7757'];
const inset = 78, gridSpan = 364;
const xy = point => point.map(value => inset + gridSpan * value);
const polygon = (points) => points.map(point => xy(point).join(',')).join(' ');
const setPoint = (element, point) => {
  const [x, y] = xy(point);
  element.setAttribute('cx', x);
  element.setAttribute('cy', y);
};

export async function mount(root, { math = window.SiteMath } = {}) {
  await math.ready;
  const events = new AbortController();
  const signal = events.signal;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let seed = initial(), current = seed, history = [seed], fraction = 0;
  let fullSequence = null;
  let focusMode = 0, focusVertex = null, comparing = false, historyLength = -1;
  let ratio = .5, period = 700, playing = false, frame = null, previousTime = null, drag = null;
  root.classList.add('midpoint-loom');
  root.innerHTML = `<div class="loom-controls loom-controls-primary">
    <button type="button" data-play aria-pressed="false">動きを見る</button>
    <button type="button" data-reset>初期形に戻す</button>
    <button type="button" data-compare aria-expanded="false">二つの波を比べる</button>
  </div>
  <div class="loom-time" aria-label="世代を振り返る">
    <label>世代 <input type="range" name="generation" aria-label="世代" min="0" max="100" step="1" value="0"></label>
    <output data-generation>0</output><button type="button" data-step>一世代進む</button>
  </div>
  <div class="loom-comparison"><svg data-main viewBox="0 0 520 520" aria-label="五角形と各頂点の軌跡">
    <rect width="520" height="520" rx="20" class="loom-paper"/>
    <g data-grid></g>
    <polygon data-seed-outline class="loom-seed"/>
    <g data-history></g>
    <polygon data-current class="loom-current"/>
    <polygon data-overlay class="loom-overlay" hidden/>
    <g data-traces>${palette.map(color => `<polyline style="--vertex:${color}"/>`).join('')}</g>
    <g data-first-transfer hidden pointer-events="none"><line/><circle r="9"/><circle r="9"/></g>
    <g data-direction hidden><line/><circle r="6"/></g>
    <g data-origin>${palette.map((color, index) => `<circle data-vertex="${index}" r="12" tabindex="0" role="button" aria-label="初期頂点${index + 1}。矢印キーで移動" style="--vertex:${color}"/>`).join('')}</g>
    <g data-moving>${palette.map(color => `<circle r="5" style="--vertex:${color}"/>`).join('')}</g>
    <path data-center d="M-11 0H11M0-11V11" class="loom-center"/>
  </svg>
  <aside class="loom-spectra" aria-label="二つの波を比べる" hidden>
    ${modes.map(({ k, name }) => `<button type="button" data-mode="${k}" aria-pressed="false" aria-label="${name}を大きな図に重ねる">
      <span>${name}</span>
      <svg viewBox="0 0 520 520" aria-hidden="true"><path data-mini-center d="M-16 0H16M0-16V16"/><polygon data-mini-seed/><polygon data-mini-current/></svg>
      <span class="loom-meter" aria-hidden="true"><i></i></span>
      <small data-amplitude></small><small data-contract></small>
    </button>`).join('')}
  </aside></div>
  <p class="loom-comparison-hint" hidden>小さな図を押すと、その波が大きな図に重なります。</p>
  <p class="loom-state" role="status"></p>
  <div class="loom-controls">
    <label>隣へ寄せる割合 <input name="alpha" aria-label="隣へ寄せる割合" type="range" min="0" max="1" step=".05" value=".5"></label>
    <label>速さ <select name="speed"><option value="1200">ゆっくり</option><option value="700" selected>標準</option><option value="350">速く</option></select></label>
  </div>
  <details><summary>世代を重ねても十字が動かない理由</summary>
    <p>各頂点を同時に、次の頂点へ同じ割合だけ寄せます。頂点に触れると、点線で隣を示し、その上の丸が次の位置を示します。太い輪郭は動いている頂点、細い輪郭は反復が確定した位置です。世代の帯なら、各世代の輪郭へ行き戻りできます。十字は頂点の平均で、面積の重心とは区別します。</p>
    <div data-tex="v_i^{\\prime}=(1-a)v_i+a v_{i+1}" data-display="true"></div>
    <p>更新式をすべての頂点について加えると、世代前後の和は同じです。割合がゼロなら静止し、一なら頂点の巡回置換になります。その間ではどの頂点も同じ平均へ近づきます。</p>
      <p>輪郭は、頂点平均と二つの波を足したものです。番号を一つ進めるたびに、ゆるやかな波は一周の五分の一、細かな波は五分の二だけ位相が進みます。それぞれ正負の周波数を組にすると、実数の座標で描けます。</p>
    <div data-tex="\\lambda_k=1-a+a e^{2\\pi i k/5}" data-display="true"></div>
    <p>各波の振幅は世代ごとに固有値の絶対値倍になります。薄い輪郭はその波の初期形、太い輪郭は現在形です。二つの小図には同じ座標尺度を用います。帯の長さは、各波自身の開始時の振幅に対する残りを示します。波の初期振幅が零の場合、残りの割合は定義されません。</p>
  </details>`;
  const svg = root.querySelector('svg');
  root.querySelector('[data-grid]').innerHTML = Array.from({ length: 9 }, (_, i) => {
    const p = inset + gridSpan * i / 8, end = inset + gridSpan;
    return `<path d="M${p} ${inset}V${end} M${inset} ${p}H${end}"/>`;
  }).join('');
  const time = root.querySelector('[name=generation]');
  const timeOutput = root.querySelector('[data-generation]');
  const advanceOne = root.querySelector('[data-step]');
  const historyGroup = root.querySelector('[data-history]');
  const origins = [...root.querySelectorAll('[data-vertex]')];
  const traces = [...root.querySelector('[data-traces]').children];
  const moving = [...root.querySelector('[data-moving]').children];
  const status = root.querySelector('[role=status]');
  const play = root.querySelector('[data-play]');
  const compare = root.querySelector('[data-compare]');
  const spectra = root.querySelector('.loom-spectra');
  const comparisonHint = root.querySelector('.loom-comparison-hint');
  const firstTransfer = root.querySelector('[data-first-transfer]');
  let firstVertex = 0, revealTimer = null;
  function clearFirstTrace() {
    clearTimeout(revealTimer);
    revealTimer = null;
  }
  const direction = root.querySelector('[data-direction]');
  const directionLine = direction.querySelector('line');
  const goal = direction.querySelector('circle');
  const overlay = root.querySelector('[data-overlay]');
  const miniatures = [...root.querySelectorAll('[data-mode]')];
  const place = (offsets, center) => offsets.map(point => point.map((value, axis) => value + center[axis]));
  let initialModes = modes.map(({k}) => modePair(seed, k));

  function draw() {
    const target = step(current, ratio);
    const display = current.map((point, i) =>
      point.map((value, axis) => value + fraction * (target[i][axis] - value)));
    root.querySelector('[data-current]').setAttribute('points', polygon(display));
    if (historyLength !== history.length) {
      root.querySelector('[data-seed-outline]').setAttribute('points', polygon(seed));
      historyGroup.innerHTML = history.slice(-17).filter(points => points !== seed).map((points, index, list) =>
        `<polygon points="${polygon(points)}" opacity="${.16 + .55 * (index + 1) / list.length}" style="--generation:${(index + 1) / list.length}"/>`).join('');
      historyLength = history.length;
    }
    const center = centroid(seed);
    const transform = `translate(${xy(center).join(' ')})`;
    root.querySelector('[data-center]').setAttribute('transform', transform);
    if (comparing) miniatures.forEach((panel, i) => {
      const k = modes[i].k;
      const projected = polygon(place(modePair(display, k), center));
      const initialNorm = modeNorm(initialModes[i]);
      // Text and bars refer to committed generations, not the tween between them.
      const relative = initialNorm > 1e-10 ? modeNorm(modePair(current, k)) / initialNorm : null;
      panel.querySelector('[data-mini-center]').setAttribute('transform', transform);
      panel.querySelector('[data-mini-seed]').setAttribute('points', polygon(place(initialModes[i], center)));
      panel.querySelector('[data-mini-current]').setAttribute('points', projected);
      panel.querySelector('.loom-meter i').style.width = `${Math.min(100, (relative ?? 0) * 100)}%`;
      panel.querySelector('[data-amplitude]').textContent = relative === null ? '初期振幅なし' : `残り ${(relative * 100).toFixed(1)}%`;
      panel.querySelector('[data-contract]').textContent = `1世代で ${contraction(ratio, k).toFixed(3)} 倍`;
      panel.setAttribute('aria-pressed', String(focusMode === k));
      if (k === focusMode) overlay.setAttribute('points', projected);
    });
    overlay.toggleAttribute('hidden', !comparing || !focusMode);
    overlay.dataset.mode = String(focusMode);
    root.dataset.focusMode = String(focusMode);
    direction.toggleAttribute('hidden', focusVertex === null);
    if (focusVertex !== null) {
      const [x1, y1] = xy(current[focusVertex]);
      const [x2, y2] = xy(current[(focusVertex + 1) % current.length]);
      for (const [key, value] of Object.entries({ x1, y1, x2, y2 })) directionLine.setAttribute(key, value);
      setPoint(goal, target[focusVertex]);
    }
    const opening = !reducedMotion.matches && (revealTimer !== null
      || (history.length === 1 && playing && fraction < .55));
    const firstVisible = (history.length === 1 && (playing || fraction > 0)) || history.length === 2;
    firstTransfer.toggleAttribute('hidden', !firstVisible);
    if (firstVisible) {
      const firstTarget = history[1] ?? target;
      const [line, start, end] = firstTransfer.children;
      setPoint(start, seed[firstVertex]);
      setPoint(end, firstTarget[firstVertex]);
      const [x1,y1] = xy(seed[firstVertex]), [x2,y2] = xy(firstTarget[firstVertex]);
      for (const [key,value] of Object.entries({x1,y1,x2,y2})) line.setAttribute(key,value);
    }
    origins.forEach((handle, i) => {
      setPoint(handle, seed[i]);
      handle.dataset.active = String(i === focusVertex);
      setPoint(moving[i], display[i]);
      traces[i].toggleAttribute('hidden', opening && i !== firstVertex);
      traces[i].setAttribute('points', polygon([...history.slice(-17).map(points => points[i]), display[i]]));
    });
  }

  function announce(message) {
    root.dataset.result = String(history.length - 1);
    root.dataset.playing = String(playing);
    time.value = String(history.length - 1);
    timeOutput.textContent = `${history.length - 1} / ${time.max}`;
    advanceOne.disabled = history.length - 1 >= Number(time.max);
    const next = `${history.length - 1} 世代 · ${message}`;
    if (status.textContent !== next) status.textContent = next;
    play.textContent = playing ? '一時停止' : '動きを見る';
    play.setAttribute('aria-pressed', String(playing));
  }

  function stop(message = '十字は頂点の平均位置') {
    playing = false;
    cancelAnimationFrame(frame);
    frame = null;
    previousTime = null;
    announce(message);
  }

  function buildSequence() {
    const sequence = [seed];
    while (sequence.length < 101) {
      const next = step(sequence.at(-1), ratio);
      sequence.push(next);
      if (ratio === 0 || spread(next) < .000004) break;
    }
    fullSequence = sequence;
    time.max = String(sequence.length - 1);
  }

  function seek(index, message) {
    clearFirstTrace();
    if (history.length === 1) firstVertex = focusVertex ?? 0;
    stop();
    history = fullSequence.slice(0, index + 1);
    current = history.at(-1);
    fraction = 0;
    historyLength = -1;
    draw();
    announce(message);
  }

  function restart(message) {
    clearFirstTrace();
    stop();
    current = seed;
    initialModes = modes.map(({k}) => modePair(seed, k));
    buildSequence();
    history = [seed];
    historyLength = -1;
    fraction = 0;
    draw();
    announce(message);
  }

  function advance(time) {
    if (!playing) return;
    if (previousTime === null) previousTime = time;
    fraction = Math.min(1, fraction + (time - previousTime) / period);
    previousTime = time;
    if (fraction === 1) {
      current = step(current, ratio);
      history.push(current);
      fraction = 0;
      announce('十字は頂点の平均位置');
      if (spread(current) < .000004 || history.length >= 101 || ratio === 0) {
        draw();
        stop(ratio === 0 ? '割合がゼロなので頂点は静止します' : spread(current) < .000004 ? '平均位置に集まりました' : 'ここまでの軌跡を残しました');
        return;
      }
    }
    if (!reducedMotion.matches || fraction === 0) draw();
    frame = requestAnimationFrame(advance);
  }

  function togglePlayback() {
    if (playing) {
      stop('途中で停止。再生するとここから続きます');
      return;
    }
    if (history.length >= fullSequence.length) restart('初期形から再開します');
    if (history.length === 1 && !fraction) firstVertex = focusVertex ?? 0;
    playing = true;
    draw();
    announce('各頂点が次の頂点へ寄ります');
    frame = requestAnimationFrame(advance);
  }

  function editVertex(index, x, y) {
    seed = seed.map((point, i) => i === index
      ? [x, y].map(value => Math.max(.025, Math.min(.975, value)))
      : point);
    restart('初期形を編集。新しい頂点平均を十字で表示');
  }

  svg.addEventListener('pointerdown', event => {
    const handle = event.target.closest('[data-vertex]');
    if (!handle || event.button !== 0 || drag) return;
    svg.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, vertex: Number(handle.dataset.vertex) };
    focusVertex = drag.vertex;
    draw();
    stop('初期頂点を動かしています');
  }, { signal });
  svg.addEventListener('pointermove', event => {
    if (event.pointerId !== drag?.id) return;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(svg.getScreenCTM().inverse());
    editVertex(drag.vertex, (point.x - inset) / gridSpan, (point.y - inset) / gridSpan);
  }, { signal });
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    svg.addEventListener(event, e => { if (e.pointerId === drag?.id) drag = null; }, { signal });
  }
  svg.addEventListener('pointerover', event => {
    const handle = event.target.closest('[data-vertex]');
    if (handle && !drag) { focusVertex = Number(handle.dataset.vertex); draw(); }
  }, { signal });
  svg.addEventListener('pointerleave', () => { if (!drag) { focusVertex = null; draw(); } }, { signal });
  svg.addEventListener('focusin', event => {
    const handle = event.target.closest('[data-vertex]');
    if (handle) { focusVertex = Number(handle.dataset.vertex); draw(); }
  }, { signal });
  svg.addEventListener('focusout', () => { focusVertex = null; draw(); }, { signal });
  svg.addEventListener('keydown', event => {
    const directions = { ArrowLeft:[-1,0], ArrowRight:[1,0], ArrowUp:[0,-1], ArrowDown:[0,1] };
    const handle = event.target.closest('[data-vertex]');
    const change = directions[event.key];
    if (!handle || !change) return;
    event.preventDefault();
    const index = Number(handle.dataset.vertex);
    editVertex(index, ...seed[index].map((value, axis) => value + change[axis] * (event.shiftKey ? .08 : .02)));
  }, { signal });
  play.addEventListener('click', togglePlayback, { signal });
  time.addEventListener('input', event => seek(Number(event.target.value), '選んだ世代で止めています'), { signal });
  advanceOne.addEventListener('click', () => {
    const next = history.length;
    if (next >= fullSequence.length) return;
    seek(next, '一世代進みました');
    if (next === 1 && !reducedMotion.matches) {
      revealTimer = setTimeout(() => { clearFirstTrace(); draw(); }, 320);
      draw();
    }
  }, { signal });
  compare.addEventListener('click', () => {
    comparing = !comparing;
    compare.setAttribute('aria-expanded', String(comparing));
    spectra.hidden = comparisonHint.hidden = !comparing;
    root.dataset.comparing = String(comparing);
    draw();
  }, { signal });
  miniatures.forEach(panel => panel.addEventListener('click', () => {
    const next = Number(panel.dataset.mode);
    focusMode = focusMode === next ? 0 : next;
    draw();
  }, { signal }));
  root.querySelector('[data-reset]').addEventListener('click', () => {
    seed = initial();
    focusMode = 0;
    focusVertex = null;
    ratio = .5;
    period = 700;
    root.querySelector('[name=alpha]').value = '.5';
    root.querySelector('[name=speed]').value = '700';
    restart('十字は頂点の平均位置');
  }, { signal });
  root.querySelector('[name=alpha]').addEventListener('input', event => {
    ratio = Number(event.target.value);
    restart(ratio === 1 ? '割合が一なら頂点の位置が巡回します' : '十字は頂点の平均位置');
  }, { signal });
  root.querySelector('[name=speed]').addEventListener('change', event => { period = Number(event.target.value); }, { signal });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); }, { signal });
  reducedMotion.addEventListener('change', () => { if (reducedMotion.matches) { stop(); fraction = 0; draw(); } }, { signal });
  buildSequence();
  draw();
  announce('十字は頂点の平均位置');
  await math.render(root);
  root.dataset.ready = 'true';
  return { destroy() {
    clearFirstTrace();
    stop();
    events.abort();
    root.replaceChildren();
    delete root.dataset.ready;
  } };
}
