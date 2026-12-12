import {
  add, angleNear, arc, bendForSpan, blend, character, compare, frequencyChoices, fromOffset, limited, local,
  move, norm, polar, product, resample, snapDirection, specimen, sub, transform, unit, wrap,
} from './model.js';
import { circle, line, orbitArc, place, pointRadii, ringRadius, scaffold, sector, TAU, tip, valueScale, vector } from './media/plate.js';
import { timeline } from './media/motion.js';

const smooth = t => t * t * (3 - 2 * t);
const origin = [0, 0];
const identity = [1, 0];
const NORTH = -Math.PI / 2;
const EPS = 1e-8;
const MAX_VERTICES = 64;
const PLAY_LIMIT = 2.2;
const COMPARE_LIMIT = 2.65;
const RATIO_LIMIT = 1.25;
const SEAM_FRAME = 1.65;
const planeScale = 34;
const arrows = { ArrowUp: [0,1], ArrowDown: [0,-1], ArrowLeft: [-1,0], ArrowRight: [1,0] };
const signed = x => x < 0 ? '−' + Math.abs(x) : String(x);
const snapshot = entries => entries.map(({ value, id }) => ({ value: [...value], id }));
const makeSVG = (className, label) => '<svg class="' + className + '" tabindex="0" aria-label="' + label + '"><g data-drawing/></svg>';

