const P=require('./dist/paper.js'),assert=require('node:assert/strict');
const gap=(x,y)=>Math.hypot(...x.map((a,i)=>a-y[i]));
let worst=0;
for(let deg=15;deg<=105;deg+=15)for(let m of [0,1,2]){
 let d=P.tau*deg/360,L=P.tau+[0,-d,d][m],start=m==1?d/2:0;
 for(let t of [0,.25,.5,.75,1]){
  let dir=P.shape(m,d,t);
  if(t===1)assert(gap(dir(start),dir(start+L))<1e-8);
  for(let r of [.3,.85,1]){
   let xy=u=>m?dir(u).map(x=>x*r):P.roll(1.56*t,r,u);
   let n=4096,len=0,A=0,x=xy(start);
   for(let i=1;i<=n;i++){
    let y=xy(start+i*L/n);
    len+=gap(x,y);
    if(m)A+=.5*Math.sin(Math.acos(P.clamp(y.reduce((s,v,j)=>s+v*x[j],0)/r/r,-1,1)))*r*r;
    x=y;
   }
   let [l,area]=P.measure(m,d,r);
   worst=Math.max(worst,Math.abs(l-len));assert(Math.abs(l-len)<.00002);
   if(m)assert(Math.abs(A-area)<.00004);
  }
 }
}
console.log('OK, max arc error',worst);
