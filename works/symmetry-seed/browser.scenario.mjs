import { check } from './browser-check.mjs';

// Reuse the author's existing operations without changing the work or test.
export default async function ({ page }) {
  await check(page);
}
