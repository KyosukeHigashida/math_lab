export const cases={
  local:{name:'三次元・局所代数模型',n:3,k:[1,-.65,.25]},
  flat:{name:'平坦な四次元空間',n:4,k:[0,0,0,0,0,0]},
  sphere:{name:'四次元球面',n:4,k:Array(6).fill(1/3)},
  hyper:{name:'四次元双曲空間',n:4,k:Array(6).fill(-1)},
  product:{name:'球面 × 球面',n:4,k:[1,0,0,0,0,1]},
  mixed:{name:'球面 × 双曲平面',n:4,k:[1,0,0,0,0,-1]},
  weyl:{name:'リッチ零の局所代数模型',n:4,k:[1,-1,0,0,-1,1]},
  surface:{name:'単位二次元球面',n:2,k:[1]}
};
export const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
export const pairs=n=>Array.from({length:n},(_,i)=>Array.from({length:n-i-1},(_,d)=>[i,i+d+1])).flat();
export const basis=(n,i)=>Array.from({length:n},(_,j)=>i===j?1:0);
const spin=(v,i,j,a)=>{
  const next=[...v],c=Math.cos(a),s=Math.sin(a);
  next[i]=c*v[i]-s*v[j];next[j]=s*v[i]+c*v[j];return next;
};
export function axes(n,a,b) {
  const out=Array.from({length:n},(_,i)=>basis(n,i));
  if(n===2) return out.map(v=>spin(v,0,1,a));
  return out.map(v=>n===3?spin(spin(v,1,2,b),0,2,a):spin(spin(v,1,3,b),0,2,a));
}
export function vector(n,a,b) {
  const z=spin(basis(n,0),0,1,a);
  if(n===2)return z;
  return spin(z,0,n-1,b);
}
export function apply(n,k,x,y,z) {
  const result=basis(n,-1);
  pairs(n).forEach(([i,j],m)=>{
    const a=k[m]*(x[i]*y[j]-x[j]*y[i]);
    result[i]+=a*z[j];
    result[j]-=a*z[i];
  });
  return result;
}
export function sectional(n,k,x,y){return dot(apply(n,k,y,x,x),y);}
export function contraction(n,k) {
  const ric=basis(n,-1);
  pairs(n).forEach(([i,j],l)=>{ric[i]+=k[l];ric[j]+=k[l]});
  const scalar=ric.reduce((a,b)=>a+b,0);
  const weyl=n<4?[]:pairs(n).map(([i,j],l)=>k[l]-(ric[i]+ric[j])/(n-2)+scalar/((n-1)*(n-2)));
  return {ric,scalar,weyl};
}
export const dimensions=n=>[n*n*(n*n-1)/12,n===2?1:n*(n+1)/2,1];
