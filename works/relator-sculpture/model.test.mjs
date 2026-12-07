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
