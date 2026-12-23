const $=id=>document.getElementById(id), board=$('board'),g=game
let strong=true, paused=matchMedia('(prefers-reduced-motion: reduce)').matches,clock=0,timer,drag=null,aim=null,hover=null,keyIndex=-1,choice,stamp=0,busy=false,dirty=true
const manual=()=>!spec(g)[0].includes(g.role), turn=()=>spec(g)[0][g.h.length],done=()=>!turn(),mine=()=>turn()===g.role
const roleName=r=>r===D?'防御側':'攻撃側'
const number=x=>Number(x.toPrecision(4))
function locationOf(v){
 let {id:i,h,rev:r,mode:m}=g,k=h.length
 if(i<3)return [[doorPts,keyPts],[points(g),[[235,329],[1010,355],[675,692]]],[white,gold]][i][k^Number(r)][v]
 if(i===3)return k?ships[v]:v
 if(i===4)return k<2?v:k===2+m?villages[v]:h[v]
 if(i===5)return nodes[v]
 if(i===6)return !k?goalPts[v]:k===1+m?[target(h[0])*1200+v*1200,553]:lens[fractions(g,h).findIndex(f=>ratio(f)===ratio(v))]
 if(i===7)return islands[k][v]
 if(i===8)return !k?[920,440-v]:k===1?[420+v,170]:[v,fx(g,v)]
 return stonePlaces(g)[v]
}
function pick(p,moving=false){
 let [x,y]=p,{id:i,h,mode:m}=g,k=h.length,label=spec(g)[1][k]
 if(label==='灯台'||label==='砦Ⅰ'||label==='砦Ⅱ')return [clamp(x,25,1175),clamp(y,32,767)]
 if(label==='色面'){
 let hits=shapes.map((s,j)=>new Path2D(s)).map((s,j)=>ctx.isPointInPath(s,x,y)?j:-1).filter(j=>j>=0)
 return hits.length===1?hits[0]:null
 }
 if(label==='幅')return clamp(Math.abs(x/1200-target(h[0])),.00001,.06)
 if(i===8)return !k?clamp(Math.abs(y-440),16,278):k===1?clamp(Math.abs(x-420),3,395):clamp(x,420-h[1]*.9999,420+h[1]*.9999)
 if(label==='鍵'&&drag?.key!=null)return drag.key
 let vals=options(g,h),near=vals.sort((a,b)=>dist(p,locationOf(a))-dist(p,locationOf(b)))[0]
 if(label==='扉')return y>=76&&y<466&&Math.abs(x-doorPts[near][0])<133?near:null
 if(label==='鍵')return y>540&&Math.abs(x-keyPts[near][0])<139?near:null
 return dist(p,locationOf(near))<(label==='分数'?58:i===7?96:i===9?57:80)?near:null
}
const ctx=document.createElement('canvas').getContext('2d')
function btn(where,title,fn,on){
 let el=document.createElement('button');el.textContent=title;el.onclick=fn;if(on!==undefined)el.setAttribute('aria-pressed',on);where.append(el);return el
}
function hinttext(v){
 const key=spec(g)[1][g.h.length]
 if(!notation)return ({分数:'ひし形に光る粒',幅:'赤い帯の幅','縦幅 ε':'黄色の帯の太さ','横幅 δ':'桃色の帯の太さ'})[key]||''
 if(key==='分数')return v.join(' / ')
 if(key==='幅')return '許容誤差 ε ≈ '+number(v)
 if(key==='縦幅 ε'||key==='横幅 δ')return key.slice(-1)+' ≈ '+number(v/100)
 return ''
}
function stepDisplay(g,j,word){
 if(!notation)return friendlyName(word)
 return ({'縦幅 ε':'縦 ε','横幅 δ':'横 δ','幅':'幅 ε','救援':'使う砦'}[word]||word)
}
function reverseOrder(){
 g.rev=!g.rev;g.pattern=[...g.pattern].reverse().join('');reset(true)
}
function settings(i,qs,labels,k){
 const changing=editing&&waiting&&!sample
 const can=i<3||modes[i]
 $('custom').hidden=!can||sample||!waiting
 $('custom').setAttribute('aria-expanded',changing)
 $('custom').textContent=changing?'変更を終える':'手順を変える'
 $('stepHeading').textContent=changing&&i<3?'押すと選ぶ人が交代':'選ぶ順番'
 $('steps').replaceChildren();$('mode').replaceChildren()
 labels.forEach((name,j)=>{
  const interactive=i<3&&(changing||notation&&waiting&&!sample),d=qs[j]===D
  const el=document.createElement(interactive?'button':'span')
  let active=sample?k-1:k
  el.className='step'+(qs[j]===qs[0]?'':' late')+(j===active?' now':j<k?' past':'')+(qs.length>=4?' tight':'')
  el.style.setProperty('--tint',d?'var(--blue)':'var(--red)');el.style.setProperty('--wash',d?'#e7edf5':'#f7e9e3')
  let actor=qs[j]===g.role?'あなた':'相手'
  el.innerHTML='<span>'+(notation?'<b>'+qs[j]+'</b>':'')+stepDisplay(g,j,name)+'</span><small>'+actor+(j<k&&j!==active?' ✓':interactive?' ⇄':'')+'</small>'
  el.title=(j+1)+'手目は'+actor+'が選びます。'+(interactive?'押すと交代します。':'')
  if(interactive)el.onclick=()=>{g.pattern=qs.slice(0,j)+(d?A:D)+qs.slice(j+1);reset(true)}
  $('steps').append(el)
 })
 if(!changing)return
 if(i<3){
  $('mode').innerHTML='<small>'+friendlyName(labels[0])+' → '+friendlyName(labels[1])+'</small>'
  btn($('mode'),'順番を逆にする',reverseOrder)
 }else if(modes[i]){
  let s=document.createElement('div');s.className='seg';$('mode').append(s)
  modes[i].forEach((name,j)=>btn(s,name,()=>{g.mode=j;reset(true)},j===g.mode))
 }
}
function sampleMove(){
 if(done())return
 const v=best(g,g.h)
 g.h.push(v);update()
}
function nextActor(labels,k){
 const obj={'砦Ⅰ':'最初の砦の位置','砦Ⅱ':'二つ目の砦の位置','出発':'出発する島','到着':'最後の島','二列目':'二列目の島','三列目':'三列目の島','黒':'黒石を置く場所','白':'白石を置く場所','幅':'赤い帯の幅','救援':'救援に使う砦','灯台':'灯台の位置','縦幅 ε':'黄色の帯の幅','横幅 δ':'桃色の帯の幅','点 x':'赤い点の位置'}[labels[k]]||friendlyName(labels[k])
 return '相手が'+obj+'を選びます。'
}
function update(){
 clearTimeout(timer);dirty=true;busy=false;refreshBar()
 $('notation').textContent=notation?'記号を隠す':'記号を表示'
 $('notation').setAttribute('aria-pressed',notation)
 if(strategy){planPanel();return}
 const {id:i,role,mode:m,h,pattern:q,rev:r}=g,k=h.length,[qs,labels,claim,rule]=spec(g)
 $('title').textContent=titles[i];$('title').style.color=[2,3,6].includes(i)?'#fff4d7':'#201d16'
 $('def').setAttribute('aria-pressed',role===D);$('att').setAttribute('aria-pressed',role===A)
 $('strength').textContent='相手の強さ　'+(strong?'本気':'練習')+' ⇄'
 $('goal').textContent=goalText(g)
 $('how').textContent=simpleRule(g)
 $('objective').hidden=notation&&(!waiting||sample)
 $('formal').hidden=!notation
 const later=qs.split('').findIndex(x=>x!==qs[0])
 $('claim').innerHTML=claimParts(g).map((v,j)=>'<span class="'+(j===(sample?k-1:k)?'active':'')+'" style="--glaze:'+(qs[j]===D?'#d9e5fb':'#f7dbcf')+'">'+v+'</span>').join('')
 $('order').innerHTML='<span class="trace">'+(later<0?'両方': '先手')+'・'+roleName(qs[0])+'</span>'+(later<0?'':'<span class="trace late">後手・'+roleName(qs[later])+'</span>')
 $('keyline').innerHTML='<span>∃ ある・防御側が選ぶ</span><span>∀ すべて・攻撃側が選ぶ</span>'
 $('keyline').hidden=!waiting||sample
 $('restart').hidden=waiting&&!sample;$('undo').hidden=waiting&&!sample
 $('restart').textContent=sample?'お手本を閉じる':'最初から'
 $('undo').textContent=sample?'一手戻る':'選び直す'
 $('sample').hidden=!waiting||sample
 $('status').style.color=sample?'#356259':done()?'inherit':(waiting?role:qs[k])===D?'var(--blue)':'var(--red)'
 board.style.cursor=waiting||!mine()?'default':'pointer'
 $('extra').replaceChildren()
 settings(i,qs,labels,k)
 $('undo').disabled=sample?k<=1:k===0
 $('primary').disabled=false
 let msg='',head=''
 if(sample){
  head='お手本　'+k+' / '+qs.length+' 手'+(done()?'　'+roleName(win(g,h)?D:A)+'の勝ち':'')
  msg=sayMove(g,k-1)+' '+(done()?simpleEnd(g,win(g,h)):'次は'+(mine()?'あなた':'相手')+'が「'+friendlyName(labels[k])+'」を選びます。')
  $('primary').textContent=done()?(manual()?'観戦する':'自分で遊ぶ'):'次の手を見る'
 }else if(waiting){
  head=manual()?'今回は観戦です':labels.length+'手で決着　'+(mine()?'あなたが先手':'相手が先手')
  msg=intro(g)
  $('primary').textContent=manual()?'観戦する':mine()?'遊び始める':'相手の手を見る'
 }else if(done()){
  let result=win(g,h),won=result===(role===D)
  head=(won?'あなたの勝ち':'相手の勝ち')+'　·　'+roleName(result?D:A)
  msg=simpleEnd(g,result)
  if(!notation&&i===6)msg+=' 一番下の図で、ひし形の中心と帯の端を比べられます。'
  if(notation){
   if(i===6)msg+=' 目標との差は約 '+number(Math.abs(target(h[0])-ratio(frac(g,h))))+'、許容誤差は約 '+number(eps(g,h))+'。'
   if(i<3||i===5||i===7||i===9)msg+=' この条件で必勝戦略を持つのは'+roleName(solve(g,[])?D:A)+'です。'
  }
  if(i===2&&!g.alt&&q==='∀∃'&&!r&&role===D)msg+=' 糸をたどれた白い星 '+Object.keys(g.woven).length+' / 5。'
  if(!won||manual())btn($('extra'),'役割を交代',()=>{g.role=role===D?A:D;reset(true)})
  if(i<3)btn($('extra'),friendlyName(labels[1])+'を先に選ぶ',reverseOrder)
  else if(modes[i])btn($('extra'),'「'+modes[i][1-m]+'」で試す',()=>{g.mode=1-m;reset(true)})
  else btn($('extra'),'「'+scenes[i][1-sceneIndex(g)]+'」で試す',()=>changePreset(!sceneIndex(g)))
  $('primary').textContent='もう一局'
 }else{
  head=(k+1)+'手目　'+(mine()?'あなた':'相手')+'の番'
  msg=mine()?(notation?direction:basicDirection)(g,labels[k]):nextActor(labels,k)
  if(!notation&&mine()&&k&&qs[k-1]!==role&&i<3)msg=sayMove(g,k-1)+' '+msg
  if(mine()){
   if(labels[k]==='幅')for(const [j,x] of [.04,.003,m?Math.abs(target(h[0])-ratio(h[1]))*.48:.00001].sort((a,b)=>b-a).entries())btn($('extra'),notation?String(number(x)):['広い','中くらい','狭い'][j],()=>commit(x))
   if(labels[k]==='色面')for(let j of range(3))btn($('extra'),['赤','黄','青緑'][j],()=>commit(j))
   $('primary').textContent='ヒント'
  }else $('primary').textContent='相手の手を見る'
 }
 $('status').textContent=head;$('instruction').textContent=msg
 board.setAttribute('aria-label',titles[i]+'。'+head+'。'+msg)
 $('subject').textContent=notation?topics[i]+'　·　このゲームのしくみ':'このゲームで考えること'
 $('plainClaim').textContent=i===6&&!notation?(m?'粒を先に選んだら、後から帯をどれだけ狭くされても中に残れるだろうか。':'帯の幅を見てから選ぶとき、どんなに細い帯にも、その中に光の粒があるだろうか。'):claim
 $('desc').textContent=descriptions[i]
 $('math').textContent='「'+rule+'」が成り立つと、防御側の勝ちです。'
 $('note').textContent=closer(g);$('note').hidden=!notation&&[6,8].includes(i);$('math').hidden=!notation
}
$('sample').onclick=()=>{if(!waiting||sample)return;editing=false;sample=true;clearPreview();sampleMove()}
$('custom').onclick=()=>{editing=!editing;update()}
$('notation').onclick=()=>{notation=!notation;let old=choice!=null?$('instruction').textContent:null;update();if(old){$('instruction').textContent=old;$('primary').textContent='この手で進める'}}
function startRound(){
 editing=sample=waiting=false;g.h=[];clearPreview()
 if(!mine())cpu();else update()
}
function clearPreview(){drag=null;aim=hover=choice=null;keyIndex=-1;dirty=true}
function reset(fresh=false){
 sample=false;waiting=fresh;clearPreview();g.h=[];g.round=fresh?0:g.round+1;if(fresh)g.woven={};update()
}
function commit(v){if(waiting||v==null||done())return;g.h.push(v);clearPreview()
 if(g.id===2&&done()&&g.pattern==='∀∃'&&!g.rev&&g.role===D&&win(g,g.h)){g.prior=g.woven[g.h[0]];g.woven[g.h[0]]=g.h[1]}
 update()
}
function cpu(){
 if(waiting||done()||mine())return
 let vals=options(g,g.h),v=strong?best(g,g.h):vals[(g.round+g.h.length*3+g.id)%vals.length]
 if(!strong&&g.h.length>0)v=vals[Math.floor(Math.random()*vals.length)]
 commit(v)
}
function openGame(i){
 editing=false;g.id=i;strategy=null;preset(g,false);$('gallery').querySelectorAll('button').forEach((el,j)=>el.setAttribute('aria-current',i===j))
 document.querySelector('details').open=false;reset(true);window.scrollTo(0,0)
}
$('def').onclick=()=>{g.role=D;strategy?beginPlan(false,g.divided):reset(true)}
$('att').onclick=()=>{g.role=A;strategy?beginPlan(false,g.divided):reset(true)}
$('strength').onclick=()=>{strong=!strong;reset(true)}
$('restart').onclick=()=>reset(true)
$('undo').onclick=()=>{
 if(sample){if(g.h.length>1)g.h.pop();update();return}
 if(!g.h.length)return
 if(g.id===2&&done()&&g.pattern==='∀∃'&&!g.rev&&g.role===D&&win(g,g.h)){if(g.prior==null)delete g.woven[g.h[0]];else g.woven[g.h[0]]=g.prior}
 do{g.h.pop()}while(g.h.length&&!mine()&&!manual());clearPreview();update()
}
$('primary').onclick=()=>{
 if(sample&&!done()){sampleMove();return}
 if(waiting){startRound();return}
 if(done()){reset();return}
 if(!mine()){cpu();return}
 if(choice!=null){commit(choice);return}
 let v=best(g,g.h);choice=v;aim=locationOf(v);dirty=true
 let noun=spec(g)[1][g.h.length]
 let label=hinttext(v)||({扉:'縁が光る扉',鍵:'浮いた鍵',点:'芽が出た点',色面:'縁が光る色',白い星:'光の強い白い星',金の星:'光の強い金の星',灯台:'灯台の位置',船:'旗のついた船',村:'旗の立った村',救援:'旗の立った砦',拠点:'黒い出発地',目的地:'黄色い目的地',中継地:'ひし形の点',目標:'赤い針の先',黒:'黒石の位置',白:'白石の位置','砦Ⅰ':'最初の砦の位置','砦Ⅱ':'二つ目の砦の位置','点 x':'赤い点の位置'}[noun]||'舟が着く島')
 let can=solve(g,g.h)===(g.role===D)
 $('instruction').textContent='候補は「'+label+'」です。'+(can?'別の手も選べます。':'相手が最善を尽くすと、ここからは勝てません。')
 $('primary').textContent='この手で進める'
}
$('guide').onclick=()=>{
 $('helpGame').textContent=strategy?$('mission').textContent:titles[g.id]+'　'+simpleRule(g)+' '+intro(g)
 $('help').showModal();$('help').scrollTop=0
}

