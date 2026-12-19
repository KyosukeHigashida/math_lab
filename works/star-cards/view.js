import {worlds,possible,story,reason,thought} from './model.js'
import {sun,marker,actor,printIcon,card} from './media/art.js'

const ids=['mimi','kon'],names=['ミミ','コン']
// Closed bubbles contain no hints about the current deal.
const prompts=names.map((name,i)=>`
  <button class="peek ${ids[i]}" aria-label="考えを見る（${name}の吹き出し・ふたりを表示）">
    <svg viewBox="0 0 140 90" aria-hidden="true">
      <path fill="currentColor" d="M14 54Q-5 38 11 23L19 20Q24 6 45 9Q63-5 85 7Q110 2 119 18C140 21 144 47 126 54Q117 68 96 64Q81 75 60 67Q39 73 29 63Z"/>
      <g fill="#fffdf2">
        <path d="M48 23Q49 17 54 19Q60 20 57 26Q55 30 49 27Z"/>
        <circle cx="70" cy="22" r="4.6"/>
        <path d="M82 24Q83 18 90 20Q94 23 91 27Q83 31 82 24Z"/>
      </g>
      <circle fill="currentColor" cx="63" cy="77" r="5"/>
      <circle fill="currentColor" cx="71" cy="87" r="2.6"/>
    </svg>
    <span>考えを見る</span>
  </button>`).join('')
const template=`<div data-el="game">
<div class="tools">
  <button data-el="compare" hidden>
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 14C0 12 2 5 6 5Q10 0 15 4C22 3 25 12 19 14Q15 18 11 15Q7 17 5 14Z"/><circle cx="8" cy="19" r="1.4"/><path d="M12 22h.2" stroke-linecap="round"/></svg>
    考えを隠す
  </button>
  <button data-el="rules"><svg viewBox="0 0 24 24"><path d="M12 6Q8 3 2 5V19Q8 17 12 20Q16 17 22 19V5Q16 3 12 6V20"/></svg>きまり</button><button data-el="audio" aria-label="音を出す" aria-pressed="false"><svg viewBox="0 0 24 24"><path d="M3 9H7L12 5V19L7 15H3Z"/><path data-el="soundpaths" d="M16 10l5 5m0-5-5 5"/></svg></button></div>
<div class="sun">${sun}</div>
<div data-el="prompts" role="group" aria-label="ふたりの考えを開く">${prompts}</div>
<div data-el="thoughts" role="group" aria-label="ふたりの考え" hidden></div>
<div data-el="cast">
<button class="animal" data-el="mimi" aria-label="ミミの考えをのぞく"></button>
<button data-el="changeHand" aria-haspopup="dialog" aria-label="手札を変える"><svg viewBox="0 0 26 24" aria-hidden="true"><path d="M9 4l-5-1L1 19l9 2M11 2l13 2-3 18-13-2Z" fill="none" stroke="currentColor" stroke-width="1.7"/><path fill="currentColor" d="M16 6l1 4 4 1-4 2-2 4-1-4-3-2 4-1Z"/></svg>手札を変える</button>
<button class="animal" data-el="kon" aria-label="コンの考えをのぞく"></button>
</div>
<div class="air"><section data-el="bubble" aria-live="polite"></section></div>
<div class="bottom"><p data-el="feedback" aria-live="polite"></p><p data-el="hint" aria-live="polite"></p>
<div class="controls"><button data-el="back">もどる</button><div data-el="progress"></div><button data-el="next">つぎへ</button></div></div>
<dialog data-el="book" aria-label="きまりと手札"><button class="close" aria-label="閉じる">×</button><article data-el="pages"></article></dialog>
</div>`

