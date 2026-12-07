import { access } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export async function discoverScenarios(worksDir, ids) {
  const scenarios = new Map();
  for (const id of ids) {
    const path = join(worksDir, id, 'browser.scenario.mjs');
    try { await access(path); }
    catch (error) { if (error.code === 'ENOENT') continue; throw error; }
    const module = await import(pathToFileURL(path).href);
    if (typeof module.default !== 'function') throw Error(`${id}: browser.scenario.mjs must default-export an async scenario function`);
    scenarios.set(id, module.default);
  }
  return scenarios;
}

export async function runScenario(scenario, context, timeoutMs = 20000) {
  let timer;
  try {
    await Promise.race([
      Promise.resolve().then(() => scenario(context)),
      new Promise((_, reject) => { timer = setTimeout(() => reject(Error(`${context.id}: browser scenario timed out (${timeoutMs}ms)`)), timeoutMs); }),
    ]);
  } finally { clearTimeout(timer); }
}
