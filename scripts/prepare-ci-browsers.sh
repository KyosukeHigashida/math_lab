#!/usr/bin/env bash
set -euo pipefail

# Keep Playwright's normal system libraries and fonts. Neither installation
# reads the other's output, so prepare the pinned headless browsers in parallel.
time npx playwright install --only-shell "$@" &
browser_install=$!
status=0
time npx playwright install-deps "$@" || status=$?
wait "$browser_install" || status=$?
exit "$status"
