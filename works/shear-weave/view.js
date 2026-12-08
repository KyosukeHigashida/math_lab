import { matrix, apply, cell } from './model.js';

let nextPattern = 0;
const labels = { x: '横ずれ', y: '縦ずれ' };
const vertices = { x: [0, 1], y: [1, 0] };
const clamp = value => Math.max(-1, Math.min(1, value));
const polygon = points => points.map(point => point.join(',')).join(' ');

export async function mount(root, { math = window.SiteMath } = {}) {
  await math.ready;
  const events = new AbortController();
  const listen = { signal: events.signal };
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const patternId = `shear-threads-${++nextPattern}`;
  let a = .6, b = .5, order = 'xy', frame = 0, elapsed = 0, lastFrame = 0;
  let drag = null, ordering = null;
  root.innerHTML = `
    <svg class="shear-cloth" viewBox="0 0 720 455" role="group" aria-label="面積を保つ二つのせん断を重ねた織り目">
      <defs><pattern id="${patternId}" width="2" height="2" patternUnits="userSpaceOnUse">
        <rect width="2" height="2" fill="#f5ead5"/>
        <path d="M0 0H1V1H0ZM1 1H2V2H1Z" fill="#dbe8dc"/>
        <path d="M0 .5Q.5 -.13 1 .5Q.5 1.13 0 .5ZM1 1.5Q1.5 .87 2 1.5Q1.5 2.13 1 1.5Z" fill="#407267"/>
        <path d="M1 .5Q1.5 -.13 2 .5Q1.5 1.13 1 .5ZM0 1.5Q.5 .87 1 1.5Q.5 2.13 0 1.5Z" fill="#b78452"/>
        <path d="M.5 0Q1.09 .5 .5 1Q-.09 .5 .5 0ZM1.5 0Q2.09 .5 1.5 1Q.91 .5 1.5 0ZM.5 1Q1.09 1.5 .5 2Q-.09 1.5 .5 1ZM1.5 1Q2.09 1.5 1.5 2Q.91 1.5 1.5 1Z" fill="none" stroke="#fffdf5" stroke-width=".025"/>
        <path d="M1 0V2M0 1H2" fill="none" stroke="#71806e" stroke-width=".009"/>
      </pattern></defs>
      <g data-plane transform="translate(345 278) scale(103 -103)">
        <rect data-fabric x="-20" y="-20" width="40" height="40" fill="url(#${patternId})"/>
        <polygon data-other class="shear-other"/>
        <polygon data-unit class="shear-unit"/>
        <path data-link class="shear-link"/>
        <g data-handle="x" tabindex="0" role="slider" aria-label="横ずれを調整" aria-valuemin="-1" aria-valuemax="1"><circle class="shear-hit" r=".21"/><circle r=".1" class="shear-grip"/><path d="M-.06 0H.06M-.035 -.025L-.06 0-.035 .025M.035 -.025L.06 0 .035 .025"/></g>
        <g data-handle="y" tabindex="0" role="slider" aria-label="縦ずれを調整" aria-valuemin="-1" aria-valuemax="1" aria-orientation="vertical"><circle class="shear-hit" r=".21"/><circle r=".1" class="shear-grip"/><path d="M0 -.06V.06M-.025 -.035L0 -.06 .025 -.035M-.025 .035L0 .06 .025 .035"/></g>
      </g>
    </svg>
    <p class="shear-observation" aria-live="polite"></p>
    <div class="shear-sequence" role="group" aria-label="せん断の合成順。どちらかの図形をもう一方へドラッグ。キーボードでは矢印かスペース。">
      <svg data-tile="0" viewBox="0 0 125 77" tabindex="0" role="button"></svg><span aria-hidden="true">→</span>
      <svg data-tile="1" viewBox="0 0 125 77" tabindex="0" role="button"></svg>
    </div>
    <div class="shear-tools"><button type="button" data-replay>順に見る</button><label>速さ <select data-speed><option value=".5">ゆっくり</option><option value="1" selected>標準</option><option value="2">速く</option></select></label><button type="button" data-reset>初期状態へ</button></div>
    <p class="shear-key">金の枠が現在の一マス、白い破線が逆順の一マス。小さい図を入れ替えると、順序が変わります。</p>
    <details><summary>織り目の中の数学</summary>
      <p>横ずれは高さに比例し、縦ずれは横位置に比例します。二番目のずれは、一番目で変更された座標を使います。どちらのずれも面積を保ちます。一方を零にすると、順序が違っても二つの枠は重なります。</p>
      <div data-display="true" data-tex="\\det(S_y S_x)=\\det(S_x S_y)=1"></div>
    </details>`;
  const svg = root.querySelector('.shear-cloth');
  const plane = root.querySelector('[data-plane]');
  const fabric = root.querySelector('[data-fabric]');
  const observation = root.querySelector('.shear-observation');
  const handles = Object.fromEntries([...root.querySelectorAll('[data-handle]')].map(node => [node.dataset.handle, node]));
  const tiles = [...root.querySelectorAll('[data-tile]')];
  const replay = root.querySelector('[data-replay]');
  const speed = root.querySelector('[data-speed]');

  function draw(current = matrix(a, b, order), phase = '') {
    root.dataset.order = order;
    root.dataset.matrix = current.join(',');
    root.dataset.phase = phase;
    const [xx, xy, yx, yy] = current;
    fabric.setAttribute('transform', `matrix(${xx} ${yx} ${xy} ${yy} 0 0)`);
    const other = matrix(a, b, order === 'xy' ? 'yx' : 'xy');
    root.querySelector('[data-unit]').setAttribute('points', polygon(cell(current)));
    root.querySelector('[data-other]').setAttribute('points', polygon(cell(other)));
    root.querySelector('[data-link]').setAttribute('d', `M${apply(other, [1, 1]).join(' ')}L${apply(current, [1, 1]).join(' ')}`);
    for (const name of ['x', 'y']) {
      handles[name].setAttribute('transform', `translate(${apply(current, vertices[name]).join(' ')})`);
      handles[name].setAttribute('aria-valuenow', (name === 'x' ? a : b).toFixed(2));
    }
    for (const [i, tile] of tiles.entries()) {
      const type = order[i];
      const step = type === 'x' ? matrix(a, 0, 'xy') : matrix(0, b, 'xy');
      tile.innerHTML = `<g transform="translate(55 52) scale(21 -21)"><polygon class="shear-tile-source" points="0,0 1,0 1,1 0,1"/><polygon class="shear-tile-shape" points="${polygon(cell(step))}"/></g><text x="62.5" y="68">${labels[type]}</text>`;
      tile.setAttribute('aria-label', `${i + 1}番目の${labels[type]}。矢印・スペースで交換`);
      tile.classList.toggle('current', phase === type);
    }
    const description = phase ? `${labels[phase]}で布を動かしています。`
      : a === 0 || b === 0 ? '二つの金・白の枠が重なりました。一方のずれがゼロです。'
        : `${labels[order[0]]}から${labels[order[1]]}へ。逆順とは形が違い、面積は等しい。`;
    if (observation.textContent !== description) observation.textContent = description;
  }

  function animate(restart = true) {
    cancelAnimationFrame(frame);
    if (motion.matches) { finish(); return; }
    if (restart) elapsed = 0;
    lastFrame = performance.now();
    replay.textContent = '一時停止';
    function next(now) {
      elapsed += Math.max(0, now - lastFrame) * Number(speed.value);
      lastFrame = now;
      const time = Math.min(2, elapsed / 560);
      if (time >= 2) { finish(); return; }
      const first = Math.min(1, time);
      const second = Math.max(0, time - 1);
      draw(matrix(a * (order === 'xy' ? first : second), b * (order === 'xy' ? second : first), order), order[time < 1 ? 0 : 1]);
      frame = requestAnimationFrame(next);
    }
    frame = requestAnimationFrame(next);
  }

  function pause() {
    if (!frame) return;
    cancelAnimationFrame(frame);
    frame = 0;
    replay.textContent = '続きから';
  }

  function finish() {
    cancelAnimationFrame(frame);
    frame = 0;
    elapsed = 0;
    replay.textContent = '順に見る';
    draw();
  }
  function swap() { order = order === 'xy' ? 'yx' : 'xy'; animate(); }
  function coordinate(event) {
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(plane.getScreenCTM().inverse());
    return [point.x, point.y];
  }
  const round = value => Math.round(clamp(value) * 100) / 100;
  function amount(name, value) { if (name === 'x') a = round(value); else b = round(value); finish(); }

  for (const [name, handle] of Object.entries(handles)) {
    handle.addEventListener('pointerdown', event => {
      if (event.button !== 0 || drag) return;
      finish();
      handle.focus();
      const vector = name === 'x' ? [1, order === 'xy' ? b : 0] : [order === 'yx' ? a : 0, 1];
      drag = { name, id: event.pointerId, start: coordinate(event), vector, initial: name === 'x' ? a : b };
      svg.setPointerCapture(event.pointerId);
    }, listen);
    handle.addEventListener('keydown', event => {
      const direction = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[event.key];
      if (!direction && event.key !== 'Home') return;
      event.preventDefault();
      amount(name, event.key === 'Home' ? 0 : (name === 'x' ? a : b) + direction * .05);
    }, listen);
  }
  svg.addEventListener('pointermove', event => {
    if (event.pointerId !== drag?.id) return;
    const [x, y] = coordinate(event);
    const [dx, dy] = drag.vector;
    const displacement = ((x - drag.start[0]) * dx + (y - drag.start[1]) * dy) / (dx * dx + dy * dy);
    amount(drag.name, drag.initial + displacement);
  }, listen);
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) svg.addEventListener(type, event => {
    if (drag?.id === event.pointerId) drag = null;
  }, listen);

  for (const [i, tile] of tiles.entries()) {
    tile.addEventListener('pointerdown', event => {
      if (event.button !== 0 || ordering) return;
      ordering = { id: event.pointerId, start: event.clientX };
      tile.setPointerCapture(event.pointerId);
      tile.classList.add('moving');
    }, listen);
    tile.addEventListener('pointerup', event => {
      if (ordering?.id !== event.pointerId) return;
      const other = tiles[1 - i].getBoundingClientRect();
      const droppedOnOther = event.clientX >= other.left && event.clientX <= other.right
        && event.clientY >= other.top && event.clientY <= other.bottom;
      const tapped = Math.abs(event.clientX - ordering.start) < 5;
      if (droppedOnOther || tapped) swap();
      ordering = null; tile.classList.remove('moving');
    }, listen);
    for (const type of ['pointercancel', 'lostpointercapture']) tile.addEventListener(type, event => {
      if (ordering?.id !== event.pointerId) return;
      ordering = null; tile.classList.remove('moving');
    }, listen);
    tile.addEventListener('keydown', event => {
      if (!['ArrowLeft', 'ArrowRight', ' ', 'Enter'].includes(event.key)) return;
      event.preventDefault(); swap();
    }, listen);
  }

  replay.addEventListener('click', () => {
    if (frame) pause(); else animate(elapsed === 0);
  }, listen);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); }, listen);
  root.querySelector('[data-reset]').addEventListener('click', () => { a = .6; b = .5; order = 'xy'; finish(); }, listen);
  motion.addEventListener('change', finish, listen);
  await math.render(root);
  draw();
  root.dataset.ready = 'true';
  return { destroy() { cancelAnimationFrame(frame); events.abort(); root.replaceChildren(); delete root.dataset.ready; } };
}
