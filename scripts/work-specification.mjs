import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";

// Keep editorial references out of the runtime bundle and check the same
// contract whether the caller selects one work or the entire collection.
const repository = new URL("../", import.meta.url);
export function checkWorkSpecification(id) {
  const directory = new URL(`works/${id}/`, repository);
  const { specification } = JSON.parse(readFileSync(new URL("work.json", directory), "utf8"));
  if (specification === undefined) return;
  assert.equal(typeof specification, "string", id);
  assert.match(specification, /^(?:production\/ideas\/(?:[\w-]+\/)+)?[\w-]+\.md$/, `${id}: ${specification}`);
  const entry = new URL(specification, specification.startsWith("production/") ? repository : directory);
  assert(statSync(entry, { throwIfNoEntry: false })?.isFile(), `${id}: ${specification}`);
}
