import { act, decompose, dot, editComponent, sum, types } from './model.js';

const size = 25;
const count = size ** 2;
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
  root.innerHTML = `<section class="ss-board">
    <div class="ss-heading"><h2 data-heading>原画</h2><label>筆 <select data-brush>
      <option value="1">青緑・正</option><option value="-1">赤茶・負</option><option value="0">消しゴム</option>
    </select></label></div>
    <canvas width="750" height="750" data-board tabindex="0" role="application" aria-label="対称性を描く画面" aria-describedby="ss-keys"></canvas>
    <p id="ss-keys" data-guide>画面をなぞると原画に描けます。成分の小さな絵を選ぶと、その成分に直接描けます。</p>
    <p class="ss-keys">キーボードは矢印で場所を選び、Space で描きます。</p>
  </section>
  <div class="ss-controls"><label>見るもの <select data-mode>
    <option value="paint">一枚ずつ描く</option><option value="mix">成分を重ねる</option>
  </select></label><button data-settings>実験条件</button><button data-reset>リセット</button></div>
  <div data-options hidden><button data-clear>白紙にする</button><button data-rotate>四分の一回転</button><button data-mirror>鏡映</button><label>広がりの速度 <select data-speed><option value="430">標準</option><option value="900">ゆっくり</option><option value="0">動きなし</option></select></label></div>
  <div class="ss-palette" aria-label="原画と成分">${['source', ...types].map(type =>
    `<button type="button" data-layer="${type}" aria-label="${labels[type]}"><canvas width="150" height="150" aria-hidden="true"></canvas><span${type === 'source' ? '' : ` data-tex="${type.replace(/([A-B])(\d)/, '$1_$2')}"`}>${type === 'source' ? '原画' : ''}</span></button>`).join('')}</div>
  <p class="ss-scale"><span>負</span><i aria-hidden="true"></i><span>正</span></p>
  <p data-status role="status"></p>
  <details><summary>数学のしくみ</summary><p>どの絵も正方形の八つの回転・鏡映の応答で五つの成分に分かれます。成分の上に一マス描くと、八つの写しを指標で重み付けしたものが同時にその成分へ加わります。</p><p data-tex="P_\\chi=\\frac{d_\\chi}{8}\\sum_{g\\in D_4}\\chi(g^{-1})\\rho(g)"></p><p>すべての成分を足すと原画に戻ります。二次元型の絵はその型の複数のコピーを含む等型成分です。正負の色尺度は全ての図で共通です。</p><p>色が広がる順番は筆の効果を追うための演出です。射影自体には時刻がありません。</p></details>`;
  const main = root.querySelector('[data-board]');
  const guide = root.querySelector('[data-guide]');
  guide.id = `ss-guide-${crypto.randomUUID?.() ?? Math.random().toString(36).slice(2)}`;
  main.setAttribute('aria-describedby', guide.id);
  const status = root.querySelector('[data-status]');
  const heading = root.querySelector('[data-heading]');
  const tiles = new Map([...root.querySelectorAll('[data-layer]')].map(button => [button.dataset.layer, button]));
  let source = initial(), parts = decompose(source), layer = 'source', mode = 'paint';
  let enabled = new Set(types), cursor = -1, pointer = null, previous = -1;
  let frame = 0, pulse = null, disposed = false;

  function drawGrid(canvas, values, progress = 1, edit = null, focus = -1) {
    const ctx = canvas.getContext('2d'), step = canvas.width / size;
    ctx.fillStyle = '#f8f8f8';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    values.forEach((value, i) => {
      const x = i % size, y = Math.floor(i / size);
      const original = edit?.before[i] ?? value;
      const changed = Math.abs(value - original) > 1e-9;
      const radius = edit ? (edit.index < 0 ? 0 : Math.hypot(x - edit.index % size, y - Math.floor(edit.index / size))) : 0;
      const weight = Math.min(1, Math.max(0, 1.8 * progress - radius / 44));
      ctx.fillStyle = color(original + (value - original) * weight);
      ctx.fillRect(x * step, y * step, step + .05, step + .05);
      if (changed && weight > 0 && progress < 1) {
        ctx.strokeStyle = `rgba(124,72,24,${.75 * (1 - progress)})`;
        ctx.strokeRect(x * step + 1, y * step + 1, step - 2, step - 2);
      }
    });
    if (focus !== -1) {
      ctx.strokeStyle = '#1d2d2e'; ctx.lineWidth = 2;
      ctx.strokeRect((focus % size) * step + 1, Math.floor(focus / size) * step + 1, step - 2, step - 2);
    }
  }

  const readLayer = type => type === 'source' ? source : parts[type];
  const composition = () => sum(types.filter(type => enabled.has(type)).map(readLayer), count);
  function draw(progress = 1) {
    if (disposed) return;
    const combined = mode === 'mix';
    const value = combined ? composition() : readLayer(layer);
    const before = (combined || layer !== 'source') ? pulse?.old[combined ? 'mix' : layer] : null;
    drawGrid(main, value, progress, before ? { index: pulse.index, before } : null, combined ? -1 : cursor);
    for (const [type, button] of tiles) {
      drawGrid(button.querySelector('canvas'), readLayer(type), progress, pulse?.old[type] ? { index: pulse.index, before: pulse.old[type] } : null);
      button.setAttribute('aria-pressed', String(combined ? type === 'source' ? enabled.size === types.length : enabled.has(type) : layer === type));
    }
  }

  function refresh(message) {
    heading.textContent = mode === 'mix' ? '重ね合わせ' : labels[layer];
    guide.textContent = mode === 'mix' ? '成分の絵を押すと、その成分だけが重ね合わせから出入りします。原画の絵ですべて戻します。'
      : layer === 'source' ? '大きな絵をなぞって描けます。成分の絵を選んで、一つの成分だけに描いてみましょう。'
      : '同じ場所を描いてみましょう。一筆がこの型に従って、離れた場所にも現れます。';
    status.textContent = message;
    root.dataset.layer = layer;
    root.dataset.mode = mode;
    root.dataset.error = Math.max(...source.map((value, i) => Math.abs(value - composition()[i]))).toFixed(8);
    draw();
  }

  function animate(old, index) {
    cancelAnimationFrame(frame);
    const duration = Number(root.querySelector('[data-speed]').value);
    if (motion.matches || !duration) { stop(); draw(); return; }
    root.dataset.animating = 'true';
    pulse = { old, index };
    const start = performance.now();
    function tick(now) {
      const progress = Math.max(0, Math.min(1, (now - start) / duration));
      draw(progress);
      if (progress < 1) frame = requestAnimationFrame(tick);
      else stop();
    }
    draw(0);
    frame = requestAnimationFrame(tick);
  }

  function paint(index) {
    if (mode !== 'paint') return;
    const old = { source, ...parts };
    const brush = +root.querySelector('[data-brush]').value;
    if (layer === 'source') {
      if (source[index] === brush) return;
      source = source.map((value, i) => i === index ? brush : value);
      parts = decompose(source);
    } else {
      let delta = brush * .55;
      if (!brush) {
        const basis = editComponent(Object.fromEntries(types.map(type => [type, Array(count).fill(0)])), layer, index, 1)[layer];
        delta = basis[index] ? -parts[layer][index] / basis[index] : 0;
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
    animate(pulse?.old.source ? pulse.old : old, index);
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

  function stop() { cancelAnimationFrame(frame); pulse = null; root.dataset.animating = 'false'; }
  motion.addEventListener('change', () => { stop(); draw(); }, { signal });
  root.querySelector('[data-speed]').addEventListener('change', () => { stop(); draw(); }, { signal });
  root.querySelector('[data-mode]').addEventListener('change', event => {
    stop(); mode = event.target.value;
    refresh(mode === 'mix' ? 'どの成分がどの模様を作るか、絵を押して比べてください。' : 'なぞって描き始められます。');
  }, { signal });
  root.querySelector('[data-settings]').addEventListener('click', () => {
    const options = root.querySelector('[data-options]'); options.hidden = !options.hidden;
    root.querySelector('[data-settings]').setAttribute('aria-expanded', String(!options.hidden));
  }, { signal });
  root.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    const type = button.dataset.layer;
    if (type) {
      stop();
      if (mode === 'paint') { layer = type; refresh(`${labels[type]}を表示しています。`); }
      else {
        const old = composition();
        if (type === 'source') enabled = new Set(types);
        else if (enabled.has(type)) enabled.delete(type);
        else enabled.add(type);
        refresh(enabled.size === types.length ? 'すべての成分が重なり、原画と一致しました。' : `${enabled.size} 種類の成分が重なっています。`);
        animate({ mix: old }, -1);
      }
    } else if (button.matches('[data-reset],[data-clear],[data-rotate],[data-mirror]')) {
      stop();
      if (button.matches('[data-rotate],[data-mirror]')) source = act(source, { k: button.hasAttribute('data-rotate') ? 1 : 0, s: button.hasAttribute('data-mirror') });
      else if (button.hasAttribute('data-clear')) source = Array(count).fill(0);
      else {
        source = initial(); layer = 'source'; mode = 'paint'; enabled = new Set(types);
        root.querySelector('[data-mode]').value = mode;
        root.querySelector('[data-brush]').value = '1';
        root.querySelector('[data-speed]').value = '430';
        root.dataset.strokes = '0';
      }
      parts = decompose(source);
      refresh(button.hasAttribute('data-reset') ? '初期の絵に戻りました。' : '原画を変換し、五つの成分を更新しました。');
    }
  }, { signal });
  stop();
  refresh('大きな絵をなぞると、成分の小さな絵にも筆の跡が届きます。');
  await math.render(root);
  root.dataset.ready = 'true';
  return { destroy() { disposed = true; stop(); events.abort(); root.replaceChildren(); delete root.dataset.ready; } };
}
