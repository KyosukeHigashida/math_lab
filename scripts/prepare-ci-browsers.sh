#!/usr/bin/env bash
set -euo pipefail

# The runner uses Playwright's pinned headless shell, not the headed Chromium build.
time npx playwright install --only-shell "$@"

check_launch() {
  node --input-type=module - "$@" <<'JS'
import { chromium, firefox } from "playwright";

const engines = { chromium, firefox };
for (const name of process.argv.slice(2)) {
  const browser = await engines[name].launch({ timeout: 15_000 });
  await browser.close();
  console.log(`Browser launch confirmed: ${name}`);
}
JS
}

# Hosted Ubuntu already has the required libraries on many images. Install the
# normal dependencies if a new image cannot launch either pinned browser.
if ! time check_launch "$@"; then
  echo "Browser launch failed on the runner image; installing Playwright system dependencies."
  time npx playwright install-deps "$@"
  time check_launch "$@"
fi
