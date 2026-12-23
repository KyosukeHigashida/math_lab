// A move is keyed by the full history, not just the last island.
const historyID=h=>h.join('.')
function unfold(state,answers){
 let rows=[],leaves=[],tree=[]
 function walk(h,parent){
  let depth=h.length,id=historyID(h),node={id,h,parent,depth,children:[]}
  tree.push(node)
  if(depth===spec(state)[0].length){
   node.outcome=win(state,h)===(state.role===D)
   leaves.push(node)
  }else{
   let vals=options(state,h)
   if(spec(state)[0][depth]===state.role){
    rows.push(node);node.own=true;node.options=vals
    node.answer=answers[id]
    vals=vals.includes(node.answer)?[node.answer]:[]
   }
   for(let v of vals)node.children.push(walk(h.concat(v),node))
  }
  return node
 }
 walk([],null)
 let open=rows.filter(n=>n.answer==null)
 return {tree,rows,leaves,open,complete:open.length===0,won:!open.length&&leaves.every(n=>n.outcome)}
}
let strategy=null
const books=new Map()
function beginPlan(isolate=false,advanced=false){
 if(!strategy)strategy={previous:{...g}}
 editing=sample=false
 let first=strategy.previous
 let attack=g.role===A,star=g.id===2
 let lesson=star&&attack&&isolate,divided=!star&&advanced
 Object.assign(g,{divided,rev:false,pattern:star&&attack&&!lesson?'∃∀':'∀∃',alt:lesson,mode:!star&&attack?1:0,h:[],woven:{}})
 let key=[g.id,g.role,lesson,divided].join('/')
 if(!books.has(key))books.set(key,{data:{},past:[]})
 strategy={previous:first,book:books.get(key),lesson,drag:null}
 clearPreview();waiting=true;loadTree()
}
function exitPlan(){
 let before=strategy.previous;strategy=null;Object.assign(g,before);reset(true)
}
function loadTree(key){
 let s=strategy
 Object.assign(s,unfold(g,s.book.data))
 s.index=s.rows.find(n=>n.id===key)||s.open[0]||s.rows[0]
 s.check=null;s.play=null;s.drag=null;s.hint=null;s.pick=null;s.verdict=null;s.atlas=null
 update()
}
function previewing(){return strategy?.atlas&&strategy.display!==strategy.self}
function setAnswer(v){
 if(previewing())return
 let s=strategy,n=s.index
 if(!n.options.includes(v))return
 let old=s.book.data
 if(old[n.id]!==v){
  s.book.past.push({answers:old,key:n.id})
  s.book.data={...old,[n.id]:v}
 }
 let tree=unfold(g,s.book.data)
 let missing=tree.open.find(r=>r.id.startsWith(n.id+'.'))||tree.open[0]
 loadTree(missing?.id??n.id)
}
function setFocus(id){
 if(previewing())return
 let s=strategy,n=s.rows.find(r=>r.id===id)
 if(!n)return
 s.play=null;s.index=n;s.hint=null;s.pick=null;s.drag=null;s.check=null;s.verdict=null
 update()
}
function verifyPlan(){
 let s=strategy
 if(!s.complete){setFocus(s.open[0].id);return}
 s.hint=null;s.pick=null;s.check=0;s.play=clock;s.verdict=null;s.drag=null
 if(paused)finishPlan()
 else update()
}
function finishPlan(){
 let s=strategy;s.play=null;s.check=null;s.verdict=s.won?'win':'lose'
 if(s.won)unlockAtlas()
 if(!s.won){
  let failed=s.leaves.find(l=>!l.outcome)
  s.check=s.leaves.indexOf(failed)
  let n=failed.parent
  while(!n.own)n=n.parent
  s.index=n
 }
 update()
}
function advancePlan(){
 let s=strategy
 if(s.play==null)return
 let i=Math.floor((clock-s.play)/1.08)
 if(i>=s.leaves.length||paused){finishPlan();return}
 if(i!==s.check){s.check=i;update()}
}
function planUndo(){
 let s=strategy,last=s.book.past.pop()
 if(last){s.book.data=last.answers;loadTree(last.key)}
}
function planReset(){
 let s=strategy;s.book.past.push({answers:s.book.data,key:s.index.id});s.book.data={};loadTree()
}
function planPos(k,i){return (g.id===2?[white,gold]:islands)[k][i]}
function nearestPlan(p,k,choices){
 let near=choices.map(i=>[dist(p,planPos(k,i)),i]).sort((a,b)=>a[0]-b[0])[0]
 return near&&near[0]<(g.id===2?85:91)?near[1]:null
}
function planDown(e){
 let s=strategy,p=coords(e)
 if(previewing()||s.play!=null||e.button!==0)return
 if(g.id===2&&!s.lesson){
  let i=nearestPlan(p,0,range(white.length))
  if(i!=null)setFocus(String(i))
 }
 board.setPointerCapture(e.pointerId);s.drag={p,id:e.pointerId};dirty=true
}
function planUp(e){
 let s=strategy,n=s.index
 if(s.drag?.id!==e.pointerId)return
 s.drag=null;dirty=true
 let v=nearestPlan(coords(e),n.depth,n.options)
 if(v!=null)setAnswer(v)
}
function planKey(e){
 if(previewing())return
 let s=strategy
 if(s.play!=null)return
 if(['Enter',' '].includes(e.key)){e.preventDefault();if((s.pick??s.hint)!=null)setAnswer(s.pick??s.hint);return}
 if(!e.key.startsWith('Arrow'))return
 e.preventDefault()
 let a=s.index.options,k=a.indexOf(s.pick)
 s.hint=null;s.pick=a[k<0?0:(k+(['ArrowLeft','ArrowUp'].includes(e.key)?-1:1)+a.length)%a.length];dirty=true
}
function planAdvice(){
 let s=strategy,n=s.index
 let v=n.options.find(v=>solve(g,n.h.concat(v))===(g.role===D))
 if(v==null){
  while(n.parent){
   n=n.parent
   if(n.own&&solve(g,n.h)===(g.role===D))break
  }
  if(n.own)setFocus(n.id)
  $('prompt').textContent='今の道では勝てないので、前の手に戻りました。別の行き先を選びましょう。'
 }else{
  s.pick=null;s.hint=v;dirty=true
  $('prompt').textContent=g.id===2?'ひときわ明るい星を選んでみましょう。':'舟のある島を選んでみましょう。'
 }
}
// Build a branching diagram. Terminal move glyphs are grouped with their histories.
function drawTree(s){
 const star=g.id===2,def=g.role===D,accent=def?'#24549d':'#ad411d'
 const width=360,cols=star?[18,157,301]:[13,80,152,224,297]
 const labels=star?['白','金']:['出発','二列目','三列目','到着']
 for(let n of [...s.tree].reverse())n.weight=n.children.length?n.children.reduce((x,b)=>x+b.weight,0):1
 let spacing=star?36:32
 // Reserve space for each unanswered continuation even before its branch opens.
 let top=51,height=top+spacing*s.tree[0].weight
 let paths='',glyphs='',heads='',path=s.check!=null?s.leaves[s.check].h:s.index.answer==null?s.index.h:s.index.h.concat(s.index.answer)
 function draw(n,offset){
  let x=cols[n.depth],y=offset+spacing*n.weight/2,hi=n.h.every((v,i)=>path[i]===v),focus=n===s.index
  if(n.parent){
   let p=n.parent,px=cols[p.depth],py=p.y,m=(px+x)/2
   let yours=p.own,first=spec(g)[0][0]===spec(g)[0][n.depth-1]
   let color=hi?accent:yours?'#6e6453':'#868c89'
   paths+='<path d="M'+px+' '+py+' C'+m+' '+py+' '+m+' '+y+' '+x+' '+y+'" fill="none" stroke="'+color+'" stroke-width="'+(hi?2.6:1.6)+'" '+(first?'':'stroke-dasharray="4 4"')+'/>'
  }
  n.y=y
  let mark=n.depth?n.h.at(-1)+1:'',val=n.depth?mark:''
  let ck=s.check!=null&&s.leaves.indexOf(n)===s.check||s.verdict
  if(n.outcome!=null&&ck)glyphs+='<text x="333" y="'+(y+6)+'" font-size="18" fill="'+(n.outcome?'#126445':'#b3331c')+'">'+(n.outcome?'✓':'×')+'</text>'
  let pick=n.own?n:n.parent?.own?n.parent:n.parent?.parent
  let start=pick?.own?'<g role="button" tabindex="0" aria-label="'+(pick.h.length?'手順 '+pick.h.map(v=>v+1).join('、'):'最初の手')+' を編集" data-token="k'+pick.id+'" style="cursor:pointer">':'<g>'
  glyphs+=start+'<circle cx="'+x+'" cy="'+y+'" r="'+(n.depth?11:6)+'" fill="'+(focus?accent:n.depth?'#fffcf4':'#37372e')+'" stroke="'+(hi?accent:'#918d80')+'" stroke-width="1.3"/><text text-anchor="middle" x="'+x+'" y="'+(y+5)+'" fill="'+(focus?'white':'#222')+'" font-size="14">'+val+'</text>'
  if(n.own&&n.answer==null)glyphs+='<circle cx="'+cols[n.depth+1]+'" cy="'+y+'" r="16" fill="transparent"/><text text-anchor="middle" x="'+cols[n.depth+1]+'" y="'+(y+5)+'" fill="'+accent+'" font-size="16">？</text><path d="M'+(x+13)+' '+y+' H'+(cols[n.depth+1]-14)+'" stroke="'+accent+'" opacity=".65" '+(spec(g)[0][n.depth]===spec(g)[0][0]?'':'stroke-dasharray="4 4"')+'/>'
  glyphs+='<circle cx="'+x+'" cy="'+y+'" r="16" fill="transparent"/></g>'
  for(let b of n.children){draw(b,offset);offset+=b.weight*spacing}
 }
 draw(s.tree[0],top)
 labels.forEach((name,i)=>{
  let self=spec(g)[0][i]===g.role
  heads+='<text x="'+cols[i+1]+'" y="17" text-anchor="middle" font-size="14" fill="'+(self?accent:'#514d43')+'">'+name+'<tspan x="'+cols[i+1]+'" dy="19">'+(self?'自分':'相手')+'</tspan></text>'
 })
 $('twig').innerHTML='<svg viewBox="0 0 '+width+' '+height+'" width="100%" aria-label="戦略の木">'+heads+paths+glyphs+'</svg>'
 $('twig').querySelectorAll('[data-token]').forEach(el=>{
  el.onclick=()=>setFocus(el.dataset.token.slice(1));el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();el.onclick()}}
 })
}
function planPanel(){
 const s=strategy,n=s.index,star=g.id===2,def=g.role===D,replaying=s.play!=null
 let [q,names]=spec(g),path=s.check!=null?s.leaves[s.check].h:n.answer==null?n.h:n.h.concat(n.answer)
 $('att').setAttribute('aria-pressed',!def);$('def').setAttribute('aria-pressed',def)
 let first=q[0]===g.role
 $('legend').textContent=previewing()?'別の作戦を表示しています。':'番号は各列の上から順です。'+(first?'実線があなた、破線が相手です。':'破線があなた、実線が相手です。')
 $('treeNote').textContent=previewing()?'相手の手ごとに枝が分かれます。':'相手が選べる手は全部残し、自分の手は一つずつ決めます。図の数字を押すと、その場面に戻れます。'
 $('planName').textContent=star?(s.lesson?'糸のない星を探す':def?'糸の先を選ぶ':'糸のない組を作る'):(def?'森へ導く':'森を避ける')
 $('planOrder').innerHTML=!notation?'':q.split('').map((v,i)=>'<span class="'+(v===q[0]?'early':'late')+'" style="color:var(--'+(v===D?'blue':'red')+')">'+v+' '+names[i]+'</span>').join('')
 $('mission').textContent=star?(s.lesson?'白い星を一つ選びます。相手がどの金の星を選んでも、二つの星を結ぶ糸がなければ勝ちです。':def?'相手がどの白い星を選んでも勝てるように、白い星ごとに糸でつながった金の星を決めましょう。':'相手がどの白い星を選んでも勝てるように、白い星ごとに糸でつながっていない金の星を決めましょう。'):(def?'相手がどこから出発しても、三列目のどの島に渡っても、最後に森に着けるように道を決めましょう。':'出発地を一つ決めます。相手が二列目のどの島に渡っても、森への橋がない島に進めるようにしましょう。')
 let count=s.rows.length-s.open.length
 $('progress').textContent=s.verdict==='win'?'どの手にも勝てる作戦です':s.verdict==='lose'?'負ける道が見つかりました':replaying?'検証中　'+(s.check+1)+' / '+s.leaves.length:'決めた手　'+count+'　　図の空欄　'+s.open.length
 let name=names[n.depth],picked=n.h.map(i=>i+1).join(' → ')
 let prompt=(picked?'ここまでの手順　'+picked+'。':'')+(star?name:name==='出発'?'出発する島':name==='到着'?'最後の島':name+'の島')+'を選びます。'
 if(star)prompt=s.lesson?'左の白い星を一つ押します。':'相手が白い星の'+(n.h[0]+1)+'番を選んだら、どの金の星を選びますか？'
 else if(!n.depth)prompt='一番左の列から、出発する島を一つ押します。'
 else prompt='相手が'+(n.depth===1?'出発地に':n.depth+'列目の')+(n.h.at(-1)+1)+'番の島を選びました。次は'+(n.depth===3?'最後の列':(n.depth+1)+'列目')+'のどの島に渡りますか？'
 if(s.complete)prompt='作戦ができました。「すべて試す」を押すと、相手の手を一通り試せます。'
 if(replaying)prompt='手順 '+path.map(v=>v+1).join(' → ')+' を再生しています。'
 if(s.verdict==='lose'){
  let why=star?(def?'糸がありません。':'糸がつながっています。'):(def?'森に届きません。':'森に着いてしまいます。')
  prompt='手順 '+path.map(v=>v+1).join(' → ')+' で負けます。'+why+' 図の数字を押して選び直せます。'
 }
 if(s.verdict==='win')prompt='相手の手を'+s.leaves.length+'通りすべて試し、どの場合も勝ちました。'+(star&&!s.lesson?(notation?'白い星一つずつに金の星を一つずつ対応させることを、写像といいます。':'5本の線を合わせたものが、あなたの作戦です。'):'道を全部まとめたこの図が、あなたの作戦です。')
 if(s.verdict==='win')prompt+=' 下の図で他の戦略と比べられます。'
 $('prompt').textContent=prompt
 $('planChoices').replaceChildren()
 if(!replaying){
  for(let v of n.options)btn($('planChoices'),name+' '+(v+1),()=>setAnswer(v),n.answer===v)
 }
 $('branch').hidden=star&&def
 $('branch').textContent=!star?(g.divided?'元の配置に戻す':'橋の配置を変える'):s.lesson?'白い星ごとに選ぶ':'糸のない星を探す'
 $('testPlan').textContent=replaying?'検証を止める':s.verdict==='win'?'もう一度再生':s.complete?'すべて試す':'次の空欄へ'
 $('testPlan').disabled=!s.complete&&s.open.length===1&&s.open[0]===n
 $('planUndo').disabled=!s.book.past.length
 $('planHint').disabled=replaying
 board.style.cursor=replaying?'default':'pointer'
 board.setAttribute('aria-label',titles[g.id]+'の戦略。'+prompt)
 drawTree(s)
 $('planChoices').hidden=false;$('planActions').hidden=false;$('returnPlan').hidden=true
 atlasUI()
}
function planPaint(){
 let s=strategy,n=s.index,starfield=g.id===2,history=s.check!=null?s.leaves[s.check].h:n.answer==null?n.h:n.h.concat(n.answer)
 const lit=s.check!=null,ink1=g.role===D?'#ffe69c':'#ff9877'
 paint(board,{...g,h:[],woven:{}},clock)
 c.save()
 if(starfield&&!s.lesson){
  for(let a of s.rows){
   if(a.answer==null)continue
   let p=white[a.h[0]],z=gold[a.answer],focus=history[0]===a.h[0]
   c.globalAlpha=lit&&!focus?.27:.94
   let grad=c.createLinearGradient(...p,...z);grad.addColorStop(0,'#effbff');grad.addColorStop(.64,ink1);grad.addColorStop(1,ink1)
   c.setLineDash([14,11])
   let m=(p[1]+z[1])/2+(a.h[0]-2)*28
   c.beginPath();c.moveTo(...p);c.quadraticCurveTo(585,m,...z);style(null,grad,focus?5:3)
   c.setLineDash([])
   let t=lit&&focus?Math.min(1,((clock-s.play)%1.08)/.86):(clock*.31+a.h[0]*.18)%1
   let x=(1-t)**2*p[0]+2*t*(1-t)*585+t*t*z[0],y=(1-t)**2*p[1]+2*t*(1-t)*m+t*t*z[1]
   flare(x,y,.33,ink1)
  }
  if(s.drag)trace(g,1,()=>line([white[n.h[0]],s.drag.p],ink1,2))
  c.globalAlpha=1
 }else if(starfield&&history.length){
  let p=white[history[0]]
  for(let j of range(4)){c.setLineDash([6,11]);line([p,gold[j]],j===history[1]?'#ff977a':'#ff977a77',j===history[1]?4:2)}
  c.setLineDash([])
 }else if(!starfield){
  for(let a of s.tree){
   if(a.depth<2)continue
   let k=a.depth-1,p=planPos(k-1,a.h[k-1]),z=planPos(k,a.h[k]),on=a.h.every((v,j)=>history[j]===v)
   c.setLineDash(k%2?[13,12]:[])
   line([p,z],on?'#ec6722':a.parent.own?'#2a595cbb':'#fff8e6cc',on?9:5)
   c.setLineDash([])
  }
  if(s.play!=null){
   let f=Math.min(2.999,(clock-s.play-s.check*1.08)*3.25),k=Math.floor(f),p=planPos(k,history[k]),z=planPos(k+1,history[k+1])
   skiff(p[0]+(z[0]-p[0])*(f-k),p[1]+(z[1]-p[1])*(f-k),.86)
  }
 }
 let cols=starfield?[white,gold]:islands
 cols.forEach((col,k)=>col.forEach((p,i)=>{
  let current=history[k]===i,choice=!previewing()&&s.play==null&&n.depth===k&&n.options.includes(i),x=p[0]+(starfield?(k?56:-56):0),y=p[1]+(starfield?0:11)
  if(choice||current)trace(g,k,()=>marker(p,(starfield?31:46)+(choice?2*Math.sin(clock*3):0),current?(starfield?'#ffd078':'#cf4d19'):(starfield?'#9cdee7':'#226467')))
  if(choice&&(i===s.hint||i===s.pick))starfield?flare(...p,1.09):skiff(p[0]-43,p[1]+46)
  if(!starfield)circ(x,y-10,18,'#fff5daef')
  txt(String(i+1),x,y+(starfield?10:0),31,starfield?cream:'#2c3933')
 }))
 c.restore()
}
function refreshBar(){
 $('atlas').hidden=true
 let can=g.id===2||g.id===7
 $('strategize').hidden=!can
 $('strategize').textContent=strategy?'対局に戻る':'戦略を描く'
 $('preset').hidden=!!strategy
 $('plan').hidden=!strategy
 $('strength').hidden=!!strategy
 document.body.classList.toggle('planning',!!strategy)
 let second=sceneIndex(g)===1
 $('attackBoard').setAttribute('aria-pressed',second)
 $('baseBoard').setAttribute('aria-pressed',!second)
 $('attackBoard').textContent=scenes[g.id][1]
 let fixed=g.id===6&&g.mode===1
 $('scenePair').hidden=$('challenge').hidden=fixed
 $('fixedDen').hidden=!fixed
 $('baseBoard').textContent=scenes[g.id][0]
 if(g.id===6&&!notation){
  $('baseBoard').textContent='粒の間隔が変わる'
  $('attackBoard').textContent='粒の間隔は一定'
 }
 $('fixedDen').textContent=notation?'分数を先に選ぶときは、分母は100です。':'粒を先に選ぶときは、粒の間隔は一定です。'
 $('challenge').textContent=g.id===6&&!notation?'レンズの中':sceneLabels[g.id]
}
function changePreset(second){
 if(separateMode(g))g.mode=Number(second);else g.alt=second
 reset(true)
}
$('baseBoard').onclick=()=>changePreset(false)
$('attackBoard').onclick=()=>changePreset(true)
$('strategize').onclick=()=>strategy?exitPlan():beginPlan(g.alt&&g.id===2&&g.role===A)
$('branch').onclick=()=>beginPlan(!strategy.lesson,!g.divided)
$('planHint').onclick=planAdvice
$('testPlan').onclick=()=>strategy.play!=null?setFocus(strategy.index.id):verifyPlan()
$('planUndo').onclick=planUndo
$('planClear').onclick=planReset



