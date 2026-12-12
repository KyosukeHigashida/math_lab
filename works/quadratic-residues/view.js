import { cover, exponentTable, fields, key, liftDisplacement, makeField, mod, name, unwrapTurn } from './model.js';
import { arc, connector, labelNodes, placeNode, point, populate, position, stackLayer, translate, zeroPoint } from './media/plate.js';

const fieldName = q => 'F' + [...String(q)].map(i => '₀₁₂₃₄₅₆₇₈₉'[i]).join('');
const phaseLabel = running => running ? '一時停止' : '再生';
const ease = t => t * t * (3 - 2 * t);
const signed = x => (x < -.005 ? '−' : '') + Math.abs(x).toFixed(2);
const coverRings = [['upper', '上 · もとの数'], ['lower', '下 · 二乗の行き先']];
const orbitRing = [['orbit', '乗法群']];

const coverMarks = '<g data-spins class="qr-spins" aria-hidden="true">'
  + '<g data-pin="first"><circle r="12"/><circle r="6"/></g>'
  + '<g data-pin="second"><circle r="12"/><path d="M0 -8 8 0 0 8 -8 0Z"/></g>'
  + '<g data-pin="lower"><circle r="12"/><circle r="5"/></g></g>';

const connection = branch =>
  '<path class="qr-road" data-road="' + branch + '" pathLength="1"/>'
  + '<circle class="qr-spark" data-spark="' + branch + '" r="6"/>';