$('mobile').onclick=()=>$('gallery').scrollIntoView({block:'center'})
function pauseLabel(){$('pause').textContent=paused?'▷':'Ⅱ';$('pause').setAttribute('aria-label',paused?'動きを再開':'動きを止める')}
$('pause').onclick=()=>{paused=!paused;dirty=true;pauseLabel()};pauseLabel()
function coords(e){let b=board.getBoundingClientRect();return [(e.clientX-b.left)*1200/b.width,(e.clientY-b.top)*800/b.height]}
function preview(p){
 let v=pick(p);drag.p=p;drag.v=v;dirty=true
 if(v!=null){
 aim=locationOf(v)
 if(g.id===0&&spec(g)[1][g.h.length]==='鍵')drag.key=v
 let txt=hinttext(v);if(txt)$('instruction').textContent=txt+'　指を離して決定'
 }else aim=null
}
board.onpointerdown=e=>{
 if(strategy)return planDown(e)
 if(waiting||!mine()||drag||e.button!==0)return
 board.setPointerCapture(e.pointerId);clearPreview();drag={pid:e.pointerId};preview(coords(e))
}
board.onpointermove=e=>{if(strategy){if(strategy.drag){strategy.drag.p=coords(e);dirty=true}return}if(drag&&drag.pid===e.pointerId)preview(coords(e))}
board.onpointercancel=()=>{if(strategy)strategy.drag=null;clearPreview();update()}
board.onpointerup=e=>{
 if(strategy)return planUp(e)
 if(!drag||e.pointerId!==drag.pid||!mine())return
 let p=coords(e),v=pick(p)
 if(v!=null&&p[0]>=0&&p[0]<=1200&&p[1]>=0&&p[1]<=800)commit(v)
 else{clearPreview();update();$('instruction').textContent=(notation?direction:basicDirection)(g,spec(g)[1][g.h.length])+' もう一度試してください。'}
}
board.onkeydown=e=>{
 if(strategy)return planKey(e)
 if(waiting||!mine())return
 if(e.key==='Enter'||e.key===' '){e.preventDefault();if(choice!=null)commit(choice);return}
 if(!e.key.startsWith('Arrow'))return;e.preventDefault()
 let vals=options(g,g.h);keyIndex=(keyIndex<0?0:(keyIndex+(['ArrowRight','ArrowDown'].includes(e.key)?1:-1)+vals.length)%vals.length)
 choice=vals[keyIndex];aim=locationOf(choice);dirty=true;$('primary').textContent='この手で進める'
 $('instruction').textContent='候補 '+(keyIndex+1)+' / '+vals.length+'　'+hinttext(choice)+'　Enter で決定'
}
function frame(now){
 if(dirty||(!paused&&now-stamp>=40)){
 if(!paused)clock+=Math.min(now-stamp,90)*.001
 let candidate=drag?drag.v:choice
 if(strategy){advancePlan();planPaint()}else paint(board,candidate==null?g:{...g,h:g.h.concat([candidate]),ghost:true},clock,drag)
 stamp=now;dirty=false
 }
 requestAnimationFrame(frame)
}
let examples=[[1,1],[3],[0,0],[[478,384]],[[390,389],[805,389],6,1],[6,4,7],[1,.032],[1,1,2,1],[70,30,510],[0,4,6,13,10]]
titles.forEach((name,i)=>{
 let item=btn($('gallery'),'',()=>openGame(i)),cv=document.createElement('canvas');cv.width=330;cv.height=220
 paint(cv,{...g,id:i,h:examples[i],woven:{0:0,1:2,3:2,4:3}},0,null,null,true)
 item.append(cv,document.createTextNode(name))
})
