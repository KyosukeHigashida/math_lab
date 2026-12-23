// Mean-field recurrence for three-person discussions. No DOM access.
export const sum = a=>a.reduce((s,v)=>s+v,0);
export const scale = (arr,total)=>{
  const s=sum(arr);
  return arr.map(v=>s?total*v/s:total/arr.length);
};

// The phase map and the curves use exactly the same recurrence. Reuse the
// workspace between samples and only store history when drawing a curve.
export function experiment(start,locked,persistent,N){
  const m=start.length,free=1-sum(locked);
  const initial=scale(start.map((v,i)=>Math.max(v-locked[i],0)),free);
  const repel=locked.map((a,i)=>{
    let w=0;
    for(let j=0;j<m;j++)if(i!==j){
      w+=(2*free*locked[j]+locked[j]**2)/(m-1);
      for(let k=j+1;k<m;k++)if(k!==i)w+=2*locked[j]*locked[k]/(m-2);
    }
    return w;
  });
  const blocked=m===2?2*locked[0]*locked[1]:0;
  const [p,q,X,Y,Z,maj]=Array.from({length:6},()=>new Float64Array(m));
  function normalize(v,total){
    let s=0;
    for(let i=0;i<m;i++)s+=v[i];
    for(let i=0;i<m;i++)v[i]=s?total*v[i]/s:total/m;
  }
  return function run(c,b,out){
    if(free<1e-12){
      if(out)for(let t=0;t<=N;t++)out.push(locked.slice());
      return locked;
    }
    const f=Math.max(0,free-c-b);
    p.set(start);q.set(initial);
    if(out)out.push(start.slice());
    for(let t=0;t<N;t++){
      let s=0,r=0,totalMaj=0;
      for(let i=0;i<m;i++){
        s+=p[i]*p[i];r+=q[i]*q[i];
        if(!persistent||t===0){
          X[i]=f*q[i]/free;Y[i]=c*q[i]/free;Z[i]=b*q[i]/free;
        }
        maj[i]=c*p[i]**2+2*Y[i]*p[i]*(1-p[i]);
        totalMaj+=maj[i];
      }
      for(let i=0;i<m;i++){
        X[i]=Math.max(0,X[i]*(1-s)+f*p[i]**2);
        Y[i]=Math.max(0,Y[i]*(1-s-2*p[i]*(1-p[i])))+Math.max(0,totalMaj-maj[i])/(m-1);
        Z[i]=Math.max(0,Z[i]*(free*free-r+blocked)+b*(q[i]**2+repel[i]));
      }
      normalize(X,f);normalize(Y,c);normalize(Z,b);
      for(let i=0;i<m;i++){
        q[i]=X[i]+Y[i]+Z[i];p[i]=q[i]+locked[i];
      }
      if(out)out.push(Array.from(p));
    }
    return p;
  };
}
export function evolve(start,locked,c,b,persistent=false,N=80){
  const out=[];
  experiment(start,locked,persistent,N)(c,b,out);
  return out;
}
export function resultOf(p){
  let first=-1,second=-1,index=0;
  for(let i=0;i<p.length;i++){
    if(p[i]>first){second=first;first=p[i];index=i}
    else if(p[i]>second)second=p[i];
  }
  return {index:first-second<1e-10?-1:index,lead:first-second,first};
}
// Project onto c,b >= 0 and c+b <= available in units of 0.1 percentage point.
export function phasePoint(x,y,available){
  let c=Math.max(0,Math.round(x)),b=Math.max(0,Math.round(y));
  if(c+b>available){
    c=Math.max(0,Math.min(available,Math.round((x-y+available)/2)));
    b=available-c;
  }
  return {c,b};
}
