const D='∃', A='∀', range=n=>Array.from({length:n},(_,i)=>i), dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]), clamp=(x,a,b)=>Math.max(a,Math.min(b,x)), TAU=Math.PI*2
const titles=['鍵と扉','重なる庭','応答の星座','最後の灯台','二つの砦','待ち伏せ','逃げ水','橋の向こう','曲線との約束','果てしない追跡']
const topics=['対応と順序','集合の重なり','関係と写像','最小包含円','二つの円で覆う','二歩の経路','近似と一致','後ろ向き帰納法','連続性','必勝戦略']
const descriptions=[
'扉を見てから鍵を選べるときと、先に鍵を一本だけ決めるとき。形の組み合わせが同じでも、どちらが勝てるかは変わります。',
'「どの点にも、それを含む色面がある」と「すべての点を含む色面がある」。点ごとに違う色を選べるのはどちらでしょう。',
'白い星と金の星を結ぶ細い糸をたどってみましょう。白い星それぞれに応じて金の星を一つずつ決めると、選んだ線の集まりが一つの写像を表します。',
'光の中心を動かして、一番遠くの船を探してください。その距離をできるだけ短くする場所が、すべてを覆う最小の円の中心です。',
'先に二つの砦を建てます。村を見た後で救援に使う砦を決められるとき、二つの円の重なり方が効いてきます。',
'道をちょうど二歩たどります。出発地に戻るのも一つの経路。目的地と拠点の両方につながる中継地があるかが鍵です。',
'許される誤差を先に知り、分母を自由に選べれば、いくらでも近い分数を探せます。分数を先に固定したら、わずかな隙間にも境界を引けます。',
'木のある島が安全です。右端からさかのぼり、自分の手番では一本、相手の手番ではすべての橋が安全につながるかを考えます。',
'黄色い帯に曲線を収めるように、桃色の帯を絞ります。黒い点のすぐ右で曲線が跳ぶと、どれだけ絞ってもはみ出すことがあります。',
'黒石三つで中心を囲みます。直径を辺にすると中心は辺の上に来るので失敗。石を置く順序で、白が割り込める時機が変わります。']
const dots=[[260,213],[699,240],[603,410],[338,481],[790,493],[436,676],[1040,702]]
const shapes=['M27 330 C54 104 370 -20 627 46 C879 111 903 352 729 481 C541 632 181 647 63 486 Q10 412 27 330Z','M465 457 C377 263 759 -34 889 30 C974 75 972 213 1098 369 C1177 480 1246 608 1075 620 Q577 656 465 457Z','M87 653 C109 375 452 255 784 336 C1066 403 1022 751 691 775 C373 789 91 776 87 653Z']
const white=range(5).map(i=>[240-60*Math.sin(Math.PI*i/4),108+144*i]),gold=range(4).map(i=>[952+32*Math.sin(Math.PI*i/3),190+145*i])
const rel=[[[0],[1],[2],[3]],[[0],[0,1],[0,1,2],[0,2],[1,2],[2],[]],[[0,1,2],[0,2],[0,1,3],[1,2,3],[2,3]]]
const ships=[[319,248],[834,355],[285,542],[610,500],[970,574]],villages=[[177,135],[419,230],[698,213],[1000,278],[170,435],[306,603],[642,567],[908,539]]
const nodes=[[125,220],[343,220],[474,90],[752,90],[910,219],[129,406],[338,522],[625,369],[753,521],[910,521],[1074,406],[452,634],[627,634],[627,734]]
const edges=[[0,1],[1,2],[2,3],[3,4],[4,7],[6,7],[0,6],[0,5],[5,6],[6,11],[11,12],[11,13],[7,12],[7,8],[8,9],[4,9],[9,10],[9,12],[7,1],[7,3],[7,9],[7,11],[1,6]]
const roads=g=>g.alt?edges.filter(([a,b])=>!(a===7&&b===11)):edges
const adj=(g,a,b)=>roads(g).some(([x,y])=>x===a&&y===b||x===b&&y===a)
const islands=[[[141,207],[157,416],[146,625]],[[451,152],[452,333],[455,492],[451,679]],[[752,144],[751,313],[753,505],[755,681]],[[1045,206],[1048,407],[1049,629]]]
const links=[[[0,1],[0,1,2],[2,3]],[[0,1],[1,2],[0,3],[1,2]],[[0,1],[1],[1,2],[0,2]]]
const divided=[links[0],[[0,1],[0,2],[2,3],[1,2]],[[0,1],[1,2],[0,1],[1]]]
const pathsFor=g=>g.divided?divided:links
const slots=range(16).map(i=>[600+322*Math.sin(TAU*i/16),399-322*Math.cos(TAU*i/16)])
const six=range(6).map(i=>[600+322*Math.sin(TAU*i/6),399-322*Math.cos(TAU*i/6)])
const stonePlaces=g=>g.alt?six:slots
const dryDots=[[260,213],[455,170],[307,393],[338,481],[411,611],[436,676],[1040,702]]
const points=g=>g.alt?dryDots:dots
const strands=g=>g.alt?[[0,1,2],[0,2],[],[1,2,3],[2,3]]:rel[2]
const relations=g=>g.id===2?strands(g):g.id===1&&g.alt?[[0],[0],[0,2],[0,2],[2],[2],[]]:rel[g.id]
const rescue=g=>g.alt?193:282
const scenes=[
 ['鍵が4本','鍵が3本'],['点が散らばる','点が左に集まる'],['全ての星に糸','糸のない星あり'],
 ['遠くまで届く','近くだけ照らす'],['遠くまで届く','近くだけ届く'],['道が23本','道が22本'],
 ['分母が変わる','分母は100'],['中央に森','両端に森'],['なめらかな曲線','段差のある曲線'],['16か所','6か所']
]
const sceneLabels=['扉は4枚','黒い点の配置','星を結ぶ糸','灯台の光','救援の範囲','道のつながり','分数の分母','森の位置','曲線','石を置ける場所']
function separateMode(g){return [3,7,8].includes(g.id)}
function sceneIndex(g){return separateMode(g)?g.mode:Number(g.alt)}
function preset(g,attack){
 Object.assign(g,{divided:false,mode:+(attack&&[3,7,8].includes(g.id)),alt:attack&&![3,7,8].includes(g.id),rev:g.id===1,pattern:'∀∃'})
}
const game={alt:false,id:0,role:D,mode:0,pattern:'∀∃',rev:false,h:[],round:0}
const modes=[null,null,null,null,['村を見て選ぶ','砦を先に選ぶ'],['出発地が先','目的地が先'],['幅を先に決める','粒を先に選ぶ'],null,null,['一手ずつ交互','黒・黒・白・白・黒']]
function claimParts(g){
 let {id:i,mode:m,pattern:q,rev:r}=g
 if(i===0)return {
 '∀∃':r?['どの鍵にも、','その鍵で開く扉がある。']:['どの扉にも、','それを開ける鍵がある。'],
 '∃∀':r?['一本の鍵で、','すべての扉が開く。']:['ある扉は、','どの鍵でも開く。'],
 '∀∀':r?['どの鍵でも、','すべての扉が開く。']:['どの扉も、','どの鍵でも開く。'],
 '∃∃':r?['ある鍵で、','少なくとも一枚の扉が開く。']:['ある扉は、','少なくとも一本の鍵で開く。']}[q]
 if(i===1)return {
 '∀∃':r?['どの色面にも、','黒い点が少なくとも一つ入っている。']:['どの黒い点も、','少なくとも一つの色面に入っている。'],
 '∃∀':r?['一つの色面に、','すべての黒い点が入っている。']:['ある黒い点が、','すべての色面に入っている。'],
 '∀∀':r?['どの色面にも、','すべての黒い点が入っている。']:['どの黒い点も、','すべての色面に入っている。'],
 '∃∃':r?['少なくとも一つの色面に、','黒い点が一つ以上入っている。']:['少なくとも一つの黒い点が、','どれかの色面に入っている。']}[q]
 if(i===2){
  let [a,b]=r?['金の星','白い星']:['白い星','金の星']
  return [(q[0]===D?'ある':'どの')+a+(q[0]===D?'は、':'も、'),(q[1]===D?'少なくとも一つの':'すべての')+b+'と糸で直接つながっている。']
 }
 return [
 ['灯台を一か所に置いて、','すべての船を同時に照らせる。'],
 m?['一つ目の砦を置き、','二つ目も置いてから、','救援に使う砦を一つ選べば、','そこからすべての村に救援を送れる。']:['一つ目の砦と','二つ目の砦をうまく置けば、','どの村にも、','少なくとも一方から救援を送れる。'],
 m?['どの目的地にも、','出発する拠点と','中継地を選べば、ちょうど二歩で着ける。']:['一つの拠点から、','どの目的地へも、','中継地を選べばちょうど二歩で着ける。'],
 m?['どの目標値にも、','分母100の分数を一つ選んでおけば、','どんな正の ε に対しても目標値との差を ε 未満にできる。']:['どの目標値にも、','どんな正の ε に対しても、',g.alt?'目標値との差が ε 未満になる分母100の分数がある。':'目標値との差が ε 未満になる分数がある。'],
 ['左端のどの島から出ても、','二列目の島をうまく選べば、','そこからどの橋で三列目へ渡っても、','次の一歩で森に着ける。'],
 ['黄色の帯がどれだけ細くても、','桃色の帯を十分に細くすれば、','その中にある曲線上の点はすべて黄色の帯に入る。'],
 m?['黒石を一つ置き、','もう一つ置いておけば、','白が一手目をどこに置いても、','二手目をどこに置いても、','三つ目の黒石で中心を囲める。']:['黒石を一つ置き、','白がどこに置いても、','次の黒石をうまく置けば、','白の次の一手にかかわらず、','最後の黒石で中心を囲める。']
 ][i-3]
}
function spec(g){
 let {id:i,mode:m,pattern:q,rev:r}=g
 let [seq,names,rule]=[
 [q,['扉','鍵'],'鍵の持ち手と扉の穴が同じ形をしている'],
 [q,['点','色面'],'選んだ点が選んだ色面に入っている'],
 [q,['白い星','金の星'],'白い星と金の星を一本の糸が結ぶ'],
 ['∃∀',['灯台','船'],'船底の中央が光の円の内側か円周上にある'],
 [m?'∃∃∃∀':'∃∃∀∃',['砦Ⅰ','砦Ⅱ',...m?['救援','村']:['村','救援']],'村の中心まで救援が届く'],
 [m?'∀∃∃':'∃∀∃',m?['目的地','拠点','中継地']:['拠点','目的地','中継地'],'拠点と中継地、中継地と目的地の間にそれぞれ道がある'],
 [m?'∀∃∀':'∀∀∃',m?['目標','分数','幅']:['目標','幅','分数'],'目標値と分数の差の絶対値が ε より小さい'],
 ['∀∃∀∃',['出発','二列目','三列目','到着'],'最後の島に木がある'],
 ['∀∃∀',['縦幅 ε','横幅 δ','点 x'],'桃色の帯で選んだ点が黄色の帯の内側にある'],
 [m?'∃∃∀∀∃':'∃∀∃∀∃',(m?'黒黒白白黒':'黒白黒白黒').split(''),'三つの黒石が作る三角形の内側に中心がある']
 ][i]
 if(i<3&&r)names.reverse()
 return [seq,names,claimParts(g).join(''),rule]
}
const radius=g=>g.mode?315:375
function fort(g,h){return [h[2+g.mode],h[3-g.mode]]}
function path3(g,h){return [h[g.mode],h[2],h[1-g.mode]]}
const onTree=(g,x)=>g.divided?(g.mode?x===0:x!==1):(g.mode?x!==1:x===1)
const target=k=>[Math.sqrt(2)/5,Math.sqrt(3)/4,Math.SQRT1_2,Math.sqrt(3)/2][k]
const eps=(g,h)=>h[1+g.mode]??.035
const frac=(g,h)=>h[2-g.mode]
function fractions(g,h){let k=target(h[0]),n=g.mode||g.alt?100:10**Math.ceil(-Math.log10(eps(g,h))),a=Math.round(k*n);return range(7).map(i=>[a+i-3,n])}
const ratio=f=>f[0]/f[1]
const fx=(g,x)=>440-260*Math.sin((x-420)/330)+(g.mode&&x>420?-115:0)
function black(g,h){let q=spec(g)[0];return h.filter((_,i)=>q[i]===D).sort((a,b)=>a-b)}
function win(g,h){
 let [a,b,c,d]=h
 switch(g.id){
 case 0:case 1:case 2:return relations(g)[g.rev?b:a].includes(g.rev?a:b)
 case 3:return dist(a,ships[b])<=radius(g)
 case 4:{let [v,f]=fort(g,h);return dist(h[f],villages[v])<=rescue(g)}
 case 5:{let [p,q,r]=path3(g,h);return adj(g,p,q)&&adj(g,q,r)}
 case 6:return Math.abs(target(a)-ratio(frac(g,h)))<eps(g,h)
 case 7:return onTree(g,d)
 case 8:return Math.abs(fx(g,c)-440)<a
 case 9:{let [u,v,w]=black(g,h),n=stonePlaces(g).length;return Math.max(v-u,w-v,u+n-w)<n/2}
 }}
