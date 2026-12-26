'use strict'
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
function choose(n,k){
  if(k<0||k>n)return 0
  let ans=1
  for(let i=1;i<=Math.min(k,n-k);i++) ans=ans*(n+1-i)/i
  return ans
}
function distribution(n){
  // From the centre out, avoiding overflow at n=1024.
  const p=Array(n+1).fill(0), m=n/2
  p[m]=1
  for(let i=m;i>0;i--)p[n-i+1]=p[i-1]=p[i]*i/(n-i+1)
  const sum=p.reduce((a,b)=>a+b,0)
  return p.map(x=>x/sum)
}
function route(bits){
  let k=0
  return [0,...bits.map(b=>k+=b)]
}
function toss(n=10,rng=Math.random){return Array.from({length:n},()=>Number(rng()<.5))}
function toBin(k){
  const bits=Array.from({length:10},(_,i)=>Number(i<k))
  for(let i=9;i>0;i--){let j=Math.floor(Math.random()*(i+1));[bits[i],bits[j]]=[bits[j],bits[i]]}
  return bits
}
function edges(k){
  const list=[]
  for(let r=0;r<10;r++)for(let j=0;j<=r;j++)for(let b=0;b<2;b++){
    const weight=choose(r,j)*choose(9-r,k-j-b)
    if(weight)list.push([r,j,b,weight/choose(10,k)])
  }
  return list
}
const phi=(x,m=0,s=1)=>Math.exp(-.5*((x-m)/s)**2)/s/Math.sqrt(2*Math.PI)
function normalized(a){const sum=a.reduce((a,b)=>a+b,0)||1;return a.map(x=>x*1024/sum)}
if(typeof module!=='undefined')module.exports={choose,distribution,route,edges,normalized,toBin,toss,phi}
