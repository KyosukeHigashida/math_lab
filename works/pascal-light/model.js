export function rows(count=64,mod=2){const out=[[1]];for(let n=1;n<count;n++){const prev=out.at(-1);out.push(Array.from({length:n+1},(_,k)=>((prev[k-1]||0)+(prev[k]||0))%mod));}return out;}
export function lucasNonzero(n,p){let product=1;do{product*=n%p+1;n=Math.floor(n/p);}while(n);return product;}
