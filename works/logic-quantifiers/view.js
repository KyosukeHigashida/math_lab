import { initial,sentences,evaluate,formula } from './model.js';

export async function mount(root,{math=window.SiteMath}={}) {
  await math.ready;
  const events=new AbortController(), {signal}=events;
  let world=initial, limited=false, selection=0, part='scope', notation='words', last=null;
  const labels=(sentence,i)=>`<li data-line="${i}">
    <div><button type="button" data-select="${i}" data-part="scope" data-script="words"><span data-sentence="${i}"></span></button>
    <button type="button" data-select="${i}" data-part="scope" data-script="math"><span data-formula="${i}" data-tex="${formula(i,false)}"></span></button>
    <div class="qn-predicate"><button type="button" data-select="${i}" data-part="property" data-script="words">${i===2?'赤くない':'赤い'}</button>
    <button type="button" data-select="${i}" data-part="property" data-script="math"><span data-tex="${sentence.body}"></span></button></div></div>
    <output></output></li>`;
  root.innerHTML=`<section class="qn">
    <div class="qn-plate">
      <div class="qn-field" aria-label="24枚の色片">${initial.map(object=>`<button type="button" data-cell="${object.id}"><i aria-hidden="true"></i></button>`).join('')}</div>
      <div class="qn-prompt">
        <p data-hint>色片を一枚押してみる。</p><output data-reason></output>
      </div>
      <div class="qn-tools">
        <label>実験 <select data-limit><option value="all">色を変える</option><option value="subset">範囲を変える</option></select></label>
        <button type="button" data-empty hidden>範囲を空に</button>
        <button type="button" data-reset>初めから</button>
      </div>
    </div>
    <div class="qn-words">
      <label>表示 <select data-notation><option value="words">ことば</option><option value="both">対照</option><option value="math">論理式</option></select></label>
      <ul>${sentences.map(labels).join('')}</ul>
      <details><summary>記号の見方</summary><p><span data-tex="\\forall"></span> はすべて、<span data-tex="\\exists"></span> は少なくとも一つ。<span data-tex="R(x)"></span> は赤い、<span data-tex="D(x)"></span> は選んだ範囲に入る。</p></details>
    </div></section>`;
  const q=name=>root.querySelector(`[data-${name}]`);
  function draw(updateMath=false) {
    const evidence=evaluate(world,selection,limited);
    q('reason').value=part==='scope'?evidence.note:'選んだ性質を満たす色片に実線';
    const hint=limited?'色片を押して範囲への出入りを切り替える。':'色片を一枚押してみる。';
    if(q('hint').textContent!==hint)q('hint').textContent=hint;
    root.dataset.limited=String(limited);
    for(const object of world) {
      const node=q(`cell="${object.id}"`), eligible=!limited||object.included;
      const mark=!eligible?'outside':part==='property'?(evidence.matching.includes(object)?'match':''):
        object===evidence.focus?(evidence.mark==='反例'?'counter':'witness'):
        !evidence.focus?'checked':'';
      Object.assign(node.dataset,{red:object.red,mark,last:object===last});
      node.setAttribute('aria-label',`${object.id+1}番、${object.red?'赤':'青'}${eligible?'':'、範囲外'}${object===evidence.focus&&part==='scope'?`、${evidence.mark}`:''}`);
      if(limited)node.setAttribute('aria-pressed',String(eligible));
      else node.removeAttribute('aria-pressed');
    }
    for(const [i,sentence] of sentences.entries()) {
      const line=q(`sentence="${i}"`), words=limited?sentence.limited:sentence.words;
      if(line.textContent!==words)line.textContent=words;
      if(updateMath) q(`formula="${i}"`).dataset.tex=formula(i,limited);
      const {value}=evaluate(world,i,limited),output=q(`line="${i}"`).querySelector('output');
      output.value=value?'真':'偽';output.dataset.value=String(value);
    }
    for(const button of root.querySelectorAll('[data-select]')){
      button.hidden=(notation!=='both'&&button.dataset.script!==notation)||(button.dataset.part==='property'&&notation!=='both');
      button.setAttribute('aria-pressed',String(Number(button.dataset.select)===selection&&button.dataset.part===part));
    }
    q('empty').hidden=!limited;
    if(updateMath)void math.render(root);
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
    draw(domain);
  },{signal});
  draw();
  await math.render(root);
  root.dataset.ready="true";
  return ()=>events.abort();
}
