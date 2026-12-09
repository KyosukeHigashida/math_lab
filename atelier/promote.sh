#!/usr/bin/env bash
set -euo pipefail

slug=${1:-}
approved=${2:-}
[[ $# == 2 && "$slug" =~ ^[a-z0-9]+(-[a-z0-9]+)*$ && "$approved" =~ ^[a-f0-9]{40}$ ]] ||
  { echo "Usage: bash atelier/promote.sh WORK_SLUG APPROVED_DEVELOP_SHA" >&2; exit 2; }
[[ -z "$(git status --porcelain)" && "$(git rev-parse HEAD)" == "$(git rev-parse origin/main)" ]] ||
  { echo "Start from a clean release branch at origin/main." >&2; exit 1; }
[[ "$(git symbolic-ref --short HEAD)" == release/"$slug"* ]] ||
  { echo "Use a release/$slug branch." >&2; exit 1; }
git merge-base --is-ancestor "$approved" origin/develop
work="works/$slug"
preview="assets/gallery-previews/$slug.jpg"
git cat-file -e "$approved:$work/atelier.json"
git cat-file -e "$approved:$work/work.json"
git restore --source="$approved" --worktree --staged -- "$work"
git rm -f -- "$work/atelier.json"
if git cat-file -e "$approved:$preview" 2>/dev/null || git ls-files --error-unmatch -- "$preview" >/dev/null 2>&1; then
  git restore --source="$approved" --worktree --staged -- "$preview"
fi
git diff --cached --stat
