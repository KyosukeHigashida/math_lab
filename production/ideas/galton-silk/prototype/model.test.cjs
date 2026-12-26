const assert=require('node:assert/strict')
const {choose,distribution,route,edges,normalized,toBin,phi}=require('./dist/model.js')
let bins=Array(11).fill(0)
for(let i=0;i<1024;i++){
 const bits=Array.from({length:10},(_,j)=>(i>>j)&1)
 const k=route(bits)[10]
 bins[k]++
 assert.equal(route(bits.reverse())[10],k)
 bits[0]^=1
 assert.equal(Math.abs(route(bits)[10]-k),1)
}
assert.deepEqual(bins,[1,10,45,120,210,252,210,120,45,10,1])
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-10)
bins.forEach((v,k)=>{
 assert.equal(v,choose(10,k))
 assert.equal(route(toBin(k))[10],k)
 for(let r=0;r<10;r++)near(edges(k).filter(x=>x[0]===r).reduce((a,x)=>a+x[3],0),1)
})
near(normalized([2,4,4]).reduce((a,b)=>a+b),1024)
for(let n=4;n<=1024;n*=2){
 const law=distribution(n)
 near(law.reduce((a,b)=>a+b),1)
 for(let m of [-2,0,2])for(let s of [.6,1,1.65]){
  const loc=k=>m+s*(2*k-n)/Math.sqrt(n)
  near(law.reduce((a,p,k)=>a+p*loc(k),0),m)
  near(law.reduce((a,p,k)=>a+p*(loc(k)-m)**2,0),s*s)
 }
 if(n===1024)assert.ok(Math.abs(law[n/2]*16-phi(0))<.0001)
}
console.log('PASS: 1024 paths, 11 bins, network weights, 9 depths, location / scale')
