import { existsSync } from "node:fs";
import { join } from "node:path";

export const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function workSlugs(args) {
  if (!args.length) throw new Error("Specify at least one work slug.");
  for (const id of args) {
    if (!slugPattern.test(id) || !existsSync(join("works", id, "work.json"))) {
      throw new Error(`Unknown work slug: ${id}`);
    }
  }
  return [...new Set(args)].sort();
}
