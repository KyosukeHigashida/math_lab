export const letters = ["a", "A", "b", "B"];
export const inverse = (w) =>
  [...w]
    .reverse()
    .map((c) => (c === c.toLowerCase() ? c.toUpperCase() : c.toLowerCase()));
export const compose = (p, q) => q.map((i) => p[i]);
export function normal(word, mode) {
  if (!word.every((c) => letters.includes(c))) throw Error("Unknown generator");
  if (mode === "free") {
    const s = [];
    for (const c of word) {
      if (s.at(-1) === inverse([c])[0]) s.pop();
      else s.push(c);
    }
    return s;
  }
  if (mode === "abelian" || mode === "torus") {
    const v = [0, 0];
    for (const c of word)
      v[c.toLowerCase() === "a" ? 0 : 1] += c === c.toLowerCase() ? 1 : -1;
    return mode === "torus" ? v.map((x) => ((x % 3) + 3) % 3) : v;
  }
  if (mode === "product") {
    const s = [];
    for (const c of word) {
      const t = c.toLowerCase(),
        m = t === "a" ? 3 : 2,
        e = c === t ? 1 : m - 1;
      if (s.at(-1)?.[0] === t) {
        s[s.length - 1][1] = (s.at(-1)[1] + e) % m;
        if (!s.at(-1)[1]) s.pop();
      } else s.push([t, e]);
    }
    return s;
  }
  if (mode === "s3") {
    let p = [0, 1, 2];
    for (const c of word)
      p = compose(
        p,
        { a: [1, 2, 0], A: [2, 0, 1], b: [1, 0, 2], B: [1, 0, 2] }[c],
      );
    return p;
  }
  throw Error("Unknown quotient");
}
export const key = (w, m) => JSON.stringify(normal(w, m));
export const equal = (u, v, m) => key(u, m) === key(v, m);
export function graph(mode, radius = 2) {
  return graphFrom([], mode, radius);
}

export function graphFrom(origin, mode, radius = 2) {
  const nodes = [{ word: [...origin], distance: 0, key: key(origin, mode), walk: [] }],
    edges = [],
    seen = new Map([[nodes[0].key, 0]]);
  for (const node of nodes) {
    for (const c of letters) {
      const w = [...node.word, c],
        k = key(w, mode);
      if (
        !seen.has(k) &&
        node.distance >= radius &&
        !["s3", "torus"].includes(mode)
      )
        continue;
      if (!seen.has(k)) {
        seen.set(k, nodes.length);
        nodes.push({ word: w, distance: node.distance + 1, key: k, walk: [...node.walk, c] });
      }
      edges.push({ from: seen.get(node.key), to: seen.get(k), letter: c });
    }
  }
  return { nodes, edges };
}
// Cayley edges are directed and generator-labelled even when endpoints agree.
export function quotientClasses(source, mode) {
  const vertices = new Map(), edges = new Map();
  function add(table, label, item) {
    if (!table.has(label)) table.set(label, []);
    table.get(label).push(item);
  }
  source.nodes.forEach((node, index) => add(vertices, key(node.word, mode), index));
  source.edges.forEach(edge => {
    if (edge.letter === edge.letter.toLowerCase()) {
      add(edges, JSON.stringify([key(source.nodes[edge.from].word, mode), edge.letter]), edge);
    }
  });
  return {
    vertices: [...vertices.values()].filter(group => group.length > 1),
    edges: [...edges.values()].filter(group => group.length > 1),
  };
}

export function tex(w, mode) {
  const n = normal(w, mode);
  if (mode === "abelian" || mode === "torus") return `(${n.join(",")})`;
  if (mode === "s3")
    return `\\begin{pmatrix}1&2&3\\\\${n.map((x) => x + 1).join("&")}\\end{pmatrix}`;
  if (mode === "product")
    return n.length
      ? n.map(([c, e]) => (e === 1 ? c : `${c}^{${e}}`)).join("")
      : "e";
  return wordTex(n);
}
export const wordTex = (w) =>
  w.length
    ? w
        .map((c) => (c === c.toLowerCase() ? c : `${c.toLowerCase()}^{-1}`))
        .join("")
    : "e";
