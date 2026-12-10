export const tau=2*Math.PI;
export const add=([a,b],[c,d])=>[a+c,b+d];
export const sub=([a,b],[c,d])=>[a-c,b-d];
export const mul=([a,b],[c,d])=>[a*c-b*d,a*d+b*c];
export const scale=([a,b],m)=>[a*m,b*m];
export const cis=a=>[Math.cos(a),Math.sin(a)];
export const harmonic=(k,t)=>cis(k*t);
export const frequencies=[-3,-1,0,2,4];
const coefficients=new Map([[-3,[.14,.13]],[-1,[.26,.10]],[0,[.22,-.07]],[2,[.52,.08]],[4,[.14,-.24]]]);
export const coefficient=k=>coefficients.get(k)??[0,0];
export function value(theta,cut=Infinity){
  return frequencies.filter(k=>Math.abs(k)<=cut).reduce((sum,k)=>add(sum,mul(coefficient(k),harmonic(k,theta))),[0,0]);
}
export const sample=(n,k)=>Array.from({length:n},(_,j)=>({theta:tau*j/n,z:harmonic(k,tau*j/n)}));
export function weightedPath(n,k) {
  const points=[[0,0]], contributions=[];
  for(let j=0;j<n;j++){
    const theta=tau*j/n, raw=mul(value(theta),harmonic(-k,theta));
    contributions.push(raw);
    points.push(add(points.at(-1),scale(raw,1/n)));
  }
  return {points,contributions};
}
export function integralPath(theta,k) {
  return frequencies.reduce((sum,m)=>{
    const delta=m-k;
    const term=delta?scale([Math.sin(delta*theta),2*Math.sin(delta*theta/2)**2],1/(tau*delta)):[theta/tau,0];
    return add(sum,mul(coefficient(m),term));
  },[0,0]);
}
export function difference(k,h) {
  if(h===0)return [0,-k];
  return [-2*Math.sin(k*h/2)**2/h,-Math.sin(k*h)/h];
}
export function arc(t,beta,length){
  const a=t*beta;
  if(Math.abs(a)<1e-6)return [length*t,length*t*a/2];
  return [length*Math.sin(a)/beta,2*length*Math.sin(a/2)**2/beta];
}
