import { operators, field, initial, evaluate, deMorganRules } from './model.js';

export async function mount(root,{math=window.SiteMath}={}) {
  await math.ready;
  const events=new AbortController(),{signal}=events;
  let rule={...initial}, part='whole', current=0, compare=false, formula='';
  const buttons=lang=>`<div data-script="${lang}" class="cx-tokens">
    ${['left','whole','right'].map(id=>`<button type="button" data-part="${id}" data-language="${lang}"><span></span></button>`).join('')}
  </div>`;
  root.innerHTML=`<section class="cx">
    <div class="cx-board">
      ${field.map(object=>`<button type="button" data-object="${object.id}" data-red="${object.red}" data-circle="${object.circle}"><i></i><b aria-hidden="true">✓</b></button>`).join('')}
    </div>
    <div class="cx-score">
      <div class="cx-bar"><label>表示 <select data-notation><option value="words">ことば</option><option value="both">対照</option><option value="math">論理式</option></select></label>
      <button type="button" data-reset>初めから</button></div>
      <div class="cx-sentence" aria-label="条件の部品">${buttons('words')}${buttons('math')}</div>
      <div class="cx-rule"><label>つなぎ方 <select data-operator>${Object.entries(operators).map(([key,item])=>`<option value="${key}">${item.word}</option>`).join('')}</select></label>
      <button type="button" data-flip aria-label="選択した部分を否定する">選んだ部分を否定</button></div>
      <p class="cx-expression" data-full hidden><span data-tex-display></span></p>
      <div class="cx-result"><span>選んだ図形</span><output></output></div>
      <p>印の付く条件を変える。図形を押すと、その一つで確かめられる。</p>
      <details><summary>否定を分ける・記号の見方</summary>
        <p>「赤く、円である」の否定と、「赤くない、または円でない」を比べる。</p>
        <button type="button" data-morgan>ド・モルガンの二式を重ねる</button>
        <div class="cx-comparison" data-comparison hidden>
          <div data-script="words">「赤く、円である」の否定<br>赤くない、または円でない</div>
          <div data-script="math"><span data-tex="\\neg(R(x)\\land C(x))"></span><br><span data-tex="\\neg R(x)\\lor\\neg C(x)"></span></div>
          <p data-morgan-result></p>
        </div>
        <p><span data-tex="R(x),C(x)"></span> は選んだ図形が赤・円であること。<span data-tex="\\lor"></span> は両方成り立つ場合を含む。</p>
      </details>
    </div></section>`;
  const q=name=>root.querySelector(`[data-${name}]`);
  const wrap=(value,tex)=>value?`\\neg ${tex}`:tex;
  function draw() {
    const notation=q('notation').value;
    const active=field[current], selected=compare?deMorganRules[0]:rule;
    const {left,right,whole,operator}=selected;
    const connective=operators[operator];
    const terms={
      left:[left?'赤くない':'赤い',wrap(left,'R(x)')],
      right:[right?'円でない':'円',wrap(right,'C(x)')],
      whole:[whole?`「${connective.word}」の全体を否定`:connective.word,whole?`\\neg(\\cdots ${connective.tex} \\cdots)`:connective.tex],
    };
    const display=wrap(whole,`(${terms.left[1]} ${connective.tex} ${terms.right[1]})`);
    const key=JSON.stringify(terms);
    for(const script of root.querySelectorAll('[data-script]')) script.hidden=notation!=='both'&&notation!==script.dataset.script;
    q('full').hidden=notation==='words';
    if (key!==formula) {
      formula=key;
      for(const button of root.querySelectorAll('[data-part]')){
        const node=button.firstElementChild;
        const isMath=button.dataset.language==='math';
        if(isMath)node.dataset.tex=terms[button.dataset.part][1];
        else node.textContent=terms[button.dataset.part][0];
        button.setAttribute('aria-label',terms[button.dataset.part][0]);
      }
      q('tex-display').dataset.tex=display;
      void math.render(root);
    }
    for(const button of root.querySelectorAll('[data-part]')) button.setAttribute('aria-pressed',String(button.dataset.part===part));
    const actual=evaluate(active,selected,part);
    root.querySelector('output').value=actual?'真':'偽';
    for(const button of root.querySelectorAll('[data-object]')){
      const object=field[Number(button.dataset.object)], matched=evaluate(object,selected,part);
      Object.assign(button.dataset,{match:matched,focus:object.id===current,compare:compare && evaluate(object,deMorganRules[1],part)});
      button.setAttribute('aria-label',`${object.id+1}、${object.red?'赤':'青'}の${object.circle?'円':'四角'}、選んだ部分は${matched?'真':'偽'}`);
    }
    root.dataset.compare=String(compare);
    q('comparison').hidden=!compare;
    q('morgan-result').textContent=compare
      ? `同じ図形に印が付く（${field.filter(obj=>evaluate(obj,deMorganRules[1])).length}個）` : '';
    q('morgan').setAttribute('aria-pressed',String(compare));
  }
  root.addEventListener('click',event=>{
    const button=event.target.closest('button');
    if(!button)return;
    if(button.dataset.part) part=button.dataset.part;
    else if(button.dataset.object!==undefined) current=Number(button.dataset.object);
    else if(button===q('flip')) {
      if(compare) rule={...deMorganRules[0]};
      compare=false;rule[part]=!rule[part];q('operator').value=rule.operator;
    } else if(button===q('morgan')){compare=!compare;part='whole';}
    else if(button===q('reset')){
      rule={...initial};compare=false;part='whole';current=0;q('operator').value=initial.operator;
    }
    draw();
  },{signal});
  root.addEventListener('change',event=>{
    if(event.target===q('operator')){rule.operator=event.target.value;part='whole';compare=false;}
    draw();
  },{signal});
  draw();
  await math.render(root);
  root.dataset.ready="true";
  return ()=>events.abort();
}
