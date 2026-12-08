export const N=60;
export function initial(count=22){
 const order=Array.from({length:N},(_,i)=>i);let s=91;
 for(let i=N-1;i>0;i--){s=(1664525*s+1013904223)>>>0;const j=s%(i+1);[order[i],order[j]]=[order[j],order[i]];}
 return Array.from({length:N},(_,i)=>Number(order.slice(0,count).includes(i)));
}
export function step(row){
 const n=row.length,next=Array(n).fill(0);let moves=0;
 row.forEach((v,i)=>{if(v){const j=(i+1)%n;if(!row[j]){next[j]=1;moves++;}else next[i]=1;}});
 return {row:next,moves};
}
export const density=row=>row.reduce((a,b)=>a+b,0)/row.length;
export const limitingFlow=rho=>Math.min(rho,1-rho);

// Material position, unlike the position of a cluster tail.
export function carDestination(row, from) {
  if (!row[from]) return null;
  const next = (from + 1) % row.length;
  return row[next] ? from : next;
}

export function jamTails(row) {
  const n = row.length;
  return row.flatMap((car, index) => car && !row[(index + n - 1) % n] && row[(index + 1) % n] ? [index] : []);
}

// History is newest first; one genuine predecessor must exist for every
// car in every earlier row of this unedited, synchronous trajectory.
export function carTrail(history, current) {
  const trail = [current];
  for (const row of history.slice(1)) {
    const now = trail.at(-1);
    const previous = (now + row.length - 1) % row.length;
    trail.push(carDestination(row, previous) === now ? previous : now);
  }
  return trail;
}

// Trace a material car selected in a recorded row up to the present.
// The car's successors stay unique even when the selected site is a jam tail.
export function presentCar(history, age, cell) {
  let index = history[age]?.[cell] ? cell : null;
  for (let t = age; index !== null && t > 0; t--) index = carDestination(history[t], index);
  return index;
}
