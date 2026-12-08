import { fundamentalRegion, projectFundamental, wallpaperStroke } from '../model.js';

let nextMotifId = 0;
const sample = [[.10,.04],[.14,.04],[.18,.055],[.23,.105],[.28,.16],[.34,.19],[.39,.185],[.43,.16]];
const editorScale = 520;
const editorMargin = 18;
const trace = points => points.map(([x, y]) => `${x.toFixed(4)},${y.toFixed(4)}`).join(' ');
const editPoints = points => points.map(([x, y]) => [editorMargin + x * editorScale, editorMargin + y * editorScale]);

export function mountWallpaper(section) {
  const events = new AbortController();
  const listen = { signal: events.signal };
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const motif = `wallpaper-motif-${++nextMotifId}`;
  section.innerHTML = `
    <p class="wallpaper-instruction">金色の三角形に線を描こう。同じ筆跡が鏡映と回転で一マスを満たし、そのマスが隣へ続きます。</p>
    <div class="wallpaper-grid">
      <figure><figcaption>基本領域</figcaption>
        <svg viewBox="0 0 296 296" tabindex="0" role="application" aria-label="壁紙の基本領域。矢印で位置を動かし、スペースで描き始め、Enterで描き終えます。" data-wall-editor>
          <polygon points="${trace(editPoints(fundamentalRegion))}" class="wallpaper-region"/>
          <polyline data-wall-ink class="wallpaper-ink"/>
          <circle data-wall-cursor class="wallpaper-cursor" r="5"/>
        </svg>
      </figure>
      <figure><figcaption>平面の一部</figcaption>
        <svg viewBox="-2.5 -2.5 5 5" role="img" aria-label="回転、鏡映、平行移動で敷き詰めた壁紙" data-wall-result>
          <defs><g id="${motif}" data-wall-unit></g></defs>
          <rect x="-2.5" y="-2.5" width="5" height="5" class="wallpaper-background"/>
          <g data-wall-copies></g>
          <rect x="-.5" y="-.5" width="1" height="1" class="wallpaper-square"/>
          <polygon points="${trace(fundamentalRegion)}" class="wallpaper-region-result"/>
        </svg>
      </figure>
    </div>
    <p class="wallpaper-note" role="status">三角形が一つの基本領域。破線の正方形は、同じ模様を平行移動する単位です。</p>
    <div class="seed-tools"><button type="button" data-wall-replay>広がりを再生</button><button type="button" data-wall-reset>初めの筆跡へ</button></div>
    <details><summary>壁紙模様の中の数学</summary>
      <p>正方格子の壁紙群 p4m を使います。横軸での鏡映と4分の1回転で三角形を8か所へ移すと一つの正方形が埋まり、縦横に整数だけ平行移動して平面全体を敷き詰めます。丸い模様の回転・鏡映だけなら軌道は有限ですが、壁紙では平行移動するため、点の軌道は無限です。</p>
      <p>三角形の内部は平面上の位置の代表を一つずつ取り、辺や頂点では複数の操作の像が重なります。ここに表示している正方形は25マスです。</p>
    </details>`;
  const editor = section.querySelector('[data-wall-editor]');
  const unit = section.querySelector('[data-wall-unit]');
  const copies = section.querySelector('[data-wall-copies]');
  const ink = section.querySelector('[data-wall-ink]');
  const keyCursor = section.querySelector('[data-wall-cursor]');
  const replay = section.querySelector('[data-wall-replay]');
  let seed = sample.map(point => [...point]);
  let cursor = [...seed[0]], pointer = null, sketching = false, frame = 0, elapsed = 0, lastFrame = 0;
  const tiles = [];
  for (let row = -2; row <= 2; row++) for (let column = -2; column <= 2; column++) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    node.setAttribute('href', `#${motif}`);
    node.setAttribute('transform', `translate(${column} ${row})`);
    copies.append(node);
    tiles.push({ node, order: Math.abs(column) + Math.abs(row) });
  }

  function draw() {
    ink.setAttribute('points', trace(editPoints(seed)));
    const [x, y] = editPoints([cursor])[0];
    keyCursor.setAttribute('cx', x); keyCursor.setAttribute('cy', y);
    const paths = [];
    for (const reflected of [false, true]) for (let turn = 0; turn < 4; turn++) {
      paths.push(`<polyline points="${trace(wallpaperStroke(seed, turn, reflected, 0, 0))}" fill="none" stroke="${reflected ? '#b5d4ba' : '#f0c879'}" stroke-width=".024" stroke-linecap="round" stroke-linejoin="round"/>`);
    }
    unit.innerHTML = paths.join('');
  }
  function reveal(time) {
    for (const tile of tiles) {
      const progress = Math.min(1, Math.max(0, (time - tile.order * 150) / 160));
      tile.node.setAttribute('opacity', progress);
    }
    section.dataset.wallPhase = time === Infinity ? 'complete' : 'growing';
  }
  function finish() {
    cancelAnimationFrame(frame); frame = 0; elapsed = 0;
    replay.textContent = '広がりを再生'; reveal(Infinity);
  }
  function animate() {
    if (motion.matches) { finish(); return; }
    lastFrame = performance.now();
    replay.textContent = '一時停止'; reveal(elapsed);
    const next = now => {
      elapsed += now - lastFrame; lastFrame = now;
      if (elapsed >= 760) { finish(); return; }
      reveal(elapsed); frame = requestAnimationFrame(next);
    };
    frame = requestAnimationFrame(next);
  }
  function pause() {
    if (!frame) return;
    cancelAnimationFrame(frame); frame = 0; replay.textContent = '続きから';
  }
  function point(event) {
    const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(editor.getScreenCTM().inverse());
    return projectFundamental([(p.x - editorMargin) / editorScale, (p.y - editorMargin) / editorScale]);
  }
  function add(point) {
    if (seed.length >= 600 || Math.hypot(point[0] - seed.at(-1)[0], point[1] - seed.at(-1)[1]) < .002) return;
    seed.push(point); cursor = point; draw();
  }
  editor.addEventListener('pointerdown', event => {
    if (event.button !== 0 || pointer !== null) return;
    pointer = event.pointerId; editor.setPointerCapture(pointer); editor.focus({ preventScroll: true });
    cursor = point(event); seed = [cursor]; sketching = false; finish(); draw();
  }, listen);
  editor.addEventListener('pointermove', event => { if (pointer === event.pointerId) add(point(event)); }, listen);
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) editor.addEventListener(type, event => {
    if (pointer !== event.pointerId) return;
    pointer = null; if (seed.length > 1) animate();
  }, listen);
  editor.addEventListener('keydown', event => {
    const offsets = { ArrowLeft: [-.02, 0], ArrowRight: [.02, 0], ArrowUp: [0, -.02], ArrowDown: [0, .02] };
    if (!Object.hasOwn(offsets, event.key) && ![' ', 'Enter'].includes(event.key)) return;
    event.preventDefault();
    if (event.key === ' ') { seed = [cursor]; sketching = true; finish(); }
    else if (event.key === 'Enter') { if (sketching) { sketching = false; animate(); } }
    else {
      const [x, y] = offsets[event.key];
      cursor = projectFundamental([cursor[0] + x, cursor[1] + y]);
      if (sketching) add(cursor);
    }
    draw();
  }, listen);
  replay.addEventListener('click', () => { if (frame) pause(); else animate(); }, listen);
  section.querySelector('[data-wall-reset]').addEventListener('click', () => {
    seed = sample.map(point => [...point]); cursor = seed[0]; sketching = false; finish(); draw();
  }, listen);
  motion.addEventListener('change', finish, listen);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); }, listen);
  draw(); finish();
  return { pause, destroy() { finish(); events.abort(); } };
}
