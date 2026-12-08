export function matrix(a,b,order='xy') {
  if (![a,b].every(Number.isFinite) || !['xy','yx'].includes(order)) throw new RangeError('Invalid shear');
  // Column vectors: the rightmost factor acts first.
  return order==='xy' ? [1,a,b,1+a*b] : [1+a*b,a,b,1];
}
export function apply([a,b,c,d],[x,y]) {return [a*x+b*y,c*x+d*y];}
export function determinant([a,b,c,d]) {return a*d-b*c;}
export function cell(m,x=0,y=0) {return [[x,y],[x+1,y],[x+1,y+1],[x,y+1]].map(p=>apply(m,p));}

export function multiply([a, b, c, d], [e, f, g, h]) {
  return [a * e + b * g, a * f + b * h, c * e + d * g, c * f + d * h];
}

export function composeShears(operations, progress = operations.length) {
  let result = [1, 0, 0, 1];
  for (const [i, operation] of operations.entries()) {
    const fraction = Math.max(0, Math.min(1, progress - i));
    const amount = operation.amount * fraction;
    const step = operation.axis === 'x' ? [1, amount, 0, 1] : [1, 0, amount, 1];
    result = multiply(step, result);
  }
  return result;
}

export function shearHandle(operations, index) {
  const chosen = operations[index];
  const at = amount => composeShears(operations.map((operation, i) => i === index ? { ...operation, amount } : operation));
  const initial = at(0), complete = at(1);
  const candidates = (chosen.axis === 'x' ? [[0, 1], [1, 0]] : [[1, 0], [0, 1]]).map(vertex => {
    const base = apply(initial, vertex);
    const full = apply(complete, vertex);
    return { base, direction: full.map((value, i) => value - base[i]) };
  });
  return candidates.reduce((best, candidate) => Math.hypot(...candidate.direction) > Math.hypot(...best.direction) ? candidate : best);
}
