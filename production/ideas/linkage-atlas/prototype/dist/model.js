export const tau=2*Math.PI, clamp=(x,l=0,h=1)=>Math.max(l,Math.min(h,x)), polar=(a,r=1)=>[r*Math.cos(a),r*Math.sin(a)], add=([x,y],[u,v])=>[x+u,y+v], sub=([x,y],[u,v])=>[x-u,y-v], norm=p=>Math.hypot(...p), dist=(p,q)=>norm(sub(p,q)), scale=([x,y],s)=>[x*s,y*s], lerp=(a,b,t)=>add(a,scale(sub(b,a),t)), angle=([x,y])=>Math.atan2(y,x)
export const presets=[
 ['四節リンク','arms',[44,27,31,30]],['二節の鎖','arms',[34,25]],['三角形','brace',[34,30,40]],['三つの腕','arms',[44,27,31,30,22,39]],['三節の鎖','chain',[32,29,24]],['五角形','five',[35,25,32,28,37]]
]
export function elbow(a,b,d,s){
 const x=d?(a*a-b*b+d*d)/(2*d):0
 return [x,(s?-1:1)*Math.sqrt(Math.max(0,(a-x)*(a+x)))]
}
const range=n=>Array.from({length:n},(_,i)=>i)
export function analyze(mode,l){
 if(mode==='chain')return {type:'torus',title:'トーラス',info:'独立に回せる棒が2本。片方を一周させると、もう一方を止めたまま元の形に戻れます。'}
 if(mode==='five')return polygon(l)
 const brace=mode==='brace',m=(l.length-Number(brace))/2,n=1<<m
 const min=range(m).map(i=>Math.abs(l[i*2]-l[i*2+1])),max=range(m).map(i=>l[i*2]+l[i*2+1])
 let lo=Math.max(...min),hi=Math.min(...max)
 if(brace){lo=Math.max(lo,l.at(-1));hi=Math.min(hi,l.at(-1))}
 if(lo>hi)return {type:'empty',title:'配置なし',info:'両端の距離をすべての腕でそろえられません。'}
 const mask=(d)=>min.reduce((k,v,i)=>k|((d===v||d===max[i])<<i),0)
 if(lo===hi){
  const points=range(n).filter(k=>!(k&mask(lo)))
  return {type:'points',points,m,lo,hi,brace,title:points.length+' 点',info:points.length===1?'棒の長さから形が一つに決まります。':'棒をつないだまま連続的に移る道はありません。'}
 }
 if(!lo&&m===3)return {type:'limit',title:'表示範囲外',info:'三つの腕がすべて等脚だと、両端が重なる配置だけでトーラスが現れます。'}
 const a=lo?mask(lo):1,b=mask(hi),nodes=[],edges=[],components=[]
 function node(id){return nodes.find(v=>v.id===id)||nodes[nodes.push({id,edges:[]})-1]}
 function edge(k,p,q,extra=false){
  const e={k,p,q,extra};p.edges.push(e);q.edges.push(e);edges.push(e)
 }
 for(let k=0;k<n;k++){
  const id=lo?k&~a:((k&1)^((k>>1)&1))*(m-1)
  edge(k,node('l'+id),node('r'+(k&~b)))
 }
 if(!lo&&m===2){edge(n,node('l0'),node('l1'),true);edge(n+1,node('l0'),node('l1'),true)}
 for(const v of nodes)if(!v.c){
  const c={nodes:[],edges:[]};components.push(c)
  function visit(w){if(w.c)return;w.c=c;c.nodes.push(w);for(const e of w.edges){if(!c.edges.includes(e))c.edges.push(e);visit(e.p===w?e.q:e.p)}}
  visit(v)
 }
 const branch=nodes.filter(v=>v.edges.length>2).length,count=components.length
 const title=branch?('分岐点 '+branch+' か所'):(count===1?'一つの輪':count===2?'二つの輪':'四つの輪')
 const info=branch?(!lo?'両端が重なると、一方の腕を自由に回せます。そこで新たな輪が加わります。':'中心に小さな点のある白い丸が、道の分かれ目です。そこでは複数の腕が同時に一直線になるので、折れ方の組み合わせを選び直せます。'):count>1?'輪が分かれるのは、棒をつないだままでは折れる向きを変えられない腕があるためです。':'白い点に来ると、2本の棒が一直線に並びます。そこを通り過ぎると、同じ2本が反対向きに折れ始めます。'
 return {type:'graph',lo,hi,m,n,nodes,edges,components,title,info,branch}
}
export function arms(l,g,k,t){
 const extra=k>=2**g.m,d=extra?0:g.lo+(g.hi-g.lo)*(1-Math.cos(t*Math.PI))/2
 const pts=[[0,0],[d,0]]
 for(let i=0;i<g.m;i++)pts.push(elbow(l[2*i],l[2*i+1],d,k&(1<<i)))
 if(!g.lo){
  const a=angle(pts[2])
  for(let i=1;i<pts.length;i++)pts[i]=polar(angle(pts[i])-a,norm(pts[i]))
  if(extra)pts[3]=polar(Math.PI*t*(k%2?-1:1),l[2])
 }
 return pts
}
export const chain=(l,u,v)=>{const p=[l[0],0],q=add(p,polar(u,l[1]));return [[0,0],p,q,add(q,polar(v,l[2]))]}
// Three triangles in a fan. Bits encode their oriented areas. The polytope
// is cut out by triangle inequalities for the two positive diagonals.
export function polygon(l){
 const [a,b,c,d,e]=l,R=Math.max(...l)*2-l.reduce((x,y)=>x+y)
 if(R>0)return {type:'empty',title:'配置なし',info:'最長の棒が残りの4本を合わせた長さよりも長く、輪を閉じられません。'}
 if(R===0)return {type:'line',title:'1 点',info:'最長の棒に残りの4本が並ぶ形しか作れません。'}
 let poly=[[Math.abs(a-b),Math.abs(d-e)],[a+b,Math.abs(d-e)],[a+b,d+e],[Math.abs(a-b),d+e]]
 const tests=[([x,y])=>x+y-c,([x,y])=>x-y+c,([x,y])=>y-x+c]
 for(const f of tests){
  let r=[]
  poly.forEach((p,i)=>{let q=poly[(i+1)%poly.length],u=f(p),v=f(q)
   if(u>=0)r.push(p);if(u*v<0)r.push(lerp(p,q,u/(u-v)).map(Math.round))})
  poly=r
 }
 if(poly.some(([x,y])=>!x||!y))return {type:'limit',title:'表示範囲外',info:'対角線が長さゼロになれるため、この展開図は使えません。最初の2本と最後の2本を、それぞれ異なる長さにしてください。'}
 const mask=([x,y])=>Number(x===Math.abs(a-b)||x===a+b)+2*Number(tests.some(f=>Math.abs(f([x,y]))<1e-7))+4*Number(y===Math.abs(d-e)||y===d+e)
 const sides=poly.map((p,i)=>mask(lerp(p,poly[(i+1)%poly.length],.5)))
 const copies=k=>8>>k.toString(2).split('1').length-1
 const vertices=poly.map(mask),chi=vertices.map(copies).reduce((a,b)=>a+b)+8-4*poly.length
 const components=copies(sides.reduce((x,y)=>x|y)),singular=vertices.includes(7),genus=1-chi/(2*components)
 const title=singular?'特異点のある面':(components>1?components+' 枚の':'')+(genus===0?'球面':genus===1?'トーラス':'種数 '+genus+' の曲面')
 return {type:'poly',poly,sides,vertices,chi,genus,components,singular,title,info:'8枚の図の横軸と縦軸は、それぞれ対角線 ●■ と ●★ の長さです。'}
}
export function five(l,[x,y],k){
 const [a,b,c,d,e]=l,q=elbow(y,c,x,k&2),r=elbow(e,d,y,k&4)
 return [[0,0],elbow(a,b,x,k&1),[x,0],q,polar(angle(q)+angle(r),e)]
}
export function project(poly,p){
 let best,dis=Infinity,inside=true
 poly.forEach((a,i)=>{const b=poly[(i+1)%poly.length],v=sub(b,a),w=sub(p,a)
  if(v[0]*w[1]<v[1]*w[0])inside=false
  const z=lerp(a,b,clamp((v[0]*w[0]+v[1]*w[1])/(v[0]**2+v[1]**2))),d=dist(p,z)
  if(d<dis){best=z;dis=d}
 })
 return inside?p:best
}
