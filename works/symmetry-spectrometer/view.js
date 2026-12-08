import { act, decompose, editComponent, projectedBrush, recompose, sum, types } from './model.js';

const size = 25;
const count = size ** 2;
const unitGains = () => Object.fromEntries(types.map(type => [type, 1]));
const labels = {
  source: '原画', A1: 'すべての対称性を保つ型', A2: '鏡映で符号が変わる型',
  B1: '軸の方向で符号が交代する型', B2: '対角の方向で符号が交代する型',
  E: '回転で混ざる型',
};

function initial() {
  return Array.from({ length: count }, (_, i) => {
    const x = i % size - 12, y = Math.floor(i / size) - 12;
    const curve = (x + 4) ** 2 / 11 - 7;
    const green = Math.exp(-((y - curve) ** 2 / 2.1 + (x + 4) ** 2 / 125));
    const red = Math.exp(-((x - 6) ** 2 / 18 + (y + 6) ** 2 / 8));
    return green - .85 * red;
  });
}

function color(value) {
  const end = value >= 0 ? [17, 98, 94] : [163, 66, 33];
  const mix = Math.tanh(Math.abs(value) * 1.25);
  return `rgb(${end.map(x => Math.round(248 + (x - 248) * mix)).join(',')})`;
}

export async function mount(root, { math = window.SiteMath } = {}) {
  await math.ready;
  const events = new AbortController();
  const { signal } = events;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  root.innerHTML = `<section class="ss-workbench">
    <section class="ss-board">
      <div class="ss-heading"><h2 data-heading>原画</h2><label>筆 <select data-brush>
        <option value="1">青緑・正</option><option value="-1">赤茶・負</option><option value="0">消しゴム</option>
      </select></label></div>
      <canvas width="750" height="750" data-board tabindex="0" role="application" aria-label="対称性を描く画面"></canvas>
    </section>
    <aside class="ss-comparison" aria-label="同じ場所を比べる">
      <figure><canvas width="300" height="300" data-reference role="img"></canvas><figcaption data-reference-title></figcaption></figure>
      <figure data-drop="add"><button type="button" data-mix-view aria-pressed="false" aria-label="重ね合わせを大きく表示"><canvas width="300" height="300" data-composition aria-hidden="true"></canvas></button><figcaption>重ね合わせ・成分をここへ</figcaption></figure>
    </aside>
  </section>
  <p data-guide></p>
  <div class="ss-palette" aria-label="描く絵を選ぶ">${['source', ...types].map(type =>
    `<button type="button" data-layer="${type}" aria-label="${labels[type]}"><canvas width="150" height="150" aria-hidden="true"></canvas><span${type === 'source' ? '' : ` data-tex="${type.replace(/([A-B])(\d)/, '$1_$2')}"`}>${type === 'source' ? '原画' : ''}</span></button>`).join('')}</div>
  <div class="ss-layer-tools" aria-label="選んだ成分を重ねる">
    <label>選んだ成分の濃度 <input data-gain type="range" min="0" max="2" step="0.05" value="1"><output data-gain-value>1.00</output></label>
    <button data-toggle>重ね合わせから外す</button><div data-drop="remove" aria-hidden="true">ここへ運んで外す</div>
  </div>
  <p class="ss-scale"><span>負</span><i aria-hidden="true"></i><span>正</span></p>
  <p data-status role="status"></p>
  <div class="ss-controls"><button data-settings aria-expanded="false">実験条件</button><button data-reset>リセット</button></div>
  <div data-options hidden><button data-clear>白紙にする</button><button data-rotate>四分の一回転</button><button data-mirror>鏡映</button><label>広がりの速度 <select data-speed><option value="430">標準</option><option value="900">ゆっくり</option><option value="0">動きなし</option></select></label></div>
  <details><summary>数学のしくみ</summary><p>どの絵も正方形の八つの回転・鏡映の応答で五つの成分に分かれます。成分の上に一マス描くと、八つの写しを指標で重み付けしたものが同時にその成分へ加わります。</p><p data-tex="P_\\chi=\\frac{d_\\chi}{8}\\sum_{g\\in D_4}\\chi(g^{-1})\\rho(g)"></p><p>重ね合わせの濃度は成分に掛ける係数です。すべての係数を一にして足すと原画に戻ります。係数を変えても成分の筆跡は保存されます。二次元型の絵はその型の複数のコピーを含む等型成分です。正負の色尺度は全ての図で共通です。</p><p>色が広がる順番は筆の効果を追うための演出です。射影自体には時刻がありません。</p></details>`;
  const main = root.querySelector('[data-board]');
  const guide = root.querySelector('[data-guide]');
  guide.id = `ss-guide-${crypto.randomUUID?.() ?? Math.random().toString(36).slice(2)}`;
  main.setAttribute('aria-describedby', guide.id);
  main.setAttribute('aria-label', '対称性を描く画面。矢印で移動し、Spaceで描く');
  const reference = root.querySelector('[data-reference]');
  const referenceTitle = root.querySelector('[data-reference-title]');
  const mixed = root.querySelector('[data-composition]');
  const gain = root.querySelector('[data-gain]');
  const toggle = root.querySelector('[data-toggle]');
  const status = root.querySelector('[data-status]');
  const heading = root.querySelector('[data-heading]');
  const tiles = new Map([...root.querySelectorAll('[data-layer]')].map(button => [button.dataset.layer, button]));
  let source = initial(), parts = decompose(source), layer = 'source', mode = 'paint';
  let gains = unitGains(), cursor = -1, pointer = null, previous = -1, selectedType = 'E';
  let drag = null, skipClick = false, clickTimer = 0;
  const dragGhost = document.createElement('canvas');
  dragGhost.width = dragGhost.height = 100;
  dragGhost.className = 'ss-drag-ghost';
  dragGhost.hidden = true;
  root.append(dragGhost);
  let frame = 0, disposed = false;
  const transitions = new Map();

  function atTime(change, now) {
    const linear = Math.max(0, Math.min(1, (now - change.begin) / (change.end - change.begin)));
    return change.from + (change.to - change.from) * (linear * linear * (3 - 2 * linear));
  }

  function drawGrid(canvas, values, type, focus = -1, now = performance.now()) {
    const ctx = canvas.getContext('2d'), step = canvas.width / size;
    const changes = transitions.get(type);
    values.forEach((value, i) => {
      const x = i % size * step, y = Math.floor(i / size) * step;
      const change = changes?.get(i);
      ctx.fillStyle = color(change ? atTime(change, now) : value);
      ctx.fillRect(x, y, step, step);
      if (change && now >= change.begin && now < change.end) {
        ctx.strokeStyle = `rgba(136,78,28,${.8 * (change.end - now) / (change.end - change.begin)})`;
        const pad = step * .14;
        ctx.lineWidth = Math.max(1, step * .08);
        ctx.strokeRect(x + pad, y + pad, step - 2 * pad, step - 2 * pad);
      }
    });
    if (focus !== -1) {
      const x = focus % size * step, y = Math.floor(focus / size) * step;
      ctx.strokeStyle = '#fffefa'; ctx.lineWidth = Math.max(1.5, step * .2);
      ctx.strokeRect(x + 1, y + 1, step - 2, step - 2);
      ctx.strokeStyle = '#162e2b'; ctx.lineWidth = Math.max(1, step * .07);
      ctx.strokeRect(x + 1, y + 1, step - 2, step - 2);
    }
  }

  const readLayer = type => type === 'source' ? source : parts[type];
  const composition = () => recompose(parts, gains);
  const mixView = root.querySelector('[data-mix-view]');
  const snapshot = () => ({ source, ...parts, mix: composition() });
  function draw(now = performance.now()) {
    if (disposed) return;
    const combined = mode === 'mix';
    const value = composition();
    const comparison = layer === 'source' && !combined ? selectedType : 'source';
    drawGrid(main, combined ? value : readLayer(layer), combined ? 'mix' : layer, cursor, now);
    drawGrid(reference, readLayer(comparison), comparison, cursor, now);
    drawGrid(mixed, value, 'mix', cursor, now);
    for (const [type, button] of tiles) {
      drawGrid(button.querySelector('canvas'), readLayer(type), type, -1, now);
    }
  }

  function refresh(message) {
    heading.textContent = mode === 'mix' ? '重ね合わせ' : labels[layer];
    guide.textContent = mode === 'mix' ? '成分の絵を重ね合わせへ運ぶと足せます。成分の絵を押すとまた描けます。'
      : '大きな絵をなぞってください。成分の絵はつかんで重ね合わせへ運べます。';
    const comparison = layer === 'source' && mode !== 'mix' ? selectedType : 'source';
    referenceTitle.textContent = labels[comparison];
    reference.setAttribute('aria-label', labels[comparison]);
    mixView.setAttribute('aria-pressed', String(mode === 'mix'));
    gain.value = gains[selectedType];
    root.querySelector('[data-gain-value]').textContent = Number(gains[selectedType]).toFixed(2);
    gain.setAttribute('aria-label', `${labels[selectedType]}の重ね合わせ濃度`);
    toggle.textContent = gains[selectedType] ? '外す' : '重ねる';
    for (const [type, button] of tiles) {
      button.setAttribute('aria-pressed', String(mode !== 'mix' && layer === type));
      if (type !== 'source') button.dataset.excluded = String(gains[type] === 0);
    }
    if (message) status.textContent = message;
    root.dataset.layer = layer;
    root.dataset.mode = mode;
    root.dataset.gain = String(gains[selectedType]);
    root.dataset.error = Math.max(...source.map((value, i) => Math.abs(value - composition()[i]))).toFixed(8);
    draw();
  }

  function changeGain(type, value, announce = true) {
    const old = snapshot();
    selectedType = type;
    gains = { ...gains, [type]: value };
    refresh(announce ? value === 0 ? 'この成分を重ね合わせから外しました。原画と成分はそのままです。'
      : 'この成分の濃度だけが、重ね合わせに反映されます。' : undefined);
    animate(old, -1);
  }

  function tick(now) {
    for (const [type, cells] of transitions) {
      for (const [i, change] of cells) if (now >= change.end) cells.delete(i);
      if (!cells.size) transitions.delete(type);
    }
    draw(now);
    frame = transitions.size ? requestAnimationFrame(tick) : 0;
    root.dataset.animating = String(Boolean(frame));
  }

  function animate(old, index) {
    const duration = Number(root.querySelector('[data-speed]').value);
    if (motion.matches || !duration) { stop(); draw(); return; }
    const now = performance.now();
    const next = snapshot();
    for (const type of [...types, 'mix']) {
      if (next[type] === old[type]) continue;
      const changes = transitions.get(type) ?? new Map();
      for (let i = 0; i < count; i++) {
        if (Math.abs(next[type][i] - old[type][i]) < 1e-10) continue;
        const existing = changes.get(i);
        const from = existing ? atTime(existing, now) : old[type][i];
        const distance = index < 0 ? 0 : Math.hypot(i % size - index % size, Math.floor(i / size) - Math.floor(index / size));
        const begin = existing && existing.begin < now ? now : now + duration * distance / 82;
        changes.set(i, { from, to: next[type][i], begin, end: begin + duration * .65 });
      }
      if (changes.size) transitions.set(type, changes);
    }
    if (!frame) frame = requestAnimationFrame(tick);
    root.dataset.animating = 'true';
  }

  function paint(index) {
    if (mode !== 'paint') return;
    const old = snapshot();
    const brush = +root.querySelector('[data-brush]').value;
    if (layer === 'source') {
      if (source[index] === brush) return;
      const delta = brush - source[index];
      source = source.map((value, i) => i === index ? brush : value);
      for (const type of types) parts = editComponent(parts, type, index, delta);
    } else {
      let delta = brush * .55;
      if (!brush) {
        const diagonal = projectedBrush(count, layer, index).get(index);
        delta = diagonal ? -parts[layer][index] / diagonal : 0;
      }
      parts = editComponent(parts, layer, index, delta);
      source = sum(Object.values(parts));
    }
    const changed = readLayer(layer).filter((value, i) => Math.abs(value - old[layer][i]) > 1e-9).length;
    root.dataset.changed = String(changed);
    root.dataset.strokes = String(Number(root.dataset.strokes || 0) + 1);
    const message = layer === 'source' ? '筆の跡が五つの絵にも現れます。'
      : changed ? `一筆が ${changed} マスに現れました。変わったのはこの成分と原画です。` : 'ここでは対称性によって筆が打ち消されます。別の場所を試してください。';
    if (status.textContent !== message) status.textContent = message;
    root.dataset.error = Math.max(...source.map((value, i) => Math.abs(value - composition()[i]))).toFixed(8);
    animate(old, index);
  }

  function indexAt(event) {
    const box = main.getBoundingClientRect();
    const x = Math.floor((event.clientX - box.left) * size / box.width);
    const y = Math.floor((event.clientY - box.top) * size / box.height);
    return x >= 0 && x < size && y >= 0 && y < size ? y * size + x : -1;
  }
  function trace(from, to) {
    const x = from % size, y = Math.floor(from / size);
    const dx = to % size - x, dy = Math.floor(to / size) - y;
    const steps = Math.max(Math.abs(dx), Math.abs(dy));
    for (let t = 1; t <= steps; t++) paint(Math.round(y + dy * t / steps) * size + Math.round(x + dx * t / steps));
  }

  main.addEventListener('pointerdown', event => {
    if (mode !== 'paint' || pointer !== null || event.button !== 0) return;
    previous = indexAt(event);
    if (previous < 0) return;
    pointer = event.pointerId;
    main.setPointerCapture(pointer);
    cursor = previous;
    paint(previous);
  }, { signal });
  main.addEventListener('pointermove', event => {
    if (event.pointerId !== pointer) return;
    const current = indexAt(event);
    if (current >= 0 && current !== previous) { cursor = current; trace(previous, current); previous = current; }
  }, { signal });
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    main.addEventListener(event, () => { pointer = null; previous = -1; }, { signal });
  }
  main.addEventListener('pointermove', event => {
    if (pointer !== null || event.pointerType === 'touch') return;
    const index = indexAt(event);
    if (index >= 0 && cursor !== index) {
      cursor = index;
      if (!frame) draw();
    }
  }, { signal });
  main.addEventListener('focus', () => { if (cursor < 0) cursor = Math.floor(count / 2); draw(); }, { signal });
  main.addEventListener('keydown', event => {
    if (mode !== 'paint') return;
    const directions = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const offset = directions[event.key];
    if (offset) {
      const within = value => Math.max(0, Math.min(size - 1, value));
      cursor = within(Math.floor(cursor / size) + offset[1]) * size + within(cursor % size + offset[0]);
      status.textContent = `${Math.floor(cursor / size) + 1} 行 ${cursor % size + 1} 列。筆の位置の濃度は ${readLayer(layer)[cursor].toFixed(2)} です。`;
      draw();
    } else if (event.key === ' ' || event.key === 'Enter') paint(cursor);
    else return;
    event.preventDefault();
  }, { signal });

  function stop() { cancelAnimationFrame(frame); frame = 0; transitions.clear(); root.dataset.animating = 'false'; }
  document.addEventListener('visibilitychange', () => { if (document.hidden) { stop(); draw(); } }, { signal });
  motion.addEventListener('change', () => { stop(); draw(); }, { signal });
  root.querySelector('[data-speed]').addEventListener('change', () => { stop(); draw(); }, { signal });
  gain.addEventListener('input', event => changeGain(selectedType, Number(event.target.value), false), { signal });
  gain.addEventListener('change', () => { status.textContent = '濃度の差は重ね合わせだけに現れます。'; }, { signal });
  toggle.addEventListener('click', () => changeGain(selectedType, gains[selectedType] ? 0 : 1), { signal });
  mixView.addEventListener('click', () => {
    stop(); mode = 'mix';
    refresh('原画と見比べて、どの模様が消えるか探してみましょう。');
  }, { signal });
  for (const [type, tile] of tiles) {
    if (type === 'source') continue;
    tile.addEventListener('pointerdown', event => {
      if (event.button !== 0 || drag) return;
      drag = { id: event.pointerId, type, tile, x: event.clientX, y: event.clientY, active: false };
      tile.setPointerCapture(event.pointerId);
    }, { signal });
    tile.addEventListener('pointermove', event => {
      if (event.pointerId !== drag?.id) return;
      drag.active ||= Math.hypot(event.clientX - drag.x, event.clientY - drag.y) >= 10;
      if (!drag.active) return;
      if (dragGhost.hidden) drawGrid(dragGhost, parts[type]);
      dragGhost.hidden = false;
      root.dataset.dragging = 'true';
      dragGhost.style.translate = `${event.clientX - 28}px ${event.clientY - 28}px`;
    }, { signal });
    tile.addEventListener('pointerup', event => {
      if (event.pointerId !== drag?.id) return;
      const target = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-drop]');
      if (drag.active) {
        skipClick = true;
        if (target && root.contains(target)) changeGain(type, target.dataset.drop === 'add' ? 1 : 0);
        clearTimeout(clickTimer);
        clickTimer = setTimeout(() => { skipClick = false; }, 0);
      }
      drag = null; dragGhost.hidden = true; delete root.dataset.dragging;
    }, { signal });
    for (const event of ['pointercancel', 'lostpointercapture']) {
      tile.addEventListener(event, () => { drag = null; dragGhost.hidden = true; delete root.dataset.dragging; }, { signal });
    }
  }
  root.querySelector('[data-settings]').addEventListener('click', () => {
    const options = root.querySelector('[data-options]'); options.hidden = !options.hidden;
    root.querySelector('[data-settings]').setAttribute('aria-expanded', String(!options.hidden));
  }, { signal });
  root.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    const type = button.dataset.layer;
    if (type) {
      if (skipClick) return;
      stop(); mode = 'paint'; layer = type;
      if (type !== 'source') selectedType = type;
      refresh(`${labels[type]}を表示しています。`);
    } else if (button.matches('[data-reset],[data-clear],[data-rotate],[data-mirror]')) {
      stop();
      if (button.matches('[data-rotate],[data-mirror]')) source = act(source, { k: button.hasAttribute('data-rotate') ? 1 : 0, s: button.hasAttribute('data-mirror') });
      else if (button.hasAttribute('data-clear')) source = Array(count).fill(0);
      else {
        source = initial(); layer = 'source'; mode = 'paint'; gains = unitGains(); selectedType = 'E'; cursor = -1;
        root.querySelector('[data-brush]').value = '1';
        root.querySelector('[data-speed]').value = '430';
        root.dataset.strokes = '0';
      }
      parts = decompose(source);
      refresh(button.hasAttribute('data-reset') ? '初期の絵に戻りました。' : '原画を変換し、五つの成分を更新しました。');
    }
  }, { signal });
  stop();
  refresh('原画の一筆が、成分と重ね合わせにも現れます。');
  await math.render(root);
  root.dataset.ready = 'true';
  return { destroy() { disposed = true; stop(); clearTimeout(clickTimer); events.abort(); root.replaceChildren(); delete root.dataset.ready; } };
}
