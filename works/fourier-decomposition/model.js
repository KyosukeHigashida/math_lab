const tau=2*Math.PI;
export const cis=angle=>[Math.cos(angle),Math.sin(angle)];
export const mul=([a,b],[c,d])=>[a*c-b*d,a*d+b*c];
export const add=([a,b],[c,d])=>[a+c,b+d];
export const scale=([a,b],t)=>[a*t,b*t];
export const norm=z=>Math.hypot(...z);
export const signed=(k,n)=>k>n/2?k-n:k;
export const character=(k,j,n)=>cis(tau*k*j/n);
export const shift=f=>[f.at(-1),...f.slice(0,-1)];
export const initial=n=>Array.from({length:n},(_,j)=>[
  .45*Math.sin(j*3.1)+.36*Math.cos(j*.63)+.25,
  .45*Math.cos(j*2.05)-.28*Math.cos(j*.4)
]);
export const modulates=(f,k)=>f.map((z,j)=>mul(z,character(-k,j,f.length)));
export const terms=(a,j)=>a.map((z,k)=>mul(z,character(k,j,a.length)));
export function accumulate(terms) {
  const points=[[0,0]];
  for(const z of terms)points.push(add(points.at(-1),z));
  return points;
}
export const analysis=f=>f.map((_,k)=>scale(accumulate(modulates(f,k)).at(-1),1/f.length));
export const synthesis=a=>a.map((_,j)=>accumulate(terms(a,j)).at(-1));
export const inner=(k,l,n)=>Array.from({length:n},(_,j)=>character(l-k,j,n));

export function woven(n) {
  const coefficient=Array.from({length:n},(_,k)=>k===1?[.57,.22]:k===n-2?[-.24,.36]:k===0?[.19,-.12]:[0,0]);
  return {coefficient,values:synthesis(coefficient)};
}
export function separatedAnalysis(a,k) {
  const n=a.length;
  return a.map((z,l)=>{
    const values=Array.from({length:n},(_,j)=>mul(z,character(l-k,j,n)));
    return {l,values,path:accumulate(values)};
  });
}
export function arc(t,beta,length) {
  const a=t*beta;
  return Math.abs(a)<1e-6?[length*t,length*t*a/2]:[length*Math.sin(a)/beta,2*length*Math.sin(a/2)**2/beta];
}

// Use one fixed representative of each frequency class, including at Nyquist.
export function interpolatedShift(coefficients, angle) {
  const rotated = coefficients.map((z,k)=>mul(z,cis(-signed(k,coefficients.length)*angle)));
  return { coefficients: rotated, values: synthesis(rotated) };
}
