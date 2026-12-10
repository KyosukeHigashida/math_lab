#!/usr/bin/env bash
set -euo pipefail
gallery="https://${ATELIER_HOST:?}"
team="https://${ACCESS_TEAM:?}"

deny() {
  local headers status location
  headers=$(mktemp)
  status=$(curl --max-time 20 -sS -D "$headers" -o /dev/null -w '%{http_code}' "$1")
  location=$(awk 'tolower($1)=="location:" {gsub(/\r/,"",$2); print $2}' "$headers")
  rm -f "$headers"
  case "$status" in
    401|403) ;;
    302|303) [[ "$location" == "$team/"* || "$location" == "$gallery/cdn-cgi/access/"* || "$location" == /cdn-cgi/access/* ]] ;;
    *) printf 'Unexpected unauthenticated response %s for %s\n' "$status" "$1" >&2; return 1 ;;
  esac
}

auth=(-H "CF-Access-Client-Id: ${ATELIER_ACCESS_ID:?}" -H "CF-Access-Client-Secret: ${ATELIER_ACCESS_SECRET:?}")
get() { curl --max-time 30 -fsS "${auth[@]}" "$gallery$1"; }
for path in / /assets/lab.css /atelier-works.json /atelier-revision.txt; do deny "$gallery$path"; done
get /atelier-revision.txt | diff - dist-atelier/atelier-revision.txt
get /atelier-works.json | diff - dist-atelier/atelier-works.json
get / | cmp - dist-atelier/index.html
echo "Atelier: $gallery/" >> "$GITHUB_STEP_SUMMARY"
for id in $(node -p 'Object.keys(require("./dist-atelier/atelier-works.json")).join(" ")'); do
  for path in "works/$id/" "works/$id/view.js" "works/$id/preview.png"; do
    file="dist-atelier/$path"
    [[ "$path" != */ ]] || file="${file}index.html"
    [[ -f "$file" ]] || continue
    deny "$gallery/$path"
    get "/$path" | cmp - "$file"
  done
  echo "- $gallery/works/$id/" >> "$GITHUB_STEP_SUMMARY"
done
