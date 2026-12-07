export function thresholds(n=24, seed=71) {
 let s=seed>>>0;return Array.from({length:n*n},()=>{s=(1664525*s+1013904223)>>>0;return s/4294967296;});
}
export function flood(values,p,n=24){
 const open=values.map(v=>v<p), wet=Array(n*n).fill(false), parent=Array(n*n).fill(-1), queue=[];
 for(let x=0;x<n;x++)if(open[x]){wet[x]=true;queue.push(x);}
 for(let k=0;k<queue.length;k++){
  const i=queue[k],x=i%n,y=Math.floor(i/n);
  for(const [a,b] of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]]){
   const j=b*n+a;if(a<0||a>=n||b<0||b>=n||!open[j]||wet[j])continue;
   wet[j]=true;parent[j]=i;queue.push(j);
  }
 }
 const end=wet.findIndex((v,i)=>v&&i>=n*(n-1)),path=[];
 for(let i=end;i>=0;i=parent[i])path.push(i);
 return {open,wet,path,spans:end>=0};
}
export function threshold(values,n=24){
 const sorted=[...new Set(values)].sort((a,b)=>a-b);let lo=0,hi=sorted.length-1;
 while(lo<hi){const mid=(lo+hi)>>1;if(flood(values,sorted[mid]+Number.EPSILON,n).spans)hi=mid;else lo=mid+1;}
 return sorted[lo];
}
