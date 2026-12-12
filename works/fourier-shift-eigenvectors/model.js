export const add=([a,b],[c,d])=>[a+c,b+d];
export const sub=([a,b],[c,d])=>[a-c,b-d];
export const product=([a,b],[c,d])=>[a*c-b*d,a*d+b*c];
export const norm=z=>Math.hypot(...z);
export const polar=(t,r=1)=>[r*Math.cos(t),r*Math.sin(t)];
export const shift=f=>[f.at(-1),...f.slice(0,-1)];
export const scale=(f,z)=>f.map(value=>product(value,z));
export const unit=(k,n)=>polar(2*Math.PI*k/n);
export const character=(n,k,a=[1,0])=>Array.from({length:n},(_,j)=>product(a,unit(k*j,n)));
const exemplar=[[.83,.19],[-.22,.88],[.42,-.42],[-.69,-.3],[.18,-.95],[.87,.51],[-.45,.45],[.52,.72],[-.8,.29],[.34,-.64],[.1,.93],[-.38,-.69]];
export const irregular=n=>exemplar.slice(0,n).map(z=>[...z]);
export function fit(f,j) {
  const [a,b]=f[j], [c,d]=f[(j+f.length-1)%f.length];
  const divisor=a*a+b*b;
  return divisor===0?null:[(a*c+b*d)/divisor,(a*d-b*c)/divisor];
}
export function compare(f,lambda) {
  const moved=shift(f), multiplied=scale(f,lambda);
  const differences=moved.map((z,j)=>sub(z,multiplied[j]));
  const error=Math.hypot(...differences.map(norm))/Math.sqrt(f.length);
  const size=Math.max(...f.map(norm));
  return {moved,multiplied,differences,error,zero:size===0,match:size>0&&error<1e-10*size};
}
export function local(n,r,a) {
  const values=[a];
  for(let j=0;j<n;j++) values.push(product(r,values[j]));
  const difference=sub(values[n],values[0]);
  const closure=norm(difference);
  return {values,difference,closure,match:closure<=1e-10*norm(a)};
}
export function arc(t,beta,length) {
  const a=beta*t;
  if(Math.abs(a)<1e-5){
    return [length*t*(1-a*a/6),length*t*a/2*(1-a*a/12)];
  }
  return [length*Math.sin(a)/beta,2*length*Math.sin(a/2)**2/beta];
}

// A place is the array index; identity and complex value travel together.
export const wrap = (k, n) => ((k % n) + n) % n;
export const move = (entries, steps) => entries.map((_, j) => entries[wrap(j - steps, entries.length)]);
export const blend = (a, b, t) => a.map((x, axis) => x + (b[axis] - x) * t);

export function resample(values, n) {
  return Array.from({ length: n }, (_, j) => {
    const position = j * values.length / n;
    const index = Math.floor(position);
    return blend(values[index], values[(index + 1) % values.length], position - index);
  });
}

export function frequencyChoices(n) {
  return Array.from({ length: n }, (_, j) => j - Math.floor((n - 1) / 2));
}

export const toOffset = ([re, im], pixels) => [-pixels * im, -pixels * re];
export const fromOffset = ([x, y], pixels) => [-y / pixels, -x / pixels];
export const angleNear = (angle, previous) => angle + 2 * Math.PI * Math.round((previous - angle) / (2 * Math.PI));

export function limited(value, maximum) {
  const size = norm(value);
  return size <= maximum ? value : value.map(x => x * maximum / size);
}

export const firstSpecimen = [[0,.76],[.49,.34],[-.54,-.12],[.13,-.65],[.68,-.24],[-.38,.38]];
export const specimen = n => resample(firstSpecimen, n);
export const transform = (entries, factor) => entries.map(({ id, value }) => ({ id, value: product(value, factor) }));
