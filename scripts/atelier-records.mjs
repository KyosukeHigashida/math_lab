import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

export const marker = "atelier.json";
const textFields = ["review", "improvements", "unresolved"];

export function loadAtelierRecord(directory) {
  const path = join(directory, marker);
  if (!existsSync(path)) return null;
  const record = JSON.parse(readFileSync(path, "utf8"));
  if (!record || !["new", "revision"].includes(record.kind)
    || typeof record.createdAt !== "string" || !/^\d{4}-\d\d-\d\dT/.test(record.createdAt)
    || !Number.isFinite(Date.parse(record.createdAt))
    || !/^[a-f0-9]{40}$/.test(record.revision)
    || (record.pr !== undefined && (!Number.isSafeInteger(record.pr) || record.pr <= 0))
    || textFields.some(key => typeof record[key] !== "string" || !record[key].trim())) {
    throw new Error(`Invalid Atelier record: ${path}`);
  }
  return record;
}

export function assertProductionWorks(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (entry.isDirectory() && existsSync(join(directory, entry.name, marker))) {
      throw new Error(`Atelier work cannot enter production: ${entry.name}`);
    }
  }
}
