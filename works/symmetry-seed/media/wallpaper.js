import { foldWallpaperStroke, fundamentalRegion, p4Region, projectFundamental, wallpaperStroke, wallpaperStrokeDistance } from '../model.js';

let nextMotifId = 0;
const inkColors = { amber: '#eac477', mint: '#a9d0ba', rose: '#e79992', cream: '#f6edce' };
const paperColors = { amber: '#825521', mint: '#276960', rose: '#9a514c', cream: '#4d5142' };
const sample = () => [
  { color: 'amber', width: .022, points: [[.10,.04],[.14,.04],[.18,.055],[.23,.105],[.28,.16],[.34,.19],[.39,.185],[.43,.16]] },
  { color: 'mint', width: .012, points: [[.32,.065],[.38,.074],[.44,.10],[.50,.14]] },
];
const editorScale = 520;
const editorMargin = 18;
const trace = points => points.map(([x, y]) => `${x.toFixed(4)},${y.toFixed(4)}`).join(' ');
const editPoints = points => points.map(([x, y]) => [editorMargin + x * editorScale, editorMargin + y * editorScale]);

function strokeMarkup(points, color, width, attributes = '') {
  if (points.length === 1) {
    const [x, y] = points[0];
    return `<circle cx="${x}" cy="${y}" r="${width / 2}" fill="${color}" ${attributes}/>`;
  }
  return `<polyline points="${trace(points)}" pathLength="1" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${attributes}/>`;
}