// Enumerate the reduced strategies only. Unreachable choices do not create duplicates.
const atlasCache=new Map()
function enumeratePlans(state){
 let key=[state.id,state.role,state.mode,state.alt,state.divided,state.pattern].join('/')
 if(atlasCache.has(key))return atlasCache.get(key)
 const list=[]
 function visit(data){
  const tree=unfold(state,data),first=tree.open[0]
  if(first){
   first.options.forEach(v=>visit({...data,[first.id]:v}))
  }else list.push({data,won:tree.won})
 }
 visit({});atlasCache.set(key,list)
 return list
}
function unlockAtlas(){
 let s=strategy
 s.atlas=enumeratePlans(g)
 s.self=s.atlas.findIndex(plan=>Object.entries(plan.data).every(([k,v])=>s.book.data[k]===v))
 s.display=s.self
}
function compareAt(index){
 let s=strategy
 if(!s?.atlas||!s.atlas[index])return
 const data=s.atlas[index].data
 Object.assign(s,unfold(g,data))
 s.display=index;s.play=null;s.drag=null;s.pick=null;s.hint=null
 s.verdict=s.won?'win':'lose'
 s.check=s.won?null:s.leaves.findIndex(l=>!l.outcome)
 s.index=s.rows[0];update()
}
function atlasUI(){
 const s=strategy,show=!!s?.atlas
 $('atlas').hidden=!show
 if(!show)return
 const list=s.atlas,n=list.length,good=list.filter(p=>p.won).length
 const cols=n<=16?n:n===192?24:n===480?32:64
 const rows=Math.ceil(n/cols),scale=24
 s.cols=cols
 let el=$('universe');el.width=cols*scale;el.height=rows*scale
 el.style.maxWidth=(cols*19)+'px'
 let ctx=el.getContext('2d')
 list.forEach((p,i)=>{
  let x=(i%cols+.5)*scale,y=(Math.floor(i/cols)+.5)*scale
  ctx.beginPath();ctx.arc(x,y,p.won?7:3.6,0,TAU)
  ctx.fillStyle=p.won?'#136451':'#aca89c';ctx.fill()
  if(i===s.self){ctx.strokeStyle='#c64215';ctx.lineWidth=3;ctx.strokeRect(x-10,y-10,20,20)}
  if(i===s.display){ctx.beginPath();ctx.arc(x,y,9,0,TAU);ctx.strokeStyle='#111';ctx.lineWidth=2;ctx.stroke()}
 })
 $('atlasTitle').textContent='作戦の一覧　'+n.toLocaleString('ja-JP')+' 通り'
 $('atlasInfo').textContent='一つの点が、一つの作戦です。大きな緑の点はどの手にも勝てる作戦（'+good+'通り）、小さな点は負ける場合がある作戦です。赤い四角はあなたの作戦、黒い輪は表示中の作戦です。'
 $('atlasStatus').textContent=(s.display===s.self?'あなたの戦略':'戦略 '+(s.display+1))+'　'+(s.won?'全ての手順で勝ち':'負ける手順あり')
 $('backSelf').disabled=s.display===s.self;$('nextGood').hidden=good<2
 const peek=s.display!==s.self
 $('returnPlan').hidden=!peek
 $('planChoices').hidden=peek
 $('planActions').hidden=peek
 if(peek){
  $('progress').textContent=s.won?'別の必勝戦略':'負ける分岐のある戦略'
  $('prompt').textContent=s.won?'相手のどの手にも対応しています。':('手順 '+s.leaves[s.check].h.map(v=>v+1).join(' → ')+' で負けます。')
 }
}
$('universe').onclick=e=>{
 let s=strategy,b=e.currentTarget.getBoundingClientRect()
 let index=Math.floor((e.clientX-b.left)/b.width*s.cols)+Math.floor((e.clientY-b.top)/b.height*Math.ceil(s.atlas.length/s.cols))*s.cols
 compareAt(index)
}
$('universe').onkeydown=e=>{
 let s=strategy,delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-s.cols,ArrowDown:s.cols}[e.key]
 if(delta){e.preventDefault();compareAt(s.display+delta)}
}
$('returnPlan').onclick=$('backSelf').onclick=()=>compareAt(strategy.self)
$('nextGood').onclick=()=>{
 let s=strategy
 for(let j=1;j<=s.atlas.length;j++){
  let i=(s.display+j)%s.atlas.length
  if(s.atlas[i].won){compareAt(i);break}
 }
}
$('nextBad').onclick=()=>{
 let s=strategy
 for(let j=1;j<=s.atlas.length;j++){
  let i=(s.display+j)%s.atlas.length
  if(!s.atlas[i].won){compareAt(i);break}
 }
}

openGame(0);requestAnimationFrame(frame)
