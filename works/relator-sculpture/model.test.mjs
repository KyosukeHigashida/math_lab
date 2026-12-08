import test from "node:test";
import assert from "node:assert/strict";
import {
  letters,
  inverse,
  normal,
  key,
  equal,
  graph,
  compose,
} from "./model.js";
const modes = ["free", "abelian", "torus", "product", "s3"];
let words = [[]];
for (let k = 0; k < 3; k++)
  words.push(
    ...words
      .filter((w) => w.length === k)
      .flatMap((w) => letters.map((c) => [...w, c])),
  );
test("inverse laws, reductions, quotient products and finite orders", () => {
  for (const m of modes)
    for (const w of words) {
      assert(equal([...w, ...inverse(w)], [], m));
      for (const c of letters) {
        const reduced = normal(w, "free");
        assert.equal(key([...w, c], m), key([...reduced, c], m));
      }
    }
  assert.equal(graph("torus").nodes.length, 9);
  assert.equal(graph("s3").nodes.length, 6);
  assert(!equal(["a", "b"], ["b", "a"], "s3"));
  for (const m of ["abelian", "torus"])
    assert(equal(["a", "b"], ["b", "a"], m));
  for (const m of ["product", "s3"]) {
    assert(equal(["a", "a", "a"], [], m));
    assert(equal(["b", "b"], [], m));
  }
  assert(equal(["a", "b", "a", "b"], [], "s3"));
  assert(!equal(["a", "b", "a", "b"], [], "product"));
});
test("relations remain valid inside arbitrary left and right contexts (normal closure)", () => {
  for (const [m, r] of [
    ["abelian", ["a", "b", "A", "B"]],
    ["torus", ["a", "a", "a"]],
    ["torus", ["b", "b", "b"]],
    ["product", ["a", "a", "a"]],
    ["s3", ["a", "b", "a", "b"]],
  ])
    for (const u of words)
      for (const v of words.slice(0, 21))
        assert(equal([...u, ...r, ...v], [...u, ...v], m));
  for (const u of words)
    for (const v of words.slice(0, 21))
      assert.deepEqual(
        normal([...u, ...v], "s3"),
        compose(normal(u, "s3"), normal(v, "s3")),
      );
});

test("every visible Cayley edge has its inverse, including the radius boundary", () => {
  for (const m of modes) {
    const g = graph(m);
    for (const e of g.edges)
      assert(
        g.edges.some(
          (f) =>
            f.from === e.to &&
            f.to === e.from &&
            f.letter === inverse([e.letter])[0],
        ),
      );
  }
});

test("each specified quotient preserves products and inverses of normal forms", () => {
  function representative(word, mode) {
    const n = normal(word, mode);
    if (mode === "free") return n;
    if (mode === "abelian")
      return n.flatMap((power, i) =>
        Array(Math.abs(power)).fill(power < 0 ? ["A", "B"][i] : ["a", "b"][i]),
      );
    if (mode === "product")
      return n.flatMap(([letter, power]) => Array(power).fill(letter));
    throw Error("Unexpected source group");
  }
  for (const [from, to] of [
    ["free", "abelian"],
    ["abelian", "torus"],
    ["free", "product"],
    ["product", "s3"],
  ]) {
    for (const u of words) {
      const image = representative(u, from);
      assert.equal(key(inverse(image), to), key(inverse(u), to));
      for (const v of words.slice(0, 21)) {
        assert.equal(
          key(representative([...u, ...v], from), to),
          key([...image, ...representative(v, from)], to),
        );
      }
    }
  }
});

test("a translated Cayley neighborhood preserves paths beyond the initial ball", async () => {
  const { graphFrom } = await import("./model.js");
  const origin = Array(11).fill("a");
  const local = graphFrom(origin, "free", 3);
  assert.deepEqual(local.nodes[0].word, origin);
  assert.equal(local.nodes.length, 53);
  for (const letter of letters) {
    const edge = local.edges.find(e => e.from === 0 && e.letter === letter);
    assert(edge);
    assert.equal(local.nodes[edge.to].key, key([...origin, letter], "free"));
  }
});

test("quotient classes identify directed edges with the same source image and generator", async () => {
  const { graphFrom, quotientClasses } = await import("./model.js");
  const local = graphFrom(Array(7).fill("a"), "free", 3);
  for (const mode of ["abelian", "product"]) {
    const quotient = graphFrom(local.nodes[0].word, mode, 3);
    assert(local.nodes.every(n => quotient.nodes.some(q => q.key === key(n.word, mode))));
    const groups = quotientClasses(local, mode);
    assert(groups.vertices.length && groups.edges.length);
    for (const members of groups.edges) {
      const first = members[0];
      assert(members.every(edge => edge.letter === first.letter &&
        key(local.nodes[edge.from].word, mode) === key(local.nodes[first.from].word, mode) &&
        key(local.nodes[edge.to].word, mode) === key(local.nodes[first.to].word, mode)));
    }
  }
});

test("finite worlds enumerate the same complete groups from any walking anchor", async () => {
  const { graphFrom } = await import("./model.js");
  const anchor = [..."abAbaB"];
  for (const [mode, order] of [["torus", 9],["s3", 6]]) {
    const local = graphFrom(anchor, mode, 1);
    assert.equal(local.nodes.length, order);
    assert.equal(local.edges.length, order*letters.length);
    assert.deepEqual(new Set(local.nodes.map(node=>node.key)),new Set(graph(mode).nodes.map(node=>node.key)));
  }
  const window = graphFrom(anchor,"free",3);
  const outside = [...anchor,..."aaaa"];
  assert(!window.nodes.some(node => node.key === key(outside,"free")));
  assert(graphFrom(outside,"free",3).nodes.some(node=>node.key===key(outside,"free")));
});
