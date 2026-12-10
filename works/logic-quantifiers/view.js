import {
  columns,rows,fullBounds,initial,sentences,evaluate,formula,moveCorner,searchOrder,
} from './model.js';

const stepDelay = 105;
const cornerKeys = {ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
const selectedKey = (line,part)=>`${line}:${part}`;

function markup() {
  const phrase=(text,part)=>
    `<button type="button" class="qn-phrase" data-part="${part}" ${text?'':'hidden'}>${text}</button>`;
  return `<section class="qn" data-mode="all" data-notation="words">
    <div class="qn-plate">
      <p class="qn-mode-guide" data-mode-guide hidden></p>
      <div class="qn-stage">
        <div class="qn-field" aria-label="24枚の色片">
          ${initial.map(({id})=>`<button type="button" data-cell="${id}">
            <span class="qn-piece" aria-hidden="true"></span>
          </button>`).join('')}
        </div>
        <div class="qn-region" data-region aria-hidden="true" hidden></div>
        <button type="button" class="qn-grip" data-corner="start" aria-label="境界の左上"
          aria-description="ドラッグ、または矢印キーで動かせます。" hidden></button>
        <button type="button" class="qn-grip" data-corner="end" aria-label="境界の右下"
          aria-description="ドラッグ、または矢印キーで動かせます。" hidden></button>
      </div>
      <div class="qn-observation">
        <button type="button" class="qn-search" data-search aria-pressed="false">輪郭でたどる</button>
        <output data-reason></output>
        <output class="qn-count" data-count aria-label="確認した枚数" aria-live="off"></output>
      </div>
    </div>
    <section class="qn-reading" aria-label="四つの文">
      <ul>
        ${sentences.map(({words},i)=>`<li class="qn-line" data-line="${i}">
          <span class="qn-bullet" aria-hidden="true"></span>
          <div class="qn-sentence">
            <div class="qn-natural" data-script="words">${words.map((text,j)=>phrase(text,j===1?'property':'scope')).join('')}</div>
            <div class="qn-math" data-script="math" hidden>
              <span data-formula data-tex="${formula(i,false)}"></span>
              <button type="button" class="qn-formula-hit" data-part="scope" aria-label="文 ${i+1} の量化と範囲"></button>
              <button type="button" class="qn-formula-hit" data-part="property" aria-label="文 ${i+1} の性質"></button>
            </div>
          </div>
          <output class="qn-verdict" data-verdict></output>
        </li>`).join('')}
      </ul>
      <div class="qn-settings">
      <div class="qn-tools">
        <label><span>色片の見方</span>
          <select data-limit aria-label="色片の見方">
            <option value="all">色を変える</option>
            <option value="boundary">境界で囲う</option>
            <option value="subset">一枚ずつ範囲を選ぶ</option>
          </select>
        </label>
        <div class="qn-mode-action">
          <button type="button" class="qn-quiet" data-mirror>赤と青を入れ替える</button>
          <button type="button" class="qn-quiet" data-empty hidden>範囲を空に</button>
        </div>
        <button type="button" class="qn-quiet" data-reset>初めから</button>
      </div>
      <div class="qn-notation"><label>表示 <select data-view>
        <option value="words">ことば</option><option value="both">対照</option>
        <option value="math">論理式</option>
      </select></label></div>
      </div>
      <details><summary>記号と輪郭の見方</summary>
        <p><span data-tex="\\forall"></span> はすべて、<span data-tex="\\exists"></span> は少なくとも一つ。
          <span data-tex="R(x)"></span> は赤い、<span data-tex="D(x)"></span> は選んだ範囲に入る、
          <span data-tex="\\neg"></span> は成り立たないという意味です。</p>
        <p>太い一重の線は証人、二重の線は反例。細い点線は調べた色片です。
          範囲を囲うときは両端の角をドラッグするか、矢印キーで動かします。
          一枚ずつ選ぶ実験では、色片の出入りを個別に切り替えられます。</p>
      </details>
    </section>
  </section>`;
}

export async function mount(root,{math=window.SiteMath}={}) {
  await math.ready;
  const events=new AbortController(),{signal}=events;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let world=initial,mode='all',notation='words',bounds=fullBounds,selection=0,part='scope',assignment=null;
  let drag=null,timer=null,search=null;
  root.innerHTML=markup();
  const q=name=>root.querySelector(`[data-${name}]`);
  const studio=root.querySelector('.qn');
  const stage=root.querySelector('.qn-stage');
  const field=root.querySelector('.qn-field');
  const sibling=root.previousElementSibling;
  const guide=sibling?.matches('.work-action')?sibling:q('mode-guide');
  const originalGuide=guide.textContent;
  guide.hidden=false;
  const cells=[...field.querySelectorAll('[data-cell]')];
  const lines=[...root.querySelectorAll('[data-line]')];
  const grips=[...root.querySelectorAll('[data-corner]')];

  const result = (line=selection)=>evaluate(world,line,mode!=='all',mode==='boundary'?bounds:null);
  const setText = (node,text)=>{if(node.textContent!==text)node.textContent=text;};
  const setPress = (node,value)=>{
    if(node.getAttribute('aria-pressed')!==String(value))node.setAttribute('aria-pressed',String(value));
  };
  function makeMarks(evidence) {
    const checked=search?.seen ?? (evidence.focus?[]:evidence.domain);
    const checkedIds=new Set(checked.map(({id})=>id));
    const domain=new Set(evidence.domain.map(({id})=>id));
    const matches=new Set(evidence.matching.map(({id})=>id));
    const focused=evidence.domain.find(({id})=>id===assignment) ?? evidence.domain[0];
    for(const object of world) {
      const cell=cells[object.id],included=domain.has(object.id);
      let mark='';
      if (!included) mark='outside';
      else if (part==='property') mark=matches.has(object.id)?'match':'';
      else if (search?.cursor===object.id) mark='cursor';
      else if ((!search||search.done)&&evidence.focus?.id===object.id) mark=evidence.mark==='反例'?'counter':'witness';
      else if (checkedIds.has(object.id)) mark='checked';
      cell.dataset.red=String(object.red);
      cell.dataset.mark=mark;
      cell.dataset.assigned=String(part==='property'&&focused?.id===object.id);
      cell.setAttribute('aria-label',`${object.id+1}枚目、${object.red?'赤':'青'}${mode==='all'?'':included?'、範囲内':'、範囲外'}`);
      if(mode==='subset')setPress(cell,included);
      else if(mode==='all')setPress(cell,object.red);
      else cell.removeAttribute('aria-pressed');
    }
    let reason='';
    if(part==='property'){
      const scope=mode==='all'?'全体':'範囲内';
      reason=focused?`${scope}・${focused.id+1}枚目の性質：${matches.has(focused.id)?'真':'偽'}`:`${scope}に対象なし`;
    } else if (!evidence.domain.length) reason='調べる対象なし';
    else if (search&&!search.done) reason='順に照合中';
    else if (evidence.focus) reason=`${evidence.mark}　${evidence.focus.id+1}枚目`;
    else reason=sentences[selection].all?'全対象が条件を満たす':'どの対象も条件を満たさない';
    setText(q('reason'),drag?'範囲を調整中':reason);
    const count=search?search.seen.length:null;
    setText(q('count'),count===null?'':`${count} / ${evidence.domain.length}`);
  }

  function drawHighlights() {
    const active=selectedKey(selection,part);
    for(const [i,line] of lines.entries()) {
      line.dataset.active=String(i===selection);
      for(const control of line.querySelectorAll('button[data-part]'))setPress(control,selectedKey(i,control.dataset.part)===active);
      for(const atom of line.querySelectorAll('[data-qn-atom]')) {
        atom.dataset.highlight=String(selectedKey(i,atom.dataset.qnAtom)===active);
      }
    }
  }

  function drawBounds() {
    studio.dataset.mode=mode;
    const active=mode==='boundary';
    setText(guide,active?'枠の角をドラッグ。矢印キーでも動く。'
      :mode==='subset'?'色片を押して範囲への出入りを選ぶ。':'色片を押して、図と文を見比べる。');
    q('region').hidden=!active;
    q('mirror').hidden=mode!=='all';
    q('empty').hidden=mode==='all';
    for(const [i,grip] of grips.entries()){
      grip.hidden=!active;
      grip.setAttribute('aria-label',i===0
        ? `境界の左上。列の境界 ${bounds.left}、行の境界 ${bounds.top}`
        : `境界の右下。列の境界 ${bounds.right}、行の境界 ${bounds.bottom}`);
    }
    studio.style.setProperty('--qn-left',`${bounds.left/columns*100}%`);
    studio.style.setProperty('--qn-right',`${bounds.right/columns*100}%`);
    studio.style.setProperty('--qn-top',`${bounds.top/rows*100}%`);
    studio.style.setProperty('--qn-bottom',`${bounds.bottom/rows*100}%`);
    const degenerate=bounds.left===bounds.right||bounds.top===bounds.bottom;
    q('region').dataset.degenerate=String(degenerate);
  }

  function drawEvidence() {
    setPress(q('search'),Boolean(search&&!search.done));
    makeMarks(result());
  }

  function draw() {
    drawEvidence();
    drawHighlights();
    drawBounds();
    for(const [i,line] of lines.entries()){
      const {value}=result(i);
      const output=line.querySelector('[data-verdict]');
      setText(output,value?'真':'偽');
      output.dataset.value=String(value);
    }
  }

  // One SiteMath SVG per full formula. TeX brace groups are atoms in its SVG;
  // pair each atom with a keyboard-operable HTML hit region on the same line.
  function placeFormulaHits() {
    if (notation==='words') return;
    for (const line of lines) {
      const box=line.querySelector('.qn-math');
      const math=box.querySelector('[data-mml-node="math"]');
      if(!math)continue;
      const atoms=[...math.children].filter(node=>node.getAttribute('data-mml-node')==='TeXAtom');
      const width=box.getBoundingClientRect().width;
      if (!atoms.length||!width) continue;
      for (const atom of atoms) atom.dataset.qnAtom=atom===atoms.at(-1)?'property':'scope';
      const boundary=atoms.at(-1).getBoundingClientRect().left-box.getBoundingClientRect().left;
      box.style.setProperty('--qn-predicate-start',`${boundary/width*100}%`);
    }
    drawHighlights();
  }

  async function setScope() {
    const limited=mode!=='all';
    for(const [i,line] of lines.entries()){
      const natural=line.querySelector('.qn-natural');
      const words=sentences[i][limited?'limited':'words'];
      const prefix=natural.firstElementChild;
      setText(prefix,words[0]);
      prefix.hidden=!words[0];
      line.querySelector('[data-formula]').dataset.tex=formula(i,limited);
    }
    await math.render(root);
    if(!signal.aborted)placeFormulaHits();
  }

  function showNotation() {
    studio.dataset.notation=notation;
    for (const node of root.querySelectorAll('[data-script]')) {
      node.hidden=notation!=='both'&&node.dataset.script!==notation;
    }
    placeFormulaHits();
  }

  function cancelSearch() {
    clearTimeout(timer);
    timer=null;
    search=null;
  }

  function startSearch() {
    const wasRunning=search&&!search.done;
    cancelSearch();
    part='scope';
    if(wasRunning){draw();return;}
    const order=searchOrder(result());
    if(reduced.matches||!order.length){
      search={seen:order,done:true};
      draw();
      return;
    }
    search={seen:[],cursor:order[0].id,done:false};
    let i=0;
    function advance() {
      search.seen.push(order[i++]);
      search.done=i===order.length;
      search.cursor=order[i]?.id;
      drawEvidence();
      if(!search.done)timer=setTimeout(advance,stepDelay);
    }
    draw();
    timer=setTimeout(advance,stepDelay);
  }

  function adjustCorner(corner,x,y) {
    cancelSearch();
    bounds=moveCorner(bounds,corner,x,y);
    draw();
  }

  function reset() {
    cancelSearch();
    world=initial;
    bounds=fullBounds;
    selection=0;
    part='scope';
    assignment=null;
    draw();
  }

  function endDrag(event) {
    if(drag?.pointer!==event.pointerId)return;
    drag=null;
    drawEvidence();
  }
  root.addEventListener('click',event=>{
    const button=event.target.closest('button');
    if(!button)return;
    if(button===q('search')){startSearch();return;}
    if(button===q('reset')){reset();return;}
    if(button.dataset.corner)return;
    cancelSearch();
    if(button.dataset.cell!==undefined){
      const id=Number(button.dataset.cell);
      assignment=id;
      if(mode!=='boundary'){
        const property=mode==='all'?'red':'included';
        world=world.map(object=>object.id===id?{...object,[property]:!object[property]}:object);
      } else if(result().domain.some(object=>object.id===id)) part='property';
    } else if(button===q('mirror')) {
      world=world.map(object=>({...object,red:!object.red}));
      part='scope';
    } else if(button===q('empty')){
      if(mode==='boundary')bounds={...bounds,right:bounds.left,bottom:bounds.top};
      else world=world.map(object=>({...object,included:false}));
      assignment=null;
    } else if(button.dataset.part){
      selection=Number(button.closest('[data-line]').dataset.line);
      part=button.dataset.part;
    }
    draw();
  },{signal});

  root.addEventListener('change',event=>{
    if(event.target===q('limit')){
      const previous=mode;
      mode=event.target.value;
      cancelSearch();
      draw();
      if((previous==='all')!==(mode==='all'))void setScope();
    }
    if(event.target===q('view')){
      notation=event.target.value;
      showNotation();
    }
  },{signal});

  root.addEventListener('pointerdown',event=>{
    const grip=event.target.closest('[data-corner]');
    if(!grip||!event.isPrimary||event.button!==0)return;
    const start=grip.dataset.corner==='start';
    const rect=field.getBoundingClientRect();
    drag={grip,pointer:event.pointerId,x:event.clientX,y:event.clientY,
      column:start?bounds.left:bounds.right,row:start?bounds.top:bounds.bottom,
      cellWidth:rect.width/columns,cellHeight:rect.height/rows};
    grip.setPointerCapture(event.pointerId);
    cancelSearch();
    drawEvidence();
  },{signal});
  root.addEventListener('pointermove',event=>{
    if(!drag||event.pointerId!==drag.pointer)return;
    const x=drag.column+(event.clientX-drag.x)/drag.cellWidth;
    const y=drag.row+(event.clientY-drag.y)/drag.cellHeight;
    adjustCorner(drag.grip.dataset.corner,x,y);
  },{signal});
  root.addEventListener('pointerup',endDrag,{signal});
  root.addEventListener('lostpointercapture',endDrag,{signal});
  root.addEventListener('pointercancel',endDrag,{signal});
  root.addEventListener('keydown',event=>{
    const grip=event.target.closest('[data-corner]'),delta=cornerKeys[event.key];
    if(!grip||!delta)return;
    event.preventDefault();
    const start=grip.dataset.corner==='start';
    adjustCorner(grip.dataset.corner,(start?bounds.left:bounds.right)+delta[0],(start?bounds.top:bounds.bottom)+delta[1]);
  },{signal});
  reduced.addEventListener('change',()=>{
    if(reduced.matches&&search&&!search.done){cancelSearch();draw();}
  },{signal});
  draw();
  await setScope();
  showNotation();
  const resize=new ResizeObserver(placeFormulaHits);
  resize.observe(stage);
  for(const box of root.querySelectorAll('.qn-math'))resize.observe(box);
  root.dataset.ready='true';
  return {destroy(){
    cancelSearch();
    resize.disconnect();
    events.abort();
    setText(guide,originalGuide);
    root.replaceChildren();
    delete root.dataset.ready;
  }};
}