export async function mount(root, { math = window.SiteMath } = {}) {
  await math.ready;
  root.classList.add('qr-studio');
  root.innerHTML = '<div class="qr-head" aria-label="展示の選択">'
    + '<div class="qr-segments" aria-label="作品の見方"><button type="button" data-scene="cover">二重被覆</button>'
    + '<button type="button" data-scene="orbit">原始根と回転</button></div>'
    + '<label>有限体 <select data-field-select>' + fields.map(q => '<option value="' + q + '">' + fieldName(q) + '</option>').join('') + '</select></label>'
    + '</div><div class="qr-subhead">'
    + '<div class="qr-segments" data-cover-ui aria-label="有限体と円周"><button type="button" data-mode="finite">離散</button>'
    + '<button type="button" data-mode="circle">連続</button></div>'
    + '<div class="qr-segments" data-orbit-ui aria-label="元の並べ方"><button type="button" data-order="listed">値の順</button>'
    + '<button type="button" data-order="powers">冪順</button><button type="button" data-generator-use>この元を基準に</button></div>'
    + '<button type="button" data-labels>指数表示</button>'
    + '</div><svg data-plate class="qr-plate" viewBox="0 0 560 440" aria-label="有限体と円周の実験図">'
    + '<g data-cover-plate>' + stackLayer(coverRings)
    + '<g data-guides aria-hidden="true"></g>'
    + '<g class="qr-angle-labels" aria-hidden="true"><text x="468" y="56" data-display-angle="upper"/><text x="468" y="420" data-display-angle="lower"/></g>'
    + '<path data-track="upper" class="qr-track qr-upper"/><path data-track="lower-a" class="qr-track qr-lower"/>'
    + '<path data-track="lower-b" class="qr-track qr-lower qr-second-pass"/>'
    + '<g data-connections aria-hidden="true">' + connection('first') + connection('second') + '</g>'
    + '<g data-nodes="upper"></g><g data-nodes="lower"></g>'
    + '<g data-drag-targets>' + coverRings.map(([ring]) =>
      '<path d="' + arc(ring, 0, 1) + '" data-operate="' + ring + '" role="slider" tabindex="0" aria-label="'
      + (ring === 'upper' ? '上の円周の角度' : '下の円周の角度') + '" aria-valuemin="0" aria-valuemax="359"/>').join('')
    + '</g>' + coverMarks + '</g>'
    + '<g data-orbit-plate>' + stackLayer(orbitRing)
    + '<path class="qr-orbit-line" data-orbit-line aria-hidden="true"/><g data-nodes="orbit"></g>'
    + '<g class="qr-orbit-cursor" data-orbit-cursor aria-hidden="true"><circle r="12"/><circle r="5"/></g></g>'
    + '</svg><div class="qr-legend" aria-label="図の記号">'
    + '<span><i class="qr-key-square"></i>平方元</span><span><i class="qr-key-nonsquare"></i>非平方元</span>'
    + '<span><i class="qr-key-generator"></i>原始根</span><button type="button" data-guides-button aria-pressed="false">対応線</button>'
    + '</div><div class="qr-consider"><span data-story></span><span class="qr-equation" data-equation></span>'
    + '<span class="qr-meters" data-meters><span>上 <output data-top-meter>0.00</output></span><span>下 <output data-bottom-meter>0.00</output></span><span>周</span></span></div>'
    + '<div class="qr-controls" aria-label="運動の操作"><button type="button" data-play>再生</button>'
    + '<button type="button" data-step>一手進める</button><button type="button" data-reset>初めに戻す</button></div>';

  const q = selector => root.querySelector(selector);
  const qa = selector => [...root.querySelectorAll(selector)];
  const svg = q('[data-plate]');
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  const controller = new AbortController();
  const { signal } = controller;
  const play = q('[data-play]');
  const step = q('[data-step]');
  const equation = q('[data-equation]');
  const story = q('[data-story]');
  const rings = ['upper', 'lower', 'orbit'];
  const nodeLayers = new Map(rings.map(ring => [ring, q('[data-nodes="' + ring + '"]')]));
  const tracks = qa('[data-track]');
  const pins = qa('[data-pin]');
  const roads = qa('[data-road]');
  const sparks = qa('[data-spark]');
  const angles = qa('[data-operate]');
  let field, table, generator, nodes, byKey, ordering, displayed, selected, orbit, trace, angle, source, target;
  let count = 0, startTurn = 0, runOrigin = null, stage = 'cover', kind = 'finite', exponents = false;
  let visited = new Set(), finished = false, reached = false, guide = false, drag = null;
  let autorun = false, paused = false, animation = null, frame = 0, mathRequest = 0;
  const glyphCache = new Map();
  let labelRequest = 0;
  let labelsReady = Promise.resolve();

  function flag(selector, match) {
    for (const el of qa(selector)) el.setAttribute('aria-pressed', String(match(el)));
  }

  function readouts(message, tex) {
    if (story.textContent !== message) story.textContent = message;
    if (equation.dataset.tex === tex) return;
    const ticket = ++mathRequest;
    equation.dataset.tex = tex;
    // Render off the plate so a late formula cannot replace a newer selection.
    const draft = document.createElement('span');
    draft.dataset.tex = tex;
    math.render(draft).then(() => {
      if (ticket !== mathRequest || signal.aborted) return;
      equation.replaceChildren(...draft.childNodes);
      equation.dataset.mathState = 'ready';
      equation.dataset.renderedTex = tex;
    }).catch(() => {});
  }

  function syncControls() {
    root.dataset.scene = stage;
    root.dataset.mode = kind;
    root.dataset.field = field.q;
    root.dataset.base = key(generator);
    root.dataset.order = ordering;
    root.dataset.density = field.n > 14 ? 'high' : field.n > 8 ? 'medium' : 'low';
    root.dataset.playing = String(autorun);
    root.dataset.paused = String(paused);
    root.dataset.finished = String(finished);
    root.dataset.guides = String(guide);
    const label = phaseLabel(autorun);
    if (play.textContent !== label) play.textContent = label;
    play.setAttribute('aria-pressed', String(autorun));
    play.setAttribute('aria-disabled', String(['order', 'closed'].includes(root.dataset.motion)));
    step.setAttribute('aria-disabled', String(autorun || Boolean(animation) || (stage === 'orbit' && reached)));
    q('[data-generator-use]').setAttribute('aria-disabled', String(field.order(selected) !== field.n));
    flag('[data-scene]', el => el.dataset.scene === stage);
    flag('[data-mode]', el => el.dataset.mode === kind);
    flag('[data-order]', el => el.dataset.order === ordering);
    flag('[data-labels]', () => exponents);
    flag('[data-guides-button]', () => guide);
    for (const el of angles) {
      const active = kind === 'circle' && stage === 'cover';
      el.setAttribute('aria-hidden', String(!active));
      el.setAttribute('tabindex', active ? '0' : '-1');
    }
    const inert = kind === 'circle' && stage === 'cover';
    for (const ring of ['upper', 'lower']) {
      const layer = nodeLayers.get(ring);
      layer.setAttribute('aria-hidden', String(inert));
      nodes[ring].forEach(({ group }) => group.setAttribute('tabindex',
        !inert && group.dataset.tabStop === 'true' ? '0' : '-1'));
    }
  }

  function unmark(node) {
    node.group.removeAttribute('data-accent');
    node.group.removeAttribute('data-visited');
    node.group.setAttribute('aria-pressed', 'false');
  }

  function mark(ring, value, accent) {
    const node = nodes[ring].get(key(value));
    if (node) {
      node.group.dataset.accent = accent;
      node.group.setAttribute('aria-pressed', 'true');
    }
  }

  function showFinite() {
    const roots = field.roots(target);
    for (const ring of ['upper', 'lower']) nodes[ring].forEach(unmark);
    if (source) mark('upper', source, 'first');
    for (const value of roots) if (value !== source) mark('upper', value, source ? 'second' : 'root');
    mark('lower', target, !roots.length ? 'empty' : 'target');
    for (const index of visited) nodes.lower.get(key(table.at(index))).group.dataset.visited = 'true';
    root.dataset.target = key(target);
    root.dataset.fiber = roots.length;
    root.dataset.source = source ? key(source) : '';
  }

  function showOrbit() {
    nodes.orbit.forEach(unmark);
    mark('orbit', selected, 'first');
    for (let i = 0; i <= trace; i++) nodes.orbit.get(key(orbit[i % orbit.length])).group.dataset.visited = 'true';
    root.dataset.orderOf = orbit.length;
    root.dataset.trace = trace;
    root.dataset.closed = String(reached);
  }

  const power = value => table.index(value) / field.n;
  const coordinate = (ring, value) => value === field.zero ? zeroPoint(ring) : point(ring, power(value));
  const conciseTex = name;

  function finiteReading() {
    const roots = field.roots(target);
    const symbol = field.degree === 1 ? '\\left(\\frac{' + conciseTex(target) + '}{' + field.p + '}\\right)'
      : '\\chi(' + conciseTex(target) + ')';
    const equation = source ? '(' + conciseTex(source) + ')^2=' + conciseTex(target) + '\\qquad'
      : '\\#\\{x:x^2=' + conciseTex(target) + '\\}=' + roots.length + '\\qquad';
    readouts(finished ? '一つおきに到着' : roots.length === 0 ? '届く元はなし' : roots.length + ' 本の道が届く',
      equation + symbol + '=' + field.character(target));
  }

  function orbitReading() {
    const value = conciseTex(selected);
    const rank = field.order(selected);
    const quality = (field.character(selected) === 1 ? '平方元' : '非平方元')
      + '・' + (rank === field.n ? '原始根' : '非原始根');
    const coordinate = ordering === 'powers' ? '\\qquad g=' + conciseTex(generator)
      + ',\\quad a=g^{' + table.index(selected) + '}' : '';
    readouts(quality, 'a=' + value + ',\\quad \\operatorname{ord}(a)=' + rank + coordinate);
  }

  function readCircle() {
    readouts(finished ? '離散の像を下に刻む' : '円周上の角度',
      '\\theta,\\ \\theta+\\pi\\quad\\longmapsto\\quad 2\\theta');
  }

  function syncLabels() {
    const labels = [];
    const collect = (element, tex) => labels.push({ element, tex });
    for (const ring of ['upper', 'lower']) labelNodes(nodes[ring], field, table, exponents, power, ring, collect);
    labelNodes(nodes.orbit, field, table, exponents, value => displayed.get(key(value)), 'orbit', collect);

    const ticket = ++labelRequest;
    const sample = document.createElementNS(svg.namespaceURI, 'svg');
    for (const tex of new Set(labels.map(label => label.tex))) {
      if (glyphCache.has(tex)) continue;
      const node = document.createElementNS(svg.namespaceURI, 'g');
      node.dataset.tex = tex;
      node.dataset.size = '16';
      sample.append(node);
    }

    const install = () => {
      for (const rendered of sample.children) {
        const glyph = rendered.firstElementChild;
        const width = Number(glyph.getAttribute('width'));
        glyph.setAttribute('x', -width / 2);
        glyphCache.set(rendered.dataset.tex, glyph);
      }
      if (ticket !== labelRequest || signal.aborted) return;
      for (const { element, tex } of labels) {
        if (element.dataset.numberLabel === tex) continue;
        element.dataset.numberLabel = tex;
        element.replaceChildren(glyphCache.get(tex).cloneNode(true));
      }
    };

    if (sample.childElementCount) labelsReady = math.render(sample).then(install).catch(() => {});
    else {
      install();
      labelsReady = Promise.resolve();
    }
  }

  function guidePaths() {
    if (!guide) return;
    q('[data-guides]').innerHTML = table.sequence.map((value, index) =>
      '<path d="' + connector(point('upper', index / field.n), point('lower', 2 * index / field.n), 0) + '"/>').join('');
  }

  function paintTrails() {
    const delta = angle - startTurn;
    const boundary = startTurn + Math.sign(delta) * .5;
    tracks[0].setAttribute('d', arc('upper', startTurn, angle, -5));
    tracks[1].setAttribute('d', arc('lower', 2 * startTurn,
      2 * (Math.abs(delta) <= .5 ? angle : boundary), -5));
    tracks[2].setAttribute('d', Math.abs(delta) <= .5 ? '' : arc('lower', 2 * boundary, 2 * angle, 6));
    const values = cover(angle);
    root.dataset.upperTurn = angle.toFixed(8);
    root.dataset.lowerTurn = values.lower.toFixed(8);
    root.dataset.secondTurn = values.second.toFixed(8);
    q('[data-top-meter]').value = signed(delta);
    q('[data-bottom-meter]').value = signed(delta * 2);
    for (const el of angles) {
      const degree = Math.floor(mod(el.dataset.operate === 'lower' ? values.lower : angle, 1) * 360);
      el.setAttribute('aria-valuenow', degree);
      if (kind === 'circle') {
        const label = q('[data-display-angle="' + el.dataset.operate + '"]');
        const next = String(degree).padStart(3, '0') + '°';
        if (label.textContent !== next) label.textContent = next;
      }
    }
  }

  function drawConnections(routes, progressive, progress) {
    for (const [index, line] of roads.entries()) {
      const route = routes[index];
      const spark = sparks[index];
      if (!route) {
        line.removeAttribute('d');
        spark.setAttribute('visibility', 'hidden');
        continue;
      }
      const [from, to] = route;
      const t = progressive ? Math.max(0, Math.min(1, progressive === 'sequential' ? progress * 2 - index : progress)) : 1;
      line.setAttribute('d', connector(from, to, routes.length === 1 ? 0 : index ? -27 : 27));
      line.setAttribute('stroke-dasharray', (t || .00001) + ' 1');
      if (t > 0 && t < 1) {
        const sample = line.getPointAtLength(line.getTotalLength() * t);
        spark.setAttribute('cx', sample.x);
        spark.setAttribute('cy', sample.y);
        spark.setAttribute('visibility', 'visible');
      } else spark.setAttribute('visibility', 'hidden');
    }
  }

  function finiteRoutes(type = '', progress = 1) {
    const roots = field.roots(target);
    const origins = source ? [source, ...roots.filter(value => value !== source)] : roots;
    drawConnections(origins.map(value => [coordinate('upper', value), coordinate('lower', target)]), type, progress);
  }

  function angularFrame() {
    const { first, second, lower } = cover(angle);
    const a = point('upper', first);
    const b = point('upper', second);
    const y = point('lower', lower);
    drawConnections([[a, y], [b, y]]);
    for (const [index, p] of [a, b, y].entries()) pins[index].setAttribute('transform', translate(p));
    paintTrails();
  }

  function syncOrbitTrail(cursor, angularStop = null) {
    const pos = value => displayed.get(key(value));
    const path = q('[data-orbit-line]');
    const cursorNode = q('[data-orbit-cursor]');
    if (ordering === 'powers') {
      const from = pos(field.one);
      const travel = table.index(selected) / field.n;
      const stop = angularStop ?? from + trace * travel;
      path.setAttribute('d', arc('orbit', from, stop, 0));
      cursorNode.setAttribute('transform', translate(point('orbit', stop)));
    } else {
      const points = Array.from({ length: trace + 1 }, (_, index) => point('orbit', pos(orbit[index % orbit.length])));
      if (cursor) points.push(cursor);
      path.setAttribute('d', points.map((p, i) => (i ? 'L' : 'M') + p.join(',')).join(''));
      cursorNode.setAttribute('transform', translate(points.at(-1)));
    }
  }

  function tick(now) {
    const task = animation;
    if (!task || paused) return;
    if (task.previous !== null) task.elapsed += Math.min(now - task.previous, 50);
    task.previous = now;
    const progress = Math.min(task.elapsed / task.duration, 1);
    const shown = task.levels ? Math.floor(progress * task.levels) / task.levels : progress;
    root.dataset.phase = progress.toFixed(3);
    task.paint(shown);
    if (progress < 1) frame = requestAnimationFrame(tick);
    else {
      animation = null;
      root.dataset.motion = 'idle';
      task.done();
      syncControls();
    }
  }

  function animate(type, duration, paint, done, levels = 1) {
    cancelAnimationFrame(frame);
    root.dataset.motion = type;
    root.dataset.phase = '0.000';
    if (media.matches && !autorun && levels === 1) {
      paint(1);
      root.dataset.phase = '1.000';
      root.dataset.motion = 'idle';
      done();
      syncControls();
      return;
    }
    animation = { duration: media.matches && levels === 1 ? 155 : duration,
      levels: media.matches ? levels : 0, elapsed: 0, previous: null, paint, done };
    paint(0);
    frame = requestAnimationFrame(tick);
    syncControls();
  }

  function orbitPositions() {
    return new Map(field.nonzero.map((value, index) => [key(value),
      ordering === 'powers' ? power(value) : index / field.n,
    ]));
  }

  function stop({ keepArrangementFrame = false } = {}) {
    if (root.dataset.motion === 'order' && !keepArrangementFrame) {
      displayed = orbitPositions();
      syncLabels();
      syncOrbitTrail();
    }
    cancelAnimationFrame(frame);
    animation = null;
    autorun = paused = false;
    runOrigin = null;
    drag = null;
    root.dataset.motion = 'idle';
    root.dataset.phase = '1.000';
  }

  function inspect(ring, value) {
    stop();
    visited.clear();
    finished = false;
    const isUpper = ring === 'upper';
    source = isUpper ? value : null;
    target = isUpper ? field.square(value) : value;
    const representative = source ?? field.roots(target)[0];
    angle = representative && representative !== field.zero ? power(representative) : 0;
    startTurn = angle;
    count = 0;
    showFinite();
    paintTrails();
    root.dataset.angular = 'false';
    finiteReading();
    if (field.roots(target).length) animate('route', isUpper && target !== field.zero ? 690 : 420,
      t => finiteRoutes(isUpper && target !== field.zero ? 'sequential' : 'together', t), () => {});
    else {
      finiteRoutes();
      syncControls();
    }
  }

  function finiteStep() {
    const from = angle;
    const goal = from + 1 / field.n;
    root.dataset.angular = 'true';
    animate('step', Math.min(395, 2800 / field.n), t => {
      angle = from + (goal - from) * ease(t);
      angularFrame();
    }, () => {
      angle = goal;
      source = table.at(Math.round(angle * field.n));
      target = field.square(source);
      visited.add(table.index(target));
      count++;
      showFinite();
      if (autorun && count < field.n) finiteStep();
      else {
        finished = count >= field.n;
        autorun = false;
        finiteReading();
      }
    });
  }

  function circleSweep() {
    runOrigin = angle;
    startTurn = angle;
    finished = false;
    root.dataset.angular = 'true';
    animate('sweep', 3760, t => {
      angle = runOrigin + t;
      angularFrame();
    }, () => {
      autorun = false;
      finished = true;
      root.dataset.finished = 'true';
      nodes.lower.forEach(node => { if (node.group.dataset.square === 'true') node.group.dataset.visited = 'true'; });
      readCircle();
    }, 8);
  }

  function reorder(next, nextGenerator = generator) {
    const from = new Map(displayed);
    ordering = next;
    generator = nextGenerator;
    table = exponentTable(field, generator);
    const goals = orbitPositions();
    visited.clear();
    showOrbit();
    guidePaths();
    animate('order', 590, t => {
      for (const [id, to] of goals) {
        const a = from.get(id);
        const b = unwrapTurn(a, to);
        const shown = t === 1 ? to : a + (b - a) * ease(t);
        displayed.set(id, shown);
        placeNode(nodes.orbit.get(id), 'orbit', shown);
      }
      q('[data-orbit-line]').setAttribute('d', '');
      q('[data-orbit-cursor]').setAttribute('transform', translate(point('orbit', displayed.get(key(orbit[trace % orbit.length])))));
    }, () => {
      syncLabels();
      syncOrbitTrail();
      orbitReading();
    });
  }

  function setMultiplier(value) {
    stop();
    selected = value;
    orbit = field.orbit(value);
    trace = 0;
    reached = finished = false;
    showOrbit();
    syncOrbitTrail();
    orbitReading();
    syncControls();
  }

  function orbitStep() {
    if (reached) return;
    const preceding = orbit[trace % orbit.length];
    const following = orbit[(trace + 1) % orbit.length];
    const from = point('orbit', displayed.get(key(preceding)));
    const to = point('orbit', displayed.get(key(following)));
    const rotation = table.index(selected) / field.n;
    const start = power(field.one) + trace * rotation;
    animate('orbit', Math.max(180, 350 - field.n * 5), t => {
      const phase = ease(t);
      if (ordering === 'powers') syncOrbitTrail(null, start + rotation * phase);
      else syncOrbitTrail(from.map((v, i) => v + (to[i] - v) * phase));
    }, () => {
      trace++;
      reached = trace === orbit.length;
      showOrbit();
      syncOrbitTrail();
      if (reached) {
        autorun = false;
        if (ordering === 'listed' && trace === field.n) {
          animate('closed', 175, () => {}, () => reorder('powers', selected));
        }
      } else if (autorun) orbitStep();
    });
  }

  function changeMode(next) {
    if (next === kind) return;
    const wasMoving = root.dataset.angular === 'true';
    stop();
    kind = next;
    count = 0;
    finished = false;
    visited.clear();
    startTurn = angle;
    if (kind === 'circle') {
      nodes.upper.forEach(unmark);
      nodes.lower.forEach(unmark);
      root.dataset.angular = 'true';
      root.dataset.source = '';
      root.dataset.target = '';
      root.dataset.fiber = '';
      angularFrame();
      readCircle();
    } else if (wasMoving) {
      inspect('upper', table.at(Math.round(angle * field.n)));
    }
    syncControls();
  }

  function setScene(next) {
    if (next === stage) return;
    stop();
    stage = next;
    finished = reached = false;
    if (stage === 'orbit') setMultiplier(selected);
    else {
      count = 0;
      if (kind === 'finite') {
        const anchor = source ?? field.roots(target)[0];
        angle = anchor && anchor !== field.zero ? power(anchor) : 0;
      }
      startTurn = angle;
      paintTrails();
      syncLabels();
      if (kind === 'finite') {
        visited.clear();
        root.dataset.angular = 'false';
        showFinite();
        finiteRoutes();
        finiteReading();
      } else {
        root.dataset.angular = 'true';
        angularFrame();
        readCircle();
      }
    }
    syncControls();
  }

  function reset(qValue = field?.q ?? 9) {
    stop();
    field = makeField(qValue);
    generator = field.defaultGenerator;
    table = exponentTable(field, generator);
    selected = generator;
    orbit = field.orbit(selected);
    trace = count = 0;
    reached = finished = false;
    ordering = 'listed';
    displayed = orbitPositions();
    nodes = Object.fromEntries(rings.map(ring => [ring, populate(nodeLayers.get(ring), field, ring)]));
    byKey = new Map(field.elements.map(value => [key(value), value]));
    visited = new Set();
    source = generator;
    target = field.square(source);
    angle = kind === 'circle' ? 0 : power(source);
    startTurn = angle;
    q('[data-field-select]').value = field.q;
    syncLabels();
    syncOrbitTrail();
    showOrbit();
    showFinite();
    guidePaths();
    if (stage === 'orbit') orbitReading();
    else if (kind === 'circle') {
      nodes.upper.forEach(unmark);
      nodes.lower.forEach(unmark);
      root.dataset.source = root.dataset.target = root.dataset.fiber = '';
      angularFrame();
      readCircle();
    } else {
      finiteReading();
      finiteRoutes();
      paintTrails();
    }
    root.dataset.angular = String(kind === 'circle');
    syncControls();
  }

  function start() {
    if (autorun) {
      autorun = false;
      paused = Boolean(animation);
      cancelAnimationFrame(frame);
      if (stage === 'cover' && kind === 'finite') finiteReading();
    } else {
      if (paused && animation) {
        autorun = true;
        paused = false;
        animation.previous = null;
        frame = requestAnimationFrame(tick);
      } else {
        if (play.getAttribute('aria-disabled') === 'true') return;
        if (root.dataset.motion === 'route') stop();
        if (stage === 'orbit' && reached) setMultiplier(selected);
        finished = false;
        autorun = true;
        if (stage === 'orbit') {
          if (!animation) orbitStep();
        } else if (kind === 'circle') {
          nodes.lower.forEach(unmark);
          readCircle();
          circleSweep();
        } else {
          if (!animation) {
            startTurn = angle;
            count = 0;
            visited.clear();
            if (source && source !== field.zero) visited.add(table.index(target));
            finiteStep();
          }
        }
      }
    }
    syncControls();
  }

  function singleStep() {
    if (step.getAttribute('aria-disabled') === 'true') return;
    if (stage === 'orbit') orbitStep();
    else if (kind === 'finite') {
      if (count >= field.n) {
        count = 0;
        finished = false;
        startTurn = angle;
        visited.clear();
      }
      finiteStep();
    } else {
      nodes.lower.forEach(unmark);
      if (finished) {
        startTurn = angle;
        finished = false;
        readCircle();
      }
      const from = angle;
      animate('step', 310, t => {
        angle = from + ease(t) / field.n;
        angularFrame();
      }, () => {});
    }
  }

  function svgPoint(event) {
    const matrix = svg.getScreenCTM();
    return new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
  }

  function chooseNode(node, event) {
    const ring = node.dataset.ring;
    let value = byKey.get(node.dataset.key);
    if (event.detail && value !== field.zero) {
      const click = svgPoint(event);
      const candidates = ring === 'orbit' ? [...nodes.orbit.values()] : [...nodes[ring].values()];
      const distance = candidate => {
        const [x, y] = candidate === field.zero ? zeroPoint(ring)
          : point(ring, ring === 'orbit' ? displayed.get(key(candidate)) : power(candidate));
        return (click.x - x) ** 2 + (click.y - y) ** 2;
      };
      for (const item of candidates) {
        const candidate = byKey.get(item.group.dataset.key);
        if (distance(candidate) < distance(value)) value = candidate;
      }
    }
    if (ring === 'orbit') setMultiplier(value);
    else if (kind === 'finite') inspect(ring, value);
  }

  root.addEventListener('click', event => {
    const t = event.target.closest('button,[data-key]');
    if (!t) return;
    if (t.dataset.scene) setScene(t.dataset.scene);
    else if (t.dataset.mode) changeMode(t.dataset.mode);
    else if (t.hasAttribute('data-play')) start();
    else if (t.hasAttribute('data-step')) singleStep();
    else if (t.hasAttribute('data-reset')) reset();
    else if (t.hasAttribute('data-labels')) {
      exponents = !exponents;
      syncLabels();
      syncControls();
    } else if (t.hasAttribute('data-guides-button')) {
      guide = !guide;
      guidePaths();
      syncControls();
    } else if (t.dataset.order && t.dataset.order !== ordering) {
      stop({ keepArrangementFrame: true });
      reorder(t.dataset.order);
    } else if (t.hasAttribute('data-generator-use') && field.order(selected) === field.n
      && (ordering !== 'powers' || generator !== selected)) {
      stop({ keepArrangementFrame: true });
      reorder('powers', selected);
    } else if (t.dataset.key) chooseNode(t, event);
  }, { signal });

  root.addEventListener('change', event => {
    if (event.target.matches('[data-field-select]')) reset(Number(event.target.value));
  }, { signal });

  function moveCircle(ring, delta) {
    stop();
    if (finished) {
      startTurn = angle;
      finished = false;
      nodes.lower.forEach(unmark);
      readCircle();
    }
    angle = liftDisplacement(angle, ring, delta);
    angularFrame();
    syncControls();
  }

  svg.addEventListener('keydown', event => {
    if (event.target.dataset.operate) {
      const direction = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageUp: 1, PageDown: -1 }[event.key];
      if (!direction) return;
      event.preventDefault();
      moveCircle(event.target.dataset.operate, direction * (event.key.startsWith('Page') ? .25 : 1 / 24));
      return;
    }
    const node = event.target.closest('[data-key]');
    if (!node) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      chooseNode(node, { detail: 0 });
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      const ring = node.dataset.ring;
      const values = ring === 'orbit' && ordering === 'listed' ? field.nonzero : table.sequence;
      const index = values.findIndex(value => key(value) === node.dataset.key);
      const next = nodes[ring].get(key(values[mod(index + (event.key === 'ArrowRight' ? 1 : -1), field.n)])).group;
      for (const { group } of nodes[ring].values()) {
        const focusable = group === next || group.dataset.zero === 'true';
        group.dataset.tabStop = String(focusable);
        group.setAttribute('tabindex', focusable ? '0' : '-1');
      }
      next.focus({ preventScroll: true });
    }
  }, { signal });

  svg.addEventListener('pointerdown', event => {
    const handle = event.target.closest('[data-operate]');
    if (!handle || event.button !== 0 || kind !== 'circle') return;
    const ring = handle.dataset.operate;
    const p = svgPoint(event);
    const wrapped = position(ring, p.x, p.y);
    const prior = ring === 'lower' ? angle * 2 : angle;
    const current = unwrapTurn(prior, wrapped);
    moveCircle(ring, current - prior);
    drag = { ring, pointer: event.pointerId, last: current };
    handle.focus({ preventScroll: true });
    svg.setPointerCapture(event.pointerId);
  }, { signal });

  svg.addEventListener('pointermove', event => {
    if (!drag || drag.pointer !== event.pointerId) return;
    const p = svgPoint(event);
    const current = unwrapTurn(drag.last, position(drag.ring, p.x, p.y));
    angle = liftDisplacement(angle, drag.ring, current - drag.last);
    drag.last = current;
    angularFrame();
  }, { signal });

  svg.addEventListener('lostpointercapture', () => { drag = null; }, { signal });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && autorun) start();
  }, { signal });
  reset(9);
  await labelsReady;
  await math.render(root);
  root.dataset.ready = 'true';
  return { destroy() {
    stop();
    controller.abort();
    delete root.dataset.ready;
    root.replaceChildren();
  } };
}
