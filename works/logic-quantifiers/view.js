import { initial,sentences,evaluate,formula } from './model.js';

export async function mount(root,{math=window.SiteMath}={}) {
  await math.ready;
  const events=new AbortController(), {signal}=events;
  let world=initial, limited=false, selection=0, part='scope', notation='words', last=null;
  const labels=(_,i)=>`<li data-line="${i}">
    <div class="qn-phrase"></div>
    <button type="button" class="qn-answer" data-select="${i}" data-part="scope"><output></output></button>
  </li>`;

  // The order of a Japanese phrase need not be the order of its symbols.
  function compose(sentence,i) {
    const term=(lang,role,content,shade)=>`<button type="button" data-select="${i}" data-part="${role}"
      data-script="${lang}" data-pair="${shade}" ${lang==='math'?`aria-label="${sentence.words}の${role==='property'?'色':'範囲'}"`:''}>${lang==='math'?`<span data-tex="${content}"></span>`:content}</button>`;
    const scope=(word,shade='green')=>term('words','scope',word,shade);
    const color=term('words','property',i===2?'赤くない':'赤い','red');
    const prefix=limited?scope(sentence.all?'範囲の中は':'範囲の中に','blue'):'';
    const words=prefix+(sentence.all?scope('すべて')+(i===3?'が':'')+color+(i===3?scope('わけではない','gold'):''):color+scope('ものがある'));
    const symbol=(tex,shade='green')=>term('math','scope',tex,shade);
    const quantifier=symbol(sentence.all?'\\forall x':'\\exists x');
    const property=term('math','property',sentence.body,'red');
    const body=limited?`(${symbol('D(x)','blue')}<span data-tex="${sentence.all?'\\to':'\\land'}"></span>${property})`:property;
    return `<div class="qn-line">${words}</div><div class="qn-line" aria-label="${formula(i,limited)}">${i===3?symbol('\\neg','gold'):''}${quantifier}${body}</div>`;
  }
  root.innerHTML=`<section class="qn">
    <div class="qn-plate">
      <div class="qn-field" aria-label="24枚の色片">${initial.map(object=>`<button type="button" data-cell="${object.id}"><svg viewBox="0 0 100 100" aria-hidden="true"><path d="M0 0H92L100 100H8Z"/><path class="qn-mark" d="M8 7H85L92 93H15Z"/></svg></button>`).join('')}</div>
      <div class="qn-prompt">
        <p data-hint>一枚押すと、赤と青が入れ替わります。</p><output data-reason></output>
      </div>
      <div class="qn-tools">
        <label>実験 <select data-limit><option value="all">色を変える</option><option value="subset">範囲を変える</option></select></label>
        <button type="button" data-empty hidden>範囲を空に</button>
        <button type="button" data-reset>初めから</button>
      </div>
    </div>
    <div class="qn-words">
      <label>表示 <select data-notation><option value="words">ことば</option><option value="both">式と見比べる</option></select></label>
      <ul>${sentences.map(labels).join('')}</ul>
      <details><summary>記号の見方</summary><p><span data-tex="\\forall"></span> はすべて、<span data-tex="\\exists"></span> は少なくとも一つ。<span data-tex="R(x)"></span> は赤い、<span data-tex="D(x)"></span> は選んだ範囲に入る。文を選ぶと、太い白の実線は文を裏づける一枚を、破線は反例を示します。細い実線は、範囲内の紙をすべて調べた印です。「式と見比べる」で同じ色のことばと記号を押すと、その部分を確かめられます。</p></details>
    </div></section>`;
  const q=name=>root.querySelector(`[data-${name}]`);
  function draw(updateMath=false) {
    const evidence=evaluate(world,selection,limited);
    const hintText=part==='scope'||!evidence.domain.length ? evidence.note
      :evidence.matching.length?'白い線は色の条件に合う紙の印です。':'この色の条件に合う紙はありません。';
    if(q('reason').value!==hintText) q('reason').value=hintText;
    const hint=limited?'押すと一枚ずつ範囲に出し入れできます。':'一枚押すと、赤と青が入れ替わります。';
    if(q('hint').textContent!==hint)q('hint').textContent=hint;
    root.dataset.limited=String(limited);
    for(const object of world) {
      const node=q(`cell="${object.id}"`), eligible=!limited||object.included;
      const mark=!eligible?'outside':part==='property'?(evidence.matching.includes(object)?'match':''):
        object===evidence.focus?(evidence.mark==='counter'?'counter':'witness'):
        !evidence.focus?'checked':'';
      Object.assign(node.dataset,{red:object.red,mark,last:object===last});
      node.setAttribute('aria-label',`${object.id+1}番、${object.red?'赤':'青'}${eligible?'':'、範囲外'}${eligible&&part==='property'&&mark==='match'?'、色の条件に合う':object===evidence.focus&&part==='scope'?'、文の手がかり':''}`);
      if(limited)node.setAttribute('aria-pressed',String(eligible));
      else node.removeAttribute('aria-pressed');
    }
    for(const [i,sentence] of sentences.entries()) {
      const line=q(`line="${i}"`), words=limited?sentence.limited:sentence.words;
      const {value}=evaluate(world,i,limited), output=line.querySelector('output');
      line.dataset.current=String(i===selection);
      if (updateMath) line.querySelector('.qn-phrase').innerHTML=notation==='both'?compose(sentence,i):
        `<div class="qn-line"><button type="button" class="qn-text" data-select="${i}" data-part="scope">${words}</button></div>`;
      output.value=value?'合う':'違う';output.dataset.value=String(value);
      output.parentNode.setAttribute('aria-label',`${words}。${output.value}。文を確かめる`);
    }
    for (const button of root.querySelectorAll('[data-select]')) {
      button.setAttribute('aria-pressed',String(Number(button.dataset.select)===selection&&button.dataset.part===part));
    }
    q('empty').hidden=!limited;
    if(updateMath)return math.render(root);
  }
  root.addEventListener('click',event=>{
    const button=event.target.closest('button');
    if(!button)return;
    root.getAnimations({subtree:true}).forEach(animation=>{if(!(animation instanceof CSSTransition))animation.cancel();});
    if(button.dataset.cell!==undefined){
      const id=Number(button.dataset.cell);
      world=world.map(object=>object.id!==id?object:limited?{...object,included:!object.included}:{...object,red:!object.red});
      last=world[id];
    } else if(button.dataset.select!==undefined){
      selection=Number(button.dataset.select);part=button.dataset.part;
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        const result=evaluate(world,selection,limited);
        const candidates=part==='property'?result.matching:result.focus?[result.focus]:result.domain;
        candidates.forEach((object,index)=>q(`cell="${object.id}"`).animate([{opacity:.62},{opacity:1}],{duration:165,delay:index*13}));
      }
    } else if(button===q('empty')){world=world.map(object=>({...object,included:false}));last=null;}
    else if(button===q('reset')){world=initial;last=null;part='scope';selection=0;}
    draw();
  },{signal});
  root.addEventListener('change',event=>{
    const domain=event.target===q('limit');
    if(domain) limited=event.target.value==='subset';
    if(event.target===q('notation'))notation=event.target.value;
    if(notation==='words')part='scope';
    void draw(true);
  },{signal});
  await draw(true);
  root.dataset.ready="true";
  return {destroy(){ events.abort(); root.replaceChildren(); }};
}
