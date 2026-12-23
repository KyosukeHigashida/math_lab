import {geometry,count,paths,tri,bits,chart,supports,slot} from './dist/fold-model.js'
import {analyze,presets} from './dist/model.js'
import assert from 'node:assert/strict'
const g=analyze('five',presets[5][2]);assert(supports(g))
const flat=chart(g)
for(const t of [.41,.51,.61,.72,.80,.89,1]){
 let q=geometry(flat,t,1.6),max=0
 for(const [edge,bit] of bits.entries()){
  if(t<.72&&bit!==2||t<.89&&[2,3].includes(edge))continue
  for(let k=0;k<8;k++)for(let id of paths[edge]){
   const a=(k*count+id)*3,b=((k^bit)*count+id)*3
   max=Math.max(max,Math.hypot(...[0,1,2].map(i=>q[a+i]-q[b+i])))
  }
 }
 assert(max<1e-6, "seam gap "+max+" at "+t)
}
// Recover the closed triangulation directly from rendered positions.
const q=geometry(flat,1,1.6),keys=new Map(),edges=new Map()
const ids=Array.from({length:count*8},(_,i)=>{
 const key=Array.from(q.slice(i*3,i*3+3),x=>Math.round(x*1e6)).join()
 if(!keys.has(key))keys.set(key,keys.size)
 return keys.get(key)
})
for(let k=0;k<8;k++)for(let i=0;i<tri.length;i+=3){
 const face=tri.slice(i,i+3).map(j=>ids[count*k+j])
 assert.equal(new Set(face).size,3)
 for(let j=0;j<3;j++){
  const a=face[j],b=face[(j+1)%3],key=[Math.min(a,b),Math.max(a,b)].join()
  const [n,d]=edges.get(key)||[0,0]
  edges.set(key,[n+1,d+Math.sign(a-b)*(-1)**(k.toString(2).split('1').length-1)])
 }
}
for(const e of edges.values())assert.deepEqual(e,[2,0])
const F=tri.length*8/3
assert.equal(keys.size-edges.size+F,-6)
console.log('All seams match. Oriented closed mesh V E F:',keys.size,edges.size,F)

// Check orientation during flat deformation and separate the four parts until contact.
for(const aspect of [.7,1.6]){
 for(let frame=0;frame<=238;frame+=2){
  const pos=geometry(flat,frame/1000,aspect)
  for(let j=0;j<tri.length;j+=3){
   const a=3*tri[j],b=3*tri[j+1],c=3*tri[j+2]
   assert((pos[b]-pos[a])*(pos[c+1]-pos[a+1])<(pos[c]-pos[a])*(pos[b+1]-pos[a+1]))
  }
 }
 for(let frame=405;frame<720;frame+=2){
  const pos=geometry(flat,frame/1000,aspect)
  for(let k=0;k<8;k++){
   const s=slot(k)
   for(let i=3*k*count;i<3*(k+1)*count;i+=3){
    assert(pos[i]*(s===0||s===3?-1:1)>0)
    assert(pos[i+1]*(s<2?1:-1)>0)
   }
  }
 }
}
