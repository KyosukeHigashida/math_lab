import { alphaKey, redexes, reduce, walk } from '../model.js';

export const proofKey = term => JSON.stringify(alphaKey(term));

export function reductionSpace(initial, limit = 48) {
  const vertices = [];
  const edges = [];
  const byKey = new Map();
  function locate(term) {
    const key = proofKey(term);
    if (!byKey.has(key)) {
      const vertex = { id:vertices.length, term, size:walk(term).length, normal:!redexes(term).length };
      vertices.push(vertex);
      byKey.set(key,vertex);
    }
    return byKey.get(key);
  }
  function connect(from, path, term) {
    const to = locate(term);
    let edge = edges.find(edge => edge.from===from && edge.to===to.id && edge.path===path);
    if (!edge) {
      edge = { id:edges.length, from, to:to.id, path };
      edges.push(edge);
    }
    return edge;
  }
  locate(initial);
  for (let i=0;i<vertices.length;i++) {
    const vertex = vertices[i];
    for (const path of redexes(vertex.term)) {
      const term = reduce(vertex.term,path).term;
      if (vertices.length >= limit && !byKey.has(proofKey(term))) {
        vertex.partial = true;
      } else connect(i,path,term);
    }
  }
  const complete = !vertices.some(vertex => vertex.partial);
  return { vertices,edges,connect,locate,complete };
}

export function spaceLayers(space) {
  const layers = Array(space.vertices.length).fill(0);
  const incoming = Array(space.vertices.length).fill(0);
  const outgoing = space.vertices.map(()=>[]);
  for (const edge of space.edges) {
    incoming[edge.to]++;
    outgoing[edge.from].push(edge);
  }
  const queue = space.vertices.filter(vertex=>!incoming[vertex.id]).map(vertex=>vertex.id);
  for (let i=0;i<queue.length;i++) {
    const id = queue[i];
    for (const {to} of outgoing[id]) {
      layers[to] = Math.max(layers[to],layers[id]+1);
      if (!--incoming[to]) queue.push(to);
    }
  }
  return layers;
}

export function nextRedex(term, inner) {
  const choices = redexes(term);
  return inner ? choices.find(path=>!choices.some(other=>other!==path && other.startsWith(path))) : choices[0];
}

export function pathRange(space) {
  if (!space.complete) return null;
  const layers = spaceLayers(space);
  const shortest = Array(space.vertices.length).fill(Infinity);
  const longest = Array(space.vertices.length).fill(-Infinity);
  shortest[0]=0;
  longest[0]=0;
  for (const vertex of [...space.vertices].sort((a,b)=>layers[a.id]-layers[b.id])) {
    for (const edge of space.edges.filter(edge=>edge.from===vertex.id)) {
      shortest[edge.to]=Math.min(shortest[edge.to],shortest[vertex.id]+1);
      longest[edge.to]=Math.max(longest[edge.to],longest[vertex.id]+1);
    }
  }
  const final=space.vertices.filter(vertex=>vertex.normal);
  return [Math.min(...final.map(vertex=>shortest[vertex.id])),Math.max(...final.map(vertex=>longest[vertex.id]))];
}
