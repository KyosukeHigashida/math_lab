import { colors, shapes, initial, statements, evaluate, edit } from './model.js';

export async function mount(root,{math=window.SiteMath}={}) {
  await math.ready;
  const events=new AbortController(), {signal}=events;
  let world=initial, mode='color', notation='words', selected=2, part=false, moving=null, last='';
  const phrase=(index,sub,formula)=>{
    const {words,tex,part}=statements[index];
    return `<button type="button" data-row="${index}" data-sub="${sub}" data-lang="${formula?'math':'words'}">${formula
      ? `<span data-tex="${sub?part[1]:tex}"></span>` : sub?part[0]:words}</button>`;
  };
  root.innerHTML=`<section class="pw">
    <div class="pw-composition"><div class="pw-stage" aria-label="六つの名前付き図形">
    ${initial.map(o=>`<button type="button" data-object="${o.id}"><i aria-hidden="true"></i><span data-tex="${o.id}"></span></button>`).join('')}
    </div><p>図形を押して、色を変えてみる。</p>
    <div class="pw-tools"><label>実験 <select data-mode><option value="color">色</option><option value="shape">形</option><option value="size">大きさ</option><option value="position">配置</option></select></label><button type="button" data-reset>初めから</button></div>
    <p class="pw-move" hidden>図形をドラッグ。キーでは図形にフォーカスし、矢印で移動。</p></div>
    <div class="pw-sentences"><label class="pw-notation">表示 <select data-notation><option value="words">ことば</option><option value="both">対照</option><option value="math">論理式</option></select></label>
      <ul>${statements.map((item,i)=>`<li data-line="${i}" ${item.detail?'hidden':''}><div>${phrase(i,false,false)}${phrase(i,false,true)}
      <div class="pw-parts">${phrase(i,true,false)}${phrase(i,true,true)}</div></div><output></output></li>`).join('')}</ul>
      <p>${['for','against','checked'].map((mark,i)=>`<span class="pw-legend" data-mark="${mark}">${['成立','反例','調べた候補'][i]}</span>`).join('')}</p>
      <details><summary>記号の見方</summary><p><span data-tex="R,C,S,B,L"></span> は赤・円・四角・大きい・左半分。<span data-tex="\\exists,\\forall,\\neg"></span> は「ある」「すべて」「〜ない」。</p></details>
    </div></section>`;
  const stage=root.querySelector('.pw-stage'), modeInput=root.querySelector('[data-mode]'), notationInput=root.querySelector('[data-notation]');
  function draw() {
    const {marks}=evaluate(world,selected,part);
    root.dataset.notation=notation;
    root.dataset.mode=mode;
    for(const object of world) {
      const node=stage.querySelector(`[data-object="${object.id}"]`);
      node.style.setProperty('--x',object.x);node.style.setProperty('--y',object.y);
      Object.assign(node.dataset,{color:object.color,shape:object.shape,size:object.size,mark:marks[object.id]??'',touched:String(last===object.id)});
      node.setAttribute('aria-label',`${object.id}、${colors[object.color]}い${shapes[object.shape]}、${object.size?'大':'小'}`);
    }
    root.querySelectorAll('[data-line]').forEach((node,i)=>{
      if(statements[i].detail) node.hidden=!['size','position'].includes(mode);
      const {value}=evaluate(world,i);
      const output=node.querySelector('output');
      output.value=value?'真':'偽';output.dataset.value=String(value);
      node.querySelectorAll('button').forEach(button=>{
        const {lang,sub}=button.dataset;
        button.hidden=(notation!=='both' && lang!==notation) || (sub==='true' && notation!=='both');
        button.setAttribute('aria-pressed',String(selected===i && (sub==='true')===part));
      });
    });
    root.querySelector('.pw-move').hidden=mode!=='position';
  }
  function change(id,point) { world=edit(world,id,mode,point);last=id;draw(); }
  root.addEventListener('click',event=>{
    const button=event.target.closest('button');
    if(!button) return;
    const {row,sub,object}=button.dataset;
    if (row!==undefined) {selected=Number(row);part=sub==='true';draw();}
    else if (object && mode!=='position') change(object);
    else if (button.hasAttribute('data-reset')) {
      world=initial;selected=2;part=false;last='';draw();
    }
  },{signal});
  root.addEventListener('change',event=>{
    if(event.target===modeInput) {
      mode=modeInput.value;
      if(selected===5 && !['size','position'].includes(mode)) {selected=2;part=false;}
    } else if (event.target===notationInput) notation=notationInput.value;
    draw();
  },{signal});
  stage.addEventListener('pointerdown',event=>{
    const object=event.target.closest('[data-object]');
    if(mode!=='position'||!object||event.button!==0) return;
    moving={id:object.dataset.object,pointer:event.pointerId};
    stage.setPointerCapture(event.pointerId);
  },{signal});
  stage.addEventListener('pointerup',event=>{
    if (moving?.pointer!==event.pointerId) return;
    const {left,top,width,height}=stage.getBoundingClientRect();
    const x=Math.floor((event.clientX-left)/width*4),y=Math.floor((event.clientY-top)/height*3);
    if (x>=0 && x<4 && y>=0 && y<3) change(moving.id,{x,y});
    moving=null;
  },{signal});
  stage.addEventListener('pointercancel',()=>{moving=null;},{signal});
  stage.addEventListener('keydown',event=>{
    const object=world.find(item=>item.id===event.target.dataset.object);
    const step={ArrowRight:[1,0],ArrowLeft:[-1,0],ArrowDown:[0,1],ArrowUp:[0,-1]}[event.key];
    if(mode!=='position'||!object||!step)return;
    event.preventDefault();
    change(object.id,{x:Math.max(0,Math.min(3,object.x+step[0])),y:Math.max(0,Math.min(2,object.y+step[1]))});
  },{signal});
  draw();
  await math.render(root);
  root.dataset.ready="true";
  return ()=>events.abort();
}
