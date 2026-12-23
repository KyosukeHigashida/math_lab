import {analyze,arms,presets,five,dist,lerp} from './dist/model.js'
import {layout} from './dist/layout.js'
import assert from 'node:assert/strict'
let n=0,ng=0,np=0,seed=16
const rnd=()=>((seed=seed*16807%2147483647)%6+1)*10
for(let it=0;it<10000;it++){
 const m=it%3+1, l=Array.from({length:2*m},rnd),g=analyze('arms',l)
 if(g.type==='graph'){
  layout(g,360,192)
  for(const e of g.edges)for(const t of [0,.25,.5,.75,1]){
   let p=arms(l,g,e.k,t)
   for(let j=0;j<m;j++)for(let i=0;i<2;i++)assert(Math.abs(dist(p[i],p[j+2])-l[2*j+i])<1e-5)
   const [x,y]=e.at(t);assert(x>0&&y>0&&x<360&&y<192)
   n++
  }
  for(const v of g.nodes){
   const pts=v.edges.map(e=>arms(l,g,e.k,e.p===v?0:1))
   for(const e of v.edges)assert(dist(v.pos,e.at(v===e.p?0:1))<1e-6)
   for(let p of pts)for(let j=0;j<p.length;j++)assert(dist(p[j],pts[0][j])<1e-5)
   ng++
  }
 }
 const a=Array.from({length:5},rnd),s=analyze('five',a)
 if(s.type==='poly'){
  if(!s.singular)assert(Number.isInteger(s.genus)&&s.genus>=0)
  for(let i=0;i<s.poly.length;i++){
   const q=lerp(s.poly[i],s.poly[(i+1)%s.poly.length],.5)
   const p=five(a,q,3),z=five(a,q,3^s.sides[i])
   for(let j=0;j<5;j++){assert(Math.abs(dist(p[j],p[(j+1)%5])-a[j])<1e-5);assert(dist(p[j],z[j])<1e-5)}
   np++
  }
 }
}
console.log({n,ng,np})
