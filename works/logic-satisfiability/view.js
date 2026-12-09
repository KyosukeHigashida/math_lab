import { colors,cells,initial,levels,chapters,analyze } from './model.js';

export async function mount(root,{math=window.SiteMath}={}) {
  await math.ready;
  const events=new AbortController(),{signal}=events;
  let level=0, world=[...initial], selected=0, part=false, last=-1, judged=false;
  const claims=new Set(), phrase=(index,lang,detail=false)=>`<button type="button" data-inspect="${index}" data-lang="${lang}" data-part="${detail}"><span></span></button>`;
  root.innerHTML=`<section class="sw">
    <div class="sw-pages">
      <div class="sw-board" aria-label="6点の図形の配置">
        <div class="sw-rails" aria-hidden="true"><i></i><i></i><i></i></div>
        ${cells.map((id,i)=>`<button type="button" data-cell="${i}"><i aria-hidden="true"></i><span data-tex="${id}"></span></button>`).join('')}
      </div>
      <p>図形を押すと色が変わる。条件を一つずつ確かめる。</p>
      <div class="sw-actions"><label>問題 <select data-level aria-label="問題">
        ${chapters.map((title,group)=>`<optgroup label="${title}">${Array.from({length:3},(_,i)=>`<option value="${group*3+i}">${title} ${i+1}</option>`).join('')}</optgroup>`).join('')}
      </select></label><button type="button" data-reset>やり直す</button></div>
      <p data-target role="status"></p>
    </div>
    <div class="sw-notebook">
      <label class="sw-show">表示 <select data-notation><option value="words">ことば</option><option value="both">対照</option><option value="math">論理式</option></select></label>
      <ul>${Array.from({length:4},(_,i)=>`<li data-line="${i}">
        <div>${phrase(i,'words')}${phrase(i,'math')}<div class="sw-fragment">${phrase(i,'words',true)}${phrase(i,'math',true)}</div></div>
        <output></output><button type="button" data-claim="${i}" hidden>選ぶ</button>
      </li>`).join('')}</ul>
      <button type="button" data-judge hidden>すべての配色で確かめる</button>
      <details><summary>記号の見方</summary><p><span data-tex="R,B,Y,C,S"></span> は赤、青、黄、円、四角。<span data-tex="N(x,y)"></span> は右隣、<span data-tex="K(x,y)"></span> は同じ列。左と右の並び、および列の対応は盤の上で固定。</p></details>
    </div></section>`;
  const q=name=>root.querySelector(`[data-${name}]`);
  function draw(newLevel=false) {
    const {clues,kind}=levels[level], notation=q('notation').value, testing=kind!=='build';
    const evidence=clues[selected].check(world,part);
    const satisfied=clues.filter(item=>item.check(world).value).length;
    root.dataset.level=level;root.dataset.solved=String(testing?judged:satisfied===clues.length);
    const state=testing?judged?'全729通りで確認しました':kind==='conflict'?'同時に成り立たない最小の条件の組を選ぶ':'外しても解が変わらない条件を一つ選ぶ':satisfied===clues.length?'すべての条件が成り立ちました':`${clues.length}条件のうち ${satisfied}つ成立`;
    if(q('target').textContent!==state)q('target').textContent=state;
    q('judge').hidden=!testing;
    for(const [id,color] of world.entries()){
      const node=q(`cell="${id}"`);
      Object.assign(node.dataset,{color,shape:id<3?'circle':'square',witness:evidence.marks.includes(id)?evidence.value?'for':'against':'',last:last===id});
      node.setAttribute('aria-label',`${cells[id]}、${colors[color]}の${id<3?'円':'四角'}`);
    }
    for(const [i,row] of [...root.querySelectorAll('[data-line]')].entries()){
      const item=clues[i];
      row.hidden=!item;
      const output=row.querySelector('output');
      const claim=q(`claim="${i}"`);
      if(!item) {
        if(newLevel)for(const s of row.querySelectorAll('[data-tex]')){
          for(const name of ['tex','renderedTex','mathState'])delete s.dataset[name];
          s.textContent='';
        }
        continue;
      }
      const result=item.check(world).value;
      output.value=result?'真':'偽';output.dataset.value=String(result);
      for(const button of row.querySelectorAll('[data-inspect]')){
        const p=button.dataset.part==='true', l=button.dataset.lang;
        button.hidden=(notation!=='both'&&notation!==l)||(p&&notation!=='both');
        if(newLevel) {
          const node=button.firstElementChild;
          if(l==='math'){node.dataset.tex=p?item.expression:item.tex;button.setAttribute('aria-label',p?item.part:item.words);}
          else node.textContent=p?item.part:item.words;
        }
        button.setAttribute('aria-pressed',String(selected===i&&part===p));
      }
      claim.hidden=!testing;
      claim.textContent=claims.has(i)?'選択済み':'選ぶ';
      claim.setAttribute('aria-pressed',String(claims.has(i)));
      claim.setAttribute('aria-label',`条件 ${i+1} を選ぶ`);
    }
    if(newLevel)void math.render(root);
  }
  const reset=()=>{world=[...initial];selected=0;part=false;last=-1;judged=false;claims.clear();};
  root.addEventListener('click',event=>{
    const button=event.target.closest('button');
    if(!button)return;
    const {cell,inspect,claim}=button.dataset;
    if(cell!==undefined){last=Number(cell);world[last]=(world[last]+1)%colors.length;}
    else if(inspect!==undefined){selected=Number(inspect);part=button.dataset.part==='true';}
    else if(claim!==undefined){
      const id=Number(claim);
      if(claims.has(id))claims.delete(id);
      else {if(levels[level].kind==='redundant')claims.clear();claims.add(id);}
      judged=false;
    } else if(button===q('judge')){
      judged=analyze(level,[...claims]);draw();
      if(!judged)q('target').textContent='選んだ条件を見直してみる';
      return;
    } else if(button===q('reset'))reset();
    draw();
  },{signal});
  root.addEventListener('change',event=>{
    const changed=event.target===q('level');
    if(changed){level=Number(event.target.value);reset();}
    draw(changed);
  },{signal});
  draw(true);
  await math.render(root);
  root.dataset.ready="true";
  return ()=>events.abort();
}
