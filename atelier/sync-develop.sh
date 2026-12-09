#!/usr/bin/env bash
set -euo pipefail

[[ -z "$(git status --porcelain)" && "$(git rev-parse HEAD)" == "$(git rev-parse origin/develop)" &&
   "$(git symbolic-ref --short HEAD)" == sync/main-* ]] ||
  { echo "Start on a clean sync/main-* branch at origin/develop." >&2; exit 1; }
git merge --no-edit origin/main

# Remove a marker only when the complete work and gallery preview are in main.
for record in works/*/atelier.json; do
  [[ -f "$record" ]] || continue
  work=${record%/atelier.json}
  slug=${work#works/}
  if git cat-file -e "origin/main:$work/work.json" 2>/dev/null &&
      git diff --quiet origin/main HEAD -- "$work" "assets/gallery-previews/$slug.jpg" ":(exclude)$record"; then
    git rm -- "$record"
  fi
done
if ! git diff --cached --quiet; then
  git commit -m "Clear Atelier markers for released works"
fi
