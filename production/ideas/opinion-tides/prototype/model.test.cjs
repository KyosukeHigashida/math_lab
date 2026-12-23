const fs = require('node:fs'), assert = require('node:assert/strict');
const evolve = Function(fs.readFileSync(__dirname+'/dist/model.js','utf8')+'; return evolve')()
function near(x,y){assert(Math.abs(x-y)<2e-11,x+' != '+y)}
// Exhaustively enumerate the two partners as (opinion, fixed status).
function reference(start,a,c,b,perm){
  const m=a.length, sum=arr=>arr.reduce((x,y)=>x+y,0), free=1-sum(a),ids=a.map((_,i)=>i);
  let q=start.map((x,i)=>x-a[i]);
  const roles=()=>[free-c-b,c,b].map(w=>q.map(x=>x*w/free))
  let r=roles();
  const out=[start];
  for(let n=0;n<5;n++){
    if(!perm)r=roles();
    let peers=q.concat(a);
    r=r.map((group,t)=>{
      let z=a.map(()=>0);
      group.forEach((v,i)=>peers.forEach((h,j)=>peers.forEach((g,k)=>{
        let x=j%m,y=k%m,win=(x===y||i===x)?x:(i===y?y:-1),dest=[i];
        if(t===2&&(j>=m||k>=m))dest=ids.filter(d=>d+m!==j&&d+m!==k);
        else if(win>=0)dest=t===1?ids.filter(d=>d!==win):[win];
        if(!dest.length)dest=[i];
        dest.forEach(d=>z[d]+=v*h*g/dest.length)
      })));
      return z
    });
    q=ids.map(i=>sum(r.map(row=>row[i])));
    out.push(q.map((v,i)=>a[i]+v))
  }
  return out
}
for(let m=2;m<=5;m++)for(let k=0;k<50;k++){
  const weights=Array.from({length:m},(_,i)=>1+((k+9)*(i+11))%31);
  const p=weights.map(v=>v/weights.reduce((x,y)=>x+y));
  const a=p.map((v,i)=>v*((k+i)%4)/4);
  let free=1-a.reduce((x,y)=>x+y),c=free*(k%11)/10,b=(free-c)*(k%7)/6;
  for(let perm of [true,false]){
    let expected=reference(p,a,c,b,perm);
    let vals=evolve(p,a,c,b,perm,160);
    expected.forEach((row,n)=>row.forEach((v,i)=>near(v,vals[n][i])));
    vals.forEach(row=>{near(row.reduce((x,y)=>x+y),1);row.forEach((v,i)=>assert(v>=a[i]-1e-12))})
  }
}
for(let i=0;i<101;i++){
 let p=i/100,c=1-p;
 near(evolve([p,1-p],[0,0],c,0)[1][0],(1-2*c)*(3*p*p-2*p**3)+c);
}
for(let a of [0,.1,.5,1])near(evolve([a,1-a],[a,1-a],0,0)[80][0],a);
for(let v of [[.12,.44,.44],[.12,.441,.439]]){
 let arr=evolve(v,[.12,0,0],0,0);
 for(let i=0;i<80;i++){
 let p=arr[i],s=p.reduce((x,y)=>x+y*y,0);
 p.forEach((x,j)=>near(arr[i+1][j],x+.88*x*x-(x-(j===0?.12:0))*s))
 }
 console.log(arr[40])
}
for(let b of [0,.1,.16,.2,.24,.3,.4]){
 const p=evolve([.12,.45,.43],[.12,0,0],.07,b)[40];console.log(b,p.map(x=>(100*x).toFixed(1)))
}
console.log('Passed')
const {experiment,phasePoint,resultOf}=Function(fs.readFileSync(__dirname+'/dist/model.js','utf8')+';return {experiment,phasePoint,resultOf}')();
for(let f of [0,1,19,777,880,1000])for(let x=-200;x<=1200;x+=17)for(let y=-200;y<=1200;y+=23){
  let {c,b}=phasePoint(x,y,f);
  assert(c>=0&&b>=0&&c+b<=f);
  if(x>=0&&y>=0&&x+y<=f)assert.deepEqual({c,b},{c:x,b:y});
}
for(let m=2;m<=5;m++)for(let perm of [true,false])for(let n of [20,40,80,160]){
  let p=Array(m).fill(.8/(m-1));p[0]=.2;
  let a=p.map((_,i)=>i===0?.12:0),run=experiment(p,a,perm,n);
  for(let k=0;k<=20;k++){
    let c=.88*k/20,b=(.88-c)*.73;
    assert.deepEqual(Array.from(run(c,b)),evolve(p,a,c,b,perm,n)[n]);
  }
}
const finish=experiment([.12,.45,.43],[.12,0,0],false,40);
assert.equal(resultOf(finish(.07,.16)).index,0);
assert.equal(resultOf(finish(.07,.30)).index,1);
assert.equal(resultOf([.5,.5]).index,-1);
const cycle=evolve([.67,.33],[0,0],.94,0,false,20);
assert.notEqual(resultOf(cycle[19]).index,resultOf(cycle[20]).index);
console.log('Phase tests passed');
