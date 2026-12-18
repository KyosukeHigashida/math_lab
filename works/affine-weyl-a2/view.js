import { createModel, key, seededRandom, types } from './model.js';
import { patterns } from './media/patterns.js';
import { createPlate, timing } from './media/plate.js';

const levels = { easy: [2,3], normal: [4,6], hard: [7,10], far: [11,18] };
const newSeed = () => crypto.getRandomValues(new Uint32Array(1))[0];
const wordTex = word => word.length
  ? (word.length > 12 ? '\\cdots ' : '') + word.slice(-12).map(n=>`s_{${n+1}}`).join('\\,')
  : '\\mathrm{id}';
const focused = (a,b) => Boolean(a && b && key(a) === key(b));

export async function mount(root, { math = window.SiteMath } = {}) {
  await math.ready;
  const events = new AbortController(), { signal } = events;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  root.classList.add('weyl-studio');
  root.innerHTML = `
    <header class="weyl-heading">
      <div class="weyl-modes" role="group" aria-label="体験">
        <button type="button" data-mode="explore" aria-pressed="true">自由探索</button>
        <button type="button" data-mode="goal" aria-pressed="false">目的地</button>
        <button type="button" data-mode="growth" aria-pressed="false">鑑賞</button>
      </div>
      <select data-type aria-label="鏡の型">${Object.entries(types).map(([id,type])=>`<option value="${id}">${type.label}</option>`).join('')}</select>
    </header>
    <div class="weyl-stage">
      <canvas hidden aria-hidden="true"></canvas>
      <svg class="weyl-board" role="group" aria-label="鏡の図。三辺を押すか 1・2・3 キーで渡る"></svg>
    </div>
    <div class="weyl-readout">
      <div class="weyl-metrics" aria-label="進み具合">
        <span><span data-label-a>歩数</span> <b data-count-a>0</b></span>
        <span><span data-label-b>最短</span> <b data-count-b>0</b></span>
        <span><span data-label-c>比較</span> <b data-count-c>–</b></span>
      </div>
      <span data-status role="status"></span>
    </div>
    <div class="weyl-transport" data-control-strip>
      <button type="button" data-play aria-disabled="true"></button>
      <button type="button" data-stop aria-disabled="true">中断</button>
      <button type="button" data-reset>初めから</button>
      <label class="weyl-speed"><span>速度</span><select data-speed aria-label="再生速度">
        <option value=".55">ゆっくり</option><option value="1" selected>標準</option><option value="2">速い</option>
      </select></label>
    </div>
    <div class="weyl-tools">
      <button type="button" data-undo>一手戻る</button>
      <button type="button" data-witness aria-pressed="false">最短の道</button>
      <button type="button" data-zoom aria-pressed="false">全体を見る</button>
      <button type="button" data-new-target hidden>新しい目的地</button>
    </div>
    <div class="weyl-detail-row weyl-art-tools">
      <label class="weyl-art-picker">柄 <svg data-swatch viewBox="0 0 32 25" aria-hidden="true"><use/></svg><select data-artwork>${Object.entries(patterns).map(([id,pattern])=>`<option value="${id}">${pattern.label}</option>`).join('')}</select></label>
      <label data-growth-range hidden>範囲 <select data-limit>
        <option value="18">小景 18</option><option value="60" selected>標準 60</option><option value="100">広域 100</option>
      </select></label>
      <button type="button" data-growth-zoom aria-pressed="false" hidden>中央を拡大</button>
    </div>
    <details class="weyl-settings">
      <summary>経路比較と詳細設定</summary>
      <div data-route-controls>
        <div class="weyl-tools">
          <button type="button" data-save>Aを残してBへ</button>
          <button type="button" data-restart>Bを出発点へ</button>
          <button type="button" data-clear>Aを消す</button>
        </div>
        <div class="weyl-word"><span data-word-label>経路 A</span><span data-word></span></div>
        <div class="weyl-word"><span>保存した A</span><span data-saved-word></span></div>
        <p>同じ角を挟む二辺を交互に渡り、逆の辺から始めた経路と比べられます。</p>
      </div>
      <div class="weyl-detail-row" data-goal-controls hidden>
        <label>距離 <select data-level>
          <option value="easy">入門 2–3手</option><option value="normal" selected>普通 4–6手</option>
          <option value="hard">難 7–10手</option><option value="far">遠方 11–18手</option>
        </select></label>
        <button type="button" data-auto-compare>出発点から自動比較</button>
      </div>
      <div class="weyl-detail-row" data-growth-controls hidden>
        <label>成長方式 <select data-method>
          <option value="frontier">ランダム</option><option value="ripple">波紋</option><option value="branch">枝分かれ</option>
        </select></label>
      </div>
      <label class="weyl-seed">乱数シード <input data-seed type="number" min="0" max="4294967295" step="1" placeholder="毎回抽選"></label>
    </details>`;
  const q = name => root.querySelector(`[data-${name}]`);
  const svg = root.querySelector('svg');
  const plate = createPlate(svg,root.querySelector("canvas"));
  const states = new Map();
  let model, route, mode = 'explore';
  let growth, run, animation, frame = 0, lastTime = null, camera, width = 850, height = 500;
  let speed = 1, overview = false, closeGoal = false;
  let art = 'ground';
  let disposed = false, lastWords = '';
  const text = (name,value) => { if (q(name).textContent !== String(value)) q(name).textContent = value; };
  const pressed = (name,value) => q(name).setAttribute('aria-pressed',String(value));
  const unavailable = (name,value) => q(name).setAttribute('aria-disabled',String(value));
  const current = () => route.path.at(-1);
  const busy = () => Boolean(run || animation?.kind === 'fold');
  const goal = () => mode === 'goal' ? route.target : null;
  const phase = () => timing.growth[growth.stage];
  const seed = () => q('seed').value === '' ? newSeed() : Number(q('seed').value) >>> 0;

  function updateSwatch() {
    const points=model.origin.map(model.plane);
    const xs=points.map(p=>p[0]), ys=points.map(p=>p[1]);
    const left=Math.min(...xs), right=Math.max(...xs), top=Math.min(...ys), bottom=Math.max(...ys);
    const scale=Math.min(26/(right-left),19/(bottom-top));
    const [[x,y],[b,c],[d,e]]=points;
    const matrix=[(b-x)*scale,(c-y)*scale,(d-x)*scale,(e-y)*scale,
      16+(x-(left+right)/2)*scale,12.5+(y-(top+bottom)/2)*scale];
    q('swatch').firstElementChild.setAttribute('href',plate.motifHref);
    q('swatch').firstElementChild.setAttribute('transform',`matrix(${matrix.join(' ')})`);
  }
  function setType(id) {
    cancel();
    if (!states.has(id)) {
      const m = createModel(id);
      states.set(id,{ model:m, path:[m.origin], word:[], tiles:new Map([[key(m.origin),m.origin]]),
        saved:null, target:null, hint:false, wallOrigin:m.origin, auto:false });
    }
    route = states.get(id);
    model = route.model;
    updateSwatch();
    overview = closeGoal = false;
    if (mode === 'goal' && !route.target) chooseTarget();
    if (mode === 'growth') emptyGrowth();
    camera = focusCamera(current());
    camera = desiredCamera();
    update();
  }
  function chooseTarget() {
    const value = seed();
    route.target = model.chooseTarget(model.origin, levels[q('level').value], seededRandom(value));
    route.targetSeed = value;
    route.wallOrigin = model.origin;
    route.hint = false;
  }
  function emptyGrowth() {
    growth = { tiles:new Map([[key(model.origin),model.origin]]), stage:0, state:'ready', limit:Number(q('limit').value), zoom:false, bounds:new Map() };
  }
  function defaultScale() {
    return Math.min(width * .63,height * .55) / model.span;
  }
  function focusCamera(tile) {
    return fit([tile,...model.neighbors(tile).map(next=>next.tile)],18);
  }
  function fit(tiles, margin = 36) {
    let left=Infinity, right=-Infinity, top=Infinity, bottom=-Infinity;
    for (const tile of tiles) for (const point of tile) {
      const [x,y] = model.plane(point);
      left=Math.min(left,x); right=Math.max(right,x);
      top=Math.min(top,y); bottom=Math.max(bottom,y);
    }
    return fitBounds([left,right,top,bottom],margin);
  }
  function fitBounds([left,right,top,bottom], margin) {
    return { x:(left+right)/2, y:(top+bottom)/2,
      s:Math.min(defaultScale(),(width-2*margin)/(right-left),(height-2*margin)/(bottom-top)) };
  }
  function growthCamera() {
    if (growth.zoom || growth.state === 'ready') return focusCamera(model.origin);
    const radius = phase().radius;
    if (!growth.bounds.has(radius)) {
      // For the long view, estimate the next envelope from the distance-18
      // ball. A slightly wider frame leaves room for the outer lattice edge.
      const anchor = Math.min(radius,18);
      const points = model.shells(model.origin,anchor).flat().flatMap(tile=>tile.map(model.plane));
      const xs = points.map(p=>p[0]), ys = points.map(p=>p[1]);
      const [x,y] = model.plane(model.origin[0]);
      const factor = radius <= 18 ? 1 : (radius+1)/(anchor-1);
      growth.bounds.set(radius,[
        x+(Math.min(...xs)-x)*factor, x+(Math.max(...xs)-x)*factor,
        y+(Math.min(...ys)-y)*factor, y+(Math.max(...ys)-y)*factor,
      ]);
    }
    return fitBounds(growth.bounds.get(radius),22);
  }
  function desiredCamera() {
    if (mode === 'growth') return growthCamera();
    if (goal() && !closeGoal) return fit([model.origin,goal(),current(),...route.path,...(route.saved?.path ?? [])],32);
    const comparison = [...route.path,...(route.saved?.path ?? [])];
    if (overview) return fit(comparison);
    if (!goal() && route.saved) {
      const candidate=fit([...comparison,...model.neighbors(current()).map(next=>next.tile)],22);
      if (candidate.s * model.span >= 104) return candidate;
    }
    // The frame stays fixed during every reflection. Recenter between
    // steps only when the next mirrors would lead out of the viewport.
    if (camera && route.path.length>1) {
      const wanted=focusCamera(current());
      const margin=18;
      const visible=model.neighbors(current()).every(({tile})=>tile.every(p=>{
        const [x,y]=model.plane(p);
        return Math.abs(x-camera.x)*camera.s<width/2-margin && Math.abs(y-camera.y)*camera.s<height/2-margin;
      }));
      if (visible && Math.abs(wanted.s-camera.s)<.01) return camera;
    }
    return focusCamera(current());
  }
  function beginCamera(to, next = null) {
    if (camera.x === to.x && camera.y === to.y && camera.s === to.s || reduced.matches) {
      camera = to;
      next?.();
      draw();
      return;
    }
    animation = { kind:'camera', from:camera, to, elapsed:0, duration:timing.camera, next };
    tickSoon();
  }
  function draw() {
    const moving = animation?.kind === 'fold' ? animation : null;
    const t = moving ? (1 - Math.cos(Math.PI * Math.min(1,moving.elapsed/moving.duration))) / 2 : 0;
    const target = goal();
    let shortest = null, walls = null;
    if (route.hint && mode !== 'growth') {
      const terminal = target ?? model.origin;
      const origin = target ? route.wallOrigin : current();
      const source = target ? current() : model.origin;
      const end = target ?? current();
      if (run?.kind!=='solve') shortest = route.witness ??= model.shortestRoute(source,end,seededRandom(0)).path;
      const all = [ ...model.separatingWalls(origin,terminal), ...model.separatingWalls(current(),terminal) ];
      walls = [...new Map(all.map(wall=>[wall.join(','),wall])).values()];
    }
    plate.paint(model,{
      mode, art, cameraMoving:animation?.kind==='camera',
      bulk:mode==='growth' && phase().radius>18 && !growth.zoom,
      quiet:reduced.matches,
      fresh:animation?.kind==='sweep' ? animation.moves : [],
      freshOpacity:animation?.kind==='sweep' ? 1-animation.elapsed/animation.duration : 0,
      tiles:mode==='growth' ? growth.tiles : route.tiles,
      current:current(), start:model.origin, target, route:route.path, saved:route.saved, shortest, walls,
      moves:moving?.moves ?? [], t, foldFocus:mode!=='growth' || growth.stage===0,
      inspect:overview, locate:closeGoal, blocked:Boolean(run),
    },camera,width,height);
    root.dataset.artwork = art;
    root.dataset.camera = [camera.x,camera.y,camera.s].join(',');
    root.dataset.motion = animation?.kind ?? 'still';
    root.dataset.progress = moving ? t.toFixed(3) : '';
  }
  function updateWords() {
    if (!q('word').closest('details').open || mode === 'growth' || run && !run.paused) return;
    const next = [wordTex(route.word),route.saved?wordTex(route.saved.word):null];
    const snapshot = JSON.stringify(next);
    if (snapshot === lastWords) return;
    lastWords = snapshot;
    next.forEach((tex,i)=>{
      const field = q(i?'saved-word':'word');
      if (tex) field.dataset.tex=tex;
      else {
        delete field.dataset.tex;
        delete field.dataset.renderedTex;
        delete field.dataset.mathState;
        if (field.textContent!=='–') field.textContent='–';
      }
    });
    if (!disposed) void math.render(q('route-controls'));
  }
  function update() {
    const growing = mode === 'growth', target = goal(), atGoal = focused(current(),target);
    root.dataset.type = model.id;
    root.dataset.mode = mode;
    root.dataset.tile = key(current());
    root.dataset.target = target ? key(target) : '';
    root.dataset.targetSeed = target ? route.targetSeed : '';
    root.dataset.steps = route.word.length;
    root.dataset.remaining = target ? model.distance(current(), target) : model.distance(current());
    root.dataset.visited = growing ? growth.tiles.size : route.tiles.size;
    root.dataset.playback = run ? (run.paused?'paused':'playing') : 'idle';
    root.dataset.growth = growing ? growth.state : '';
    root.dataset.joined = String(focused(route.saved?.path.at(-1),current()));
    root.dataset.word = route.word.join('');
    if (growing) {
      text('label-a','模様'); text('count-a',growth.tiles.size);
      text('label-b','範囲'); text('count-b',phase().radius);
      text('label-c','段階'); text('count-c',growth.stage+1);
    } else {
      text('label-a','歩数'); text('count-a',route.word.length);
      text('label-b','最短'); text('count-b',target ? model.distance(model.origin,target) : model.distance(current()));
      text('label-c',target ? (atGoal?'余分':'残り') : '比較');
      text('count-c',target ? (atGoal ? route.word.length-model.distance(model.origin,target) : root.dataset.remaining)
        : route.saved?.word.length ?? '–');
    }
    const status = growing ? (growth.state==='done'?'観察範囲を敷き詰めました':'') :
      (atGoal ? '目的地に到着' : root.dataset.joined==='true' ? 'AとBの模様が重なりました' : '');
    text('status',run?'':status);
    const playLabel = run ? (run.paused?'再開':'一時停止')
      : growing ? (growth.state==='done'?'もう一度':'成長を見る') : '自動ソルブ';
    text('play',playLabel);
    unavailable('play',!run && (mode==='explore'||atGoal));
    unavailable('stop', !busy());
    unavailable('undo', growing || busy() || route.word.length===0);
    unavailable('save', busy() || route.word.length===0);
    unavailable('restart',busy() || !route.saved || route.word.length===0);
    unavailable('clear',busy() || !route.saved);
    unavailable('auto-compare',busy() || (!atGoal && !route.saved));
    unavailable('witness',growing || busy());
    unavailable('zoom',growing || busy());
    unavailable('growth-zoom',growing && !['done','interrupted'].includes(growth.state));
    pressed('growth-zoom',growing && growth.zoom);
    text('growth-zoom',growing && growth.zoom?'全景に戻る':'中央を拡大');
    pressed('witness',route.hint && !growing);
    pressed('zoom',goal() ? closeGoal : overview);
    text('zoom',goal() ? (closeGoal?'全体を見る':'足もとへ') : (overview?'足もとへ':'全体を見る'));
    text('word-label',route.saved?'経路 B':'経路 A');
    updateWords();
    draw();
  }
  function tickSoon() {
    if (!frame && !disposed && (animation || run) && !run?.paused) frame = requestAnimationFrame(tick);
  }
  function tick(now) {
    frame = 0;
    const elapsed=lastTime===null?0:Math.min(48,now-lastTime);
    lastTime=now;
    if (animation) {
      const item = animation;
      item.elapsed += elapsed * (run ? speed : 1);
      const fraction = Math.min(1,item.elapsed/item.duration);
      if (item.kind==='camera') {
        const smooth = fraction*fraction*(3-2*fraction);
        camera=Object.fromEntries(['x','y','s'].map(k=>[k,item.from[k]+(item.to[k]-item.from[k])*smooth]));
      }
      if (fraction === 1) { animation = null; item.next?.(); }
      draw();
    } else if (run) {
      run.rest -= elapsed * speed;
      if (run.rest <= 0) advanceRun();
    }
    if (!run && !animation) lastTime=null;
    tickSoon();
  }
  function fold(moves, duration, next) {
    if (reduced.matches) { next(); return; }
    animation = { kind:'fold', moves, duration, elapsed:0, next };
    draw();
    tickSoon();
  }
  function commit(move) {
    route.path.push(move.tile);
    route.word.push(move.side);
    route.tiles.set(key(move.tile),move.tile);
    route.witness=null;
  }
  function reflect(side) {
    if (mode==='growth' || busy() || overview) return;
    if (animation) { camera=animation.to; animation=null; }
    const parent = current(), tile = model.reflect(parent,side);
    fold([{parent,tile,side}],timing.fold,()=>{
      commit({ tile,side });
      update();
      beginCamera(desiredCamera());
    });
    update();
  }
  function cancel() {
    cancelAnimationFrame(frame);
    frame=0;
    lastTime=null;
    animation=null;
    run=null;
  }
  function stop() {
    if (run?.kind==='growth') { growth.state='interrupted'; growth.front=null; }
    cancel();
    update();
  }
  function restartPath() {
    route.path=[model.origin]; route.word=[]; route.wallOrigin=model.origin; route.witness=null;
  }
  function reset() {
    cancel();
    overview=closeGoal=false;
    if (mode==='growth') { startGrowth(); return; }
    restartPath();
    if (mode==='explore') {
      route.tiles=new Map([[key(model.origin),model.origin]]);
      route.saved=null;
    }
    route.hint=false;
    camera=focusCamera(model.origin);
    camera=desiredCamera();
    update();
  }
  function saveRoute() {
    route.saved={ path:[...route.path], word:[...route.word] };
    restartPath();
    update();
    beginCamera(desiredCamera());
  }
  function startSolve() {
    cancel();
    route.wallOrigin=current();
    route.hint=true;
    route.witness=null;
    overview=closeGoal=false;
    const value=seed();
    run={kind:'solve',random:seededRandom(value),rest:0,paused:false};
    root.dataset.runSeed=value;
    update();
    beginCamera(desiredCamera());
    tickSoon();
  }
  function startGrowth() {
    emptyGrowth();
    const value=seed();
    growth.front=model.growth(seededRandom(value),q('method').value);
    growth.state='growing';
    root.dataset.runSeed=value;
    camera=focusCamera(model.origin);
    run={kind:'growth',rest:0,paused:false};
    update();
    tickSoon();
  }
  function advanceRun() {
    if (run.kind==='solve') {
      const parent=current(), step=model.shortestStep(parent,goal(),run.random);
      if (!step) { run=null; update(); return; }
      fold([{parent,...step}],timing.solveFold,()=>{
        commit(step);
        run.rest=reduced.matches?0:timing.solveRest;
        update();
      });
      return;
    }
    const step = phase(), moves=[], occupied=new Set();
    if (step.radius>18) {
      const started=performance.now();
      while (moves.length < step.batch && (moves.length===0 || performance.now()-started < 4)) {
        const next=growth.front.next(step.radius);
        if (!next) break;
        moves.push(next);
        growth.tiles.set(key(next.tile),next.tile);
      }
      if (moves.length) {
        if (!reduced.matches) animation={kind:'sweep',moves,duration:step.rest,elapsed:0};
        update();
        return;
      }
    }
    const vertices = next => [...next.parent,...next.tile].map(p=>p.join(','));
    for (let i=0;step.radius<=18 && i<step.batch;i++) {
      const next=growth.front.next(step.radius,next=>vertices(next).every(id=>!occupied.has(id)));
      if (!next) break;
      moves.push(next);
      for (const id of vertices(next)) occupied.add(id);
    }
    if (moves.length) {
      fold(moves,step.fold,()=>{
        for (const move of moves) growth.tiles.set(key(move.tile),move.tile);
        run.rest=reduced.matches?0:step.rest;
        update();
      });
      return;
    }
    if (step.radius===growth.limit) {
      growth.state='done';
      growth.front=null;
      run=null;
      update();
      return;
    }
    growth.stage++;
    run.rest=reduced.matches?0:220;
    update();
    beginCamera(desiredCamera());
  }
  function pause() {
    if (!run) return;
    run.paused=true;
    cancelAnimationFrame(frame);
    frame=0;
    lastTime=null;
    update();
  }
  function togglePlay() {
    if (run) {
      if (!run.paused) { pause(); return; }
      run.paused=false;
      update();
      tickSoon();
    } else if (mode==='growth') startGrowth();
    else if (mode==='goal' && !focused(current(),goal())) startSolve();
  }
  function switchMode(next) {
    if (mode===next) return;
    cancel();
    mode=next;
    overview=closeGoal=false;
    if (next==='growth') emptyGrowth();
    if (next==='goal' && !route.target) chooseTarget();
    route.witness=null;
    route.hint=false;
    root.querySelectorAll('[data-mode][aria-pressed]').forEach(item=>{
      item.setAttribute('aria-pressed',String(item.dataset.mode===mode));
    });
    q('new-target').hidden=mode!=='goal';
    q('route-controls').hidden=mode==='growth';
    q('goal-controls').hidden=mode!=='goal';
    q('growth-controls').hidden=mode!=='growth';
    q('growth-range').hidden=mode!=='growth';
    q('growth-zoom').hidden=mode!=='growth';
    camera=focusCamera(model.origin);
    camera=desiredCamera();
    update();
  }
  function resize() {
    const box=svg.getBoundingClientRect();
    if (!box.width || !box.height) return;
    if (width===box.width && height===box.height) return;
    width=box.width; height=box.height;
    svg.setAttribute('viewBox',`0 0 ${width} ${height}`);
    if (animation?.kind==='camera') {
      camera=desiredCamera();
      animation=null;
    } else camera=desiredCamera();
    draw();
  }

  const commands = {
    play:togglePlay, stop, reset,
    undo() {
      route.path.pop(); route.word.pop(); route.witness=null;
      update(); beginCamera(desiredCamera());
    },
    restart() { restartPath(); update(); beginCamera(desiredCamera()); },
    save:saveRoute,
    clear() { route.saved=null; update(); beginCamera(desiredCamera()); },
    witness() { route.hint=!route.hint; route.witness=null; update(); },
    'growth-zoom'() {
      growth.zoom=!growth.zoom;
      // Inspect at the destination resolution immediately. The overview
      // bitmap is several dozen times too small to interpolate usefully.
      camera=desiredCamera();
      update();
    },
    zoom() {
      if (goal()) closeGoal=!closeGoal;
      else overview=!overview;
      update(); beginCamera(desiredCamera());
    },
    'new-target'() { cancel(); chooseTarget(); route.witness=null; update(); beginCamera(desiredCamera()); },
    'auto-compare'() {
      if (focused(current(),goal())) saveRoute();
      else restartPath();
      startSolve();
    },
  };
  root.addEventListener('click',event=>{
    const button=event.target.closest('button');
    if (button?.dataset.mode) { switchMode(button.dataset.mode); return; }
    if (button) {
      if (button.getAttribute('aria-disabled')==='true') return;
      const action=Object.keys(commands).find(name=>button.hasAttribute(`data-${name}`));
      if (action) commands[action]();
      return;
    }
    if (!svg.contains(event.target) || busy() || mode==='growth' || overview) return;
    const mirror=event.target.closest('[data-mirror]');
    if (!mirror) return;
    // Transparent strokes overlap on small screens. Compare screen-space
    // distances to the three segments instead of relying on SVG paint order.
    const distanceTo = candidate=>{
      const path=candidate.querySelector('.plate-hit');
      const matrix=path.getScreenCTM();
      const [a,b]=[0,path.getTotalLength()].map(s=>path.getPointAtLength(s).matrixTransform(matrix));
      const dx=b.x-a.x,dy=b.y-a.y;
      const t=Math.min(1,Math.max(0,((event.clientX-a.x)*dx+(event.clientY-a.y)*dy)/(dx*dx+dy*dy)));
      return Math.hypot(event.clientX-a.x-t*dx,event.clientY-a.y-t*dy);
    };
    const nearest=[...svg.querySelectorAll('[data-mirror]')].sort((a,b)=>distanceTo(a)-distanceTo(b))[0];
    reflect(Number(nearest.dataset.mirror));
  },{signal});
  root.addEventListener('keydown',event=>{
    if (event.altKey || event.ctrlKey || event.metaKey || event.target.closest('select,input')) return;
    const mirror=event.target.closest('[data-mirror]');
    if (mirror && ['Enter',' '].includes(event.key)) {
      event.preventDefault(); reflect(Number(mirror.dataset.mirror));
    } else if (/^[123]$/.test(event.key)) {
      event.preventDefault(); reflect(Number(event.key)-1);
    }
  },{signal});
  q('type').addEventListener('change',()=>setType(q('type').value),{signal});
  q('artwork').addEventListener('change',event=>{ art=event.target.value; draw(); },{signal});
  q('speed').addEventListener('change',()=>{ speed=Number(q('speed').value); },{signal});
  root.querySelector('details').addEventListener('toggle',updateWords,{signal});
  document.addEventListener('visibilitychange',()=>{ if(document.hidden)pause(); },{signal});
  const observer=new IntersectionObserver(([entry])=>{
    if(!entry.isIntersecting && run?.kind==='growth') pause();
  });
  const sizeObserver=new ResizeObserver(resize);
  setType('A2');
  resize();
  observer.observe(svg);
  sizeObserver.observe(svg);
  root.dataset.ready='true';
  function destroy() {
    if (disposed) return;
    disposed=true;
    cancel();
    observer.disconnect();
    sizeObserver.disconnect();
    events.abort();
    delete root.dataset.ready;
    root.replaceChildren();
  }
  // Keep the original unmount() call compatible with the shared destroy() API.
  return Object.assign(destroy, { destroy });
}
