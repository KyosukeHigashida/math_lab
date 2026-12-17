import { apply, cell, composeShears, shearHandle } from './model.js';

let nextPattern = 0;
const labels = { x: '横ずれ', y: '縦ずれ' };
const initial = () => [{ axis: 'x', amount: .6 }, { axis: 'y', amount: .5 }];
const maxSteps = 6;
const clamp = value => Math.max(-1, Math.min(1, value));
const polygon = points => points.map(point => point.join(',')).join(' ');

export async function mount(root, { math = window.SiteMath } = {}) {
  await math.ready;
  const events = new AbortController();
  const listen = { signal: events.signal };
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const patternId = `shear-threads-${++nextPattern}`;
  root.innerHTML = `
    <div class="shear-design-control"><button type="button" data-studio aria-pressed="false">一マスの図柄を描く</button></div>
    <div class="shear-tools"><button type="button" data-replay>順に見る</button><label>速さ <select data-speed><option value=".5">ゆっくり</option><option value="1" selected>標準</option><option value="2">速く</option></select></label><label class="shear-overlay"><input type="checkbox" data-overlay> 比較の織り目を重ねる</label><button type="button" data-reset>初期状態へ</button></div>
    <div class="shear-surfaces">
    <figure class="shear-source" hidden><figcaption>布の一マスになる図柄</figcaption>
      <svg viewBox="0 0 100 100" data-work-surface="図柄を編集する一マス" tabindex="0" role="application" aria-label="図柄の一マス。矢印で位置、スペースで描き始め、Enterで筆を離します。" data-source-studio>
        <rect x="1" y="1" width="98" height="98" class="shear-source-square"/><path d="M50 3V97M3 50H97" class="shear-source-guide"/>
        <g transform="translate(0 100) scale(100 -100)" data-source-plane><g data-source-motif></g><circle data-pencil r=".025"/></g>
      </svg><p>図柄が布全体に繰り返されます。</p>
      <button type="button" data-erase-stitch>最後の線を消す</button><button type="button" data-default-motif>元の図柄に戻す</button>
    </figure>
    <svg class="shear-cloth" data-work-surface="せん断で変形する布地" viewBox="0 0 720 455" role="group" aria-label="面積を保つ二つのせん断を重ねた織り目">
      <defs><pattern id="${patternId}" width="2" height="2" patternUnits="userSpaceOnUse">
        <rect width="2" height="2" fill="#f5ead5"/>
        <path d="M0 0H1V1H0ZM1 1H2V2H1Z" fill="#dbe8dc"/>
        <path d="M0 .5Q.5 -.13 1 .5Q.5 1.13 0 .5ZM1 1.5Q1.5 .87 2 1.5Q1.5 2.13 1 1.5Z" fill="#407267"/>
        <path d="M1 .5Q1.5 -.13 2 .5Q1.5 1.13 1 .5ZM0 1.5Q.5 .87 1 1.5Q.5 2.13 0 1.5Z" fill="#b78452"/>
        <path d="M.5 0Q1.09 .5 .5 1Q-.09 .5 .5 0ZM1.5 0Q2.09 .5 1.5 1Q.91 .5 1.5 0ZM.5 1Q1.09 1.5 .5 2Q-.09 1.5 .5 1ZM1.5 1Q2.09 1.5 1.5 2Q.91 1.5 1.5 1Z" fill="none" stroke="#fffdf5" stroke-width=".025"/>
        <path d="M1 0V2M0 1H2" fill="none" stroke="#71806e" stroke-width=".009"/>
      </pattern><pattern id="${patternId}-compare" width="1" height="1" patternUnits="userSpaceOnUse">
        <path d="M0 0H1V1H0ZM0 .5Q.5 -.13 1 .5Q.5 1.13 0 .5Z" fill="none" stroke="#fcf4d8" stroke-width=".036" stroke-opacity=".78"/>
      </pattern><pattern id="${patternId}-authored" width="1" height="1" patternUnits="userSpaceOnUse"><rect width="1" height="1" fill="#ecdcb7"/><g data-authored-motif></g></pattern>
      <pattern id="${patternId}-authored-compare" width="1" height="1" patternUnits="userSpaceOnUse"><g data-authored-reference></g></pattern></defs>
      <g data-plane transform="translate(345 278) scale(103 -103)">
        <rect data-fabric x="-512" y="-512" width="1024" height="1024" fill="url(#${patternId})"/>
        <rect data-comparison x="-512" y="-512" width="1024" height="1024" fill="url(#${patternId}-compare)" style="display:none"/>
        <polygon data-reference-edge class="shear-reference-edge"/>
        <polygon data-other class="shear-other"/>
        <polygon data-unit class="shear-unit"/>
        <path data-link class="shear-link"/><g data-anchor-pair pointer-events="none"><circle data-anchor="current" r=".065"/><rect data-anchor="reference" width=".14" height=".14"/></g>
        <path data-guide class="shear-guide"/>
        <g data-handle tabindex="0" role="slider" aria-label="選んだずれを調整" aria-valuemin="-1" aria-valuemax="1"><circle class="shear-hit" r=".24"/><circle r=".12" class="shear-grip"/><path data-grip/></g>
      </g>
    </svg></div>
    <div class="shear-reading">
      <div><p class="shear-observation" aria-live="polite"></p></div>
      <figure class="shear-section"><svg viewBox="0 0 180 106" role="img" aria-label="せん断する前後で線の長さが同じ断面図">
        <g transform="translate(74 68) scale(32 -32)">
          <polygon class="shear-section-base" points="0,0 1,0 1,1 0,1"/>
          <polygon class="shear-section-now" data-section/>
          <path class="shear-section-lines" data-sections/>
        </g></svg><figcaption data-section-caption></figcaption></figure>
    </div>
    <div class="shear-sequence" role="group" aria-label="せん断の合成順。図形を選ぶか、別の位置へドラッグ。矢印キーでも移動できます。"></div>
    <div class="shear-tools shear-edit" role="group" aria-label="手順の編集">
      <button type="button" data-add="x">横ずれを足す</button><button type="button" data-add="y">縦ずれを足す</button>
      <button type="button" data-remove>選んだずれを外す</button><button type="button" data-pin>今の織り目を基準にする</button>
    </div>

    <p class="shear-key">小さな図をつまんで手順を入れ替えられます。選んだ手は織り目の持ち手で調整できます。</p>
    `;
  const svg = root.querySelector('.shear-cloth');
  const plane = root.querySelector('[data-plane]');
  const fabric = root.querySelector('[data-fabric]');
  const comparison = root.querySelector('[data-comparison]');
  const overlay = root.querySelector('[data-overlay]');
  const section = root.querySelector('[data-section]');
  const sectionLines = root.querySelector('[data-sections]');
  const sectionCaption = root.querySelector('[data-section-caption]');
  const observation = root.querySelector('.shear-observation');
  const strip = root.querySelector('.shear-sequence');
  const handle = root.querySelector('[data-handle]');
  const guide = root.querySelector('[data-guide]');
  const grip = root.querySelector('[data-grip]');
  const replay = root.querySelector('[data-replay]');
  const speed = root.querySelector('[data-speed]');
  const pin = root.querySelector('[data-pin]');
  const studio = root.querySelector('[data-studio]');
  const source = root.querySelector('[data-source-studio]');
  const sourcePlane = root.querySelector('[data-source-plane]');
  const pencil = root.querySelector('[data-pencil]');
  const eraseStitch = root.querySelector('[data-erase-stitch]');
  let stitches = [], activeStitch = null, stitchPointer = null, pen = [.5, .5], sketching = false;
  let operations = initial(), selected = 0, saved = null, zoom = 103;
  let frame = 0, elapsed = 0, lastFrame = 0, drag = null, sequenceDrag = null;

  function reference() { return saved?.matrix ?? composeShears([...operations].reverse()); }
  function motifLines(points, ink, width) {
    return points.map(stitch => `<polyline points="${polygon(stitch)}" fill="none" stroke="${ink}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`).join('');
  }
  function drawMotif() {
    const referenceStitches = saved?.stitches ?? stitches;
    root.dataset.stitches = String(stitches.length);
    root.querySelector('[data-source-motif]').innerHTML = motifLines(stitches, '#38665b', '.032');
    root.querySelector('[data-authored-motif]').innerHTML = motifLines(stitches, '#38665b', '.032');
    root.querySelector('[data-authored-reference]').innerHTML = motifLines(referenceStitches, '#fff9e4', '.043');
    fabric.setAttribute('fill', `url(#${patternId}${stitches.length ? '-authored' : ''})`);
    comparison.setAttribute('fill', `url(#${patternId}${referenceStitches.length ? '-authored' : ''}-compare)`);
    pencil.setAttribute('cx', pen[0]); pencil.setAttribute('cy', pen[1]);
    eraseStitch.disabled = !stitches.length;
  }
  function fit() {
    const shapes = [reference(), ...operations.map((_, i) => composeShears(operations, i + 1))].flatMap(m => cell(m));
    const max = Math.max(1.9, ...shapes.flat().map(Math.abs));
    zoom = Math.min(103, 185 / max);
    plane.setAttribute('transform', `translate(360 228) scale(${zoom} ${-zoom})`);
  }
  function draw(progress = operations.length) {
    const current = composeShears(operations, progress), other = reference();
    root.dataset.order = operations.map(operation => operation.axis).join('');
    root.dataset.matrix = current.join(',');
    root.dataset.reference = other.join(',');
    root.dataset.phase = progress < operations.length ? String(Math.floor(progress)) : '';
    const [xx, xy, yx, yy] = current;
    fabric.setAttribute('transform', `matrix(${xx} ${yx} ${xy} ${yy} 0 0)`);
    const [rx, rxy, ryx, ry] = other;
    comparison.setAttribute('transform', `matrix(${rx} ${ryx} ${rxy} ${ry} 0 0)`);
    root.querySelector('[data-unit]').setAttribute('points', polygon(cell(current)));
    const otherPoints = polygon(cell(other));
    root.querySelector('[data-reference-edge]').setAttribute('points', otherPoints);
    root.querySelector('[data-other]').setAttribute('points', otherPoints);
    root.querySelector('[data-link]').setAttribute('d', `M${apply(other, [1, 1]).join(' ')}L${apply(current, [1, 1]).join(' ')}`);
    const pair = root.querySelector('[data-anchor-pair]');
    pair.style.display = overlay.checked ? '' : 'none';
    const [cx, cy] = apply(current, [1, 1]), [rxCorner, ryCorner] = apply(other, [1, 1]);
    pair.querySelector('circle').setAttribute('transform', 'translate(' + cx + ' ' + cy + ')');
    pair.querySelector('rect').setAttribute('transform', 'translate(' + rxCorner + ' ' + ryCorner + ') translate(-.07 -.07)');
    const active = progress >= operations.length;
    const stepIndex = active ? selected : Math.floor(progress);
    const operation = operations[stepIndex];
    const shown = { ...operation, amount: operation.amount * (active ? 1 : progress - stepIndex) };
    const sliceMatrix = composeShears([shown]);
    section.setAttribute('points', polygon(cell(sliceMatrix)));
    const sections = [.18, .39, .61, .82].map(offset => shown.axis === 'x' ? [[0, offset], [1, offset]] : [[offset, 0], [offset, 1]]);
    sectionLines.setAttribute('d', sections.map(([from, to]) => `M${apply(sliceMatrix, from).join(' ')}L${apply(sliceMatrix, to).join(' ')}`).join(' '));
    const caption = shown.axis === 'x' ? '横にずらしても、横断面の長さは同じ' : '縦にずらしても、縦断面の長さは同じ';
    if (sectionCaption.textContent !== caption) sectionCaption.textContent = caption;
    handle.style.visibility = guide.style.visibility = active ? 'visible' : 'hidden';
    if (active) {
      const target = operations[selected];
      const { base, direction } = shearHandle(operations, selected);
      const along = value => base.map((coordinate, i) => coordinate + direction[i] * value);
      const [dx, dy] = direction;
      const angle = Math.atan2(dy, dx) * 180 / Math.PI;
      // Keep the handle and its target size stable when long chains pull the framing outward.
      handle.setAttribute('transform', `translate(${along(target.amount).join(' ')}) rotate(${angle}) scale(${103 / zoom})`);
      handle.setAttribute('aria-label', `${selected + 1}手目の${labels[target.axis]}を調整`);
      handle.setAttribute('aria-valuenow', target.amount.toFixed(2));
      grip.setAttribute('d', 'M-.068 0H.068M-.04 -.025L-.068 0-.04 .025M.04 -.025L.068 0 .04 .025');
      guide.setAttribute('d', `M${along(-1).join(' ')}L${along(1).join(' ')}`);
    }
    const aligned = current.every((value, i) => Math.abs(value - other[i]) < 1e-9);
    const text = active
      ? aligned ? '金と白の一マスが重なりました。面積も同じです。' : `金の枠は今の一マス、白の破線は${saved ? '保存した一マス' : '逆順の一マス'}です。`
      : `${Math.floor(progress) + 1}手目の${labels[operations[Math.floor(progress)].axis]}。前の手で変わった座標からずらしています。`;
    if (text !== observation.textContent) observation.textContent = text;
    [...strip.querySelectorAll('[data-tile]')].forEach((tile, i) => tile.classList.toggle('current', !active && i === Math.floor(progress)));
  }
  function drawStrip() {
    const oldFocus = document.activeElement?.dataset.tile;
    strip.innerHTML = operations.map(({ axis, amount }, i) => `
      ${i === 0 ? '' : '<span aria-hidden="true">→</span>'}
      <svg data-tile="${i}" data-work-surface="せん断の手順を表すタイル" viewBox="0 0 125 46" tabindex="0" role="button" aria-pressed="${selected === i}" aria-label="${i + 1}手目の${labels[axis]}。Enterで選択、矢印キーで移動">
        <g transform="translate(21 34) scale(17 -17)"><polygon class="shear-tile-source" points="0,0 1,0 1,1 0,1"/>
          <polygon class="shear-tile-shape" points="${polygon(cell(composeShears([{ axis, amount }])))}"/></g><text x="89" y="27">${labels[axis]}</text>
      </svg>`).join('');
    if (oldFocus !== undefined) strip.querySelector(`[data-tile="${Math.min(operations.length - 1, Number(oldFocus))}"]`)?.focus({ preventScroll: true });
    root.querySelector('[data-remove]').disabled = operations.length <= 1;
    root.querySelectorAll('[data-add]').forEach(button => { button.disabled = operations.length >= maxSteps; });
    pin.textContent = saved ? '基準を外して逆順へ' : '今の織り目を基準にする';
  }
  function finish() {
    cancelAnimationFrame(frame); frame = 0; elapsed = 0;
    replay.textContent = '順に見る'; observation.setAttribute('aria-live', 'polite');
    draw();
  }
  function animate(restart = true) {
    cancelAnimationFrame(frame);
    if (motion.matches) { finish(); return; }
    if (restart) elapsed = 0;
    lastFrame = performance.now(); replay.textContent = '一時停止'; observation.setAttribute('aria-live', 'off');
    draw(elapsed / 520);
    const next = now => {
      elapsed += Math.max(0, now - lastFrame) * Number(speed.value); lastFrame = now;
      const progress = elapsed / 520;
      if (progress >= operations.length) { finish(); return; }
      draw(progress); frame = requestAnimationFrame(next);
    };
    frame = requestAnimationFrame(next);
  }
  function pause() {
    if (!frame) return;
    cancelAnimationFrame(frame); frame = 0; replay.textContent = '続きから'; observation.setAttribute('aria-live', 'polite');
  }
  function changeSequence() { fit(); drawStrip(); animate(); }
  function relocate(from, to) {
    if (from === to || to < 0 || to >= operations.length) return;
    const [operation] = operations.splice(from, 1); operations.splice(to, 0, operation); selected = to;
    changeSequence();
    strip.querySelector(`[data-tile="${to}"]`)?.focus({ preventScroll: true });
  }
  function select(index) { selected = index; drawStrip(); finish(); }
  function coordinate(event) {
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(plane.getScreenCTM().inverse());
    return [point.x, point.y];
  }
  function amount(value) { operations[selected].amount = Math.round(clamp(value) * 100) / 100; finish(); }
  handle.addEventListener('pointerdown', event => {
    if (event.button !== 0 || drag) return;
    handle.focus({ preventScroll: true });
    drag = { id: event.pointerId, start: coordinate(event), vector: shearHandle(operations, selected).direction, initial: operations[selected].amount };
    svg.setPointerCapture(event.pointerId);
  }, listen);
  handle.addEventListener('keydown', event => {
    const direction = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[event.key];
    if (!direction && event.key !== 'Home') return;
    event.preventDefault();
    amount(event.key === 'Home' ? 0 : operations[selected].amount + direction * .05);
    fit(); drawStrip(); draw();
  }, listen);
  svg.addEventListener('pointermove', event => {
    if (event.pointerId !== drag?.id) return;
    const [x, y] = coordinate(event), [dx, dy] = drag.vector;
    const displacement = ((x - drag.start[0]) * dx + (y - drag.start[1]) * dy) / (dx * dx + dy * dy);
    amount(drag.initial + displacement);
  }, listen);
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) svg.addEventListener(type, event => {
    if (drag?.id !== event.pointerId) return;
    drag = null; fit(); drawStrip(); draw();
  }, listen);

  strip.addEventListener('pointerdown', event => {
    const tile = event.target.closest('[data-tile]');
    if (!tile || event.button !== 0 || sequenceDrag) return;
    sequenceDrag = { id: event.pointerId, from: Number(tile.dataset.tile), x: event.clientX, y: event.clientY };
    strip.setPointerCapture(event.pointerId);
    tile.classList.add('moving');
  }, listen);
  strip.addEventListener('pointermove', event => {
    if (sequenceDrag?.id !== event.pointerId) return;
    const tile = strip.querySelector('.moving');
    if (tile) tile.style.transform = `translate(${event.clientX - sequenceDrag.x}px, ${event.clientY - sequenceDrag.y}px)`;
  }, listen);
  function releaseTile() {
    const tile = strip.querySelector('.moving');
    if (tile) { tile.classList.remove('moving'); tile.style.removeProperty('transform'); }
  }
  strip.addEventListener('pointerup', event => {
    if (sequenceDrag?.id !== event.pointerId) return;
    const { from, x, y } = sequenceDrag; sequenceDrag = null;
    const drop = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-tile]');
    releaseTile();
    if (drop && strip.contains(drop) && Number(drop.dataset.tile) !== from) relocate(from, Number(drop.dataset.tile));
    else if (Math.hypot(event.clientX - x, event.clientY - y) < 7) select(from);
  }, listen);
  for (const type of ['pointercancel', 'lostpointercapture']) strip.addEventListener(type, event => {
    if (sequenceDrag?.id !== event.pointerId) return;
    sequenceDrag = null; releaseTile();
  }, listen);
  strip.addEventListener('keydown', event => {
    const tile = event.target.closest('[data-tile]');
    if (!tile || !['ArrowLeft', 'ArrowRight', ' ', 'Enter'].includes(event.key)) return;
    event.preventDefault();
    const from = Number(tile.dataset.tile);
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') relocate(from, from + (event.key === 'ArrowLeft' ? -1 : 1));
    else select(from);
  }, listen);

  root.querySelectorAll('[data-add]').forEach(button => button.addEventListener('click', () => {
    if (operations.length >= maxSteps) return;
    operations.push({ axis: button.dataset.add, amount: .5 }); selected = operations.length - 1;
    changeSequence();
  }, listen));
  root.querySelector('[data-remove]').addEventListener('click', () => {
    if (operations.length <= 1) return;
    operations.splice(selected, 1); selected = Math.min(selected, operations.length - 1); changeSequence();
  }, listen);
  overlay.addEventListener('change', () => { comparison.style.display = overlay.checked ? '' : 'none'; }, listen);
  pin.addEventListener('click', () => {
    saved = saved ? null : { matrix: composeShears(operations), stitches: stitches.map(stitch => stitch.map(point => [...point])) };
    drawMotif(); fit(); drawStrip(); finish();
  }, listen);
  function sourcePoint(event) {
    const pt = new DOMPoint(event.clientX, event.clientY).matrixTransform(sourcePlane.getScreenCTM().inverse());
    return [pt.x, pt.y].map(value => Math.max(.012, Math.min(.988, value)));
  }
  function startStitch() {
    if (stitches.length >= 48) return;
    activeStitch = [[...pen]];
    stitches.push(activeStitch);
  }
  function extendStitch() {
    if (!activeStitch || activeStitch.length >= 500) return;
    const last = activeStitch.at(-1);
    if (Math.hypot(last[0] - pen[0], last[1] - pen[1]) >= .003) activeStitch.push([...pen]);
  }
  studio.addEventListener('click', () => {
    const panel = root.querySelector('.shear-source');
    panel.hidden = !panel.hidden;
    studio.setAttribute('aria-pressed', String(!panel.hidden));
    studio.textContent = panel.hidden ? '一マスの図柄を描く' : '作画を閉じる';
  }, listen);
  source.addEventListener('pointerdown', event => {
    if (event.button !== 0 || stitchPointer !== null) return;
    stitchPointer = event.pointerId; source.setPointerCapture(stitchPointer); source.focus({ preventScroll: true });
    pen = sourcePoint(event); startStitch(); drawMotif();
  }, listen);
  source.addEventListener('pointermove', event => {
    if (event.pointerId !== stitchPointer) return;
    pen = sourcePoint(event); extendStitch(); drawMotif();
  }, listen);
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) source.addEventListener(type, event => {
    if (event.pointerId === stitchPointer) { stitchPointer = null; activeStitch = null; }
  }, listen);
  source.addEventListener('keydown', event => {
    const offsets = { ArrowLeft: [-.05, 0], ArrowRight: [.05, 0], ArrowUp: [0, .05], ArrowDown: [0, -.05] };
    if (!Object.hasOwn(offsets, event.key) && ![' ', 'Enter'].includes(event.key)) return;
    event.preventDefault();
    if (event.key === ' ') { startStitch(); sketching = true; }
    else if (event.key === 'Enter') { activeStitch = null; sketching = false; }
    else {
      pen = pen.map((value, i) => Math.max(.012, Math.min(.988, value + offsets[event.key][i])));
      if (sketching) extendStitch();
    }
    drawMotif();
  }, listen);
  eraseStitch.addEventListener('click', () => { activeStitch = null; sketching = false; stitches.pop(); drawMotif(); }, listen);
  root.querySelector('[data-default-motif]').addEventListener('click', () => { activeStitch = null; sketching = false; stitches = []; drawMotif(); }, listen);
  replay.addEventListener('click', () => { if (frame) pause(); else animate(elapsed === 0); }, listen);
  root.querySelector('[data-reset]').addEventListener('click', () => { operations = initial(); saved = null; selected = 0; stitches = []; activeStitch = null; sketching = false; drawMotif(); overlay.checked = false; comparison.style.display = 'none'; fit(); drawStrip(); finish(); }, listen);
  motion.addEventListener('change', finish, listen);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); }, listen);
  await math.render(root);
  drawMotif(); fit(); drawStrip(); draw();
  root.dataset.ready = 'true';
  return { destroy() { cancelAnimationFrame(frame); events.abort(); root.replaceChildren(); delete root.dataset.ready; } };
}