export async function mount(root){
 const controller=new AbortController()
 root.innerHTML=template
 const $=key=>root.querySelector(`[data-el="${key}"]`)
 ids.forEach((id,i)=>{$(id).innerHTML=actor(i)+`<span class="name">${names[i]}</span>`})
 let w='SS'
 let lines=story(w),n=0,comparing=false,focusOn=null,pick=null,sound=false,ctx
 const title={S:'星',M:'月','?':'まだわからない'}
 function chime(p=0){
  if(!sound)return
  if(!window.AudioContext)return
  if(!ctx)ctx=new AudioContext()
  ctx.resume()
  const now=ctx.currentTime
  ;(p===3?[523,659,784,1047]:p===2?[784,1047]:p===1?[440,659]:[587,880]).forEach((hz,j)=>{
  const osc=ctx.createOscillator(),vol=ctx.createGain(),t=now+.115*j
  osc.frequency.value=hz
  vol.gain.setValueAtTime(.0001,t)
  vol.gain.exponentialRampToValueAtTime(.06,t+.02)
  vol.gain.exponentialRampToValueAtTime(.0001,t+.85)
  osc.connect(vol).connect(ctx.destination);osc.start(t);osc.stop(t+.87)
  })
 }
 $('audio').onclick=()=>{
  sound=!sound;$('audio').setAttribute('aria-pressed',sound);$('audio').setAttribute('aria-label',sound?'音を消す':'音を出す')
  $('soundpaths').setAttribute('d',sound?'M16 8q4 4 0 8M19 5q7 7 0 14':'M16 10l5 5m0-5-5 5');chime(2)
 }
 function pair(v,gone=false,changed=false){
  return `<button class="world ${gone?'gone':''} ${changed?'newgone':''}" data-v="${v}" aria-label="ミミは${title[v[0]]}、コンは${title[v[1]]}${gone?'、候補から外れた':''}">${[0,1].map(i=>`<span>${printIcon(v[i],i)}<small>${names[i]}</small></span>`).join('')}</button>`
 }
 // Keep both diagrams mounted. Only cards affected by an announcement animate.
 const panels=ids.map((id,i)=>{
  const panel=document.createElement('section')
  panel.className='thinking '+id
  panel.setAttribute('aria-label',names[i]+'の考え')
  panel.innerHTML=`<div class="caption"><button aria-pressed="false">${names[i]}の考え</button><span class="count" aria-live="polite"></span></div>
  <div class="worlds">${worlds.map(v=>pair(v)).join('')}</div>`
  $('thoughts').append(panel)
  panel.querySelector('.caption button').onclick=()=>inspect(i)
  panel.querySelectorAll('.world').forEach(el=>el.onclick=()=>inspect(i,el.dataset.v))
  $(id).onclick=e=>{
   if(e.target.closest('.handcard'))deal()
   else inspect(i)
  }
  return panel
 })
 const bubbles=[...$('prompts').querySelectorAll('.peek')]
 let lastBubble=0
 function setComparison(show){
  const fromBubble=$('prompts').contains(document.activeElement)
  const fromClose=document.activeElement===$('compare')
  comparing=show
  focusOn=null
  if(!pick)$('feedback').textContent=''
  $('game').classList.toggle('compare',show)
  $('thoughts').hidden=!show
  $('prompts').hidden=show
  $('compare').hidden=!show
  if(show&&fromBubble)$('compare').focus({preventScroll:true})
  if(!show&&fromClose)bubbles[lastBubble].focus({preventScroll:true})
  updateNote()
 }
 bubbles.forEach((button,i)=>button.onclick=()=>{
  lastBubble=i
  setComparison(true)
  chime(1)
 })
 $('compare').onclick=()=>{setComparison(false);chime(1)}
 function inspect(i,v=null){
  if(!comparing){lastBubble=i;setComparison(true)}
  focusOn=focusOn?.i===i&&focusOn.v===v?null:{i,v}
  updateNote()
  chime(i)
 }
 function updateNote(){
  const s=lines[n],h=$('hint')
  panels.forEach((p,i)=>{
   const active=focusOn?.i===i
   // A listener sees just the other player's card. Highlight those matching faces.
   const watching=active&&!focusOn.v
   $(ids[1-i]).classList.toggle('observed',watching)
   p.querySelectorAll('.world').forEach(el=>{
    const other=1-i
    el.children[other].classList.toggle('observed',watching&&el.dataset.v[other]===w[other]&&!el.classList.contains('gone'))
   })
   p.classList.toggle('reading',active)
   p.querySelector('.caption button').setAttribute('aria-pressed',active&&!focusOn.v)
   p.querySelectorAll('.world').forEach(el=>el.setAttribute('aria-pressed',active&&focusOn.v===el.dataset.v))
   $(ids[i]).setAttribute('aria-pressed',active&&!focusOn.v)
   $(ids[i]).setAttribute('aria-label',names[i]+'の手札は'+title[w[i]]+'。'+names[i]+'の考えを'+(active&&!focusOn.v?'閉じる':'読む'))
  })
  h.classList.toggle('detail',!!focusOn)
  $('feedback').hidden=!!focusOn
  if(focusOn){
   const {i,v}=focusOn
   h.textContent=v?reason(w,s,i,v):names[i]+'「'+thought(w,s,i)+'」'
  }else if(n===0){
   h.textContent='星は少なくとも１枚。両方の札が見えるのはあなただけ。'
  }else h.textContent=s.i===-2?'札を配り直すと、別の会話も試せるよ':comparing?'札の組に触れて、残った理由や消えた理由を見よう':'「…」の吹き出しで、ふたりの考えを見比べられるよ'
 }
 function syncPerspective(){
  $('changeHand').setAttribute('aria-label','手札を変える。ミミは'+title[w[0]]+'、コンは'+title[w[1]])
  updateNote()
 }
 $('changeHand').onclick=()=>deal()
 function updateMinds(s,moved){
  panels.forEach((p,i)=>{
   const a=possible(s.u,w,i),prior=possible(s.before,w,i)
   const count=p.querySelector('.count')
   const changed=prior.length!==a.length
   const label=(changed?prior.length+' → ':'')+a.length+'通り'
   if(count.textContent!==label)count.textContent=label
   count.classList.toggle('changed',changed)
   p.querySelectorAll('.world').forEach(el=>{
    const v=el.dataset.v, gone=!a.includes(v), removed=gone&&prior.includes(v)
    el.classList.toggle('gone',gone)
    el.classList.toggle('removed',removed)
    el.classList.toggle('newgone',removed&&moved)
    el.setAttribute('aria-label',names[i]+'の考え、ミミは'+title[v[0]]+'、コンは'+title[v[1]]+(removed?'、この発言で候補から外れた':gone?'、候補から外れた':'、ありうる'))
   })
  })
 }
 function render(moved=false){
  const s=lines[n],b=$('bubble'),q=s.quiz,end=s.i===-2,who=s.i
  b.className=(who===0?'left':who===1?'right':'plain')+(q?' question':'')
  ids.forEach((id,i)=>{
   $(id).classList.remove('talking')
   if(moved&&i===s.i){void $(id).offsetHeight;$(id).classList.add('talking')}
  })
  ids.forEach((id,i)=>{
   const slot=$(id).querySelector('.handcard')
   if(slot.firstElementChild?.dataset.symbol!==w[i])slot.innerHTML=card(w[i],i)
  })
  focusOn=null
  if(!pick)$('feedback').textContent=''
  updateMinds(s,moved)
  $('back').disabled=n===0
  $('next').textContent=end?'札を配る':q&&pick!==q.answer?'答えを見る':'つぎへ'
  $('progress').innerHTML=lines.map((_,j)=>n===j?marker:`<i class="${j<n?'past':''}"></i>`).join('')
  $('progress').setAttribute('aria-label',`全${lines.length}場面の${n+1}番目`)
  if(q){
   b.innerHTML=`<span class="badge">あなたの推理</span><div class="line">${s.text}<br>${q.desc}</div>
   <div class="choices">${['S','M','?'].map(c=>`<button data-choice="${c}" class="${pick===c?'chosen':''}" aria-pressed="${pick===c}">${c==='?'?'':printIcon(c)}${title[c]}</button>`).join('')}</div>`
   if(pick)feedback()
   b.querySelectorAll('.choices button').forEach(el=>el.onclick=()=>{
    focusOn=null;updateNote()
    pick=el.dataset.choice
    b.querySelectorAll('.choices button').forEach(x=>{x.classList.toggle('chosen',x===el);x.setAttribute('aria-pressed',x===el)})
    feedback();chime(pick===q.answer?2:1)
   })
  }else{
   b.innerHTML=`<span class="badge">${end?'答え合わせ':names[s.i]}</span><button class="line">${s.text}</button>${end?'<button class="sub" style="display:block;margin:10px auto 0">なぜわかったの？</button>':''}`
   b.querySelector('.line').onclick=next
   if(end)b.querySelector('.sub').onclick=explain
  }
  syncPerspective()
 }
 function feedback(){
  const s=lines[n],q=s.quiz,ok=pick===q.answer
  $('feedback').textContent=ok?'そのとおり！　'+thought(w,s,q.i):names[q.i]+'の考えをのぞいて、残る組み合わせを数えてみよう。'
  $('next').textContent=ok?'つぎへ':'答えを見る'
 }
 function next(){
  if($('book').open)return
  const s=lines[n]
  if(s.quiz&&pick!==s.quiz.answer){
    pick=s.quiz.answer;render()
    $('feedback').textContent='答えは「'+title[pick]+'」。'+thought(w,s,s.quiz.i)
    chime(2);return
  }
  if(n===lines.length-1){deal();return}
  pick=null;n++;render(true);chime(lines[n].i===-2?3:lines[n].i===1?1:0)
 }
 function back(){
  if($('book').open)return
  if(n===0)return
  pick=null;n--;render();chime(1)
 }
 $('back').onclick=back;$('next').onclick=next
 function start(v){
  if(!worlds.includes(v))return
  $('book').close();w=v;lines=story(v);n=0;pick=null;render(true);chime(2)}
 function page(t,html){
  $('pages').innerHTML='<h2>'+t+'</h2>'+html
  $('book').setAttribute('aria-label',t)
  if(!$('book').open)$('book').showModal()
  $('book').scrollTop=0
 }
 $('book').querySelector('.close').onclick=()=>$('book').close()
 $('book').onclick=e=>{const r=$('book').getBoundingClientRect();if(e.target===$('book')&&(r.left>e.clientX||r.right<e.clientX||r.top>e.clientY||r.bottom<e.clientY))$('book').close()}
 $('rules').onclick=()=>{
  page('星の森のきまり',`<p><b>あなたはふたりの札を両方見られます。</b>頭の上の「…」に触れると、ミミとコンがそれぞれ「まだありうる」と考える札の組が並びます。手札を変えると会話は最初に戻ります。</p><p>うさぎのミミと、きつねのコン。ふたりは星か月の札を１枚ずつ持っています。自分の札は見えず、相手の札だけが見えます。</p><p><b>少なくとも１枚は星。</b>ふたりとも、次の３通りがあると知っています。</p><div class="worlds">${worlds.map(v=>pair(v).replace('<button','<div').replace('</button>','</div>')).join('')}</div><p>ふたりは同じきまりを知っていて、わかることを正しく推理し、正直に話します。</p><p>左右の吹き出しで、同じ場所にある札の組を見比べてみましょう。斜線は候補から外れた組です。今のひと言で消えた組には太い斜線が入ります。</p><p>札の組に触れると、その理由が読めます。顔に触れると、その子の考えを読めます。見えている相手の札と、図の中の同じ札に線がつきます。札に触れると配り直せます。「考えを隠す」で、会話の続きから自分で推理できます。</p><button class="primary" data-el="resume">お話にもどる</button><button class="sub" data-el="again">はじめから</button>`)
  $('resume').onclick=()=>$('book').close();$('again').onclick=()=>{setComparison(false);start(w)}
 }
 function deal(){
  const deals=worlds.map(v=>pair(v).replace('class="world ',`aria-pressed="${v===w}" class="world `)
     .replace('</button>',`<b>${v===w?'今の手札':title[v[0]]+' と '+title[v[1]]}</b></button>`)).join('')
   page('手札を変える',`<div class="deal-picker"><p>星は少なくとも１枚。<br>選んだ組で最初から始めます。</p><div class="worlds">${deals}</div><button class="sub" data-el="resume">そのまま戻る</button></div>`)
   $('pages').querySelectorAll('.world').forEach(el=>el.onclick=()=>start(el.dataset.v))
   $('resume').onclick=()=>$('book').close()
 }
 function explain(){
  page('なぜわかったの？',w==='SM'?'<p>コンの札は月。ミミの札は星に決まります。コンのほうは、ミミの星が見えるだけ。自分の札はどちらでもよさそうです。</p><p>ところが、ミミがすぐ答えました。コンが星なら、ミミは迷うはず。これでコンも自分の札が月だと気づけます。</p>'+theory:
  `<p>コンが月なら、ミミは自分の札が星だとすぐにわかるはず。ミミが「わからない」と言ったので、コンが月の組み合わせは消えます。</p><p>ところが、コンの「ぼくは星」は、ミミにとっては見たまま。自分の札はまだ決まりません。</p><p>決め手は、コンが<b>いつ</b>わかったか。${w==='SS'?'最初は迷っていたので、コンに見えていたのは星です。':'最初から迷わなかったので、コンに見えていたのは月です。'}</p>`+theory)
  $('more').onclick=deal
 }
 const theory=`<details><summary>数学のことばで読む</summary><p>札の組み合わせ一つを「可能世界」と呼びます。相手の札が同じ二つの世界は、自分からは見分けられません。見分けられない世界すべてで同じことが成り立つとき、それを「知っている」と考えるのが認識論理です。</p><p>「わからない」は、話す直前に自分の札が異なる世界が両方残っているという報告です。みんなが聞くたび、その報告が成立しない世界を取り除きます。これを扱うのが公開告知論理です。</p><p>「最初からわかっていた」という発言は、最初の時点に戻って確かめます。今残った世界の一つずつで、最初の手がかりだけで答えられたかを調べます。</p></details><button data-el="more" class="primary">札を配り直す</button>`
 root.addEventListener('keydown',e=>{
  if($('book').open||e.altKey||e.metaKey||e.ctrlKey)return
  if(e.key==='Escape'&&focusOn){focusOn=null;updateNote()}
  if(e.key==='ArrowRight')next()
  if(e.key==='ArrowLeft')back()
  if(e.key==='1'||e.key==='2')inspect(+e.key-1)
 },{signal:controller.signal})
 render(true)

 root.dataset.ready='true'
 return {destroy(){
  controller.abort()
  ctx?.close()
  $('book')?.close()
  root.replaceChildren()
  delete root.dataset.ready
 }}
}
