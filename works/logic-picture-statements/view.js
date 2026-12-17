import {
  colors, shapes, columns, rows, initial, statements, visibleStatements,
  evaluate, inspect, edit, validCell, newFreeWorld, editFree,
} from './model.js';

const outlines = [
  'M50 14a36 36 0 1 0 0 72a36 36 0 1 0 0-72Z',
  'M15 15H85V85H15Z',
  'M50 10L89 84H11Z',
];
const washes = {
  red:'red', circle:'blue', square:'blue', not:'green', large:'gold', left:'blue',
  included:'blue', a:'gold', b:'gold', quantity:'green',
};
const modes = [['color','色'],['shape','形'],['size','大きさ'],['position','配置'],['free','追加・削除']];
const notationChoices = [['words','ことば'],['both','式と見比べる']];
const coordinate = (x, y) => ({
  left:`${(x + .5) * 100 / columns}%`, top:`${(y + .5) * 100 / rows}%`,
});
const readObject = object => `${colors[object.color]}の${shapes[object.shape]}・${object.size ? '大' : '小'}（${object.x + 1}列${object.y + 1}行）`;
const options = items => items.map(([id,label])=>`<option value="${id}">${label}</option>`).join('');

function motif() {
  return '<svg viewBox="0 0 100 100" aria-hidden="true"><g class="pw-figure"><path class="pw-fill"/><path class="pw-reference"/><path class="pw-part-outline"/><path class="pw-evidence"/></g></svg>';
}

function setMotif(node, object, reference = '', mark = '', partial = '') {
  const face = outlines[object.shape];
  node.dataset.color = object.color;
  node.dataset.size = object.size;
  node.dataset.reference = reference;
  node.dataset.mark = mark;
  node.dataset.partMark = partial;
  for (const path of node.querySelectorAll('.pw-fill,.pw-reference,.pw-part-outline,.pw-evidence')) {
    path.setAttribute('d', face);
  }

}

function statementRow(statement, index) {
  const words = statement.words.map(token => {
    if (typeof token === 'string') return `<span>${token}</span>`;
    const [key,label] = token;
    return `<button type="button" data-fragment="${key}"${key.length===1 ? ` data-inline="${key}" aria-label="図形 ${key}">${motif()}` : `>${label}`}</button>`;
  }).join('');
  return `<li data-line="${index}" hidden>
    <div class="pw-typeset">
      <div class="pw-words" data-lang="words">${words}</div>
      <div class="pw-formula" data-lang="math" data-tex="${statement.tex}"></div>
    </div>
    <button type="button" data-whole aria-label="絵に合うか確かめる"><output aria-live="off"></output></button>
  </li>`;
}

