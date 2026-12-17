import { colors,cells,places,initial,levels,chapters,analyze } from './model.js';

export async function mount(root,{math=window.SiteMath}={}) {
  await math.ready;
  const events=new AbortController(),{signal}=events;
  let level=0, world=[...initial], selected=0, part=null, last=-1, judged=false;
  const claims=new Set();
  function sentence(item,i,paired) {
    if (!paired) return `<div class="sw-line"><button class="sw-text" type="button" data-inspect="${i}">${item.words}</button></div>`;
    function line(order,lang) {
      const math=lang==='math';
      const content=order.map(key=>{
        if(typeof key!=='number')return math?`<span data-tex="${key}"></span>`:key;
        const [word,tex]=item.parts[key];
        return `<button type="button" data-inspect="${i}" data-lang="${lang}" data-part="${key}"
          data-pair="${['blue','gold','red'][key]}" aria-label="${word}">${math?`<span data-tex="${tex}"></span>`:word}</button>`;
      }).join('');
      return `<div class="sw-line" data-reading="${lang}">${content}</div>`;
    }
    return line(item.wordOrder,'words')+line(item.mathOrder,'math');
  }
  root.innerHTML=`<section class="sw">
    <div class="sw-pages">
      <div class="sw-board" aria-label="6点の図形の配置">
        <div class="sw-rails" aria-hidden="true"><i></i><i></i><i></i></div>
        ${cells.map((id,i)=>`<button type="button" data-cell="${i}"><i aria-hidden="true"></i><span data-tex="${id}"></span></button>`).join('')}
      </div>
      <p>図形を押すと、赤、青、黄の順に変わります。</p>
      <div class="sw-actions"><label>問題 <select data-level aria-label="問題">
        ${chapters.map((title,group)=>`<optgroup label="${title}">${Array.from({length:3},(_,i)=>`<option value="${group*3+i}">${title} ${i+1}</option>`).join('')}</optgroup>`).join('')}
      </select></label><button type="button" data-reset>やり直す</button></div>
      <p data-target role="status"></p>
    </div>
    <div class="sw-notebook">
      <label class="sw-show">表示 <select data-notation><option value="words">ことば</option><option value="both">式と見比べる</option></select></label>
      <ul>${Array.from({length:4},(_,i)=>`<li data-line="${i}">
        <div class="sw-phrase"></div>
        <button type="button" data-inspect="${i}" class="sw-answer"><output></output></button><button type="button" data-claim="${i}" hidden>選ぶ</button>
      </li>`).join('')}</ul>
      <button type="button" data-judge hidden>すべての配色で確かめる</button>
      <details><summary>記号の見方</summary><p><span data-tex="R,B,Y,C,S"></span> は赤、青、黄、円、四角。<span data-tex="N(x,y)"></span> は「後の図形が先の図形のすぐ右」、<span data-tex="K(x,y)"></span> は同じ列。小さな文字は図形の位置を指します。白い実線は選んだ文が成り立つとき、破線は成り立たないときの手がかりです。外側の細い線は、最後に色を変えた図形の目印です。同じ色のことばと記号を選ぶと、どの図形を見ているかがわかります。</p></details>
    </div></section>`;
  const q=name=>root.querySelector(`[data-${name}]`);
  function draw(newLevel=false) {
    const {clues,kind}=levels[level], notation=q('notation').value, testing=kind!=='build';
    root.dataset.paired=String(notation==='both');
    const evidence=clues[selected].check(world,part);
    const satisfied=clues.filter(item=>item.check(world).value).length;
    root.dataset.level=level;root.dataset.solved=String(testing?judged:satisfied===clues.length);
    const state=testing?judged?'全729通りで確認しました':kind==='conflict'?'同時に満たせない組を選びます。余分な条件は外します。':'外しても解が変わらない条件を一つ選びます。':satisfied===clues.length?'すべての条件が成り立ちました':`${clues.length}個の条件のうち、${satisfied}個が絵に合います。`;
    if(q('target').textContent!==state)q('target').textContent=state;
    q('judge').hidden=!testing;
    for(const [id,color] of world.entries()){
      const node=q(`cell="${id}"`);
      Object.assign(node.dataset,{color,shape:id<3?'circle':'square',witness:evidence.marks.includes(id)?evidence.value?'for':'against':'',last:last===id});
      node.setAttribute('aria-label',`${places[id]}、${colors[color]}の${id<3?'円':'四角'}`);
    }
    for(const [i,row] of [...root.querySelectorAll('[data-line]')].entries()){
      const item=clues[i];
      row.hidden=!item;
      const output=row.querySelector('output');
      const claim=q(`claim="${i}"`);
      if(!item) {
        row.querySelector('.sw-phrase').replaceChildren();
        continue;
      }
      row.dataset.current=String(i===selected);
      const result=item.check(world).value;
      output.value=result?'合う':'違う';output.dataset.value=String(result);
      output.parentNode.setAttribute('aria-label',`${item.words}。${output.value}。文を確かめる`);
      if(newLevel) row.querySelector('.sw-phrase').innerHTML=sentence(item,i,notation==='both');
      for(const button of row.querySelectorAll('[data-inspect]')){
        const key=button.hasAttribute('data-part')?Number(button.dataset.part):null;
        button.setAttribute('aria-pressed',String(selected===i&&part===key));
      }
      claim.hidden=!testing;
      claim.textContent=claims.has(i)?'外す':'選ぶ';
      claim.setAttribute('aria-pressed',String(claims.has(i)));
      claim.setAttribute('aria-label',`条件 ${i+1} を${claims.has(i)?'外す':'選ぶ'}`);
    }
    if(newLevel)return math.render(root);
  }
  const reset=()=>{world=[...initial];selected=0;part=null;last=-1;judged=false;claims.clear();};
  root.addEventListener('click',event=>{
    const button=event.target.closest('button');
    if(!button)return;
    const {cell,inspect,claim}=button.dataset;
    if(cell!==undefined){last=Number(cell);world[last]=(world[last]+1)%colors.length;}
    else if(inspect!==undefined){selected=Number(inspect);part=button.hasAttribute('data-part')?Number(button.dataset.part):null;}
    else if(claim!==undefined){
      const id=Number(claim);
      if(claims.has(id))claims.delete(id);
      else {if(levels[level].kind==='redundant')claims.clear();claims.add(id);}
      judged=false;
    } else if(button===q('judge')){
      judged=analyze(level,[...claims]);draw();
      if(!judged)q('target').textContent='条件の選び方を見直してみましょう。';
      return;
    } else if(button===q('reset'))reset();
    draw();
  },{signal});
  root.addEventListener('change',event=>{
    const changed=event.target===q('level');
    if(changed){level=Number(event.target.value);reset();}
    if(q('notation').value==='words')part=null;
    void draw(true);
  },{signal});
  await draw(true);
  root.dataset.ready="true";
  return {destroy(){events.abort();root.replaceChildren();}};
}