function options(g,h){
 let {id:i,mode:m}=g,k=h.length,[a,b]=h
 if(i<3){
 const second=!!k!==g.rev
 if(i===0&&g.alt&&second)return [0,1,3]
 return range(second?[4,3,4][i]:relations(g).length)
 }
 if(i===3)return k?range(5):[[633,432],[675,470],[666,520],[676.5,460],[620,468]]
 if(i===4)return k<2?[[297,356],[849,384],[393,423],[804,407],[487,309],[740,500],...villages]:range(k===2+m?8:2)
 if(i===5)return range(nodes.length)
 if(i===6)return !k?range(4):k===1+m?(m?[.03,.001,.0001,.00001,Math.abs(target(a)-ratio(b))*.48]:[.04,.008,.0006,.00002]):fractions(g,h)
 if(i===7)return !k?range(3):pathsFor(g)[k-1][h[k-1]]
 if(i===8)return !k?[42,77,110,155,210]:k===1?[a*.99,a*.55,16,68,163,290,370]:[-.999,-.52,0,.15,.7,.999].map(t=>420+t*b)
 return range(stonePlaces(g).length).filter(x=>!h.includes(x))
}
const memo=new Map()
function solve(g,h){
 if(h.length===spec(g)[0].length)return win(g,h)
 let key
 if(g.id===9){key=stonePlaces(g).length+':'+g.mode+':'+black(g,h).join()+':'+[...h].sort((a,b)=>a-b).join();if(memo.has(key))return memo.get(key)}
 let want=spec(g)[0][h.length]===D
 let b=options(g,h).some(x=>solve(g,[...h,x])===want)?want:!want
 if(key)memo.set(key,b)
 return b
}
function best(g,h){
 let choices=options(g,h),want=spec(g)[0][h.length]===D
 let good=choices.filter(x=>solve(g,[...h,x])===want)
 let pool=good.length?good:choices
 // Keep the two edges of the target band visible in the first demonstration.
 if(g.id===6&&h.length===1&&!g.alt&&!g.mode&&g.round===0&&pool.includes(.008))return .008
 if(g.id===4&&h.length===1&&!good.length){let far=p=>Math.max(...villages.map(v=>Math.min(dist(v,h[0]),dist(v,p))));return pool.sort((a,b)=>far(a)-far(b))[0]}
 if(g.id===6&&h.length===2-g.mode)return pool.sort((a,b)=>Math.abs(target(h[0])-ratio(a))-Math.abs(target(h[0])-ratio(b)))[0]
 if(g.id===3&&h.length)return pool.sort((a,b)=>dist(h[0],ships[b])-dist(h[0],ships[a]))[0]
 if(g.id===4&&h.length===2+g.mode)return pool.sort((a,b)=>Math.min(...h.slice(0,2).map(p=>dist(p,villages[b])))-Math.min(...h.slice(0,2).map(p=>dist(p,villages[a]))))[0]
 if(g.id===6&&h.length===1+g.mode&&g.mode)return Math.abs(target(h[0])-ratio(h[1]))*.48
 if(g.id===8&&h.length===2)return pool.sort((a,b)=>Math.abs(fx(g,b)-440)-Math.abs(fx(g,a)-440))[0]
 return pool[g.round%pool.length]
}