export async function mount(root, { math = window.SiteMath } = {}) {
  await math.ready;
  const events = new AbortController();
  const listen = (el, type, fn) => el.addEventListener(type, fn, { signal:events.signal });
  let world = initial;
  let free = newFreeWorld();
  let mode = 'color', notation = 'words', selected = 2;
  let part = null, assignment = 'a', drag = null, animations = [];
  root.innerHTML = `<section class="pw">
    <div class="pw-composition">
      <div class="pw-tools">
        <label>実験 <select data-mode>${options(modes)}</select></label>
        <button type="button" data-reset>初めから</button>
      </div>
      <div class="pw-stage" aria-label="図形の配置">
        <div class="pw-axis" hidden aria-hidden="true"><span>左半分</span></div>
        <div class="pw-cell" hidden aria-hidden="true"></div>
        ${[...initial,...free].map(o=>`<button type="button" data-object="${o.id}" hidden>${motif()}</button>`).join('')}
      </div>
      <div class="pw-act">
        <p data-instruction></p>
        <div class="pw-add" hidden aria-label="図形を追加">
          <span>追加</span>
          ${['赤い円','青い四角','黄の三角'].map((name,i)=>`<button type="button" data-add="${i}" aria-label="${name}を追加" data-color="${i}"><svg viewBox="0 0 100 100" aria-hidden="true"><path d="${outlines[i]}"/></svg></button>`).join('')}
        </div>
      </div>
    </div>
    <div class="pw-sentences">
      <div class="pw-tools pw-display">
        <label>表示 <select data-notation>${options(notationChoices)}</select></label>
      </div>
      <ul>${statements.map(statementRow).join('')}</ul>
      <p class="pw-part-result" data-inspection aria-live="polite" hidden></p>
      <details><summary>輪郭と記号の見方</summary>
        <p data-references>図形の外側の実線は <span data-tex="a"></span> の目印です。「配置」で現れる破線は <span data-tex="b"></span> の目印です。形や色を変えても指す先は同じです。</p>
        <p data-free-context hidden><span data-tex="D(x)"></span> は図形が置いてあること。12か所のうち、図形を置いた場所だけを調べます。</p>
        <p>文に合う図形の内側には白い線が入ります。文と食い違う図形には白い破線が入ります。</p>
        <p><span data-tex="R,C,S,B,L"></span> は赤・円・四角・大きい・左半分。<span data-tex="\\exists,\\forall,\\neg"></span> は「ある」「すべて」「〜ない」。「式と見比べる」では、同じ色のことばと記号が対になります。図形を選ぶと、その図形について語句を確かめられます。</p>
      </details>
    </div></section>`;

  const stage = root.querySelector('.pw-stage');
  const marker = root.querySelector('.pw-cell');
  const instructions = root.querySelector('[data-instruction]');
  const inspection = root.querySelector('[data-inspection]');
  const addControls = root.querySelector('.pw-add');
  const groups = [...root.querySelectorAll('[data-line]')];
  let formulaArt = [];
  const objects = new Map([...stage.querySelectorAll('[data-object]')].map(node => [node.dataset.object,node]));
  const media = window.matchMedia('(prefers-reduced-motion: reduce)');
  const model = () => mode === 'free' ? free : world;
  const visibleObjects = () => model().filter(o => mode !== 'free' || o.active);
  const ref = id => mode==='free' ? '' : id === 'a' ? 'solid' : id === 'b' && mode==='position' ? 'dash' : '';
  function setText(el, text) {
    if (el.textContent !== text) el.textContent = text;
  }

  function draw() {
    root.dataset.mode = mode;
    root.dataset.notation = notation;
    const shown = visibleStatements(mode);
    const available = visibleObjects();
    const ids = new Set(available.map(o=>o.id));
    if (!ids.has(assignment)) assignment = available[0]?.id;
    const { marks } = evaluate(model(),selected);
    const detail = part==='quantity' ? {label:statements[selected].quantity, value:null}
      : part && notation==='both' ? inspect(model(),selected,part,assignment) : null;
    for (const [id,node] of objects) node.hidden = !ids.has(id);
    for (const object of available) {
      const node = objects.get(object.id);
      node.style.setProperty('--cell-x',object.x);
      node.style.setProperty('--cell-y',object.y);
      node.setAttribute('aria-label',`${mode === 'free' ? '取り除く：' : ref(object.id) ? `参照 ${object.id}、` : ''}${readObject(object)}`);
      setMotif(node,object,ref(object.id),marks[object.id],detail?.object?.id === object.id ? String(detail.value) : '');
    }
    for (const [i,row] of groups.entries()) {
      row.hidden = !shown.includes(i);
      row.dataset.selected = String(i === selected);
      const { value } = evaluate(model(),i);
      const valueControl = row.querySelector('[data-whole]');
      const valueOutput = valueControl.querySelector('output');
      const status = value ? '合う' : '違う';
      valueControl.dataset.value = String(value);
      valueControl.setAttribute('aria-label',`文${shown.indexOf(i) + 1}全体：${status}。全体を調べる`);
      valueControl.setAttribute('aria-pressed',String(i === selected && !detail));
      setText(valueOutput,status);
      row.querySelector('[data-lang="math"]').hidden = notation === 'words';
      formulaArt[i]?.setAttribute('role',notation==='both' ? 'group' : 'img');
      for (const fragment of row.querySelectorAll('[data-fragment]')) {
        const selectedHere = notation==='both' && i===selected && part===fragment.dataset.fragment;
        fragment.setAttribute('aria-pressed',String(selectedHere));
        if (notation==='both') fragment.dataset.pair = washes[fragment.dataset.fragment];
        else delete fragment.dataset.pair;
        if (fragment.namespaceURI === 'http://www.w3.org/2000/svg') {
          if (!row.hidden && notation==='both' && !fragment.querySelector('rect')) {
            const box = fragment.getBBox();
            if (box.width) {
              const wash = document.createElementNS(fragment.namespaceURI,'rect');
              for (const [key,value] of Object.entries({x:box.x-44,y:box.y-65,width:box.width+88,height:box.height+130,rx:65})) {
                wash.setAttribute(key, value);
              }
              fragment.prepend(wash);
            }
          }
          fragment.setAttribute('tabindex',notation==='both' ? '0' : '-1');
          fragment.setAttribute('aria-hidden',String(notation!=='both'));
        }
      }
      for (const icon of row.querySelectorAll('[data-inline]')) {
        const id = icon.dataset.inline;
        setMotif(icon,world.find(o=>o.id===id),ref(id));
      }
    }
    const message = !detail ? '同じ色のことばと記号を押して、絵と見比べてみましょう。'
      : part==='quantity' ? detail.label
      : detail.value === null ? (detail.object ? readObject(detail.object) : '図形が置かれていません。')
      : `${detail.object ? readObject(detail.object)+'　' : ''}「${detail.label}」に${detail.value?'合う':'合わない'}`;
    root.dataset.inspect = detail?.value === null || !detail ? '' : String(detail.value);
    inspection.hidden = notation !== 'both';
    setText(inspection,message);
    stage.querySelector('.pw-axis').hidden = !['size','position'].includes(mode);
    const instruction = ({
      color:'図形を押すと、赤、青、黄の順に変わります。',
      shape:'図形を押すと、円、四角、三角の順に変わります。',
      size:'図形を押すと、大きさが変わります。',
      position:'ドラッグか矢印キーで図形を移します。',
      free:'押すと取り除けます。',
    })[mode];
    setText(instructions,instruction);
    addControls.hidden = mode !== 'free';
    addControls.querySelectorAll('button').forEach(button=>button.disabled = free.every(o=>o.active));
    root.querySelector('[data-references]').hidden = mode === 'free';
    root.querySelector('[data-free-context]').hidden = mode !== 'free';
  }

  function cancelAnimations() {
    for (const animation of animations) animation.cancel();
    animations = [];
    delete root.dataset.phase;
  }

  function clearDrag() {
    if (!drag) return;
    const {id, pointer} = drag;
    drag = null;
    const node = objects.get(id);
    delete node.dataset.dragging;
    node.style.removeProperty('--drag-x');
    node.style.removeProperty('--drag-y');
    marker.hidden = true;
    if (stage.hasPointerCapture(pointer)) stage.releasePointerCapture(pointer);
    delete root.dataset.phase;
  }

  function place(id, cell, origin = null) {
    const old = world;
    world = edit(world,id,'position',cell);
    draw();
    if (old===world || media.matches) return;
    const moved = world.filter((o,i)=>o!==old[i]);
    const { width,height } = stage.getBoundingClientRect();
    const center = o => ({ x:(o.x+.5)*width/columns, y:(o.y+.5)*height/rows });
    const from = center(old.find(o=>o.id===id));
    const target = center(world.find(o=>o.id===id));
    const distance = Math.hypot(target.x-from.x,target.y-from.y);
    const lift = Math.min(12,distance*.14);
    const offset = moved.length > 1 && distance ? {
      x:lift*(target.y-from.y)/distance, y:lift*(from.x-target.x)/distance,
    } : {x:0,y:0};
    const keyframe = ({x,y}) => ({ left:`${x}px`,top:`${y}px` });
    const swaps = moved.map(o => {
      const start = o.id===id && origin ? origin : center(old.find(item=>item.id===o.id));
      const end = center(o);
      const sign = o.id===id ? 1 : -1;
      const middle = { x:(start.x+end.x)/2+offset.x*sign, y:(start.y+end.y)/2+offset.y*sign };
      return objects.get(o.id).animate([keyframe(start),keyframe(middle),coordinate(o.x,o.y)],
        { duration:230, easing:'cubic-bezier(.2,.72,.3,1)' });
    });
    animations = swaps;
    root.dataset.phase = 'exchange';
    Promise.allSettled(swaps.map(animation=>animation.finished)).then(()=>{
      if (animations === swaps) cancelAnimations();
    });
  }

  function selectFragment(row, piece) {
    selected = Number(row.dataset.line);
    part = notation === 'both' ? piece ?? null : null;
    draw();
  }

  listen(root,'click',event=>{
    const fragment = event.target.closest('[data-fragment]');
    const line = event.target.closest('[data-line]');
    if (line) {
      selectFragment(line,fragment?.dataset.fragment);
      return;
    }
    const button = event.target.closest('button');
    if (!button) return;
    if (button.hasAttribute('data-reset')) {
      cancelAnimations();
      clearDrag();
      if (mode==='free') free = newFreeWorld();
      else world = initial;
      selected = visibleStatements(mode)[mode==='free' ? 0 : 2];
      part = null;
      assignment = mode==='free' ? 'slot-0' : 'a';
    } else if (button.hasAttribute('data-add')) {
      free = editFree(free,'add',Number(button.dataset.add));
    } else if (button.dataset.object && mode==='free') {
      const index = visibleObjects().findIndex(o=>o.id===button.dataset.object);
      free = editFree(free,'remove',button.dataset.object);
      const rest = visibleObjects();
      objects.get(rest[Math.min(index,rest.length-1)]?.id)?.focus({preventScroll:true});
      if (!rest.length) addControls.querySelector('button').focus({preventScroll:true});
    } else if (button.dataset.object && mode!=='position') {
      world = edit(world,button.dataset.object,mode);
      assignment = button.dataset.object;
    }
    draw();
  });

  listen(root,'change',event=>{
    if (event.target.matches('[data-mode]')) {
      cancelAnimations();
      clearDrag();
      mode = event.target.value;
      const shown = visibleStatements(mode);
      if (!shown.includes(selected)) {
        selected = shown[mode==='free' ? 0 : 2];
        part = null;
      }
    } else if (event.target.matches('[data-notation]')) {
      notation = event.target.value;
      if (notation!=='both') part = null;
    }
    draw();
  });

  listen(stage,'focusin',event=>{
    if (!event.target.dataset.object) return;
    assignment = event.target.dataset.object;
    if (part) draw();
  });

  listen(stage,'pointerdown',event=>{
    const id = event.target.closest('[data-object]')?.dataset.object;
    if (mode!=='position' || !id || event.button!==0 || drag) return;
    cancelAnimations();
    const object = world.find(o=>o.id===id);
    const rect = stage.getBoundingClientRect();
    const center = { x:(object.x+.5)*rect.width/columns, y:(object.y+.5)*rect.height/rows };
    drag = { id, pointer:event.pointerId, start:{x:event.clientX,y:event.clientY}, center };
    stage.setPointerCapture(event.pointerId);
  });

  function pointerPosition(event) {
    const rect = stage.getBoundingClientRect();
    const x = event.clientX-rect.left, y = event.clientY-rect.top;
    const cell = { x:Math.floor(x/rect.width*columns), y:Math.floor(y/rect.height*rows) };
    return { rect, cell:validCell(cell) ? cell : null };
  }

  listen(stage,'pointermove',event=>{
    if (drag?.pointer!==event.pointerId) return;
    const { rect,cell } = pointerPosition(event);
    const x = drag.center.x+event.clientX-drag.start.x;
    const y = drag.center.y+event.clientY-drag.start.y;
    const limit = (value,size) => Math.max(0,Math.min(size,value));
    const node = objects.get(drag.id);
    node.dataset.dragging = '';
    node.style.setProperty('--drag-x',`${limit(x,rect.width)}px`);
    node.style.setProperty('--drag-y',`${limit(y,rect.height)}px`);
    root.dataset.phase = 'dragging';
    marker.hidden = !cell;
    if (cell) {
      marker.style.left = coordinate(cell.x,cell.y).left;
      marker.style.top = coordinate(cell.x,cell.y).top;
    }
  });

  listen(stage,'pointerup',event=>{
    if (drag?.pointer!==event.pointerId) return;
    const id = drag.id;
    const { rect,cell } = pointerPosition(event);
    const origin = root.dataset.phase==='dragging' ? {
      x:drag.center.x+event.clientX-drag.start.x, y:drag.center.y+event.clientY-drag.start.y,
    } : null;
    // Center stays within the stage. Outside releases never mutate the model.
    clearDrag();
    if (cell) place(id,cell,origin && origin.x>=0 && origin.y>=0 && origin.x<=rect.width && origin.y<=rect.height ? origin : null);
  });
  for (const type of ['pointercancel','lostpointercapture']) {
    listen(stage,type,event=>{ if (drag?.pointer===event.pointerId) clearDrag(); });
  }

  listen(root,'keydown',event=>{
    const fragment = event.target.closest('g[data-fragment]');
    if (fragment && ['Enter',' '].includes(event.key)) {
      event.preventDefault();
      selectFragment(fragment.closest('[data-line]'),fragment.dataset.fragment);
      return;
    }
    if (event.key==='Escape' && drag) clearDrag();
    const step = { ArrowRight:[1,0],ArrowLeft:[-1,0],ArrowDown:[0,1],ArrowUp:[0,-1] }[event.key];
    const object = world.find(o=>o.id===event.target.dataset.object);
    if (mode!=='position' || !object || !step) return;
    event.preventDefault();
    cancelAnimations();
    place(object.id,{ x:object.x+step[0], y:object.y+step[1] });
  });
  listen(media,'change',()=>{ if (media.matches) cancelAnimations(); });

  await math.render(root);
  formulaArt = groups.map((row,i)=>{
    const formula = row.querySelector('.pw-formula');
    // Keep one spoken complete formula. The visual SVG contains buttons in the
    // paired view, so MathJax's default aria-hidden must not hide those buttons.
    formula.querySelector('mjx-assistive-mml')?.setAttribute('aria-hidden','true');
    const svg = formula.querySelector('svg');
    svg.removeAttribute('aria-hidden');
    svg.setAttribute('aria-label',statements[i].reading);
    return svg;
  });
  for (const [index, row] of groups.entries()) {
    const formula = row.querySelector('.pw-formula');
    const statement = statements[index];
    const atoms = formula.querySelectorAll('g[data-mml-node="TeXAtom"]');
    for (const [i,key] of statement.atoms.entries()) {
      const node = atoms[i];
      if (!node) continue;
      node.dataset.fragment = key;
      node.setAttribute('role','button');
      node.setAttribute('aria-label',key==='quantity' ? statement.quantity : statement.parts.find(part=>part.key===key).label);
    }
  }
  draw();
  root.dataset.ready = 'true';
  return { destroy() { clearDrag(); cancelAnimations(); events.abort(); root.replaceChildren(); } };
}
