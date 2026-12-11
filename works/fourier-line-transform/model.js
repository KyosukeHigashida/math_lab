export const tau=2*Math.PI;
export const cis=angle=>[Math.cos(angle),Math.sin(angle)];
export const mul=([a,b],[c,d])=>[a*c-b*d,a*d+b*c];
export const add=([a,b],[c,d])=>[a+c,b+d];
export const scale=([a,b],t)=>[a*t,b*t];
const sinc=x=>Math.abs(x)<1e-5?1-x*x/6:Math.sin(x)/x;
export function evaluate(x,{kind,center,width,modulation}){
  const t=(x-center)/width, u=Math.abs(t);
  const envelope=kind==='box'?(u<1?1:u===1?.5:0):kind==='tent'?Math.max(0,1-u):Math.exp(-t*t/2);
  return scale(cis(modulation*x),envelope);
}
export function density(xi,{kind,center,width,modulation}){
  const q=xi-modulation, z=q*width;
  const radius=kind==='box'?2*width*sinc(z):kind==='tent'?width*sinc(z/2)**2:Math.sqrt(tau)*width*Math.exp(-z*z/2);
  return scale(cis(-q*center),radius);
}
export function periodic(x,L,parameters) {
  if(L===Infinity)return evaluate(x,parameters);
  const radius=parameters.width*(parameters.kind==='box'||parameters.kind==='tent'?1:9);
  const first=Math.ceil((parameters.center-x-radius)/L);
  const last=Math.floor((parameters.center-x+radius)/L);
  let sum=[0,0];
  for(let m=first;m<=last;m++)sum=add(sum,evaluate(x+m*L,parameters));
  return sum;
}
export function grid(L,cutoff=5,continuousStep=.055) {
  const step=L===Infinity?continuousStep:tau/L;
  const count=Math.floor(cutoff/step+1e-12);
  return {step,points:Array.from({length:2*count+1},(_,j)=>(j-count)*step)};
}
export function forward(xi,L,parameters,count=384) {
  const {kind,center,width}=parameters;
  const limit=L===Infinity?Math.max(8,Math.abs(center)+9*width):L/2;
  const dx=Math.min(2*limit/count,width/14,.08);
  // For compact support put each jump or corner on a cell boundary. Otherwise
  // a coarse cell can move part of a jump as the period or centre changes.
  const breaks=[-limit,limit];
  if(kind==='box'||kind==='tent'){
    const knots=kind==='box'?[center-width,center+width]:[center-width,center,center+width];
    for(const knot of knots){
      const nearest=L===Infinity?knot:knot-L*Math.round(knot/L);
      if(nearest>-limit&&nearest<limit)breaks.push(nearest);
    }
    breaks.sort((a,b)=>a-b);
  }
  const terms=[];
  let step=0;
  for(let part=1;part<breaks.length;part++){
    const left=breaks[part-1],span=breaks[part]-left,divisions=Math.max(1,Math.ceil(span/dx));
    const weight=span/divisions;
    step=Math.max(weight,step);
    for(let j=0;j<divisions;j++){
      const x=left+(j+.5)*weight;
      const z=periodic(x,L,parameters);
      terms.push({x,z,rotated:mul(z,cis(-xi*x)),weight});
    }
  }
  return {terms,dx:step,cutoff:limit};
}
export function inverse(x,L,parameters,cutoff=12,continuousStep=.05){
  const {step,points}=grid(L,cutoff,continuousStep);
  return {step,cutoff,terms:points.map(xi=>{
    const z=density(xi,parameters);
    return {x:xi,z,rotated:mul(z,cis(xi*x)),weight:step/tau};
  })};
}
export function cumulative(terms) {
  const points=[[0,0]];
  for(const term of terms)points.push(add(points.at(-1),scale(term.rotated,term.weight)));
  return points;
}
export function bend(x,L) {
  const curvature=tau/L, angle=x*curvature;
  if(Math.abs(angle)<1e-6)return [x,x*angle/2];
  return [Math.sin(angle)/curvature,2*Math.sin(angle/2)**2/curvature];
}

export const frequencyAt=(k,L)=>tau*k/L;
export function frequencySamples(L,cutoff=5) {
  if(L===Infinity)return grid(L,cutoff,.028).points.map(xi=>({xi,k:null}));
  const count=Math.floor(cutoff/frequencyAt(1,L)+1e-12);
  return Array.from({length:2*count+1},(_,j)=>({k:j-count,xi:frequencyAt(j-count,L)}));
}
export function spectrumValue(xi,L,parameters,coefficient=false) {
  return scale(density(xi,parameters),coefficient&&Number.isFinite(L)?1/L:1);
}
