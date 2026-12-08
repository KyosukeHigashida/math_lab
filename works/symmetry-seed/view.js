import { orbit, transformStroke } from './model.js';
import { mountWallpaper } from './media/wallpaper.js';

const radius = point => Math.hypot(...point);
const line = points => points.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(2)} ${y.toFixed(2)}`).join(' ');
const original = Array.from({ length: 55 }, (_, i) => {
  const t = i / 54;
  return [107 + 126 * t, 22 + 77 * Math.sin(t * Math.PI / 2) ** 1.8 - 12 * Math.sin(2 * Math.PI * t)];
});

export async function mount(root, { math = window.SiteMath } = {}) {
  await math.ready;
  const events = new AbortController();
  const listen = { signal: events.signal };
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let n = 6, mirror = true, seed = original.map(point => [...point]);
  let gesture = null, sketchKeys = false, cursor = [...original[0]];
  let frame = 0, elapsed = 0, lastFrame = 0, revealFrom = 0;
  root.innerHTML = `
    <nav class="seed-mode" aria-label="模様の種類">
      <button type="button" data-seed-mode="radial" aria-pressed="true">円盤の模様</button>
      <button type="button" data-seed-mode="wallpaper" aria-pressed="false">壁紙の模様</button>
    </nav>
    <section data-radial>
    <div class="seed-disk-layout">
    <svg viewBox="-275 -275 550 550" class="seed-stage" tabindex="0" role="application" aria-label="対称模様を描く円盤。矢印で位置を動かし、スペースで描き始め、Enterで描き終えます。">
      <g data-plane transform="scale(1 -1)">
        <circle r="265" class="seed-disk"/><g data-axes></g><g data-clones></g><g data-stroke-tips aria-hidden="true"></g><g data-centers></g>
        <path data-source class="seed-source"/><path data-source-hit class="seed-source-hit"/>
        <circle data-anchor class="seed-anchor" r="10"/><path data-cursor class="seed-cursor"/>
        <circle r="2.3" class="seed-origin"/>
      </g>
    </svg>
    <div class="seed-disk-controls">
    <div class="seed-tools">
      <label>回転の分割数 <input data-n type="range" min="2" max="24" value="6"><output data-n-output>6</output></label>
      <label><input type="checkbox" data-mirror checked> 鏡映も映す</label>
      <button type="button" data-replay>順に映す</button>
      <label>速さ <select data-speed><option value=".5">ゆっくり</option><option value="1" selected>標準</option><option value="2">速く</option></select></label>
      <button type="button" data-reset>初期状態へ</button>
    </div>
    <p class="seed-guide">金の線が元の筆跡。青緑は回転、紫は鏡映後の回転です。金の点を中心や点線に重ねてみよう。菱形は筆跡の末端です。</p>
    <p class="seed-observation" aria-live="polite"></p>
    </div></div>
    <details><summary>紋様の中の数学</summary>
      <p>筆跡のどの点にも同じ回転や鏡映を施します。丸印は筆跡の始点です。始点の像が重なっても、筆跡全体が重なるとは限りません。軸上に始点を置き、軸をまたぐ非対称な線を描くとその違いが見えます。</p>
      <div data-display="true" data-tex="|Gx|\\,|G_x|=|G|"></div>
      <p>始点を固定する操作が増えると、異なる始点の像の個数は減ります。点と筆跡の対称性を見比べてください。</p>
    </details>
    </section><section data-wallpaper hidden></section>`;
  const svg = root.querySelector('svg');
  const plane = root.querySelector('[data-plane]');
  const axes = root.querySelector('[data-axes]');
  const cloneLayer = root.querySelector('[data-clones]');
  const tips = root.querySelector('[data-stroke-tips]');
  const centers = root.querySelector('[data-centers]');
  const ink = root.querySelector('[data-source]');
  const inkHit = root.querySelector('[data-source-hit]');
  const anchor = root.querySelector('[data-anchor]');
  const keyCursor = root.querySelector('[data-cursor]');
  const observation = root.querySelector('.seed-observation');
  const replay = root.querySelector('[data-replay]');
  const wallpaper = mountWallpaper(root.querySelector('[data-wallpaper]'));
  const speed = root.querySelector('[data-speed]');

  let copies = [], summary;
  function draw(reveal = Infinity, rebuild = true) {
    if (rebuild) {
      const origin = seed[0];
      summary = orbit(n, mirror, radius(origin), Math.atan2(origin[1], origin[0]));
      root.dataset.orbit = summary.images.length;
      root.dataset.stabilizer = summary.stabilizer;
      axes.innerHTML = (mirror ? Array.from({ length: n }, (_, i) => {
        const endpoint = transformStroke([[252, 0]], 2 * n, i, false)[0];
        return `<path d="${line([endpoint.map(value => -value), endpoint])}"/>`;
      }).join('') : '');
      const paths = [];
      const diamond = ([x, y], kind) => `<path class="seed-tip-${kind}" d="M${x} ${y-5}l5 5-5 5-5-5Z"/>`;
      const marks = [diamond(seed.at(-1), 'original')];
      for (const reflected of mirror ? [false, true] : [false]) {
        for (let turn = 0; turn < n; turn++) {
          if (turn === 0 && !reflected) continue;
          const points = transformStroke(seed, n, turn, reflected);
          marks.push(diamond(points.at(-1), reflected ? 'reflection' : 'rotation'));
          paths.push(`<path class="${reflected ? 'seed-reflection' : 'seed-rotation'}" d="${line(points)}" pathLength="1"/>`);
        }
      }
      tips.innerHTML = marks.join('');
      cloneLayer.innerHTML = paths.join('');
      copies = [...cloneLayer.children];
      centers.innerHTML = summary.images.map(point => {
        const r = point.multiplicity > 1 ? 6 : 3;
        return `<circle cx="${point.x}" cy="${point.y}" r="${r}" class="${point.multiplicity > 1 ? 'seed-coincidence' : 'seed-image'}"/>`;
      }).join('');
      const path = line(seed);
      ink.setAttribute('d', path); inkHit.setAttribute('d', path);
      anchor.setAttribute('cx', origin[0]); anchor.setAttribute('cy', origin[1]);
      const [x, y] = cursor;
      keyCursor.setAttribute('d', `M${x - 8} ${y}H${x + 8}M${x} ${y - 8}V${y + 8}`);
    }
    root.dataset.reveal = Number.isFinite(reveal) ? reveal.toFixed(3) : 'complete';
    centers.style.visibility = Number.isFinite(reveal) ? 'hidden' : 'visible';
    copies.forEach((copy, i) => {
      const progress = i < revealFrom ? 1 : Math.min(1, reveal - (i - revealFrom) * .15);
      tips.children[i + 1].style.visibility = progress < 1 ? 'hidden' : 'visible';
      copy.style.visibility = progress <= 0 ? 'hidden' : 'visible';
      copy.setAttribute('stroke-dasharray', `${Math.max(0, progress)} 1`);
    });
    const { images, stabilizer, order } = summary;
    const message = Number.isFinite(reveal) ? (revealFrom ? '回転像を残したまま、鏡映像を重ねます。' : '金の筆跡から、回転像、次に鏡映像が現れます。')
      : stabilizer > 1 ? `${order}通りの操作で、始点は${images.length}か所。始点が重なっても線はどうでしょう。`
        : `始点は${images.length}か所。金の点を点線や中心へ運ぶと、像の重なりを調べられます。`;
    if (observation.textContent !== message) observation.textContent = message;
  }

  function finish() {
    cancelAnimationFrame(frame); frame = 0; elapsed = 0;
    revealFrom = 0;
    replay.textContent = '順に映す';
    draw();
  }
  function pause() {
    if (!frame) return;
    cancelAnimationFrame(frame); frame = 0;
    replay.textContent = '続きから';
  }
  function animate() {
    cancelAnimationFrame(frame);
    if (motion.matches) { finish(); return; }
    lastFrame = performance.now();
    replay.textContent = '一時停止';
    draw(elapsed / 345);
    const next = now => {
      elapsed += Math.max(0, now - lastFrame) * Number(speed.value);
      lastFrame = now;
      const reveal = elapsed / 345;
      const copyCount = n * (mirror ? 2 : 1) - 1;
      if (reveal >= (copyCount - revealFrom - 1) * .15 + 1) { finish(); return; }
      draw(reveal, false);
      frame = requestAnimationFrame(next);
    };
    frame = requestAnimationFrame(next);
  }
  function snapped(point) {
    if (radius(point) < 13) return [0, 0];
    if (!mirror) return point;
    const angle = Math.atan2(point[1], point[0]);
    const axis = Math.round(angle / (Math.PI / n)) * Math.PI / n;
    return Math.abs(angle - axis) < .034
      ? [radius(point) * Math.cos(axis), radius(point) * Math.sin(axis)] : point;
  }
  function bounded(point) {
    const scale = Math.min(1, 252 / radius(point));
    return point.map(value => value * scale);
  }
  function moveSeed(point, baseline = seed) {
    const [x, y] = snapped(bounded(point));
    const [oldX, oldY] = baseline[0];
    const moved = baseline.map(([px, py]) => [px + x - oldX, py + y - oldY]);
    if (moved.every(p => radius(p) <= 262)) seed = moved;
    cursor = [...seed[0]];
  }
  function coordinate(event) {
    const { x, y } = new DOMPoint(event.clientX, event.clientY).matrixTransform(plane.getScreenCTM().inverse());
    return bounded([x, y]);
  }
  function setSketching(value) {
    sketchKeys = value;
    svg.classList.toggle('is-sketching', value);
  }

  svg.addEventListener('pointerdown', event => {
    if (event.button !== 0 || gesture) return;
    svg.focus({ preventScroll: true });
    setSketching(false);
    const point = coordinate(event);
    const baseline = event.target === anchor || event.target === inkHit ? seed : null;
    if (!baseline) seed = [snapped(point)];
    gesture = { id: event.pointerId, start: point, baseline };
    svg.setPointerCapture(event.pointerId);
    finish();
  }, listen);
  svg.addEventListener('pointermove', event => {
    if (event.pointerId !== gesture?.id) return;
    const point = coordinate(event);
    if (gesture.baseline) {
      const start = gesture.baseline[0];
      moveSeed([start[0] + point[0] - gesture.start[0], start[1] + point[1] - gesture.start[1]], gesture.baseline);
    } else {
      const prev = seed.at(-1);
      if (Math.hypot(point[0] - prev[0], point[1] - prev[1]) < 2) return;
      // Keep SVG regeneration interactive on long strokes.
      if (seed.length < 800) seed.push(point);
    }
    draw();
  }, listen);
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) svg.addEventListener(type, event => {
    if (event.pointerId !== gesture?.id) return;
    const wasDrawing = !gesture.baseline;
    gesture = null;
    if (wasDrawing) { elapsed = 0; animate(); }
  }, listen);

  svg.addEventListener('keydown', event => {
    const offsets = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, 10], ArrowDown: [0, -10] };
    if (!Object.hasOwn(offsets, event.key) && ![' ', 'Enter', 'Home'].includes(event.key)) return;
    event.preventDefault();
    if (event.key === ' ' && !sketchKeys) {
      cursor = [...seed[0]];
      seed = [[...cursor]];
      setSketching(true); finish();
    } else if (event.key === 'Enter' && sketchKeys) {
      setSketching(false); elapsed = 0; animate();
    } else if (event.key === 'Home') {
      if (sketchKeys && seed.length < 800) { cursor = [0, 0]; seed.push(cursor); }
      else moveSeed([0, 0]);
      finish();
    } else if (Object.hasOwn(offsets, event.key)) {
      const [dx, dy] = offsets[event.key];
      const point = [cursor[0] + dx, cursor[1] + dy];
      if (sketchKeys && seed.length < 800) { cursor = bounded(point); seed.push(cursor); }
      else if (!sketchKeys) moveSeed(point);
      finish();
    }
  }, listen);
  root.querySelector('[data-n]').addEventListener('input', event => {
    n = Number(event.target.value); root.querySelector('[data-n-output]').value = n; elapsed = revealFrom = 0; animate();
  }, listen);
  root.querySelector('[data-mirror]').addEventListener('change', event => {
    mirror = event.target.checked;
    if (!mirror) { finish(); return; }
    elapsed = 0;
    revealFrom = n - 1;
    animate();
  }, listen);
  root.querySelector('[data-reset]').addEventListener('click', () => {
    seed = original.map(point => [...point]); cursor = [...original[0]];
    n = 6; mirror = true; setSketching(false);
    root.querySelector('[data-n]').value = n; root.querySelector('[data-n-output]').value = n;
    root.querySelector('[data-mirror]').checked = mirror; finish();
  }, listen);
  replay.addEventListener('click', () => { if (frame) pause(); else animate(); }, listen);
  motion.addEventListener('change', finish, listen);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); }, listen);
  root.querySelectorAll('[data-seed-mode]').forEach(button => button.addEventListener('click', () => {
    const showWall = button.dataset.seedMode === 'wallpaper';
    root.querySelector('[data-radial]').hidden = showWall;
    root.querySelector('[data-wallpaper]').hidden = !showWall;
    for (const item of root.querySelectorAll('[data-seed-mode]')) item.setAttribute('aria-pressed', String(item === button));
    if (showWall) pause(); else wallpaper.pause();
  }, listen));
  await math.render(root);
  draw();
  root.dataset.ready = 'true';
  return { destroy() { cancelAnimationFrame(frame); wallpaper.destroy(); events.abort(); root.replaceChildren(); delete root.dataset.ready; } };
}
