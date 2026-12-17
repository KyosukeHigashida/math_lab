import { HEXAGON, cartesian, surface, textureAt } from './model.js';
import { initial } from './media/initial.js';

const palettes = Object.freeze({
  Mineral: { tiles: ['#B56A47', '#365F65', '#E3C999'], ink: '#282E30', ground: '#F1EDE4' },
  Obsidian: { tiles: ['#CF492D', '#243C4C', '#D2CDBE'], ink: '#161B20', ground: '#F2EFE7' },
  Botanical: { tiles: ['#A8AD79', '#414E3C', '#C58D99'], ink: '#343630', ground: '#F1EDDF' },
});
const ratio = Math.sqrt(3) / 2;
const defaultLimit = 2 ** 25;

function tracePolygon(context, vertices, project) {
  vertices.forEach((p,i) => {
    const [x,y] = project(p);
    if(i) context.lineTo(x,y);
    else context.moveTo(x,y);
  });
  context.closePath();
}

function touchesHex([u,v], size) {
  return Math.max(Math.abs(u),Math.abs(v),Math.abs(u-v)) <= size;
}

function seedNumber(seed) {
  return Number(seed) >>> 0;
}

export async function mount(root, {math = window.SiteMath} = {}) {
  await math?.ready;
  const abort = new AbortController();
  const { signal } = abort;
  root.classList.add('arctic');
  root.innerHTML = `
    <figure class="arctic-plate">
      <canvas class="arctic-image" tabindex="0" role="img"
        aria-label="六角形を敷き詰めた菱形。触れるか、矢印キーで観察窓を動かします。"></canvas>
      <figcaption class="arctic-caption">
        <span data-identification></span>
        <div class="arctic-window"><span aria-hidden="true">窓の枚数</span><output aria-live="polite" data-local>—</output></div>
      </figcaption>
    </figure>
    <div class="arctic-controls">
      <button type="button" data-next data-control="primary">別の標本</button>
      <label class="arctic-select"><span>一辺</span><select data-size aria-label="一辺の菱形の枚数">
        <option value="12">12</option><option value="24">24</option><option value="32" selected>32</option>
        <option value="44">44</option></select></label>
      <label class="arctic-select"><span>配色</span><select data-palette aria-label="配色">
        <option>Mineral</option><option>Obsidian</option><option>Botanical</option></select></label>
      <button type="button" data-reset data-control="quiet">リセット</button>
    </div>
    <details class="arctic-details">
      <summary>標本の再現</summary>
      <div><label>種 <input data-seed type="number" min="0" max="4294967295" step="1" value="${initial.seed}"></label>
        <button type="button" data-repeat data-control="outline">この種で生成</button>
        <button type="button" data-extend data-control="quiet" aria-disabled="true">同じ種で探索を延ばす</button></div>
      <p>一辺の長さと乱数の種をそろえると、同じ模様が現れます。計算中は前の模様が残ります。</p>
    </details>
    <output class="arctic-status" data-status role="status" aria-live="polite"></output>
  `;

  const find = selector => root.querySelector(selector);
  const canvas = find('canvas');
  const context = canvas.getContext('2d');
  const backing = document.createElement('canvas');
  const paint = backing.getContext('2d');
  const local = find('[data-local]');
  const caption = find('[data-identification]');
  const status = find('[data-status]');
  const size = find('[data-size]');
  const palette = find('[data-palette]');
  const input = find('[data-seed]');
  const extend = find('[data-extend]');
  let state = { ...initial, tiles: surface(initial.heights, initial.size) };
  let probe;
  let dragging = false;
  let worker;
  let goal;
  let scale;
  let cssScale;
  let frame = 0;

  const colors = () => palettes[palette.value];
  const transform = point => {
    const [u,v] = cartesian(point);
    return [backing.width/2+u*scale, backing.height/2+v*scale];
  };
  const radius = () => Math.max(2, state.size/9);

  function overlay() {
    frame = 0;
    context.clearRect(0,0,canvas.width,canvas.height);
    context.drawImage(backing,0,0);
    if (!probe) {
      local.textContent = '—';
      local.removeAttribute('aria-label');
      return;
    }
    const [x,y] = transform(probe);
    const r = radius()*scale;
    const scheme = colors();
    context.beginPath();
    context.arc(x,y,r,0,Math.PI*2);
    context.strokeStyle = scheme.ground;
    context.lineWidth = 3.7*cssScale;
    context.stroke();
    context.strokeStyle = scheme.ink;
    context.lineWidth = 1.15*cssScale;
    context.stroke();
    const total = textureAt(state.tiles, probe, radius());
    // The long diagonals of U–V, V–W, U–W in screen coordinates.
    const angles = [-30, 90, 30];
    local.innerHTML = total.map((value,index) =>
      `<span><i aria-hidden="true" style="background:${scheme.tiles[index]};transform:rotate(${angles[index]}deg)"></i> ${value}</span>`
    ).join('');
    local.setAttribute('aria-label', `観察窓の菱形。右上がり${total[0]}枚、縦長${total[1]}枚、右下がり${total[2]}枚。`);
  }

  function redraw() {
    const start = performance.now();
    const rect = canvas.getBoundingClientRect();
    cssScale = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(1, Math.round(rect.width*cssScale));
    const height = Math.max(1, Math.round(rect.height*cssScale));
    if(canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    if(backing.width !== width || backing.height !== height) {
      backing.width = width;
      backing.height = height;
    }
    paint.clearRect(0,0,width,height);
    scale = .49 * Math.min(width,height/ratio)/state.size;
    const scheme = colors();
    const hexagon = HEXAGON.map(p => p.map(k=>k*state.size));
    // The single silhouette clips the antialiasing seam color at the outer
    // boundary. Tiles themselves remain the images of actual interface faces.
    paint.beginPath();
    tracePolygon(paint,hexagon,transform);
    paint.save();
    paint.clip();
    paint.lineWidth = .75 * cssScale;
    paint.lineJoin = 'bevel';
    const directions = scheme.tiles.map(() => new Path2D());
    for (const { kind, vertices } of state.tiles) {
      tracePolygon(directions[kind], vertices, transform);
    }
    directions.forEach((path, kind) => {
      paint.fillStyle = scheme.tiles[kind];
      paint.strokeStyle = scheme.tiles[kind];
      paint.fill(path);
      paint.stroke(path);
    });
    paint.restore();
    caption.textContent = `一辺 ${state.size} · ${state.tiles.length.toLocaleString('ja-JP')} 枚`;
    root.dataset.seed = String(state.seed);
    root.dataset.size = String(state.size);
    root.dataset.tiles = String(state.tiles.length);
    root.dataset.palette = palette.value;
    if(frame) cancelAnimationFrame(frame);
    overlay();
    root.dataset.paintMs = (performance.now()-start).toFixed(1);
  }

  function halt() {
    worker?.terminate();
    worker = null;
    root.removeAttribute('aria-busy');
  }

  function ask(n, seed, limit = defaultLimit) {
    halt();
    goal = { n, seed, limit };
    input.value = seed;
    extend.setAttribute('aria-disabled','true');
    root.setAttribute('aria-busy','true');
    status.textContent = `一辺 ${n} の標本を計算中`;
    const instance = new Worker(new URL('./media/worker.js', import.meta.url), { type: 'module' });
    worker = instance;
    instance.onmessage = ({ data }) => {
      if(worker !== instance) return;
      halt();
      root.dataset.sampleMs = data.milliseconds.toFixed(1);
      if(!data.heights) {
        status.textContent = '二つの初期条件がまだ合流していません。同じ種で延長できます。';
        extend.setAttribute('aria-disabled','false');
        return;
      }
      const {size,seed,horizon,heights} = data;
      state = {size,seed,horizon,heights,tiles:surface(heights,size)};
      if(probe && !touchesHex(probe,size)) probe = [0,0];
      status.textContent = `種 ${seed} · 平衡標本（合流済み）`;
      redraw();
    };
    instance.onerror = () => {
      if(worker !== instance) return;
      halt();
      status.textContent = '標本の計算を開始できませんでした。';
    };
    instance.postMessage({size:n,seed,limit});
  }

  function point(event) {
    const {left,top,width,height} = canvas.getBoundingClientRect();
    const x = ((event.clientX-left)/width*canvas.width-canvas.width/2)/scale;
    const y = ((event.clientY-top)/height*canvas.height-canvas.height/2)/scale;
    const v = y/ratio;
    return [x+v/2,v];
  }

  function inspect(position) {
    if(!touchesHex(position,state.size)) return;
    probe = position;
    if(!frame) frame = requestAnimationFrame(overlay);
  }
  canvas.addEventListener('pointerdown',event=>{
    const p = point(event);
    if(!touchesHex(p,state.size)) return;
    dragging = true;
    canvas.setPointerCapture(event.pointerId);
    inspect(p);
  },{signal});
  canvas.addEventListener('pointermove',event=>{
    if(dragging) inspect(point(event));
  },{signal});
  canvas.addEventListener('lostpointercapture',()=>{ dragging=false; },{signal});
  canvas.addEventListener('keydown',event=>{
    const movement = {ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[event.key];
    if(!movement && !['Enter','Escape'].includes(event.key)) return;
    event.preventDefault();
    if(event.key === 'Escape') {
      probe = undefined;
      if(frame) cancelAnimationFrame(frame);
      overlay();
    } else if(event.key === 'Enter') inspect([0,0]);
    else inspect((probe ?? [0,0]).map((p,i)=>p+movement[i]));
  },{signal});
  find('[data-next]').addEventListener('click',()=>ask(Number(size.value),seedNumber(Number(input.value)+1)),{signal});
  find('[data-repeat]').addEventListener('click',()=>ask(Number(size.value),seedNumber(input.value)),{signal});
  extend.addEventListener('click',()=>{
    if(extend.getAttribute('aria-disabled') === 'true') return;
    ask(goal.n,goal.seed,goal.limit*2);
  },{signal});
  size.addEventListener('change',()=>ask(Number(size.value),seedNumber(input.value)),{signal});
  palette.addEventListener('change',redraw,{signal});
  find('[data-reset]').addEventListener('click',()=>{
    halt();
    extend.setAttribute('aria-disabled','true');
    state = { ...initial, tiles: surface(initial.heights, initial.size) };
    probe = undefined;
    input.value = initial.seed;
    palette.value = 'Mineral';
    size.value = initial.size;
    status.textContent = `種 ${state.seed} · 平衡標本（合流済み）`;
    redraw();
  },{signal});

  const observer = new ResizeObserver(redraw);
  observer.observe(canvas);
  status.textContent = `種 ${state.seed} · 平衡標本（合流済み）`;
  redraw();
  root.dataset.ready = 'true';
  return { destroy() {
    halt();
    observer.disconnect();
    abort.abort();
    if(frame) cancelAnimationFrame(frame);
    root.replaceChildren();
    delete root.dataset.ready;
  }};
}
