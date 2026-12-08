export const N=24;
export function random(seed=17){let s=seed>>>0;return ()=>{s=(1664525*s+1013904223)>>>0;return s/4294967296;};}
export function initial(n=N){return Array.from({length:n*n},(_,i)=>((Math.floor(i/n)+i%n)%2?1:-1));}
export function neighbors(i,n=N){const x=i%n,y=Math.floor(i/n);return [y*n+(x+1)%n,y*n+(x+n-1)%n,((y+1)%n)*n+x,((y+n-1)%n)*n+x];}
export const delta=(a,i,n=N)=>(2*a[i]*neighbors(i,n).reduce((s,j)=>s+a[j],0)) || 0;
export function energy(a,n=N){return a.reduce((s,v,i)=>s-v*(a[Math.floor(i/n)*n+(i%n+1)%n]+a[((Math.floor(i/n)+1)%n)*n+i%n]),0);}
export function sweep(a,t,rng,n=N){const b=[...a];let accepted=0;for(let k=0;k<n*n;k++){const i=Math.floor(rng()*b.length),d=delta(b,i,n),u=rng();if(d<=0||(t>0&&u<Math.exp(-d/t))){b[i]*=-1;accepted++;}}return {board:b,accepted};}
export const magnetization=a=>a.reduce((s,v)=>s+v,0)/a.length;

export const FIELD_SIZE = 112;

// A deliberately drawn domain, with a reproducible sprinkle of contrary spins.
export function seedField(n = FIELD_SIZE) {
  const rng = random(113);
  return Array.from({ length: n * n }, (_, i) => {
    const x = (i % n + .5) / n - .5;
    const y = (Math.floor(i / n) + .5) / n - .5;
    const angle = Math.atan2(y, x);
    const boundary = .29 + .047 * Math.cos(3 * angle) + .022 * Math.sin(5 * angle);
    const spin = Math.hypot(x, y) < boundary ? 1 : -1;
    return rng() < .13 ? -spin : spin;
  });
}

export function nextProposal(rng, n = FIELD_SIZE) {
  return { index: Math.floor(rng() * n * n), chance: rng() };
}

export function decideProposal(board, temperature, { index, chance }, n = FIELD_SIZE) {
  const change = delta(board, index, n);
  const probability = change <= 0 ? 1 : temperature > 0 ? Math.exp(-change / temperature) : 0;
  return { change, probability, accepted: chance < probability };
}

export function applyProposal(boards, temperatures, proposal, n = FIELD_SIZE) {
  for (let b = 0; b < boards.length; b++) {
    if (decideProposal(boards[b], temperatures[b], proposal, n).accepted) boards[b][proposal.index] *= -1;
  }
}

export function updateBoth(boards, temperatures, rng, proposals, n = FIELD_SIZE) {
  for (let k = 0; k < proposals; k++) applyProposal(boards, temperatures, nextProposal(rng, n), n);
}

export function brushCells(from, to, radius, n = FIELD_SIZE) {
  const cells = new Set();
  const steps = Math.max(1, Math.abs(to.x - from.x), Math.abs(to.y - from.y));
  for (let step = 0; step <= steps; step++) {
    const x = Math.round(from.x + (to.x - from.x) * step / steps);
    const y = Math.round(from.y + (to.y - from.y) * step / steps);
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        if (dx * dx + dy * dy <= radius * radius) {
          const wrappedX = (x + dx + n) % n;
          const wrappedY = (y + dy + n) % n;
          cells.add(wrappedY * n + wrappedX);
        }
      }
    }
  }
  return cells;
}
