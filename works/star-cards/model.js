// The coordinates are Mimi's card and Kon's card. S = star, M = crescent.
const worlds=['SS','MS','SM']
function possible(universe,w,i){return universe.filter(v=>v[1-i]===w[1-i])}
function knows(universe,w,i){return possible(universe,w,i).length===1}
function story(w){
 const out=[]
 let u=worlds
 function say(i,text,event,quiz){
  const before=u
  if(event)u=u.filter(v=>event(v,before))
  if(!u.includes(w))throw Error('Invalid announcement')
  out.push({i,text,u,before,quiz})
 }
 const ask=(i,desc)=>({i,desc,answer:knows(u,w,i)?w[i]:'?'})
 say(0,'星か月の札を、１枚ずつ引いたよ。<br>見えるのは、相手の札だけ。')
 say(1,'少なくとも１枚は星なんだって。<br>ミミ、自分の札はわかる？')
 if(knows(u,w,0)){
  say(0,'うん、すぐにわかったよ。<br>わたしの札は、星！',(v,U)=>knows(U,v,0)&&v[0]==='S')
  say(-1,'コンの立場で考えてみよう。',null,ask(1,'コンから見て、自分の札は？'))
  say(1,'ぼくの札が星なら、ミミは迷うはず。<br>すぐわかったなら、ぼくのは月だ！',(v,U)=>knows(U,v,1)&&v[1]==='M')
 }else{
  say(0,'うーん……。<br>わたしの札は、まだわからないな。',(v,U)=>!knows(U,v,0))
  say(-1,'ミミの返事を聞いたコン。',null,ask(1,'コンから見て、自分の札は？'))
  say(1,'ぼくはわかるよ。<br>ぼくの札は、星だ！',(v,U)=>knows(U,v,1)&&v[1]==='S')
  say(-1,'コンの答えを聞いたミミ。',null,ask(0,'ミミから見て、自分の札は？'))
  say(0,'わたしはまだ迷ってる。<br>ねえ、最初からわかってたの？',(v,U)=>!knows(U,v,0))
  const early=knows(worlds,w,1)
  say(1,early?'うん。ミミが話す前から、<br>ぼくのは星だってわかってたよ。':'ううん。ミミが「わからない」って<br>言ったときに、わかったんだ。',v=>knows(worlds,v,1)===early)
  say(-1,'コンの返事が手がかり。',null,ask(0,'いま、ミミから見て自分の札は？'))
  say(0,early?'そっか！　最初からわかったのは、<br>わたしの札が月だからだね。':'わたしのが月なら、すぐわかるよね。<br>最初は迷ったなら、わたしも星だ！')
 }
 say(-2,'せーの、答え合わせ！<br>'+({SS:'ふたりとも、星だったね。',MS:'ミミは月、コンは星だったね。',SM:'ミミは星、コンは月だったね。'}[w]))
 return out
}
function reason(w,s,i,v){
 const a=possible(s.u,w,i)
 if(v[1-i]!==w[1-i])return (i?'ミミ':'コン')+'の札は'+(w[1-i]==='S'?'星':'月')+'に見えるから、この組み合わせはちがうね。'
 if(a.includes(v))return a.length===1?'残ったのは、この組み合わせだけ。自分の札は'+(w[i]==='S'?'星':'月')+'だね。':'見えている札にも、ここまでの話にも合っているよ。'
 if(w==='SM')return 'コンが星なら、ミミは自分の札を決められない。「すぐにわかった」と合わないね。'
 if(v==='SM')return 'コンが月なら、ミミはすぐに星だとわかる。「わからない」とは言えないね。'
 return v==='MS'?'ミミが月なら、コンは最初からわかったはず。あとで気づいた話と合わないね。':'ミミが星なら、コンは最初に迷うはず。「最初からわかった」と合わないね。'
}
function thought(w,s,i){
 const a=possible(s.u,w,i)
 if(a.length===2)return i?'ミミの星が見える。ぼくは星でも月でもいいんだ。':s.u.length===2?'わたしが星でも月でも、「わからない」のひと言でコンは自分が星だとわかるはず。':'コンの星が見える。わたしは星かもしれないし、月かもしれない。'
 if(s.i===-2)return 'ふたりとも同じ組み合わせにたどり着いたね。'
 if(i&&w[0]==='M')return 'ミミの札は月。月が２枚はありえないから、ぼくのは星だ。'
 if(!i&&w[1]==='M')return 'コンの札は月。月が２枚はありえないから、わたしのは星だ。'
 return reason(w,s,i,worlds.find(v=>v[1-i]===w[1-i]&&v!==w))
}
export {worlds, possible, knows, story, reason, thought}
