import { readdirSync } from "node:fs";
import { test } from "node:test";
import { checkWorkSpecification } from "../scripts/work-specification.mjs";

test("declared current work specifications resolve to Markdown files", () => {
  const works = new URL("../works/", import.meta.url);
  for (const work of readdirSync(works, { withFileTypes: true })) {
    if (work.isDirectory()) checkWorkSpecification(work.name);
  }
});
