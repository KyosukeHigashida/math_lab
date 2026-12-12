export const models={
  sphere:{name:'単位三次元球面',dimension:3,k:1,scalar:6},
  flat:{name:'ユークリッド空間',dimension:3,k:0,scalar:0},
  hyper:{name:'三次元双曲空間',dimension:3,k:-1,scalar:-6},
  balanced:{name:'球面 × 双曲平面',dimension:4,scalar:0}
};
export const MAX_RADIUS=1.4;
function sinc(k,r) {
  if(Math.abs(r)<1e-4) return 1-k*r*r/6+r**4/120;
  return k>0?Math.sin(r)/r:Math.sinh(r)/r;
}
export function density(model,r,fraction=.5) {
  if(model==='balanced') return sinc(1,r*Math.sqrt(fraction))*sinc(-1,r*Math.sqrt(1-fraction));
  const k=models[model].k;
  return k?sinc(k,r)**2:1;
}
const weight=(i,m)=>i===0||i===m?1:i%2===0?2:4;
export function volumeRatio(model,r,m=32) {
  if(!r||model==='flat')return 1;
  const n=models[model].dimension;
  let sum=0;
  for(let i=1;i<=m;i++) {
    const u=i/m;
    let mean=density(model,r*u);
    if(n===4) {
      // Squared speed in the two-dimensional spherical factor of S²×H²
      // is uniform on [0,1] for uniform directions on S³.
      mean=0;
      for(let j=0;j<=m;j++)mean+=weight(j,m)*density(model,r*u,j/m);
      mean/=3*m;
    }
    sum+=weight(i,m)*n*u**(n-1)*mean;
  }
  return sum/(3*m);
}
export function particles(n,seed=781524,count=390) {
  function next() {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return (seed+.5)/4294967296;
  }
  return Array.from({length:count},()=>{
    const direction=[];
    for(let i=0;i<n;i+=2) {
      const radius=Math.sqrt(-2*Math.log(next())), angle=next()*2*Math.PI;
      direction.push(radius*Math.cos(angle),radius*Math.sin(angle));
    }
    direction.length=n;
    const length=Math.hypot(...direction);
    const u=direction.map(x=>x/length);
    return {u,r:next()**(1/n),fraction:u[0]**2+u[1]**2};
  });
}
