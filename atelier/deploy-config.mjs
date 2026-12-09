import { writeFileSync } from "node:fs";

const required = (name, pattern) => {
  const value = process.env[name];
  if (!value || !pattern.test(value)) throw new Error(`Invalid setting: ${name}`);
  return value;
};
const ATELIER_HOST = required("ATELIER_HOST", /^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/);
const ACCESS_TEAM = required("ACCESS_TEAM", /^[a-z0-9-]+\.cloudflareaccess\.com$/);
const ATELIER_AUD = required("ATELIER_AUD", /^[a-f0-9]{64}$/);
const config = {
  name: "math-lab-atelier",
  main: "./worker.mjs",
  compatibility_date: "2026-12-01",
  workers_dev: false,
  preview_urls: false,
  routes: [{ pattern: ATELIER_HOST, custom_domain: true }],
  assets: { directory: "../dist-atelier", binding: "ASSETS", run_worker_first: true, html_handling: "force-trailing-slash" },
  vars: { ATELIER_HOST, ACCESS_TEAM, ATELIER_AUD },
};
writeFileSync(new URL("./wrangler.generated.json", import.meta.url), JSON.stringify(config, null, 2));
