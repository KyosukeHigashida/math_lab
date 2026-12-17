import { playbackControl } from "../../assets/playback-control.js";
import { componentColors, components, flood, threshold, thresholds, topologyChange } from './model.js';

const size = 96;
const side = 768;
const cell = side / size;
const initialLevel = .54;
const localSize = 11;
let instances = 0;
const ink = {
  rock: [24, 33, 48], open: [67, 82, 101],
  justOpened: [253, 212, 136], justClosed: [155, 95, 105],
  palette: [[78, 168, 146], [164, 129, 204], [195, 112, 98],
    [81, 131, 194], [162, 166, 78], [188, 136, 65]],
};
const blend = (from, to, fraction) => from.map((value, channel) => Math.round(value + (to[channel] - value) * fraction));
const pct = value => `${(Number(value) * 100).toFixed(1)}%`;
const exact = value => `${(value * 100).toFixed(3)}%`;
const clamp = (value, lo, hi) => Math.min(hi, Math.max(lo, value));

export async function mount(root, { math = window.SiteMath } = {}) {
  await math.ready;
  const id = ++instances;
  const events = new AbortController();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const on = (node, event, action) => node.addEventListener(event, action, { signal: events.signal });
  root.classList.add('rain-connect');
  const presentation = getComputedStyle(root);
  const routeWeight = Number(presentation.getPropertyValue('--rain-route-width')) || 1.6;
  const pastRouteWeight = Number(presentation.getPropertyValue('--rain-history-width')) || 2;
  root.innerHTML = `
    <section class="rain-lab">
      <div class="rain-water">
        <label for="rain-level-${id}">水準</label>
        <input id="rain-level-${id}" type="range" name="level" min="0" max="1" step=".001" value="${initialLevel}">
        <output for="rain-level-${id}"></output>
        <button type="button" data-act="pause" aria-disabled="true">一時停止</button>
      </div>
      <p class="rain-status" role="status"></p>
      <div class="rain-pair">
        <figure class="rain-map">
          <figcaption>上端から水が入る</figcaption>
          <canvas data-work-surface="開閉と水の到達を表す格子" data-map width="${side}" height="${side}" tabindex="0"
            aria-label="浸透格子。矢印で選択を移動。介入モードではEnterで開閉。"
            aria-describedby="rain-inspect-${id}"></canvas>
          <div class="rain-outlet">下端</div>
        </figure>
        <aside class="rain-side">
          <figure>
            <figcaption>拡大図</figcaption>
            <canvas data-work-surface="開閉と水の到達を表す格子" data-detail width="264" height="264" aria-label="選んだマスの拡大図。格子の矢印キーでもマスを選択できます。"></canvas>
          </figure>
          <p id="rain-inspect-${id}" class="rain-inspect"></p>
          <label class="rain-edit"><input name="edit" type="checkbox">マスの開閉に介入する</label>
          <p data-edits class="rain-edits"></p>
          <button type="button" data-act="clear" aria-disabled="true">介入を取り消す</button>
          <details class="rain-legend" open>
            <summary>図の色</summary>
            <ul>
              <li><i class="rock"></i>閉じたマス</li>
              <li><i class="open"></i>小さな成分</li>
              <li><i class="giant"></i>大きな成分ごとの色</li>
              <li><i class="wet"></i>上端から届く範囲（点）</li>
              <li><i class="new"></i>開閉の変化（光点は道の一例）</li>
              <li><i class="boundary"></i>選んだ成分の輪郭</li>
              <li><i class="path"></i>いま通れる道</li>
              <li><i class="history"></i>最初に見つけた道</li>
              <li><i class="break" aria-hidden="true">×</i>その道で閉じたマス</li>
            </ul>
          </details>
        </aside>
      </div>
      <div class="rain-controls">
        <label>観察速度 <select name="speed"><option value="1">標準</option><option value=".5">ゆっくり</option><option value="2">速い</option></select></label>
        <button type="button" data-act="next">別の地形</button>
        <button type="button" data-act="reset">初めに戻す</button>
      </div>
      <details class="rain-hints">
        <summary>貫通のヒント</summary>
        <p data-hint>この地形で、上から下まで道が通る境目を調べます。</p>
        <button type="button" data-act="hint">要のマスを示す</button>
      </details>

    </section>`;
  const q = selector => root.querySelector(selector);
  const canvas = q('[data-map]');
  const detail = q('[data-detail]');
  const ctx = canvas.getContext('2d');
  const local = detail.getContext('2d');
  const raster = document.createElement('canvas');
  raster.width = raster.height = size;
  const rasterCtx = raster.getContext('2d');
  const image = rasterCtx.createImageData(size, size);
  const slider = q('[name=level]');
  const status = q('.rain-status');
  const pause = q('[data-act=pause]');
  const editMode = q('[name=edit]');

  let seed = 71;
  let values = thresholds(size, seed);
  let level = initialLevel;
  const edits = new Map();
  let selectedRegion = false;
  let selection = Math.floor(size / 2) * size + Math.floor(size / 2);
  let hint = null;
  let speed = 1;
  let result = readTerrain();
  let previous = result;
  // Keep the first crossing observed on this terrain, even after it breaks.
  let firstPath = result.path;
  let breaks = [];
  let change = null;
  const paths = new WeakMap();
  let editTransition = false;
  let frame = 0;
  let running = false;
  let paused = false;
  let elapsed = 0;
  let lastTime = null;
  let current = { stage: 'settled', distance: Infinity, trace: 0, mix: 1 };

  function readTerrain(before) {
    const flow = flood(values, level, size, edits);
    const groups = components(flow.open, size);
    return { ...flow, groups, colors: componentColors(groups, ink.palette.length, before?.groups, before?.colors) };
  }

  function groupColor(snapshot, index) {
    return ink.palette[snapshot.colors[snapshot.groups.labels[index]]] ?? ink.open;
  }

  function colorAt(index, display) {
    if (!result.open[index]) return display.stage === 'opening' && previous.open[index] ? ink.justClosed : ink.rock;
    const color = groupColor(result, index);
    if (display.stage === 'opening') return previous.open[index] ? groupColor(previous, index) : ink.justOpened;
    if (display.stage === 'merging' || display.stage === 'splitting')
      return blend(previous.open[index] ? groupColor(previous, index) : ink.justOpened, color, display.mix);
    return color;
  }

  function waterAt(index, display) {
    const depth = result.distance[index];
    if (depth < 0 || depth > display.distance) return '';
    if (display.stage === 'searching' && display.distance - depth < 5) return '#f1fdff';
    return 'rgba(211,250,242,.64)';
  }

  function paintWater(context, display, block, minX, minY, columns, rows) {
    if (display.distance < 0) return;
    for (let y = 0; y < rows; y++) for (let x = 0; x < columns; x++) {
      const index = (minY + y) * size + minX + x;
      const color = waterAt(index, display);
      if (!color) continue;
      const dot = (color === '#f1fdff' ? .69 : .33) * block;
      context.fillStyle = color;
      context.fillRect((x + .5) * block - dot / 2, (y + .5) * block - dot / 2, dot, dot);
    }
  }

  function localBounds() {
    const radius = Math.floor(localSize / 2);
    return [
      clamp(selection % size - radius, 0, size - localSize),
      clamp(Math.floor(selection / size) - radius, 0, size - localSize),
    ];
  }

  function outlineFor(groups, id) {
    if (id < 0) return null;
    if (!paths.has(groups)) paths.set(groups, new Map());
    const cache = paths.get(groups);
    if (cache.has(id)) return cache.get(id);
    const outline = new Path2D();
    const same = (x, y) => x >= 0 && y >= 0 && x < size && y < size && groups.labels[y * size + x] === id;
    groups.labels.forEach((label, cellIndex) => {
      if (label !== id) return;
      const x = cellIndex % size, y = Math.floor(cellIndex / size);
      if (!same(x, y - 1)) { outline.moveTo(x, y); outline.lineTo(x + 1, y); }
      if (!same(x, y + 1)) { outline.moveTo(x, y + 1); outline.lineTo(x + 1, y + 1); }
      if (!same(x - 1, y)) { outline.moveTo(x, y); outline.lineTo(x, y + 1); }
      if (!same(x + 1, y)) { outline.moveTo(x + 1, y); outline.lineTo(x + 1, y + 1); }
    });
    cache.set(id, outline);
    return outline;
  }

  function paintOutlines(context, display, block, baseX = 0, baseY = 0) {
    context.save();
    context.scale(block, block);
    context.translate(-baseX, -baseY);
    context.lineWidth = .22;
    const stroke = (groups, id) => {
      const outline = outlineFor(groups, id);
      if (outline) context.stroke(outline);
    };
    if (change && ['opening', 'merging', 'splitting'].includes(display.stage)) {
      context.strokeStyle = '#fff2ce';
      context.globalAlpha = .7 * (1 - display.mix);
      for (const id of change.oldIds) stroke(previous.groups, id);
      context.fillStyle = change.kind === 'split' ? '#ffdad6' : '#ffda85';
      context.globalAlpha = .24 * (1 - display.mix);
      for (const at of change.changes) {
        const x = at % size, y = Math.floor(at / size);
        context.fillRect(x + .24, y + .24, .52, .52);
      }
      context.globalAlpha = 1 - .40 * display.mix;
      for (const at of change.witness) {
        const x = at % size, y = Math.floor(at / size);
        context.fillRect(x + .15, y + .15, .7, .7);
      }
      if (display.mix > 0) {
        context.strokeStyle = '#e2fdff';
        context.globalAlpha = display.mix * .73;
        for (const id of change.newIds) stroke(result.groups, id);
      }
    } else if (selectedRegion && result.open[selection]) {
      context.lineWidth = .15;
      context.globalAlpha = .62;
      context.strokeStyle = '#faf7ed';
      stroke(result.groups, result.groups.labels[selection]);
    }
    context.restore();
  }

  function displayLocal(display) {
    const [baseX, baseY] = localBounds();
    const block = detail.width / localSize;
    local.fillStyle = '#324153';
    local.fillRect(0, 0, detail.width, detail.height);
    for (let row = 0; row < localSize; row++) for (let col = 0; col < localSize; col++) {
      const at = (baseY + row) * size + baseX + col;
      local.fillStyle = `rgb(${colorAt(at, display).join(',')})`;
      local.fillRect(col * block, row * block, block - 1, block - 1);
      if (edits.has(at)) {
        local.fillStyle = '#fff3cf';
        local.fillRect(col * block + 4, row * block + 4, 4, 4);
      }
      if (at === selection) {
        local.strokeStyle = '#fff7d8';
        local.lineWidth = 2;
        local.strokeRect(col * block + 2, row * block + 2, block - 5, block - 5);
      }
    }
    paintWater(local, display, block, baseX, baseY, localSize, localSize);
    paintOutlines(local, display, block, baseX, baseY);
    paintPath(local, display.trace, block, baseX, baseY, 3);
  }

  function paintPath(context, length, block, baseX = 0, baseY = 0, lineWidth = 3) {
    if (length < 2) return;
    context.beginPath();
    for (let n = 0; n < length; n++) {
      const index = result.path[result.path.length - 1 - n];
      const x = (index % size - baseX + .5) * block;
      const y = (Math.floor(index / size) - baseY + .5) * block;
      if (n) context.lineTo(x, y); else context.moveTo(x, y);
    }
    context.strokeStyle = '#514125';
    context.lineWidth = lineWidth + 2;
    context.stroke();
    context.strokeStyle = '#ffe09b';
    context.lineWidth = lineWidth;
    context.stroke();
  }

  function paint(display) {
    current = display;
    for (let index = 0; index < values.length; index++) {
      const color = colorAt(index, display);
      const offset = index * 4;
      image.data[offset] = color[0];
      image.data[offset + 1] = color[1];
      image.data[offset + 2] = color[2];
      image.data[offset + 3] = 255;
    }
    rasterCtx.putImageData(image, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(raster, 0, 0, side, side);
    paintWater(ctx, display, cell, 0, 0, size, size);
    paintOutlines(ctx, display, cell);
    const point = index => [(index % size + .5) * cell, (Math.floor(index / size) + .5) * cell];
    const scale = side / Math.max(canvas.clientWidth, 1);
    if (firstPath.length && (display.stage === 'settled' || breaks.length)) {
      ctx.save();
      ctx.beginPath();
      for (const [i, index] of firstPath.entries()) {
        if (i) ctx.lineTo(...point(index)); else ctx.moveTo(...point(index));
      }
      ctx.strokeStyle = '#221b16';
      ctx.lineWidth = (pastRouteWeight + 2) * scale;
      ctx.stroke();
      ctx.setLineDash([3 * scale, 2 * scale]);
      ctx.strokeStyle = '#fff0be';
      ctx.lineWidth = pastRouteWeight * scale;
      ctx.stroke();
      ctx.setLineDash([]);
      for (const index of breaks) {
        const [x, y] = point(index);
        const r = 4 * scale;
        ctx.beginPath();
        ctx.moveTo(x - r, y - r); ctx.lineTo(x + r, y + r);
        ctx.moveTo(x + r, y - r); ctx.lineTo(x - r, y + r);
        ctx.strokeStyle = '#3a1614'; ctx.lineWidth = 4 * scale; ctx.stroke();
        ctx.strokeStyle = '#ffaf96'; ctx.lineWidth = 2 * scale; ctx.stroke();
      }
      ctx.restore();
    }
    // A current route must remain solid wherever it coincides with the first one.
    paintPath(ctx, display.trace, cell, 0, 0, Math.max(3, routeWeight * scale));
    ctx.fillStyle = '#fff3cf';
    for (const index of edits.keys()) {
      const [x, y] = point(index);
      ctx.fillRect(x - 2, y - 2, 4, 4);
    }
    const [x, y] = point(selection);
    const edge = Math.max(9, 5 * scale);
    ctx.strokeStyle = '#f4f7fb';
    ctx.lineWidth = Math.max(2, scale);
    ctx.strokeRect(x - edge, y - edge, edge * 2, edge * 2);
    const [baseX, baseY] = localBounds();
    ctx.save();
    ctx.strokeStyle = 'rgba(226, 240, 251, .52)';
    ctx.setLineDash([5 * scale, 4 * scale]);
    ctx.strokeRect(baseX * cell + 1, baseY * cell + 1, localSize * cell - 2, localSize * cell - 2);
    ctx.restore();
    if (hint !== null) {
      const [hx, hy] = point(hint);
      ctx.beginPath();
      ctx.arc(hx, hy, Math.max(18, 14 * scale), 0, 2 * Math.PI);
      ctx.strokeStyle = '#ffe09b';
      ctx.stroke();
    }
    displayLocal(display);
  }

  function describeSelection() {
    const state = result.open[selection] ? '開通' : '閉鎖';
    const group = result.groups.labels[selection];
    root.dataset.componentSize = group < 0 ? 0 : result.groups.sizes[group];
    root.dataset.componentSelected = String(selectedRegion && group >= 0);
    const groupText = group < 0 ? '' : ` · 成分 ${result.groups.sizes[group].toLocaleString()} マス`;
    const override = edits.has(selection) ? ' · 介入中' : '';
    const connectivity = result.wet[selection] ? ' · 上端につながる' : '';
    const location = `${Math.floor(selection / size) + 1} 行 ${selection % size + 1} 列 · 高さ ${exact(values[selection])}`;
    q('.rain-inspect').textContent = location + (running ? override : ` · ${state}${groupText}${connectivity}${override}`);
    root.dataset.selection = selection;
    root.dataset.edits = edits.size;
    q('[data-edits]').textContent = editMode.checked
      ? 'マスを押すと開閉を固定。水準を変えても固定は残ります。'
      : edits.size ? `${edits.size} マスを手動で固定中` : '';
    playbackControl(q('[data-act=clear]'), '介入を取り消す', Boolean(edits.size));
  }

  function setPhase(stage, text) {
    root.dataset.phase = stage;
    if (stage === 'settled' && status.textContent !== text) status.textContent = text;
  }

  function settle() {
    cancelAnimationFrame(frame);
    running = false;
    paused = false;
    playbackControl(pause, '一時停止', false);
    const max = result.groups.sizes[result.groups.largest] ?? 0;
    const spanning = result.spans ? '下端までつながった' : '下端に届いていない';
    root.dataset.result = String(result.spans);
    root.dataset.largest = String(max);
    const oldMax = previous.groups.sizes[previous.groups.largest] ?? 0;
    const growth = oldMax === max ? max.toLocaleString() : `${oldMax.toLocaleString()} → ${max.toLocaleString()}`;
    const history = change?.kind === 'merge' ? ` · ${change.oldIds.length} 成分が合流`
      : change?.kind === 'split' ? ` · ${change.newIds.length} 成分に分裂` : '';
    setPhase('settled', `${spanning} · 最大成分 ${growth} マス${history}${edits.size ? ' · 介入あり' : ''}`);
    paint({ stage: 'settled', distance: Infinity, trace: result.path.length, mix: 1 });
    describeSelection();
  }

  function tick(time) {
    if (!running || paused) return;
    if (lastTime !== null) elapsed += Math.min(80, time - lastTime) * speed;
    lastTime = time;
    const opening = change ? 420 : 250;
    const merging = change ? 760 : 0;
    const searching = 900;
    if (elapsed < opening) {
      setPhase('opening', editTransition ? '手動でマスの開閉を変更' : '水準に合わせて開閉が変わる');
      paint({ stage: 'opening', distance: -1, trace: 0, mix: 0 });
    } else if (elapsed < opening + merging) {
      const splitting = change.kind === 'split';
      const stage = splitting ? 'splitting' : 'merging';
      setPhase(stage, splitting ? `${change.newIds.length} 成分に分裂 · ${change.witness.length ? '光点は切れた道の一例' : '開閉の変化を比較'}` : `${change.oldIds.length} 成分が合流 · ${change.witness.length ? '光点を通るつながりの一例' : '開閉の変化を比較'}`);
      paint({ stage, distance: -1, trace: 0, mix: (elapsed - opening) / merging });
    } else if (elapsed < opening + merging + searching) {
      setPhase('searching', '上端からつながりを調べる');
      const distance = Math.floor(result.maxDistance * (elapsed - opening - merging) / searching);
      paint({ stage: 'searching', distance, trace: 0, mix: 1 });
    } else if (result.spans && elapsed < opening + merging + searching + 525) {
      setPhase('tracing', '下端まで届いた道をたどる');
      const trace = Math.ceil(result.path.length * (elapsed - opening - merging - searching) / 525);
      paint({ stage: 'tracing', distance: Infinity, trace, mix: 1 });
    } else {
      settle();
      return;
    }
    frame = requestAnimationFrame(tick);
  }

  function refresh(cause = 'level', animate = true) {
    cancelAnimationFrame(frame);
    previous = result;
    result = readTerrain(cause === 'terrain' ? undefined : previous);
    if (cause === 'terrain' || !firstPath.length) firstPath = result.path;
    breaks = firstPath.filter(index => !result.open[index]);
    root.dataset.firstPath = firstPath.length;
    root.dataset.pathBreaks = breaks.length;
    change = animate ? topologyChange(previous.groups, result.groups, size) : null;
    editTransition = cause === 'edit';
    slider.value = level;
    q('output').value = pct(level);
    root.dataset.level = level;
    root.dataset.seed = seed;
    root.dataset.merge = change?.kind === 'merge' ? change.oldIds.length : 0;
    root.dataset.split = change?.kind === 'split' ? change.newIds.length : 0;
    root.dataset.witness = change?.witness.length ?? 0;
    if (!animate || reduced.matches) return settle();
    running = true;
    paused = false;
    elapsed = 0;
    lastTime = null;
    playbackControl(pause, '一時停止', true);
    root.dataset.result = 'pending';
    setPhase('opening', cause === 'edit' ? '手動でマスの開閉を変更' : '水準に合わせて開閉が変わる');
    paint({ stage: 'opening', distance: -1, trace: 0, mix: 0 });
    describeSelection();
    frame = requestAnimationFrame(tick);
  }

  function choose(index, intervene) {
    selection = index;
    selectedRegion = true;
    if (intervene && editMode.checked) {
      const next = !result.open[index];
      if (next === (values[index] < level)) edits.delete(index);
      else edits.set(index, next);
      refresh('edit');
    } else {
      paint(current);
      describeSelection();
    }
  }

  function setTerrain(reset) {
    seed = reset ? 71 : seed + 1;
    if (reset) {
      level = initialLevel;
      selection = Math.floor(size / 2) * (size + 1);
      speed = 1;
      q('[name=speed]').value = '1';
    }
    values = thresholds(size, seed);
    edits.clear();
    selectedRegion = false;
    hint = null;
    editMode.checked = false;
    q('[data-hint]').textContent = 'この地形で、上から下まで道が通る境目を調べます。';
    q('.rain-hints').open = false;
    q('[data-act=hint]').textContent = '要のマスを示す';
    refresh('terrain', false);
  }

  on(canvas, 'click', event => {
    const rect = canvas.getBoundingClientRect();
    const x = clamp(Math.floor((event.clientX - rect.left) * size / rect.width), 0, size - 1);
    const y = clamp(Math.floor((event.clientY - rect.top - canvas.clientTop) * size / canvas.clientHeight), 0, size - 1);
    choose(y * size + x, true);
  });
  on(detail, 'click', event => {
    const rect = detail.getBoundingClientRect();
    const x = clamp(Math.floor((event.clientX - rect.left) * localSize / rect.width), 0, localSize - 1);
    const y = clamp(Math.floor((event.clientY - rect.top) * localSize / rect.height), 0, localSize - 1);
    const [baseX, baseY] = localBounds();
    choose((baseY + y) * size + baseX + x, true);
  });
  on(canvas, 'keydown', event => {
    const x = selection % size;
    const y = Math.floor(selection / size);
    const move = {
      ArrowLeft: x > 0 ? -1 : 0, ArrowRight: x < size - 1 ? 1 : 0,
      ArrowUp: y > 0 ? -size : 0, ArrowDown: y < size - 1 ? size : 0,
    };
    if (event.key in move) choose(selection + move[event.key], false);
    else if (event.key === 'Enter' || event.key === ' ') choose(selection, true);
    else return;
    event.preventDefault();
  });
  on(slider, 'input', () => { q('output').value = pct(slider.value); });
  on(slider, 'change', () => { level = Number(slider.value); refresh(); });
  on(editMode, 'change', describeSelection);
  on(q('[name=speed]'), 'change', event => { speed = Number(event.target.value); });
  on(q('[data-act=clear]'), 'click', () => { if (edits.size) { edits.clear(); refresh('edit'); } });
  on(q('[data-act=next]'), 'click', () => setTerrain(false));
  on(q('[data-act=reset]'), 'click', () => setTerrain(true));
  on(q('[data-act=hint]'), 'click', event => {
    if (hint !== null) {
      hint = null;
      q('[data-hint]').textContent = 'この地形で、上から下まで道が通る境目を調べます。';
      event.target.textContent = '要のマスを示す';
    } else {
      const edge = threshold(values, size);
      hint = values.indexOf(edge);
      q('[data-hint]').textContent = `介入がなければ、金の印のマスの高さ（約${exact(edge)}）を水準が超えたとき、初めて道が通ります。`;
      event.target.textContent = '目印を消す';
      selection = hint;
    }
    paint(current);
    describeSelection();
  });
  function togglePause() {
    if (pause.getAttribute('aria-disabled') === 'true') return;
    if (!running) return;
    paused = !paused;
    playbackControl(pause, paused ? '再開' : '一時停止', true);
    if (paused) cancelAnimationFrame(frame);
    else { lastTime = null; frame = requestAnimationFrame(tick); }
  }
  on(pause, 'click', togglePause);
  on(document, 'visibilitychange', () => { if (document.hidden && running && !paused) togglePause(); });
  on(reduced, 'change', () => { if (reduced.matches && running) settle(); });
  const resizing = new ResizeObserver(() => paint(current));
  resizing.observe(canvas);
  await math.render(root);
  refresh('terrain', false);
  root.dataset.ready = 'true';
  return { destroy() {
    cancelAnimationFrame(frame);
    resizing.disconnect();
    events.abort();
    root.replaceChildren();
    delete root.dataset.ready;
  } };
}
