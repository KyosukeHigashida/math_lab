import {
  add, angleNear, arc, blend, character, compare, fit, frequencyChoices, fromOffset, limited, local,
  move, norm, polar, product, resample, specimen, sub, transform, unit, wrap,
} from './model.js';
import { circle, line, orbitArc, place, ringRadius, scaffold, sector, TAU, tip, valueScale, vector } from './media/plate.js';
import { timeline } from './media/motion.js';

const smooth = t => t * t * (3 - 2 * t);
const origin = [0, 0];
const identity = [1, 0];
const NORTH = -Math.PI / 2;
const EPS = 1e-8;
const signed = x => x < 0 ? '−' + Math.abs(x) : String(x);
const snapshot = entries => entries.map(({ value, id }) => ({ value: [...value], id }));
const makeSVG = (className, label) => '<svg class="' + className + '" tabindex="0" aria-label="' + label + '"><g data-drawing/></svg>';

export async function mount(root, { math = window.SiteMath } = {}) {
  await math.ready;
  root.classList.add('fs-studio');
  root.innerHTML = '<div class="fs-head"><label>頂点 <input data-n type="range" min="3" max="16" value="6" aria-label="頂点数"> <output data-n-label>6</output></label>'
    + '<label>形 <select data-preset aria-label="函数の形"></select></label></div>'
    + '<div class="fs-ensemble">' + makeSVG('fs-plate', '函数の円周。左右キーで送る。Vで値の編集。')
    + '<div class="fs-rail"><div class="fs-plane-wrap"><p data-plane-title>全体をかける</p>'
    + makeSVG('fs-plane', '複素倍率の平面。矢印キーで移動。')
    + '<output data-plane-readout></output></div>'
    + '<div class="fs-rail-actions"><button type="button" data-play>鑑賞する</button><button type="button" data-next-scene>比べる</button></div></div></div>'
    + '<div class="fs-foot"><span data-hint>朱の先端を引く · 円周をなぞって送る</span><output data-count>0 手</output>'
    + '<div class="fs-shortcuts"><button type="button" data-step="-1" aria-label="前の頂点へ送る">←</button><button type="button" data-step="1" aria-label="次の頂点へ送る">→</button></div>'
    + '<button type="button" data-reset>初めに戻す</button></div>'
    + '<div class="fs-branch"><span data-notice></span><button type="button" data-base-view>元を編集</button><button type="button" data-fit>一点を合わせる</button><button type="button" data-compare-play>運動を見る</button>'
    + '<button type="button" data-bend>輪に曲げる</button><button type="button" data-back>円周へ</button></div>'
    + '<details class="fs-settings"><summary>縮尺・数値</summary><div>'
    + '<label>縮尺 <input data-zoom type="range" min="10" max="100" value="100"></label>'
    + '<label>実部 <input data-real type="number" min="-2.2" max="2.2" step=".05" value="1"></label>'
    + '<label>虚部 <input data-imag type="number" min="-2.2" max="2.2" step=".05" value="0"></label>'
    + '<button type="button" data-apply>適用</button><select data-root aria-label="厳密な根"></select><button type="button" data-root-apply>根を選ぶ</button>'
    + '</div></details>';

  const q = selector => root.querySelector(selector);
  const plate = q('.fs-plate'), plane = q('.fs-plane');
  const stageInk = plate.firstElementChild, planeInk = plane.firstElementChild;
  const controller = new AbortController();
  const { signal } = controller;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const animation = timeline(paint, { reduced: () => reduce.matches });
  let serial = 0, size = 500, n = 6, zoom = 1;
  const entries = values => values.map(value => ({ id: serial++, value }));
  let current = entries(specimen(n)), previous = snapshot(current), base = null;
  let track = current[0].id, placeIndex = 0, count = 0;
  let preset = 'irregular', scene = 'play', action = 'idle', visual = null, drag = null;
  let lambda = identity, lastFactor = identity, editingBase = false, manualPreset = preset;
  let fixedFrequency = null, manualFrequency = null;
  let ratio = polar(.74, 1.025), bend = 0, magnify = 1, first = [.54, 0];
  let playing = false, paused = false, exhibitionStage = 0, exhibitionSteps = 0, frequency = 1;
  const queued = [];
  const planeSize = 168, center = [84, 81], planeScale = 40;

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
    text(q('[data-next-scene]'), playing || paused ? '場面を選ぶ' : scene === 'play' ? '比べる' : scene === 'compare' ? '貼り合わせ' : '比較へ戻る');
    text(q('[data-plane-title]'), scene === 'play' ? '全体に倍率をかける' : scene === 'compare' ? '比較の倍率' : '隣り合う値の比');
    text(q('[data-bend]'), bend > .5 ? '線分に戻す' : '輪に曲げる');
    text(q('[data-base-view]'), editingBase ? '結果を重ねる' : '元を編集');
    q('[data-fit]').setAttribute('aria-disabled', String(scene === 'compare' && norm(base?.[placeIndex]?.value ?? origin) < EPS));
    text(q('[data-notice]'), scene === 'glue' ? '新しい列 · 黄銅は一周後の比' : '');
    text(q('[data-hint]'), scene === 'play' ? '先端を引く · 円周をなぞって送る'
      : scene === 'compare' ? '朱は一つシフト · 青灰は複素数倍' : '端を引いて曲げる · 縫い目に同じ値を');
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
  function endpoint(j, value) { return tip(baseAt(j), value, valueScale(size) * zoom); }
  const focusedEntry = () => (scene === 'compare' ? base : current)[placeIndex];
  const selectedScale = () => valueScale(size) * zoom;

  function directionalLimit(entries, argument) {
    let limit = 2.2;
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
            differences += vector(baseAt(j), other[j], scale, 'fs-blue');
          }
        }
      }
    } else if (visual?.kind === 'shift') {
      values = visual.source;
      shadows = values.map((item, j) => vector(baseAt(j), item, scale, 'fs-ghost')).join('');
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
    const dense = n > 12 ? 4.6 : size < 410 ? 5.2 : 5.7;
    const set = values.map((entry, j) => vector(baseAt(j + moveBy), entry, scale,
      visual?.kind === 'shift' && entry.id === track ? 'fs-tracked' : color, dense)).join('');
    let marker = '';
    if (drag?.kind === 'ring') {
      const carried = values.findIndex(item => item.id === track) + moveBy;
      if (Math.abs(drag.preview) > .015) marker = orbitArc(size, carried, carried + drag.preview, n);
      if (drag.pending) marker += circle(baseAt(carried + drag.pending), 10.4, 'fs-pending');
    }
    const showAxis = action === 'edit';
    const axis = showAxis ? axes(baseAt(placeIndex), 31) : '';
    const selected = (scene === 'compare' && visual === null) || showAxis ? placeIndex : null;
    const targets = scene === 'play' || editingBase
      ? values.map((entry, j) => circle(endpoint(j + moveBy, entry.value), size < 410 ? 16 : 18, 'fs-dot-hit')).join('')
      : values.map((_, j) => circle(baseAt(j), 18, 'fs-dot-hit')).join('');
    const ringHit = scene === 'play' ? circle([size / 2, size / 2], ringRadius(size), 'fs-ring-hit') : '';
    return scaffold(size, n, selected) + axis + shadows + trace + marker + fans + differences + set + ringHit + targets;
  }

  function comparisonFans(source, factor, angle) {
    if (norm(factor) < EPS || drag?.kind !== 'plane') return '';
    return source.map((item, j) => sector(baseAt(j), item.value, selectedScale(), angle)).join('');
  }

  function gluePoint(index, beta = bend) {
    const length = size * .86;
    const part = arc(index / n - .5, beta * TAU, length);
    const edge = arc(.5, beta * TAU, length)[1];
    return [size / 2 + part[0] * magnify, size * .48 + (part[1] - edge / 2) * magnify];
  }

  function renderGlue() {
    const result = local(n, ratio, first);
    root.dataset.closed = String(bend === 1);
    root.dataset.seam = result.closure.toFixed(9);
    root.dataset.match = String(result.match && bend === 1);
    const points = Array.from({ length: 91 }, (_, j) => gluePoint(j / 90 * n));
    const route = '<polyline class="fs-ring" points="' + points.map(point => point.join(',')).join(' ') + '"/>';
    const scale = selectedScale();
    const closure = bend === 1;
    let last = '';
    if (closure && !result.match) {
      const start = tip(gluePoint(0), result.values[0], scale), end = tip(gluePoint(n), result.values[n], scale);
      last = line(start, end, 'fs-residual') + circle(gluePoint(n), 13, 'fs-pending');
    }
    return route + result.values.map((value, j) => {
      if (closure && result.match && j === n) return '';
      const p = gluePoint(j);
      return circle(p, 5.2, 'fs-origin', 'data-glue-place="' + j + '"')
        + vector(p, { value, id: j }, scale, j === n ? 'fs-blue' : '', 5.1);
    }).join('') + last + [0, n].map(j => circle(gluePoint(j), 25, 'fs-dot-hit')).join('');
  }

  function axes([x,y], r) {
    return line([x-r,y],[x+r,y],'fs-axis') + line([x,y-r],[x,y+r],'fs-axis');
  }

  function powerRatio() {
    return local(n, ratio, identity).values.at(-1);
  }

  function renderPlane() {
    let factor = scene === 'glue' ? ratio : scene === 'compare' ? lambda : identity;
    let ghost = scene === 'play' && norm(sub(lastFactor, identity)) > EPS
      ? vector(center, { id: 'last', value: lastFactor }, planeScale, 'fs-ghost fs-blue') : '';
    if (visual?.kind === 'factor') factor = visual.factor;
    if (scene === 'play' && drag?.kind === 'plane') factor = drag.factor;
    const activeAngle = drag?.kind === 'plane' ? drag.angle
      : visual?.kind === 'factor' ? visual.angle : Math.atan2(factor[1], factor[0]);
    const fan = norm(factor) > EPS ? sector(center, identity, planeScale, activeAngle) : '';
    const roots = scene !== 'play' ? Array.from({ length: n }, (_, j) =>
      circle(tip(center, unit(j, n), planeScale), n > 12 ? 2.3 : 3, 'fs-root',
        'data-exact-root="' + j + '"')).join('') : '';
    const secondary = scene === 'glue' ? powerRatio() : null;
    if (secondary) ghost = vector(center, { id: 'power', value: limited(secondary, 1.95) }, planeScale, 'fs-power');
    const show = scene === 'play' && !visual && drag?.kind !== 'plane' ? lastFactor : factor;
    const degrees = Math.round(Math.atan2(show[1], show[0]) * 180 / Math.PI);
    const last = scene === 'play' && !visual && drag?.kind !== 'plane' && norm(sub(lastFactor, identity)) > EPS;
    const readout = (last ? '直前 ' : '') + (norm(show) < EPS ? '× 0' : signed(degrees) + '° · × ' + norm(show).toFixed(2));
    const extra = secondary ? ' / 一周後 ×' + norm(secondary).toFixed(2) : '';
    const out = q('[data-plane-readout]');
    if (out.value !== readout + extra) out.value = readout + extra;
    root.dataset.lambda = factor.map(v => v.toFixed(8)).join(',');
    root.dataset.angle = activeAngle.toFixed(8);
    return axes(center, 63) + circle(center, planeScale, 'fs-unit') + roots + ghost + fan
      + '<text x="90" y="14" class="fs-axis-text">実</text><text x="13" y="76" class="fs-axis-text">虚</text>'
      + '<text x="89" y="39" class="fs-axis-text">1</text>'
      + circle(center, 3.7, 'fs-origin') + vector(center, { id: 'factor', value: factor }, planeScale, 'fs-blue', 5.8);
  }

  function paint() {
    root.dataset.action = action;
    root.dataset.order = current.map(item => item.id).join(',');
    root.dataset.values = JSON.stringify(current.map(item => item.value));
    root.dataset.count = count;
    root.dataset.progress = (visual?.fraction ?? 0).toFixed(4);
    root.dataset.n = n;
    if (scene !== 'compare' && scene !== 'glue') delete root.dataset.match;
    stageInk.innerHTML = scene === 'glue' ? renderGlue() : renderOrbit();
    planeInk.innerHTML = renderPlane();
  }

  function interrupt() {
    if (scene === 'play' && visual?.kind === 'shift' && visual.fraction >= .5) {
      previous = snapshot(current);
      current = move(current, visual.direction);
      count += visual.direction;
    }
    playing = paused = false;
    animation.stop();
    queued.length = 0;
    visual = null;
    drag = null;
    action = 'idle';
  }

  function shiftStep(direction, done = () => {}) {
    if (scene !== 'play') return;
    if (animation.busy) { queued.push(direction); return; }
    previous = snapshot(current);
    visual = { kind: 'shift', direction, source: previous, fraction: 0 };
    action = 'shift';
    animation.start(playing ? 435 : 380, progress => { visual.fraction = smooth(progress); }, () => {
      previous = visual.source;
      current = move(current, direction);
      count += direction;
      visual = null;
      action = 'idle';
      controls();
      if (queued.length) shiftStep(queued.shift());
      else done();
    }, playing);
  }

  function reshape(values, chosen, done = () => {}) {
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
      done();
    }, playing);
  }

  function animateFactor(source, destination, matched, finish) {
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
      }, () => {
        if (matched) lambda = destination;
        finish();
      }, playing);
    }, playing);
  }

  function tourCompare(done = () => {}) {
    const target = lambda;
    action = 'shift';
    visual = { kind: 'shift', fraction: 0, direction: 1 };
    animation.start(610, t => { visual.fraction = smooth(t); }, () => {
      animateFactor(base, target, true, () => {
        visual = null;
        action = 'idle';
        controls();
        done();
      });
    }, playing);
  }

  function enterCompare(animate = true) {
    if (scene === 'play') { manualPreset = preset; manualFrequency = fixedFrequency; }
    scene = 'compare';
    base = snapshot(current);
    lambda = identity;
    editingBase = false;
    controls();
    if (animate) tourCompare();
    else paint();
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

  function nextTour() {
    if (!playing) return;
    if (reduce.matches) { snapshotTour(); return; }
    if (scene === 'glue') {
      toggleBend(nextTour);
      return;
    }
    if (exhibitionStage === 0) {
      scene = 'play';
      controls();
      shiftStep(1, () => {
        if (++exhibitionSteps < n * 2) nextTour();
        else { exhibitionStage++; nextTour(); }
      });
    } else if (exhibitionStage === 1) {
      const source = snapshot(current);
      const factor = polar(TAU / 6, Math.min(1.13, directionalLimit(source, TAU / 6)));
      animateFactor(source, factor, false, () => {
        commitFactor(factor, source);
        visual = null;
        exhibitionStage++;
        nextTour();
      });
    } else if (exhibitionStage === 2) {
      enterCompare(false);
      const fitted = fit(base.map(item => item.value), placeIndex);
      if (fitted && !compare(base.map(item => item.value), fitted).match) lambda = limited(fitted, 2.2);
      tourCompare(() => animation.start(2200, () => {}, () => { exhibitionStage++; nextTour(); }));
    } else if (exhibitionStage === 3) {
      scene = 'play';
      controls();
      const k = frequencyChoices(n).find(k => wrap(k, n) === wrap(frequency, n));
      reshape(character(n, k), String(k), () => {
        enterCompare(false);
        lambda = unit(-k, n);
        tourCompare(() => animation.start(2850, () => {}, () => { exhibitionStage++; nextTour(); }));
      });
    } else {
      scene = 'play';
      visual = null;
      controls();
      frequency = frequency === 1 ? -2 : 1;
      const target = frequency === 1 ? specimen(n) : character(n, frequency, [.87, .16]);
      const which = frequency === 1 ? 'irregular' : String(frequencyChoices(n).find(k => wrap(k,n) === wrap(frequency,n)));
      reshape(target, which, () => {
        exhibitionSteps = exhibitionStage = 0;
        nextTour();
      });
    }
  }

  function snapshotTour() {
    if (scene === 'glue') {
      bend = bend < .5 ? 1 : 0;
      magnify = bend ? 1.8 : 1;
    } else if (scene === 'compare') {
      const match = fit(base.map(item => item.value), placeIndex);
      lambda = match ?? identity;
    } else {
      previous = snapshot(current);
      current = move(current, 1);
      count++;
    }
    playing = paused = false;
    controls();
    paint();
  }

  function playToggle() {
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
      playing = true;
      exhibitionStage = exhibitionSteps = 0;
      nextTour();
    }
    controls();
  }

  function toggleBend(done = () => {}) {
    const from = bend, to = bend > .5 ? 0 : 1;
    function curve() {
      action = 'bend';
      animation.start(710, t => { bend = from + (to - from) * smooth(t); }, () => {
        if (to === 1) animation.start(380, t => { magnify = 1 + .8 * smooth(t); }, end, playing);
        else end();
      }, playing);
    }
    function end() {
      action = 'idle';
      controls();
      if (playing) animation.start(2200, () => {}, done);
      else done();
    }
    if (magnify > 1 && to === 0) {
      const original = magnify;
      animation.start(320, t => { magnify = original + (1-original)*smooth(t); }, curve, playing);
    } else curve();
  }

  function selectScene(next) {
    interrupt();
    if (next === 'compare' && scene === 'play') enterCompare();
    else if (next === 'compare') {
      scene = next;
      controls();
      paint();
    } else {
      if (next === 'play') { preset = manualPreset; fixedFrequency = manualFrequency; }
      scene = next;
      if (next === 'glue') {
        bend = 0;
        magnify = 1;
        ratio = polar(.74, 1.025);
      }
      controls();
      paint();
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
    first = [.54, 0];
    editingBase = false;
    bend = 0;
    magnify = 1;
    base = scene === 'play' ? null : snapshot(current);
    q('[data-zoom]').value = 100;
    fillChoices();
    controls();
    paint();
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
    if (event.button !== 0) return;
    const p = pointEvent(plate, event);
    const id = event.pointerId;
    const previousAction = visual?.kind;
    interrupt();
    if (scene === 'glue') {
      const target = nearby([gluePoint(0), gluePoint(n)], p, 25);
      if (target < 0) { paint(); return; }
      drag = { kind: 'bend', id, start: p, from: bend };
      action = 'bend';
    } else {
      const source = scene === 'compare' ? base : current;
      const positions = source.map((item, j) => endpoint(j, item.value));
      if (scene === 'compare' && !editingBase) {
        const selected = nearby(source.map((_, j) => baseAt(j)), p, 31);
        if (selected >= 0) placeIndex = selected;
        controls(); paint(); return;
      }
      const end = nearby(positions, p, size < 410 ? 16 : 18);
      const site = nearby(source.map((_, j) => baseAt(j)), p, 15);
      if (site >= 0) placeIndex = site;
      if (end >= 0 && (site < 0 || norm(source[end].value) < EPS || Math.hypot(...sub(positions[end], p)) < Math.hypot(...sub(baseAt(site), p)))) {
        const collection = scene === 'compare' ? base : current;
        if (scene === 'play') previous = snapshot(current);
        drag = { kind: 'value', index: end, id, offset: sub(p, positions[end]) };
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
      edit(drag.index, limited(fromOffset(sub(ungrabbed, baseAt(drag.index)), selectedScale()), 2.1));
      controls();
    } else if (drag.kind === 'bend') {
      magnify = 1;
      bend = Math.max(0, Math.min(1, drag.from + (p[1] - drag.start[1]) / (size * .4)));
    }
    paint();
  }

  function chooseMultiplier(next, angle = Math.atan2(next[1], next[0])) {
    if (scene === 'glue') {
      ratio = limited(next, 1.25);
      return;
    }
    const sample = scene === 'compare' ? base : drag.source;
    const factor = limited(next, scene === 'compare' ? 2.2 : directionalLimit(sample, angle));
    if (scene === 'compare') {
      lambda = factor;
      drag.angle = angle;
    } else {
      drag.factor = factor;
      drag.angle = angle;
      visual = { kind: 'factor', source: drag.source, angle: norm(factor) < EPS ? 0 : angle, factor };
      action = 'multiply';
    }
  }

  function planeValue(event) { return limited(fromOffset(sub(pointEvent(plane, event), center), planeScale), 2.2); }

  function startPlane(event) {
    if (event.button !== 0) return;
    interrupt();
    const rootIndex = event.target.dataset.exactRoot;
    if (rootIndex !== undefined && scene !== 'play') {
      if (scene === 'compare') lambda = unit(Number(rootIndex), n);
      else ratio = unit(Number(rootIndex), n);
      controls(); paint(); return;
    }
    const factor = planeValue(event);
    drag = { kind: 'plane', id: event.pointerId, source: snapshot(current), factor: identity, angle: Math.atan2(factor[1], factor[0]) };
    chooseMultiplier(factor, drag.angle);
    plane.setPointerCapture(event.pointerId);
    if (event.pointerType !== 'touch') plane.focus({ preventScroll: true });
    controls();
    paint();
  }

  function movePlane(event) {
    if (drag?.id !== event.pointerId || drag.kind !== 'plane') return;
    const value = planeValue(event);
    const angle = norm(value) < EPS ? drag.angle : angleNear(Math.atan2(value[1], value[0]), drag.angle);
    chooseMultiplier(value, angle);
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
    if (task.kind === 'bend') action = 'idle';
    controls();
    paint();
  }

  function setExact(value, clamp = true) {
    if (scene === 'compare') lambda = value;
    else if (scene === 'glue') ratio = clamp ? limited(value, 1.25) : value;
    else {
      const source = snapshot(current);
      const factor = limited(value, 2.2);
      animateFactor(source, factor, false, () => {
        commitFactor(factor, source);
        visual = null;
        action = 'idle';
        controls();
      });
    }
    paint();
  }

  plate.setAttribute('aria-roledescription', '複素函数');
  plane.setAttribute('viewBox', '0 0 ' + planeSize + ' 162');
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
      if (key === 'Enter' || key === ' ') { event.preventDefault(); interrupt(); toggleBend(); }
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
      } else {
        const deltas = { ArrowUp: [.07,0], ArrowDown: [-.07,0], ArrowLeft: [0,.07], ArrowRight: [0,-.07] };
        edit(placeIndex, key === '0' ? [0,0] : limited(add(focusedEntry().value, deltas[key]), 1.55));
      }
    } else return;
    controls(); paint();
  }, { signal });

  plane.addEventListener('keydown', event => {
    const delta = { ArrowUp: [.1,0], ArrowDown: [-.1,0], ArrowLeft: [0,.1], ArrowRight: [0,-.1] }[event.key];
    if (!delta && event.key !== 'Home' && event.key !== '0') return;
    event.preventDefault();
    interrupt();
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
    else if (button.hasAttribute('data-bend')) { interrupt(); toggleBend(); }
    else if (button.hasAttribute('data-fit')) {
      interrupt();
      const match = fit(base.map(item => item.value), placeIndex);
      root.dataset.fitAvailable = String(match !== null);
      if (match !== null) { lambda = match; editingBase = false; }
      paint();
    } else if (button.hasAttribute('data-apply')) {
      interrupt();
      const value = ['real','imag'].map(key => q('[data-' + key + ']').valueAsNumber);
      if (value.every(Number.isFinite)) setExact(value);
    } else if (button.hasAttribute('data-root-apply')) {
      interrupt();
      setExact(unit(Number(q('[data-root]').value), n), false);
    }
    controls();
  }, { signal });

  q('[data-preset]').addEventListener('change', event => {
    const choice = event.target.value;
    if (choice === 'free') { preset = choice; fixedFrequency = null; return; }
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
  document.addEventListener('visibilitychange', animation.wake, { signal });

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