export function mountWallpaper(section) {
  const events = new AbortController();
  const listen = { signal: events.signal };
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const motif = `wallpaper-motif-${++nextMotifId}`;
  section.innerHTML = `
    <p class="wallpaper-instruction">金色の領域に描こう。色や太さの違う筆跡を重ねて、つながる壁紙をつくれます。</p>
    <div class="wallpaper-controls" role="group" aria-label="作画の設定">
      <label>壁紙群 <select data-wall-group><option value="p4m">p4m · 回転と鏡映</option><option value="p4">p4 · 回転</option></select></label>
      <label>色 <select data-wall-color><option value="amber">金</option><option value="mint">緑</option><option value="rose">紅</option><option value="cream">白</option></select></label>
      <label>太さ <select data-wall-width><option value=".012">細</option><option value=".022" selected>中</option><option value=".038">太</option></select></label>
      <label><input type="checkbox" data-wall-erase> 筆跡を消す</label>
      <button type="button" data-wall-undo>元に戻す</button>
    </div><p class="wallpaper-mapping">p4mでは、正方形の対角線より下にある筆跡を上へ折り返して映します。</p>
    <div class="wallpaper-grid">
      <div class="wallpaper-study"><figure><figcaption>基本領域に描く</figcaption>
        <svg viewBox="0 0 296 296" tabindex="0" role="application" aria-label="壁紙の基本領域。矢印で位置を動かし、スペースで描き始め、Enterで描き終えます。" data-wall-editor>
          <polygon data-editor-region class="wallpaper-region"/>
          <g data-wall-ink class="wallpaper-ink"></g>
          <circle data-wall-cursor class="wallpaper-cursor" r="5"/>
        </svg>
      </figure>
      <figure><figcaption>作用を映した一マス</figcaption>
        <svg viewBox="-.55 -.55 1.1 1.1" role="img" aria-label="一マスの各三角形に映った筆跡" data-wall-study>
          <rect x="-.5" y="-.5" width="1" height="1" class="wallpaper-background"/>
          <path d="M-.5 0H.5M0 -.5V.5M-.5 -.5L.5 .5M-.5 .5L.5 -.5" class="wallpaper-guides"/>
          <polygon data-wall-region class="wallpaper-region-result"/>
          <use href="#${motif}"/><g data-study-tip></g>
        </svg>
      </figure></div>
      <figure><figcaption>平行移動で広がる模様</figcaption>
        <svg viewBox="-2.5 -2.5 5 5" role="img" aria-label="回転、鏡映、平行移動で敷き詰めた壁紙" data-wall-result>
          <defs><g id="${motif}" data-wall-unit></g></defs>
          <rect x="-2.5" y="-2.5" width="5" height="5" class="wallpaper-background"/>
          <g data-wall-copies></g>
          <rect x="-.5" y="-.5" width="1" height="1" class="wallpaper-square"/>
          <polygon data-wall-region class="wallpaper-region-result"/>
          <g data-wall-tip></g>
        </svg>
      </figure>
    </div>
    <p class="wallpaper-note" role="status">三角形が一つの基本領域。破線の正方形は、同じ模様を平行移動する単位です。</p>
    <div class="seed-tools"><button type="button" data-wall-replay>広がりを再生</button><label>速さ <select data-wall-speed><option value=".5">ゆっくり</option><option value="1" selected>標準</option><option value="2">速く</option></select></label><button type="button" data-wall-zoom aria-pressed="false">模様を大きく見る</button><button type="button" data-wall-clear>白紙にする</button><button type="button" data-wall-reset>初めの筆跡へ</button></div>
    <details><summary>壁紙模様の中の数学</summary>
      <p>正方格子の壁紙群 p4 は、四分の一回転で小正方形を4か所へ移します。p4m はこれに鏡映を加えるため、三角形の像8つで同じ一マスを埋めます。どちらも縦横に整数だけ平行移動し、平面全体を敷き詰めます。群を切り替えても同じ座標の筆跡を保ち、p4m では対角線からはみ出す側を折り返します。</p>
      <p>基本領域の内部は平面上の位置の代表を一つずつ取り、境界には像が重なる点があります。表示は25マスの窓ですが、平行移動の軌道は無限です。消す操作は触れた線一本とそのすべての像を取り除きます。</p>
    </details>`;
  const editor = section.querySelector('[data-wall-editor]');
  const unit = section.querySelector('[data-wall-unit]');
  const copies = section.querySelector('[data-wall-copies]');
  const ink = section.querySelector('[data-wall-ink]');
  const keyCursor = section.querySelector('[data-wall-cursor]');
  const replay = section.querySelector('[data-wall-replay]');
  const note = section.querySelector('.wallpaper-note');
  const speed = section.querySelector('[data-wall-speed]');
  const group = section.querySelector('[data-wall-group]');
  const color = section.querySelector('[data-wall-color]');
  const width = section.querySelector('[data-wall-width]');
  const eraser = section.querySelector('[data-wall-erase]');
  const undo = section.querySelector('[data-wall-undo]');
  const zoom = section.querySelector('[data-wall-zoom]');
  const stageTime = 790;
  let motifPaths = [];
  let strokes = sample(), history = [], active = null;
  let cursor = [...strokes[0].points[0]], pointer = null, sketching = false, frame = 0, elapsed = 0, lastFrame = 0;
  const mirrored = () => group.value === 'p4m';
  const visiblePoints = points => mirrored() ? foldWallpaperStroke(points) : points;
  const region = () => mirrored() ? fundamentalRegion : p4Region;
  const constrain = value => Math.min(.5, Math.max(0, value));
  const restrict = point => mirrored() ? projectFundamental(point) : point.map(constrain);
  const remember = () => { history.push(strokes); if (history.length > 40) history.shift(); };
  const tiles = [];
  for (let row = -2; row <= 2; row++) for (let column = -2; column <= 2; column++) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    node.setAttribute('href', `#${motif}`);
    node.setAttribute('transform', `translate(${column} ${row})`);
    copies.append(node);
    tiles.push({ node, order: Math.abs(column) + Math.abs(row) });
  }

  function markTip() {
    const tip = strokes.length ? visiblePoints(strokes.at(-1).points).at(-1) : null;
    if (!tip) {
      section.querySelector('[data-study-tip]').replaceChildren();
      section.querySelector('[data-wall-tip]').replaceChildren();
      section.dataset.wallBoundary = 'interior';
      return;
    }
    const marks = [];
    for (const reflected of mirrored() ? [false, true] : [false]) for (let turn = 0; turn < 4; turn++) {
      const [[x, y]] = wallpaperStroke([tip], turn, reflected, 0, 0);
      marks.push({ x, y, reflected, boundary: Math.abs(Math.max(Math.abs(x), Math.abs(y)) - .5) < 1e-6 });
    }
    const study = section.querySelector('[data-study-tip]');
    const pattern = section.querySelector('[data-wall-tip]');
    study.innerHTML = marks.map(({ x, y, reflected }) => reflected
      ? `<rect x="${x - .014}" y="${y - .014}" width=".028" height=".028" fill="#c3e8c8" stroke="#164640" stroke-width=".007"/>`
      : `<circle cx="${x}" cy="${y}" r=".018" fill="#f5d387" stroke="#164640" stroke-width=".008"/>`).join('');
    pattern.innerHTML = marks.filter(mark => mark.boundary).map(({ x, y }) => `<circle cx="${x}" cy="${y}" r=".047" fill="none" stroke="#fff3d0" stroke-width=".016"/>`).join('');
    section.dataset.wallBoundary = marks.some(mark => mark.boundary) ? 'shared' : 'interior';
  }
  function draw() {
    section.dataset.wallGroup = group.value;
    section.dataset.strokeCount = String(strokes.length);
    undo.disabled = !history.length;
    editor.querySelector('[data-editor-region]').setAttribute('points', trace(editPoints(region())));
    section.querySelectorAll('[data-wall-region]').forEach(node => node.setAttribute('points', trace(region())));
    ink.innerHTML = strokes.map(stroke => strokeMarkup(editPoints(visiblePoints(stroke.points)), paperColors[stroke.color], stroke.width * editorScale)).join('');
    const [x, y] = editPoints([cursor])[0];
    keyCursor.setAttribute('cx', x); keyCursor.setAttribute('cy', y);
    const paths = [];
    for (const reflected of mirrored() ? [false, true] : [false]) for (let turn = 0; turn < 4; turn++) {
      for (const stroke of strokes) {
        const points = wallpaperStroke(visiblePoints(stroke.points), turn, reflected, 0, 0);
        paths.push(strokeMarkup(points, inkColors[stroke.color], stroke.width, `data-operation="${turn + (reflected ? 4 : 0)}"`));
      }
    }
    unit.innerHTML = paths.join('');
    motifPaths = [...unit.children];
    markTip();
  }
  function reveal(time) {
    const translationStart = mirrored() ? stageTime : 390;
    const stage = time === Infinity ? 'complete' : time < 390 ? 'rotation' : time < translationStart ? 'mirror' : 'translation';
    for (const path of motifPaths) {
      const i = Number(path.dataset.operation);
      const start = i < 4 ? i * 53 : 390 + (i - 4) * 53;
      const progress = i === 0 ? 1 : Math.min(1, Math.max(0, (time - start) / 200));
      if (path.localName === 'circle') path.setAttribute('opacity', progress);
      else {
        path.setAttribute('stroke-dasharray', `${progress} 1`);
        path.setAttribute('opacity', progress > 0 ? '1' : '0');
      }
    }
    for (const tile of tiles) {
      const progress = tile.order === 0 ? 1 : Math.min(1, Math.max(0, (time - translationStart - (tile.order - 1) * 130) / 140));
      tile.node.setAttribute('opacity', progress);
    }
    section.dataset.wallPhase = stage;
    section.querySelector('[data-study-tip]').style.visibility = stage === 'complete' ? 'visible' : 'hidden';
    section.querySelector('[data-wall-tip]').style.visibility = stage === 'complete' ? 'visible' : 'hidden';
    const text = stage === 'rotation' ? '元の線から、回転像が生まれます。'
      : stage === 'mirror' ? '鏡映像を加えて、一マスができました。'
        : stage === 'translation' ? '出来上がった一マスを、上下左右へ繰り返します。'
          : section.dataset.wallBoundary === 'shared' ? '筆先がマスの辺にあります。明るい輪の位置で隣のマスの筆先がつながります。'
            : '丸は回転の筆先、四角は鏡映の筆先。白い破線の正方形が繰り返す一マスです。';
    if (note.textContent !== text) note.textContent = text;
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
      elapsed += (now - lastFrame) * Number(speed.value); lastFrame = now;
      if (elapsed >= (mirrored() ? 1340 : 940)) { finish(); return; }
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
    return restrict([(p.x - editorMargin) / editorScale, (p.y - editorMargin) / editorScale]);
  }
  function start(point) {
    if (strokes.length >= 72) { note.textContent = '72本まで描けます。不要な線を消して描き足そう。'; return; }
    remember();
    active = { points: [point], color: color.value, width: Number(width.value) };
    strokes = [...strokes, active];
  }
  function add(point) {
    if (!active || active.points.length >= 600 || Math.hypot(point[0] - active.points.at(-1)[0], point[1] - active.points.at(-1)[1]) < .002) return;
    active.points.push(point); cursor = point;
  }
  function erase(point, save) {
    const index = strokes.findLastIndex(stroke => wallpaperStrokeDistance(visiblePoints(stroke.points), point) <= stroke.width / 2 + .019);
    if (index < 0) return false;
    if (save) remember();
    strokes = strokes.filter((_, i) => i !== index);
    return true;
  }
  let erasedDuringDrag = false;
  editor.addEventListener('pointerdown', event => {
    if (event.button !== 0 || pointer !== null) return;
    pointer = event.pointerId; editor.setPointerCapture(pointer); editor.focus({ preventScroll: true });
    cursor = point(event); sketching = false; active = null;
    erasedDuringDrag = eraser.checked && erase(cursor, true);
    if (!eraser.checked) start(cursor);
    draw(); finish();
  }, listen);
  editor.addEventListener('pointermove', event => {
    if (pointer !== event.pointerId) return;
    cursor = point(event);
    if (eraser.checked) erasedDuringDrag = erase(cursor, !erasedDuringDrag) || erasedDuringDrag;
    else add(cursor);
    draw(); reveal(Infinity);
  }, listen);
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) editor.addEventListener(type, event => {
    if (pointer !== event.pointerId) return;
    pointer = null;
    if (active?.points.length > 1) animate();
    active = null;
  }, listen);
  editor.addEventListener('keydown', event => {
    const offsets = { ArrowLeft: [-.02, 0], ArrowRight: [.02, 0], ArrowUp: [0, -.02], ArrowDown: [0, .02] };
    if (!Object.hasOwn(offsets, event.key) && ![' ', 'Enter'].includes(event.key)) return;
    event.preventDefault();
    if (event.key === ' ') {
      if (eraser.checked) erase(cursor, true);
      else { start(cursor); sketching = true; }
      draw(); finish();
    } else if (event.key === 'Enter') {
      if (sketching) { sketching = false; active = null; animate(); }
    } else {
      const [x, y] = offsets[event.key];
      cursor = restrict([cursor[0] + x, cursor[1] + y]);
      if (sketching) add(cursor);
      draw(); reveal(Infinity);
    }
  }, listen);
  group.addEventListener('change', () => {
    cursor = restrict(cursor);
    section.querySelector('.wallpaper-mapping').textContent = mirrored() ? 'p4mでは、正方形の対角線より下にある筆跡を上へ折り返して映します。' : 'p4では同じ座標の筆跡を折り返さず、四分の一回転だけで一マスをつくります。';
    draw(); finish();
  }, listen);
  undo.addEventListener('click', () => { if (history.length) { strokes = history.pop(); active = null; sketching = false; draw(); finish(); } }, listen);
  zoom.addEventListener('click', () => {
    const enlarged = section.classList.toggle('wallpaper-enlarged');
    zoom.setAttribute('aria-pressed', String(enlarged));
    zoom.textContent = enlarged ? '制作に戻る' : '模様を大きく見る';
  }, listen);
  section.querySelector('[data-wall-clear]').addEventListener('click', () => { remember(); strokes = []; active = null; sketching = false; draw(); finish(); }, listen);
  replay.addEventListener('click', () => { if (frame) pause(); else animate(); }, listen);
  section.querySelector('[data-wall-reset]').addEventListener('click', () => {
    remember(); strokes = sample(); cursor = strokes[0].points[0]; active = null; sketching = false; draw(); finish();
  }, listen);
  motion.addEventListener('change', finish, listen);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); }, listen);
  draw(); finish();
  return { pause, destroy() { finish(); events.abort(); } };
}
