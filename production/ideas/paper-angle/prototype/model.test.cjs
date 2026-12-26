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
const Smooth=require('./dist/smooth.js');
let maxEdge=0,maxArea=0,maxOuter=0;
for(let deg=15;deg<=105;deg+=15){
 const d=P.tau*deg/360;
 for(let n=0;n<=100;n++){
  const p=n/100,pos=P.phases(0,2,p),f=P.shape(2,d,pos.fold),hinge=P.insert(f,d,p);
  if(p<=.43)assert.equal(pos.fold,0);
  if(p>=.31){
   assert.equal(pos.out,0);
   maxEdge=Math.max(maxEdge,gap(f(0),hinge.patch(P.tau+d)));
  }
  if(p>=.97)assert(gap(f(P.tau),hinge.patch(P.tau))<1e-8);
 }
 for(let m of [1,2]){
  const model=Smooth.model(m===1?-1:1,d);
  maxOuter=Math.max(maxOuter,Math.abs(model.length(1)-model.target));
  assert(Math.abs(model.length(.05)/.05-P.tau)<.03);
  for(const a of [0,.6,Math.PI/4,2.1,-1.3])for(const [s,r] of [[0,1],[.2,.26],[.26,.26],[.52,.26],[.94,.05]]){
   const {pin,points,length}=Smooth.circle(model,a,s,r),k=model.k;
   assert.equal(points.length,model.n);
   assert((length-P.tau*r)*(m===1?-1:1)>0);
   if(!s)assert(Math.abs(length-model.target)<.00002);
   if(m===1){
    assert(Math.abs(length-model.length(r))<1e-12);
    for(let p of points)assert(Math.abs(gap(pin,p)-2*Math.sin(k*r/2)/k)<1e-10)
   }else{
    for(let [x,y,z] of [pin,...points])assert(Math.abs(z-k*(x*x-y*y)/2)<1e-10);
    const fine=Smooth.circle({...model,n:384},a,s,r);
    assert(Math.abs(length-fine.length)<.00002);
    if(r===.05){
     const K=-k*k/(1+k*k*(pin[0]**2+pin[1]**2))**2;
     assert(Math.abs((length/(P.tau*r)-1)/(-K*r*r/6)-1)<.015)
    }
   }
  }
  for(let [s,r] of [[0,1],[.2,.3],[.4,.4],[.41,.4],[.399,.4],[.12,.88],[.65,.25]]){
   const {length,area,at,T}=P.disk(m,d,r,s);
   if(s>=r)assert(Math.abs(length-P.tau*r)<1e-10);
   const N=4096;
   let total=0;
   for(let i=0;i<N;i++){
    const [q,b]=at(i/N);
    const a=Math.min(Math.PI,Math.abs(b),T-Math.abs(b));
    assert(Math.abs(Math.hypot(q*Math.cos(a)-s,q*Math.sin(a))-r)<1e-8);
    let t=Math.min(Math.PI,(i+.5)*T/(2*N)),x=r*r-s*s*Math.sin(t)**2;
    if(x>0){
     const outer=Math.max(0,s*Math.cos(t)+Math.sqrt(x));
     const inner=Math.max(0,s*Math.cos(t)-Math.sqrt(x));
     total+=(outer**2-inner**2)*T/(2*N)
    }
   }
   maxArea=Math.max(maxArea,Math.abs(total-area));
  }
 }
}
assert(maxEdge<1e-10&&maxArea<.0001&&maxOuter<.00005);
console.log({maxEdge,maxArea,maxOuter});
