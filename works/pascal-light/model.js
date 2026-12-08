export function rows(count=64,mod=2){const out=[[1]];for(let n=1;n<count;n++){const prev=out.at(-1);out.push(Array.from({length:n+1},(_,k)=>((prev[k-1]||0)+(prev[k]||0))%mod));}return out;}
export function lucasNonzero(n,p){let product=1;do{product*=n%p+1;n=Math.floor(n/p);}while(n);return product;}

export function parentCells(row, column) {
  if (row <= 0) return [];
  return [column - 1, column]
    .filter((index) => index >= 0 && index < row)
    .map((index) => ({ row: row - 1, column: index }));
}

// Keep distinct edges when two children share a parent; they are
// separate uses of the same term in the recurrence.
export function ancestryLayers(row, column, depth) {
  let cells = [{ row, column }];
  const layers = [];
  for (let generation = 0; generation < depth && cells.length && cells[0].row > 0; generation++) {
    const next = new Map();
    const edges = [];
    for (const child of cells) {
      for (const parent of parentCells(child.row, child.column)) {
        next.set(parent.column, parent);
        edges.push({ child, parent });
      }
    }
    layers.push(edges);
    cells = [...next.values()];
  }
  return layers;
}

// Lucas's theorem applies because the requested base is prime.
export function lucasFactors(row, column, prime) {
  const small = rows(prime, prime);
  const factors = [];
  let weight = 1;
  do {
    const n = row % prime;
    const k = column % prime;
    factors.push({ n, k, weight, value: small[n][k] ?? 0 });
    row = Math.floor(row / prime);
    column = Math.floor(column / prime);
    weight *= prime;
  } while (row || column);
  return factors;
}

export function lucasBlock(row, column, prime, place) {
  const factors = lucasFactors(row, column, prime);
  const size = factors[place].weight;
  const rowStart = Math.floor(row / size) * size;
  const columnStart = Math.floor(column / size) * size;
  const multiplier = factors.slice(place).reduce((product, factor) => product * factor.value % prime, 1);
  return { size, rowStart, columnStart, multiplier };
}
