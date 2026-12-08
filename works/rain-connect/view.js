import { flood, threshold, thresholds } from './model.js';

const size = 96;
const pixels = 768;
const cell = pixels / size;
const initialSeed = 71;
let mountCount = 0;
const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));
const ink = {
  closed: [27, 42, 58],
  open: [108, 131, 150],
  wet: [69, 174, 180],
  front: [169, 239, 227],
};
const percentile = value => `${(value * 100).toFixed(2)}%`;

export async function mount(root, { math = window.SiteMath } = {}) {
  await math.ready;
  const events = new AbortController();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  root.classList.add('rain-connect');
  root.innerHTML = `
    <figure class="rain-map">
      <figcaption><span>上端から水が入る</span><span>同じ地形で水位を変える</span></figcaption>
      <canvas width="${pixels}" height="${pixels}" tabindex="0"
        aria-label="浸透格子。矢印で場所を選択、Enterでその高さまで開く。プラス・マイナスで水準を調整。"
        aria-describedby="rain-keys"></canvas>
      <div class="rain-outlet">下端</div>
    </figure>
    <p class="rain-status" role="status"></p>
    <div class="rain-controls">
      <button type="button" data-act="pause" disabled>探索を停止</button>
      <label>探索速度 <select name="speed" aria-label="探索速度"><option value="1">標準</option><option value="0.5">ゆっくり</option><option value="2">速い</option></select></label>
      <button type="button" data-act="next">別の地形</button>
      <button type="button" data-act="reset">初めに戻す</button>
    </div>
    <p class="rain-keys" id="rain-keys">金色の印があるマスを押すと、そのマスが開きます。ほかのマスも試せます。上下にドラッグして水準を調整。キーボードは矢印とEnter、または ＋／−。</p>
    <details><summary>水がどこまで届くか</summary>
      <p>地形の各マスは固定した乱数を高さとして持ち、水準より低いマスが開きます。
      紺は閉じたマス、灰青は開いているマス、水色は上端とつながったマスです。金色の線は、下端へ届く最短経路の一つです。</p>
      <p>金色の印は、この地形で初めて貫通を起こすマスです。上下左右の隣だけを調べ、開き方が確定してから探索を一層ずつ表示します。探索の拍は実際の水が流れる時間を表しません。示す水準はこの有限な格子のもので、無限格子の臨界確率とは異なります。</p>
      <div data-tex="\\text{開通条件：}\\quad U_{ij}<p" data-display="true"></div>
    </details>`;
  const canvas = root.querySelector('canvas');
  const keys = root.querySelector('.rain-keys');
  keys.id = `rain-keys-${++mountCount}`;
  canvas.setAttribute('aria-describedby', keys.id);
  const context = canvas.getContext('2d');
  const raster = document.createElement('canvas');
  raster.width = raster.height = size;
  const rasterContext = raster.getContext('2d');
  const image = rasterContext.createImageData(size, size);
  const status = root.querySelector('.rain-status');
  const pause = root.querySelector('[data-act=pause]');
  let seed, values, gate, level, selected, result;
  let frame = 0;
  let elapsed = 0;
  let previousTime;
  let transition;
  let paused = false;
  let speed = 1;
  let drag;

  function setTerrain(newSeed) {
    drag = undefined;
    seed = newSeed;
    values = thresholds(size, seed);
    level = threshold(values, size);
    gate = values.indexOf(level);
    selected = gate;
    change(level, false);
  }

  function render(openLevel, distance, pathLength) {
    for (let index = 0; index < values.length; index++) {
      let color = values[index] < openLevel ? ink.open : ink.closed;
      if (distance >= 0 && result.distance[index] >= 0 && result.distance[index] <= distance) {
        color = distance - result.distance[index] < 3 && transition ? ink.front : ink.wet;
      }
      const offset = index * 4;
      image.data[offset] = color[0];
      image.data[offset + 1] = color[1];
      image.data[offset + 2] = color[2];
      image.data[offset + 3] = 255;
    }
    rasterContext.putImageData(image, 0, 0);
    context.imageSmoothingEnabled = false;
    context.drawImage(raster, 0, 0, pixels, pixels);
    if (pathLength > 1) {
      context.beginPath();
      for (let step = 0; step < pathLength; step++) {
        const index = result.path[result.path.length - 1 - step];
        const x = (index % size + 0.5) * cell;
        const y = (Math.floor(index / size) + 0.5) * cell;
        if (step === 0) context.moveTo(x, y);
        else context.lineTo(x, y);
      }
      context.strokeStyle = '#fddd98';
      context.lineWidth = 3;
      context.stroke();
    }
    const outline = (index, color, pad) => {
      context.strokeStyle = color;
      context.lineWidth = 3;
      context.strokeRect(index % size * cell - pad, Math.floor(index / size) * cell - pad, cell + 2 * pad, cell + 2 * pad);
    };
    if (!result.spans) {
      const x = (gate % size + 0.5) * cell;
      const y = (Math.floor(gate / size) + 0.5) * cell;
      const scale = pixels / Math.max(canvas.clientWidth, 1);
      const radius = Math.max(18, 15 * scale);
      // The halo is an annotation. Only the exact cell under the pointer is selected.
      context.beginPath();
      context.arc(x, y, radius, 0, 2 * Math.PI);
      context.strokeStyle = 'rgba(253, 221, 152, .8)';
      context.lineWidth = Math.max(2, 1.3 * scale);
      context.stroke();
      outline(gate, '#fddd98', 0);
    }
    if (selected !== gate || result.spans) outline(selected, '#fff', 3);
  }

  function finish() {
    cancelAnimationFrame(frame);
    transition = undefined;
    paused = false;
    pause.disabled = true;
    pause.textContent = '探索を停止';
    root.dataset.phase = 'settled';
    root.dataset.result = String(result.spans);
    render(level, Infinity, result.path.length);
    status.textContent = `水準 ${percentile(level)} · ${result.spans ? '下端までつながった' : 'まだ下端に届かない'}`;
  }

  function tick(time) {
    if (!transition || paused) return;
    if (previousTime !== undefined) elapsed += Math.min(time - previousTime, 80) * speed;
    previousTime = time;
    const { from } = transition;
    if (elapsed < 320) {
      root.dataset.phase = 'opening';
      render(from + (level - from) * elapsed / 320, -1, 0);
    } else if (elapsed < 1520) {
      root.dataset.phase = 'searching';
      const depth = Math.floor(result.maxDistance * (elapsed - 320) / 1200);
      render(level, depth, 0);
    } else if (result.spans && elapsed < 2120) {
      root.dataset.phase = 'tracing';
      render(level, Infinity, Math.ceil(result.path.length * (elapsed - 1520) / 600));
    } else {
      finish();
      return;
    }
    frame = requestAnimationFrame(tick);
  }

  function change(next, animate = true) {
    cancelAnimationFrame(frame);
    const from = level;
    level = clamp(next);
    result = flood(values, level, size);
    root.dataset.level = String(level);
    if (!animate || reduced.matches) {
      finish();
      return;
    }
    elapsed = 0;
    previousTime = undefined;
    paused = false;
    transition = { from };
    root.dataset.phase = 'opening';
    root.dataset.result = 'pending';
    pause.disabled = false;
    pause.textContent = '探索を停止';
    status.textContent = `水準 ${percentile(level)} · ${selected === gate && level > values[gate] ? '要のマスが開く。' : ''}上端からつながりを調べる`;
    render(from, -1, 0);
    frame = requestAnimationFrame(tick);
  }

  function togglePause() {
    if (!transition) return;
    paused = !paused;
    if (paused) {
      cancelAnimationFrame(frame);
      pause.textContent = '探索を再開';
    } else {
      previousTime = undefined;
      pause.textContent = '探索を停止';
      frame = requestAnimationFrame(tick);
    }
  }

  function pick(event) {
    const rect = canvas.getBoundingClientRect();
    const x = clamp(Math.floor((event.clientX - rect.left) / rect.width * size), 0, size - 1);
    const y = clamp(Math.floor((event.clientY - rect.top - canvas.clientTop) / canvas.clientHeight * size), 0, size - 1);
    return y * size + x;
  }

  const on = (target, type, handler) => target.addEventListener(type, handler, { signal: events.signal });
  on(canvas, 'pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    canvas.setPointerCapture(event.pointerId);
    selected = pick(event);
    drag = { y: event.clientY, level, moved: false };
    canvas.focus({ preventScroll: true });
  });
  on(canvas, 'pointermove', event => {
    if (!drag || !event.isPrimary) return;
    const dy = drag.y - event.clientY;
    if (Math.abs(dy) > 4) drag.moved = true;
    if (drag.moved) {
      cancelAnimationFrame(frame);
      const preview = clamp(drag.level + dy / canvas.clientHeight);
      render(preview, -1, 0);
      status.textContent = `水準 ${percentile(preview)} · 指を離して探索`;
    }
  });
  on(canvas, 'pointerup', event => {
    if (!drag || !event.isPrimary) return;
    const next = drag.moved ? drag.level + (drag.y - event.clientY) / canvas.clientHeight : values[selected] + Number.EPSILON;
    drag = undefined;
    change(next);
  });
  on(canvas, 'pointercancel', () => { drag = undefined; finish(); });
  on(canvas, 'keydown', event => {
    const x = selected % size;
    const y = Math.floor(selected / size);
    const neighbors = { ArrowLeft: x > 0 ? -1 : 0, ArrowRight: x < size - 1 ? 1 : 0,
      ArrowUp: y > 0 ? -size : 0, ArrowDown: y < size - 1 ? size : 0 };
    if (event.key in neighbors) {
      selected += neighbors[event.key];
      if (!transition) render(level, Infinity, result.path.length);
      status.textContent = `選択：${Math.floor(selected / size) + 1} 行 ${selected % size + 1} 列。開く水準 ${percentile(values[selected])}`;
    } else if (event.key === 'Enter' || event.key === ' ') change(values[selected] + Number.EPSILON);
    else if (event.key === '+' || event.key === '=') change(level + 0.01);
    else if (event.key === '-') change(level - 0.01);
    else return;
    event.preventDefault();
  });
  on(pause, 'click', togglePause);
  on(root.querySelector('[name=speed]'), 'change', event => { speed = Number(event.target.value); });
  on(root.querySelector('[data-act=next]'), 'click', () => setTerrain(seed + 1));
  on(root.querySelector('[data-act=reset]'), 'click', () => setTerrain(initialSeed));
  on(reduced, 'change', () => { if (reduced.matches) finish(); });
  on(document, 'visibilitychange', () => { if (document.hidden && transition && !paused) togglePause(); });
  await math.render(root);
  setTerrain(initialSeed);
  root.dataset.ready = 'true';
  return { destroy() { cancelAnimationFrame(frame); events.abort(); root.replaceChildren(); delete root.dataset.ready; } };
}
