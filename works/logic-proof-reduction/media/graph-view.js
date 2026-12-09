import { spaceLayers } from './reduction-space.js';

export function graphMarkup(space, current, visited, traversed) {
  const ranks = spaceLayers(space);
  const columns = [];
  const positions = new Map();
  space.vertices.forEach(vertex => (columns[ranks[vertex.id]] ??= []).push(vertex));
  const height = Math.max(98, Math.max(...columns.map(col=>col.length))*61+14);
  const width = Math.max(140,columns.length*90+18);
  for (const [rank,column] of columns.entries()) {
    column.forEach((vertex,i) => positions.set(vertex.id,{x:53+rank*90,y:height/2+(i-(column.length-1)/2)*61}));
  }
  const parallel = new Map();
  const paths = space.edges.map(edge => {
    const a = positions.get(edge.from), b = positions.get(edge.to);
    const key = edge.from+':'+edge.to;
    const degree = parallel.get(key) ?? 0;
    parallel.set(key,degree+1);
    const extra = degree === 0 ? 0 : (degree%2 ? -1 : 1)*Math.ceil(degree/2)*21;
    const x1 = a.x+19, x2 = b.x-22, mid = (x1+x2)/2;
    return `<path data-edge="${edge.id}" data-from="${edge.from}" data-to="${edge.to}" data-traversed="${traversed.has(edge.id)}"
      d="M${x1} ${a.y} C${mid} ${a.y+extra} ${mid} ${b.y+extra} ${x2} ${b.y}" marker-end="url(#pr-direction)"/>`;
  });
  const labels = space.vertices.map(vertex=>{
    const {x,y} = positions.get(vertex.id);
    return `<button type="button" data-vertex="${vertex.id}" data-visited="${visited.has(vertex.id)}" data-normal="${vertex.normal}"
      aria-current="${vertex.id===current}" aria-label="証明 ${vertex.id+1}、${vertex.size} 部分${vertex.normal?'、正規形':''}${vertex.partial?'、未探索の枝あり':''}"
      style="left:${x}px;top:${y}px"><span>${vertex.size}</span><small aria-hidden="true">${vertex.normal ? '✓' : vertex.partial ? '…' : ''}</small></button>`;
  });
  return `<div class="pr-graph-plane" style="width:${width}px;height:${height}px">
    <svg width="${width}" height="${height}" aria-hidden="true"><defs><marker id="pr-direction" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
      <path d="M1 0 L5 3 L1 6" fill="none" stroke="currentColor"/></marker></defs>${paths.join('')}</svg>${labels.join('')}</div>`;
}
