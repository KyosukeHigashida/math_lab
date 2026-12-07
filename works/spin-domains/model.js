export const N=24;
export function random(seed=17){let s=seed>>>0;return ()=>{s=(1664525*s+1013904223)>>>0;return s/4294967296;};}
export function initial(n=N){return Array.from({length:n*n},(_,i)=>((Math.floor(i/n)+i%n)%2?1:-1));}
export function neighbors(i,n=N){const x=i%n,y=Math.floor(i/n);return [y*n+(x+1)%n,y*n+(x+n-1)%n,((y+1)%n)*n+x,((y+n-1)%n)*n+x];}
export const delta=(a,i,n=N)=>(2*a[i]*neighbors(i,n).reduce((s,j)=>s+a[j],0)) || 0;
export function energy(a,n=N){return a.reduce((s,v,i)=>s-v*(a[Math.floor(i/n)*n+(i%n+1)%n]+a[((Math.floor(i/n)+1)%n)*n+i%n]),0);}
export function sweep(a,t,rng,n=N){const b=[...a];let accepted=0;for(let k=0;k<n*n;k++){const i=Math.floor(rng()*b.length),d=delta(b,i,n),u=rng();if(d<=0||(t>0&&u<Math.exp(-d/t))){b[i]*=-1;accepted++;}}return {board:b,accepted};}
export const magnetization=a=>a.reduce((s,v)=>s+v,0)/a.length;
