export function matrix(a,b,order='xy') {
  if (![a,b].every(Number.isFinite) || !['xy','yx'].includes(order)) throw new RangeError('Invalid shear');
  // Column vectors: the rightmost factor acts first.
  return order==='xy' ? [1,a,b,1+a*b] : [1+a*b,a,b,1];
}
export function apply([a,b,c,d],[x,y]) {return [a*x+b*y,c*x+d*y];}
export function determinant([a,b,c,d]) {return a*d-b*c;}
export function cell(m,x=0,y=0) {return [[x,y],[x+1,y],[x+1,y+1],[x,y+1]].map(p=>apply(m,p));}
