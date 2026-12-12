export const models={
  product:{name:'球面 × 直線',dimension:3,curvatures:[1,0]},
  flat:{name:'ユークリッド空間',dimension:3,k:0},
  sphere:{name:'単位三次元球面',dimension:3,k:1},
  hyper:{name:'三次元双曲空間',dimension:3,k:-1},
  balanced:{name:'球面 × 双曲平面',dimension:4,curvatures:[1,-1]}
};
export function eigenvalues(model,theta) {
  const {k,dimension,curvatures}=models[model];
  if(!curvatures) return Array(dimension-1).fill(k);
  // Slots follow the product factors, including at equality and zero speed.
  const a=curvatures[0]*Math.cos(theta)**2;
  return dimension===3?[a,0]:[a,0,curvatures[1]*Math.sin(theta)**2];
}
const S=(k,t)=>Math.abs(k)<1e-14?t:k>0?Math.sin(Math.sqrt(k)*t)/Math.sqrt(k):Math.sinh(Math.sqrt(-k)*t)/Math.sqrt(-k);
export function beam(model,theta,t) {
  const lambdas=eigenvalues(model,theta), scales=lambdas.map(k=>S(k,t));
  return {lambdas,scales,ratio:t===0?1:scales.reduce((a,s)=>a*s/t,1),ricci:lambdas.reduce((a,k)=>a+k,0)};
}