export async function mount(root, { math = window.SiteMath } = {}) {
  await math.ready;
  root.classList.add('fs-studio');
  root.innerHTML = '<div class="fs-head"><label>頂点 <input data-n type="range" min="3" max="' + MAX_VERTICES + '" value="6" aria-label="頂点数"> <output data-n-label>6</output></label>'
    + '<label>形 <select data-preset aria-label="函数の形"></select></label></div>'
    + '<div class="fs-ensemble">' + makeSVG('fs-plate', '函数の円周。左右キーで送る。Shiftと矢印で頂点を選ぶ。Vで値の編集。')
    + '<div class="fs-rail"><div class="fs-plane-wrap"><p data-plane-title>全体をかける</p>'
    + makeSVG('fs-plane', '複素倍率の平面。矢印キーで移動。')
    + '<output data-plane-readout aria-live="off"></output><small data-power-scale></small></div>'
    + '<div class="fs-rail-actions"><button type="button" data-play>鑑賞する</button><button type="button" data-next-scene>比べる</button></div></div></div>'
    + '<div class="fs-foot"><span data-hint>朱の先端を引く · 円周をなぞって送る</span><output data-count>0 手</output>'
    + '<div class="fs-shortcuts"><button type="button" data-step="-1" aria-label="前の頂点へ送る">←</button><button type="button" data-step="1" aria-label="次の頂点へ送る">→</button></div>'
    + '<button type="button" data-reset>初めに戻す</button></div>'
    + '<div class="fs-branch"><span data-notice></span><button type="button" data-base-view>元を編集</button><button type="button" data-compare-play>運動を見る</button>'
    + '<button type="button" data-bend>輪に曲げる</button><button type="button" data-back>最初の円周へ</button></div>'
    + '<details class="fs-settings"><summary>縮尺・数値</summary><div>'
    + '<label>縮尺 <input data-zoom type="range" min="10" max="100" value="100"></label>'
    + '<label>実部 <input data-real type="number" min="-2.65" max="2.65" step=".05" value="1"></label>'
    + '<label>虚部 <input data-imag type="number" min="-2.65" max="2.65" step=".05" value="0"></label>'
    + '<button type="button" data-apply>適用</button><select data-root aria-label="厳密な根"></select><button type="button" data-root-apply>根を選ぶ</button>'
    + '</div></details>';

  const q = selector => root.querySelector(selector);
  const plate = q('.fs-plate'), plane = q('.fs-plane');
  const stageInk = plate.firstElementChild, planeInk = plane.firstElementChild;
  const controller = new AbortController();
  const { signal } = controller;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const animation = timeline(paint, { reduced: () => reduce.matches });
  const framing = timeline(paint, { reduced: () => reduce.matches });
  let serial = 0, size = 500, n = 6, zoom = 1;
  const entries = values => values.map(value => ({ id: serial++, value }));
  let current = entries(specimen(n)), previous = snapshot(current), base = null;
  let track = current[0].id, placeIndex = 0, count = 0;
  let preset = 'irregular', scene = 'play', action = 'idle', visual = null, drag = null;
  let lambda = identity, lastFactor = identity, editingBase = false, manualPreset = preset;
  let showSelection = false;
  let fixedFrequency = null, manualFrequency = null;
  let ratio = polar(.74, 1.025), bend = 0, bendTarget = 0, glueFrame = 1;
  const first = [.54, 0];
  let playing = false, paused = false;
  const queued = [];
  const planeRadius = () => scene === 'compare' ? 108 : 84;
  const planeCenter = () => [planeRadius(), planeRadius()];
  const multiplierLimit = () => scene === 'compare' ? COMPARE_LIMIT : scene === 'glue' ? RATIO_LIMIT : PLAY_LIMIT;
  let lastPlane = '';

  function text(el, value) { if (el.textContent !== value) el.textContent = value; }

  function controls() {
    root.dataset.scene = scene;
    root.dataset.action = action;
    root.dataset.running = String(playing);
    root.dataset.paused = String(paused);
    root.dataset.preset = preset;
    q('[data-preset]').value = preset;
    const play = q('[data-play]');
    text(play, playing ? '一時停止' : paused ? '再開' : '鑑賞する');
    play.setAttribute('aria-pressed', String(playing));
    text(q('[data-next-scene]'), scene === 'play' ? '比べる' : scene === 'compare' ? '貼り合わせ' : '比較へ戻る');
    text(q('[data-plane-title]'), scene === 'play' ? '全体に倍率をかける' : scene === 'compare' ? '比較の倍率' : '隣り合う値の比');
    text(q('[data-bend]'), bendTarget === 1 ? '線分に戻す' : '輪に曲げる');
    const plateLabel = scene === 'glue' ? '貼り合わせる列。端を左右に引くか、Enterで曲げる・開く。'
      : '函数の円周。左右キーで送る。Shiftと矢印で頂点を選ぶ。Vで値の編集。';
    if (plate.getAttribute('aria-label') !== plateLabel) plate.setAttribute('aria-label', plateLabel);
    const diameter = 2 * planeRadius();
    plane.setAttribute('viewBox', '0 0 ' + diameter + ' ' + diameter);
    text(q('[data-base-view]'), editingBase ? '結果を重ねる' : '元を編集');
    text(q('[data-notice]'), scene === 'glue' ? '新しい列 · 黄銅は一周後の比' : '');
    text(q('[data-hint]'), scene === 'play' ? '先端を引く · 円周をなぞって送る'
      : scene === 'compare' ? '朱は一つシフト · 青灰は複素数倍' : '端を左右に引く · 縫い目に同じ値を');
    q('[data-count]').value = count + ' 手';
    q('[data-n-label]').value = n;
    q('[data-n]').value = n;
    q('[data-n]').disabled = false;
  }

  function fillChoices() {
    q('[data-preset]').innerHTML = '<option value="free">自由</option><option value="irregular">不規則</option>'
      + frequencyChoices(n).map(k => '<option value="' + k + '">' + signed(k) + '回転</option>').join('');
    q('[data-root]').innerHTML = frequencyChoices(n).map(k => '<option value="' + k + '">' + signed(k) + '回転の根</option>').join('');
  }

  function baseAt(j) { return place(size, j, n); }
  function endpoint(j, value) { return tip(baseAt(j), value, selectedScale()); }
  const focusedEntry = () => (scene === 'compare' ? base : current)[placeIndex];
  const selectedScale = () => (scene === 'compare' ? size * .055 : valueScale(size)) * zoom;

  function directionalLimit(entries, argument) {
    let limit = PLAY_LIMIT;
    const s = selectedScale();
    for (const [j, entry] of entries.entries()) {
      const [x, y] = baseAt(j);
      const [dx, dy] = tip(origin, product(entry.value, polar(argument)), s);
      for (const [v, dv] of [[x, dx], [y, dy]]) {
        if (Math.abs(dv) > EPS) limit = Math.min(limit, (dv > 0 ? size - v - 13 : v - 13) / Math.abs(dv));
      }
    }
    return Math.max(0, limit);
  }

  function renderOrbit() {
    const scale = selectedScale();
    const progress = visual?.fraction ?? 0;
    const moveBy = visual?.kind === 'shift' ? visual.direction * progress : 0;
    const radii = pointRadii(size, n);
    let values = current;
    let shadows = '', fans = '', trace = '', differences = '';
    let color = '';
    if (scene === 'compare') {
      const result = compare(base.map(item => item.value), lambda);
      root.dataset.match = String(result.match);
      root.dataset.error = result.error.toFixed(9);
      const shifted = move(base, 1);
      values = base;
      if (editingBase && !visual) {
        values = base;
      } else if (visual?.kind === 'shift') {
        shadows = base.map((item, j) => vector(baseAt(j), item, scale, 'fs-ghost')).join('');
      } else if (visual?.kind === 'factor') {
        shadows = base.map((item, j) => vector(baseAt(j), item, scale, 'fs-ghost')).join('');
        fans = base.map((item, j) => sector(baseAt(j), item.value, scale, visual.angle)).join('');
        values = transform(base, visual.factor);
        color = 'fs-blue';
      } else {
        values = shifted;
        if (!result.match) {
          const other = transform(base, lambda);
          fans = comparisonFans(base, lambda, visual?.gestureAngle ?? Math.atan2(lambda[1], lambda[0]));
          for (let j = 0; j < n; j++) {
            const a = endpoint(j, values[j].value), b = endpoint(j, other[j].value);
            if (Math.hypot(...sub(a, b)) > .2) differences += line(a, b, 'fs-residual');
            differences += vector(baseAt(j), other[j], scale, 'fs-blue', radii.end);
          }
        }
      }
    } else if (visual?.kind === 'shift') {
      values = visual.source;
      shadows = values.map((item, j) => n <= 24 || item.id === track
        ? vector(baseAt(j), item, scale, 'fs-ghost', radii.end) : '').join('');
    } else if (visual?.kind === 'factor') {
      values = transform(visual.source, visual.factor);
      shadows = visual.source.map((item, j) => vector(baseAt(j), item, scale, 'fs-ghost')).join('');
      fans = visual.source.map((item, j) => sector(baseAt(j), item.value, scale, visual.angle)).join('');
      color = 'fs-blue';
    } else if (visual?.kind === 'shape') {
      values = visual.source.map((item, j) => ({ id: item.id, value: blend(item.value, visual.dest[j], progress) }));
    }
    if (visual?.kind === 'shift') {
      const j = values.findIndex(item => item.id === track);
      if (j >= 0 && Math.abs(moveBy) > EPS) trace = orbitArc(size, j, j + moveBy, n);
    }
    const set = values.map((entry, j) => vector(baseAt(j + moveBy), entry, scale,
      visual?.kind === 'shift' && entry.id === track ? 'fs-tracked' : color, radii.end)).join('');
    let marker = '';
    if (drag?.kind === 'ring') {
      const carried = values.findIndex(item => item.id === track) + moveBy;
      if (Math.abs(drag.preview) > .015) marker = orbitArc(size, carried, carried + drag.preview, n);
      if (drag.pending) marker += circle(baseAt(carried + drag.pending), 10.4, 'fs-pending');
    }
    const showAxis = action === 'edit';
    const axis = showAxis ? axes(baseAt(placeIndex), 31) : '';
    const selected = (scene === 'compare' && visual === null) || showAxis || showSelection ? placeIndex : null;
    const guide = drag?.kind === 'value' && drag.snap !== null
      ? line(baseAt(placeIndex), tip(baseAt(placeIndex), unit(drag.snap, n), scale * 1.6), 'fs-snap') : '';
    const targets = scene === 'play' || editingBase
      ? values.map((entry, j) => circle(endpoint(j + moveBy, entry.value), size < 410 ? 16 : 18, 'fs-dot-hit')).join('')
      : values.map((_, j) => circle(baseAt(j), 18, 'fs-dot-hit')).join('');
    const ringHit = scene === 'play' ? circle([size / 2, size / 2], ringRadius(size), 'fs-ring-hit') : '';
    return scaffold(size, n, selected) + axis + shadows + trace + marker + guide + fans + differences + set + ringHit + targets;
  }

  function comparisonFans(source, factor, angle) {
    if (norm(factor) < EPS || drag?.kind !== 'plane') return '';
    return source.map((item, j) => sector(baseAt(j), item.value, selectedScale(), angle)).join('');
  }

  const glueLength = () => size * .84;
  function gluePoint(index, beta = bend) {
    const [x, y] = arc(index / n - .5, beta * TAU, glueLength());
    const edge = arc(.5, beta * TAU, glueLength())[1];
    return [size / 2 + x * glueFrame, size * .59 + (y - edge) * glueFrame];
  }

  function renderGlue() {
    const result = local(n, ratio, first);
    root.dataset.bend = bend.toFixed(7);
    root.dataset.closed = String(bend === 1);
    root.dataset.seam = result.closure.toPrecision(10);
    root.dataset.match = String(result.match && bend === 1);
    const points = Array.from({ length: 129 }, (_, j) => gluePoint(j / 128 * n));
    const route = '<polyline class="fs-ring" points="' + points.map(point => point.join(',')).join(' ') + '"/>';
    // Keep a single scale for the entire sequence, independent of curvature.
    const fit = Math.max(1, ...result.values.map(value => norm(value) / .62));
    const scale = selectedScale() * glueFrame / fit;
    const label = fit > 1 ? '列の縮尺 ×' + readable(zoom / fit) : '';
    text(q('[data-power-scale]'), label);
    const closure = bend === 1;
    const radii = pointRadii(size, n);
    let last = '';
    if (closure && !result.match) {
      const start = tip(gluePoint(0), result.values[0], scale), end = tip(gluePoint(n), result.values[n], scale);
      last = line(start, end, 'fs-residual') + circle(gluePoint(n), 13, 'fs-pending');
    }
    const grips = (closure ? [n] : [0, n]).map(j => circle(gluePoint(j), radii.origin + 3.3, 'fs-grip')).join('');
    return route + result.values.map((value, j) => {
      const p = gluePoint(j);
      return circle(p, radii.origin, 'fs-origin', 'data-glue-place="' + j + '"')
        + (closure && result.match && j === n ? '' : vector(p, { value, id: j }, scale, j === n ? 'fs-blue' : '', radii.end));
    }).join('') + last + grips + [0, n].map(j => circle(gluePoint(j), 24, 'fs-dot-hit fs-bend-hit')).join('');
  }

  function axes([x,y], r) {
    return line([x-r,y],[x+r,y],'fs-axis') + line([x,y-r],[x,y+r],'fs-axis');
  }

  const readable = x => x >= 100 || (x > 0 && x < .01) ? x.toExponential(2) : x.toFixed(2);

  function renderPlane() {
    const center = planeCenter(), side = planeRadius();
    let factor = scene === 'glue' ? ratio : scene === 'compare' ? lambda : identity;
    let ghost = scene === 'play' && norm(sub(lastFactor, identity)) > EPS
      ? vector(center, { id: 'last', value: lastFactor }, planeScale, 'fs-ghost fs-blue') : '';
    if (visual?.kind === 'factor') factor = visual.factor;
    if (scene === 'play' && drag?.kind === 'plane') factor = drag.factor;
    const activeAngle = norm(factor) < EPS ? null : drag?.kind === 'plane' ? drag.angle
      : visual?.kind === 'factor' ? visual.angle : Math.atan2(factor[1], factor[0]);
    const fan = activeAngle === null ? '' : sector(center, identity, planeScale, activeAngle);
    const roots = scene !== 'play' ? Array.from({ length: n }, (_, j) =>
      circle(tip(center, unit(j, n), planeScale), n > 24 ? 1.4 : n > 12 ? 2.1 : 2.8, 'fs-root',
        'data-exact-root="' + j + '"')).join('') : '';
    const secondary = scene === 'glue' ? local(n, ratio, identity).values.at(-1) : null;
    const powerClipped = secondary && norm(secondary) > PLAY_LIMIT;
    if (secondary) ghost = vector(center, { id: 'power', value: limited(secondary, PLAY_LIMIT) }, planeScale, 'fs-power');
    const guide = drag?.kind === 'plane' && drag.snap !== null
      ? circle(tip(center, unit(drag.snap, n), planeScale), 9, 'fs-snap') : '';
    const last = scene === 'play' && visual?.kind !== 'factor' && drag?.kind !== 'plane' && norm(sub(lastFactor, identity)) > EPS;
    const show = last ? lastFactor : factor;
    const degrees = Math.round(Math.atan2(show[1], show[0]) * 180 / Math.PI);
    const readout = (last ? '直前 ' : '') + (norm(show) < EPS ? '× 0' : signed(degrees) + '° · × ' + readable(norm(show)));
    const extra = secondary ? ' / 一周後 ×' + readable(norm(secondary)) + (powerClipped ? ' ↗図外' : '') : '';
    const out = q('[data-plane-readout]');
    if (out.value !== readout + extra) out.value = readout + extra;
    root.dataset.lambda = factor.map(v => v.toFixed(8)).join(',');
    root.dataset.angle = activeAngle === null ? '' : activeAngle.toFixed(8);
    return axes(center, side - 12) + circle(center, planeScale, 'fs-unit') + roots + ghost + fan + guide
      + '<text x="' + (side * 2 - 17) + '" y="' + (side - 7) + '" class="fs-axis-text">実</text>'
      + '<text x="' + (side + 6) + '" y="16" class="fs-axis-text">虚</text>'
      + '<text x="' + (side + planeScale + 4) + '" y="' + (side + 15) + '" class="fs-axis-text">1</text>'
      + circle(center, 3.7, 'fs-origin') + vector(center, { id: 'factor', value: factor }, planeScale, 'fs-blue', 5.8);
  }

  function paint() {
    root.dataset.action = action;
    root.dataset.order = current.map(item => item.id).join(',');
    root.dataset.values = JSON.stringify(current.map(item => item.value));
    root.dataset.count = count;
    root.dataset.progress = (visual?.fraction ?? 0).toFixed(4);
    root.dataset.n = n;
    root.dataset.dense = String(n > 32);
    if (scene !== 'compare' && scene !== 'glue') delete root.dataset.match;
    stageInk.innerHTML = scene === 'glue' ? renderGlue() : renderOrbit();
    const markup = renderPlane();
    if (lastPlane !== markup) {
      planeInk.innerHTML = markup;
      lastPlane = markup;
    }
  }

  function interrupt() {
    if (scene === 'play' && visual?.kind === 'shift' && visual.fraction >= .5) {
      previous = snapshot(current);
      current = move(current, visual.direction);
      count += visual.direction;
    }
    playing = paused = false;
    if (action === 'bend') bendTarget = Number(bend >= .5);
    animation.stop();
    framing.stop();
    queued.length = 0;
    visual = null;
    drag = null;
    action = 'idle';
  }

  function shiftStep(direction) {
    if (scene !== 'play') return;
    if (animation.busy) { queued.push(direction); return; }
    previous = snapshot(current);
    visual = { kind: 'shift', direction, source: previous, fraction: 0 };
    action = 'shift';
    animation.start(380, progress => { visual.fraction = smooth(progress); }, () => {
      previous = visual.source;
      current = move(current, direction);
      count += direction;
      visual = null;
      action = 'idle';
      controls();
      if (queued.length) shiftStep(queued.shift());
    });
  }

  function reshape(values, chosen) {
    action = 'shape';
    visual = { kind: 'shape', source: snapshot(current), dest: values, fraction: 0 };
    animation.start(560, t => { visual.fraction = smooth(t); }, () => {
      previous = visual.source;
      current = current.map((item, j) => ({ id: item.id, value: values[j] }));
      preset = chosen;
      fixedFrequency = Number.isInteger(Number(chosen)) ? Number(chosen) : null;
      visual = null;
      count = 0;
      action = 'idle';
      controls();
    });
  }

  function animateFactor(source, destination, finish) {
    const argument = norm(destination) < EPS ? 0 : Math.atan2(destination[1], destination[0]);
    visual = { kind: 'factor', source, angle: 0, factor: identity };
    action = 'rotate';
    animation.start(680, t => {
      visual.angle = argument * smooth(t);
      visual.fraction = t;
      visual.factor = polar(visual.angle);
    }, () => {
      action = 'stretch';
      animation.start(390, t => {
        visual.fraction = t;
        visual.factor = polar(argument, 1 + (norm(destination) - 1) * smooth(t));
      }, finish);
    });
  }

  function tourCompare() {
    const target = lambda;
    action = 'shift';
    visual = { kind: 'shift', fraction: 0, direction: 1 };
    animation.start(610, t => { visual.fraction = smooth(t); }, () => {
      animateFactor(base, target, () => {
        visual = null;
        action = 'idle';
        controls();
      });
    });
  }

  function enterCompare() {
    if (scene === 'play') { manualPreset = preset; manualFrequency = fixedFrequency; }
    scene = 'compare';
    base = snapshot(current);
    lambda = identity;
    editingBase = false;
    controls();
    tourCompare();
  }

  function resizeFunction(to, before) {
    const canonical = k => String(frequencyChoices(to).find(x => wrap(x, to) === wrap(k, to)));
    const sampledValues = (source, k) => k === null
      ? resample(source.map(item => item.value), to)
      : character(to, k, source[0].value);
    const values = sampledValues(before, fixedFrequency);
    if (scene === 'play') current = entries(values);
    else {
      current = entries(sampledValues(current, manualFrequency));
      base = entries(values);
      if (manualFrequency !== null) manualPreset = canonical(manualFrequency);
    }
    n = to;
    if (fixedFrequency !== null) preset = canonical(fixedFrequency);
    track = current[0].id;
    placeIndex = count = 0;
    previous = snapshot(current);
    fillChoices();
    controls();
    paint();
  }

  function edit(j, value) {
    const collection = scene === 'compare' ? base : current;
    collection[j] = { id: collection[j].id, value };
    preset = 'free';
    fixedFrequency = null;
    if (scene === 'play') {
      count = 0;
      track = collection[j].id;
    }
    placeIndex = j;
  }

  function commitFactor(factor, source = snapshot(current)) {
    previous = source;
    current = transform(source, factor);
    lastFactor = factor;
    count = 0;
    if (norm(factor) < EPS) { preset = 'free'; fixedFrequency = null; }
  }

  function watchCycle() {
    let landed = 0;
    const duration = n * 435 * Math.sqrt(6 / n);
    action = 'shift';
    visual = { kind: 'shift', direction: 1, source: current, fraction: 0 };
    animation.start(duration, t => {
      const steps = t * n;
      const next = Math.floor(steps);
      if (next !== landed) {
        previous = current;
        current = move(current, next - landed);
        count += next - landed;
        landed = next;
        q('[data-count]').value = count + ' 手';
      }
      visual.source = current;
      visual.fraction = steps - landed;
    }, watchCycle, true);
  }

  function playToggle() {
    if (scene !== 'play') return;
    if (playing) {
      playing = false;
      paused = true;
      animation.pause(true);
    } else if (paused && animation.busy) {
      playing = true;
      paused = false;
      animation.pause(false);
    } else {
      interrupt();
      if (reduce.matches) shiftStep(1);
      else {
        playing = true;
        watchCycle();
      }
    }
    controls();
  }

  function frameSeam(to, finish = () => {}, heldEnd = null) {
    if (glueFrame === to) { finish(); return; }
    const from = glueFrame;
    const duration = Math.max(110, 350 * Math.abs(to - from) / (SEAM_FRAME - 1));
    framing.start(duration, t => {
      glueFrame = t === 1 ? to : from + (to - from) * smooth(t);
      if (drag?.kind === 'bend') followEnd(drag);
      else if (heldEnd) followEnd(heldEnd);
    }, finish);
  }

  function animateBend(to) {
    const from = bend;
    bendTarget = to;
    action = 'bend';
    controls();
    const curve = () => animation.start(Math.max(220, 710 * Math.abs(to - from)), t => {
      bend = t === 1 ? to : from + (to - from) * smooth(t);
    }, () => {
      action = 'idle';
      controls();
      if (to === 1) frameSeam(SEAM_FRAME);
    });
    if (to === 0) frameSeam(1, curve);
    else curve();
  }

  function toggleBend() {
    const to = 1 - bendTarget;
    interrupt();
    animateBend(to);
  }

  function selectScene(next) {
    const from = scene;
    interrupt();
    showSelection = false;
    if (next === 'compare' && from === 'play') enterCompare();
    else {
      if (next === 'play') { preset = manualPreset; fixedFrequency = manualFrequency; }
      scene = next;
      if (next !== 'glue') text(q('[data-power-scale]'), '');
      controls();
      paint();
      if (scene === 'glue' && bend === 1) frameSeam(SEAM_FRAME);
    }
  }

  function reset() {
    interrupt();
    n = 6;
    zoom = 1;
    current = entries(specimen(n));
    previous = snapshot(current);
    preset = manualPreset = 'irregular';
    fixedFrequency = manualFrequency = null;
    count = placeIndex = 0;
    track = current[0].id;
    lastFactor = lambda = identity;
    ratio = polar(.74, 1.025);
    editingBase = false;
    const open = scene === 'glue' && bend > 0;
    if (!open) { bend = bendTarget = 0; glueFrame = 1; }
    showSelection = false;
    base = scene === 'play' ? null : snapshot(current);
    q('[data-zoom]').value = 100;
    fillChoices();
    controls();
    if (open) animateBend(0);
    else paint();
  }

  function pointEvent(svg, event) {
    const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(svg.getScreenCTM().inverse());
    return [p.x, p.y];
  }
  const bearing = ([x,y]) => Math.atan2(y - size / 2, x - size / 2) - NORTH;
  function nearby(points, p, radius) {
    let selected = -1, closest = radius;
    for (const [index, point] of points.entries()) {
      const d = Math.hypot(...sub(point, p));
      if (d <= closest) { selected = index; closest = d; }
    }
    return selected;
  }

  function startPlate(event) {
    if (event.button !== 0 || drag) return;
    const p = pointEvent(plate, event);
    const id = event.pointerId;
    const previousAction = visual?.kind;
    interrupt();
    if (scene === 'glue') {
      const target = nearby([gluePoint(0), gluePoint(n)], p, 25);
      if (target < 0) { paint(); return; }
      const end = gluePoint(target === 0 ? 0 : n);
      drag = { kind: 'bend', id, start: p[0], span: Math.abs(end[0] - size / 2),
        side: bend === 1 ? 0 : (target === 0 ? -1 : 1), dx: 0 };
      action = 'bend';
    } else {
      const source = scene === 'compare' ? base : current;
      const positions = source.map((item, j) => endpoint(j, item.value));
      if (scene === 'compare' && !editingBase) {
        const selected = nearby(source.map((_, j) => baseAt(j)), p, 31);
        if (selected >= 0) { placeIndex = selected; showSelection = true; }
        controls(); paint(); return;
      }
      const end = nearby(positions, p, size < 410 ? 16 : 18);
      const site = nearby(source.map((_, j) => baseAt(j)), p, 15);
      if (site >= 0) { placeIndex = site; showSelection = true; }
      if (end >= 0 && (site < 0 || norm(source[end].value) < EPS || Math.hypot(...sub(positions[end], p)) < Math.hypot(...sub(baseAt(site), p)))) {
        const collection = scene === 'compare' ? base : current;
        if (scene === 'play') previous = snapshot(current);
        drag = { kind: 'value', index: end, id, offset: sub(p, positions[end]), snap: null };
        placeIndex = end;
        track = collection[end].id;
        action = 'edit';
      } else if (scene === 'play' && Math.abs(Math.hypot(...sub(p, [size/2,size/2])) - ringRadius(size)) < 26) {
        const angle = bearing(p);
        placeIndex = wrap(Math.round(angle*n/TAU), n);
        track = current[placeIndex].id;
        drag = { kind: 'ring', id, start: angle, last: angle, sent: 0, pending: 0, preview: 0 };
      } else if (scene === 'compare' && site < 0 && previousAction !== 'shift') {
        const j = nearby(base.map((item, k) => endpoint(k, item.value)), p, 38);
        if (j >= 0) placeIndex = j;
      }
    }
    if (drag) {
      plate.setPointerCapture(event.pointerId);
      if (event.pointerType !== 'touch') plate.focus({ preventScroll: true });
    }
    controls();
    paint();
  }

  function movePlate(event) {
    if (drag?.id !== event.pointerId) return;
    const p = pointEvent(plate, event);
    if (drag.kind === 'ring') {
      drag.last = angleNear(bearing(p), drag.last);
      const steps = (drag.last - drag.start) * n / TAU;
      const earlier = drag.sent;
      const whole = Math.trunc(steps);
      const delta = whole - earlier;
      drag.preview = steps - whole;
      drag.pending = Math.abs(drag.preview) >= .42 ? Math.sign(drag.preview) : 0;
      if (delta) {
        drag.sent = whole;
        for (let i = 0; i < Math.min(n, Math.abs(delta)); i++) shiftStep(Math.sign(delta));
      }
    } else if (drag.kind === 'value') {
      const ungrabbed = sub(p, drag.offset).map(v => Math.max(10, Math.min(size - 10, v)));
      const requested = limited(fromOffset(sub(ungrabbed, baseAt(drag.index)), selectedScale()), 2.1);
      const snapped = snapDirection(requested, n, drag.snap, { bypass: event.shiftKey });
      drag.snap = snapped.index;
      edit(drag.index, snapped.value);
      controls();
    } else if (drag.kind === 'bend') {
      drag.dx = p[0] - drag.start;
      if (!drag.side && Math.abs(drag.dx) > 1) drag.side = Math.sign(drag.dx);
      followEnd(drag);
      if (bend < 1 && glueFrame > 1 && !framing.busy) frameSeam(1);
    }
    paint();
  }

  function followEnd(heldEnd) {
    const span = heldEnd.span + heldEnd.dx * heldEnd.side;
    const limit = glueFrame * glueLength() / 2;
    // Round-off in a mouse or touch coordinate should not prevent closure.
    bend = span < 1 ? 1 : limit - span < 1 ? 0 : bendForSpan(span / limit);
  }

  function chooseMultiplier(requested, bypass = false) {
    const snapped = scene === 'compare'
      ? snapDirection(requested, n, drag.snap, { root: true, bypass })
      : { value: requested, index: null };
    const value = snapped.value;
    drag.snap = snapped.index;
    const angle = norm(value) < EPS ? drag.angle : angleNear(Math.atan2(value[1], value[0]), drag.angle);
    drag.angle = angle;
    if (scene === 'glue') ratio = value;
    else if (scene === 'compare') lambda = value;
    else {
      const factor = limited(value, directionalLimit(drag.source, angle));
      drag.factor = factor;
      visual = { kind: 'factor', source: drag.source, angle, factor };
      action = 'multiply';
    }
  }

  function planeValue(point) {
    return limited(fromOffset(sub(point, planeCenter()), planeScale), multiplierLimit());
  }

  function startPlane(event) {
    if (event.button !== 0 || drag) return;
    if (scene !== 'glue') interrupt();
    const start = pointEvent(plane, event);
    const value = planeValue(start);
    // A root press can become a drag. Only a stationary release selects it.
    const nearest = Math.round(Math.atan2(value[1], value[0]) * n / TAU);
    const rootPoint = tip(planeCenter(), unit(nearest, n), planeScale);
    const rootCandidate = scene !== 'play' && !event.shiftKey && norm(sub(start, rootPoint)) <= (n > 24 ? 2.3 : 4)
      ? nearest : null;
    drag = { kind: 'plane', id: event.pointerId, source: snapshot(current), factor: identity,
      angle: Math.atan2(value[1], value[0]), start, rootCandidate, snap: null };
    if (rootCandidate === null) chooseMultiplier(value, event.shiftKey);
    plane.setPointerCapture(event.pointerId);
    if (event.pointerType !== 'touch') plane.focus({ preventScroll: true });
    controls();
    paint();
  }

  function movePlane(event) {
    if (drag?.id !== event.pointerId || drag.kind !== 'plane') return;
    const point = pointEvent(plane, event);
    if (drag.rootCandidate !== null && norm(sub(point, drag.start)) < 4 && !event.shiftKey) return;
    drag.rootCandidate = null;
    chooseMultiplier(planeValue(point), event.shiftKey);
    paint();
  }

  function endPointer(event) {
    if (drag?.id !== event.pointerId) return;
    const task = drag;
    drag = null;
    if (task.kind === 'ring' && event.type === 'pointerup' && task.pending) shiftStep(task.pending);
    if (task.kind === 'plane' && scene === 'play') {
      if (event.type === 'pointerup') commitFactor(task.factor, task.source);
      visual = null;
      action = 'idle';
    }
    if (task.kind === 'plane' && task.rootCandidate !== null && event.type === 'pointerup') {
      setExact(unit(task.rootCandidate, n));
    }
    if (task.kind === 'bend') {
      action = 'idle';
      bendTarget = Number(bend >= .5);
      const closed = bend === 1;
      frameSeam(closed ? SEAM_FRAME : 1, () => {
        bendTarget = Number(bend >= .5);
        controls();
      }, closed ? null : task);
    }
    controls();
    paint();
  }

  function setExact(value) {
    if (scene === 'compare') lambda = limited(value, COMPARE_LIMIT);
    else if (scene === 'glue') ratio = limited(value, RATIO_LIMIT);
    else {
      const source = snapshot(current);
      const factor = limited(value, PLAY_LIMIT);
      animateFactor(source, factor, () => {
        commitFactor(factor, source);
        visual = null;
        action = 'idle';
        controls();
      });
    }
    paint();
  }

  plate.setAttribute('aria-roledescription', '複素函数');
  for (const [svg, down, movePointer] of [[plate,startPlate,movePlate],[plane,startPlane,movePlane]]) {
    svg.addEventListener('pointerdown', down, { signal });
    svg.addEventListener('pointermove', movePointer, { signal });
    svg.addEventListener('pointerup', endPointer, { signal });
    svg.addEventListener('pointercancel', endPointer, { signal });
    svg.addEventListener('lostpointercapture', endPointer, { signal });
  }

  plate.addEventListener('keydown', event => {
    const key = event.key;
    if (scene === 'glue') {
      if (key === 'Enter' || key === ' ') { event.preventDefault(); toggleBend(); }
      return;
    }
    if (key.toLowerCase() === 'v') {
      event.preventDefault();
      interrupt();
      action = 'edit';
    } else if (key === 'Escape') interrupt();
    else if (key === 'Tab') return;
    else if (['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','0'].includes(key)) {
      event.preventDefault();
      if ((key === 'ArrowLeft' || key === 'ArrowRight') && action !== 'edit' && scene === 'play' && !event.shiftKey) {
        if (playing || paused) interrupt();
        shiftStep(key === 'ArrowRight' ? 1 : -1);
        return;
      }
      if (event.shiftKey || action !== 'edit') {
        placeIndex = wrap(placeIndex + (key === 'ArrowLeft' || key === 'ArrowDown' ? -1 : 1), n);
        track = focusedEntry().id;
        showSelection = true;
      } else {
        const delta = arrows[key]?.map(value => value * .07);
        edit(placeIndex, delta ? limited(add(focusedEntry().value, delta), 2.1) : [0,0]);
      }
    } else return;
    controls(); paint();
  }, { signal });

  plane.addEventListener('keydown', event => {
    const delta = arrows[event.key]?.map(value => value * .1);
    if (!delta && event.key !== 'Home' && event.key !== '0') return;
    event.preventDefault();
    if (scene !== 'glue') interrupt();
    const baseFactor = scene === 'glue' ? ratio : scene === 'compare' ? lambda : identity;
    setExact(event.key === '0' ? [0,0] : delta ? add(baseFactor,delta) : identity);
    controls();
  }, { signal });

  root.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.hasAttribute('data-play')) playToggle();
    else if (button.hasAttribute('data-reset')) reset();
    else if (button.dataset.step) {
      if (playing || paused) interrupt();
      shiftStep(Number(button.dataset.step));
    } else if (button.hasAttribute('data-next-scene')) selectScene(scene === 'play' ? 'compare' : scene === 'compare' ? 'glue' : 'compare');
    else if (button.hasAttribute('data-back')) selectScene('play');
    else if (button.hasAttribute('data-base-view')) {
      interrupt();
      editingBase = !editingBase;
      paint();
    } else if (button.hasAttribute('data-compare-play')) { interrupt(); editingBase = false; tourCompare(); }
    else if (button.hasAttribute('data-bend')) toggleBend();
    else if (button.hasAttribute('data-apply')) {
      if (scene !== 'glue') interrupt();
      const value = ['real','imag'].map(key => q('[data-' + key + ']').valueAsNumber);
      if (value.every(Number.isFinite)) setExact(value);
    } else if (button.hasAttribute('data-root-apply')) {
      if (scene !== 'glue') interrupt();
      setExact(unit(Number(q('[data-root]').value), n));
    }
    controls();
  }, { signal });

  q('[data-preset]').addEventListener('change', event => {
    const choice = event.target.value;
    if (choice === 'free') { interrupt(); preset = choice; fixedFrequency = null; controls(); paint(); return; }
    const values = choice === 'irregular' ? specimen(n) : character(n, Number(choice));
    interrupt();
    if (scene !== 'play') {
      base = base.map((item, j) => ({ id: item.id, value: values[j] }));
      preset = choice;
      fixedFrequency = Number.isInteger(Number(choice)) ? Number(choice) : null;
      controls();
      paint();
    } else {
      scene = 'play';
      controls();
      reshape(values, choice);
    }
  }, { signal });

  let sampled = null;
  q('[data-n]').addEventListener('pointerdown', () => { sampled = scene === 'play' ? snapshot(current) : snapshot(base); }, { signal });
  q('[data-n]').addEventListener('input', event => {
    const to = Number(event.target.value);
    interrupt();
    const before = sampled ?? (scene === 'play' ? current : base);
    resizeFunction(to, before);
  }, { signal });
  q('[data-n]').addEventListener('change', () => { sampled = null; }, { signal });
  q('[data-zoom]').addEventListener('input', event => { zoom = +event.target.value / 100; paint(); }, { signal });
  document.addEventListener('visibilitychange', () => {
    animation.wake();
    framing.wake();
  }, { signal });

  const resize = new ResizeObserver(([entry]) => {
    size = Math.max(1, entry.contentRect.width);
    plate.setAttribute('viewBox', '0 0 ' + size + ' ' + size);
    paint();
  });
  resize.observe(plate);
  fillChoices();
  controls();
  paint();
  root.dataset.ready = 'true';
  return { destroy() {
    interrupt();
    resize.disconnect();
    controller.abort();
    delete root.dataset.ready;
    root.replaceChildren();
  } };
}
