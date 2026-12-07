export const N=60;
export function initial(count=22){
 const order=Array.from({length:N},(_,i)=>i);let s=91;
 for(let i=N-1;i>0;i--){s=(1664525*s+1013904223)>>>0;const j=s%(i+1);[order[i],order[j]]=[order[j],order[i]];}
 return Array.from({length:N},(_,i)=>Number(order.slice(0,count).includes(i)));
}
export function step(row){
 const n=row.length,next=Array(n).fill(0);let moves=0;
 row.forEach((v,i)=>{if(v){const j=(i+1)%n;if(!row[j]){next[j]=1;moves++;}else next[i]=1;}});
 return {row:next,moves};
}
export const density=row=>row.reduce((a,b)=>a+b,0)/row.length;
export const limitingFlow=rho=>Math.min(rho,1-rho);
