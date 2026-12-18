#!/bin/bash
# Alle Suiten nacheinander; Ergebnis je Suite: letzte Zeile
cd "$(dirname "$0")/.."
for t in test/smoke.js test/hot.js test/cloud.js test/full.js test/levels.js test/match.js test/botcalib.js test/dblmax.js test/round3.js qa/logic.js qa/flow.js qa/memory.js qa/contrast.js qa/match_logic.js qa/match_ui.js qa/touch3.js qa/fit3.js qa/ux3.js qa/ux.js qa/ux2.js; do
  out=$(timeout 1500 node $t 2>&1); rc=$?
  echo "$t rc=$rc :: $(echo "$out" | grep -v '^\s*$' | tail -1)"
  [ $rc -ne 0 ] && echo "$out" | grep -E "FAIL|Error|ABBRUCH" | head -8
done
python3 qa/alt_check.py | head -1
