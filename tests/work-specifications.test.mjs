import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { test } from "node:test";

test("declared current work specifications resolve to Markdown files", () => {
  const works = new URL("../works/", import.meta.url);
  const repository = new URL("../", import.meta.url);
  for (const work of readdirSync(works, { withFileTypes: true })) {
    if (!work.isDirectory()) continue;
    const directory = new URL(`${work.name}/`, works);
    const { specification } = JSON.parse(readFileSync(new URL("work.json", directory), "utf8"));
    if (specification === undefined) continue;
    assert.equal(typeof specification, "string", work.name);
    assert.match(specification, /^(?:production\/ideas\/(?:[\w-]+\/)+)?[\w-]+\.md$/, work.name);
    const entry = new URL(specification, specification.startsWith("production/") ? repository : directory);
    assert(statSync(entry, { throwIfNoEntry: false })?.isFile(), `${work.name}: ${specification}`);
  }
});
