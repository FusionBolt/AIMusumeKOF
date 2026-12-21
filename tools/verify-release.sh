#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p qa dist
run() {
   local name="$1"; shift
   printf '[%s] %s\n' "$(date -u +%H:%M:%S)" "$name"
   if ! "$@" >"qa/release-${name}.log" 2>&1; then
      tail -40 "qa/release-${name}.log"
      exit 1
   fi
}
run build python3 build.py
run rules node --test tests/rules.test.cjs tests/geometry-routes.test.cjs
run hit_geometry node tests/geometry-browser.cjs dist/start.html
run all8_combos node tests/roster-all.cjs
run all8_crouch node tests/crouch-all.cjs
run local_cpu_touch node tests/browser.cjs dist/start.html
run gameplay_video node tests/record-v2.cjs
run roster_evidence python3 tools/roster-sheet.py
run hit_evidence python3 tools/hit-proof-sheet.py
run package python3 pack.py
cat qa/release-package.log
ls -lh dist/*.mp4 dist/*.jpg
