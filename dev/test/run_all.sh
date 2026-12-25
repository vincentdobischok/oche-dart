#!/bin/bash
# Alle Suiten nacheinander. Exitcode ≠ 0, sobald eine Suite fehlschlägt (Exitcode oder FAIL-Zeile).
# Aufruf: dev/test/run_all.sh [quick|ux]   (quick = ohne die langen UX-Matrizen, ux = nur diese)
# Optional: OCHE_HTML=<pfad> testet eine andere gebaute Datei (Standard: dev/dist/artifact.html).
cd "$(dirname "$0")/.."
SUITES="test/unit_checkout.js test/smoke.js test/hot.js test/cloud.js test/full.js test/levels.js test/match.js test/botcalib.js test/dblmax.js test/round3.js
  test/phase_a.js test/qa_phase_a.js test/phase_b.js test/qa_phase_b.js test/phase_c.js test/qa_phase_c.js test/phase_d.js test/qa_phase_d.js test/phase_e.js test/qa_phase_e.js test/phase_f.js test/qa_phase_f.js test/phase_g.js test/qa_phase_g.js test/phase_h.js test/qa_phase_h.js test/phase_h3.js test/qa_phase_h3.js test/phase_i.js test/qa_phase_i.js test/phase_j.js test/qa_phase_j.js test/phase_k.js test/qa_phase_k.js test/phase_h4.js test/qa_phase_h4.js test/phase_m.js test/qa_phase_m.js test/migrate_agg.js test/team.js test/pwa.js
  qa/logic.js qa/flow.js qa/memory.js qa/contrast.js qa/match_logic.js qa/match_ui.js qa/touch3.js qa/fit3.js
  qa/repro_dd.js qa/sanity.js qa/fuzz_engine.js qa/fuzz_reload.js qa/fuzz_ui.js"
UX="qa/ux3.js qa/ux.js qa/ux2.js qa/ux_b.js"
case "${1:-}" in
  quick) ;;                       # ohne die langen UX-Matrizen
  ux) SUITES="$UX" ;;             # nur die UX-Matrizen (CI-Shard)
  *) SUITES="$SUITES $UX" ;;
esac
fail=0; failed=""
mkdir -p qa/out
for t in $SUITES; do
  [ -f "$t" ] || { echo "$t FEHLT"; fail=1; failed="$failed $t"; continue; }
  s=$(date +%s)
  out=$(timeout 1500 node "$t" 2>&1); rc=$?
  echo "$out" > "qa/out/$(basename "$t" .js).log"
  if [ $rc -eq 0 ] && echo "$out" | grep -qE '^(FAIL|ABBRUCH)'; then rc=99; fi
  echo "$t rc=$rc ($(( $(date +%s) - s ))s) :: $(echo "$out" | grep -v '^\s*$' | tail -1)"
  if [ $rc -ne 0 ]; then fail=1; failed="$failed $t"; echo "$out" | grep -E "FAIL|Error|ABBRUCH" | head -8; fi
done
[ "${1:-}" = "ux" ] && { [ $fail -ne 0 ] && { echo "FEHLGESCHLAGEN:$failed"; exit 1; }; echo "ALLES GRÜN"; exit 0; }
alt=$(python3 qa/alt_check.py); rc=$?
echo "qa/alt_check.py rc=$rc :: $(echo "$alt" | head -1)"
[ $rc -ne 0 ] && { fail=1; failed="$failed qa/alt_check.py"; }
for f in test/sql_konten.sh test/sql_konten_h3.sh test/sql_konten_h4.sh test/sql_qa_h4.sh; do
  sql=$(bash $f); rc=$?
  echo "$f rc=$rc :: $(echo "$sql" | tail -1)"
  [ $rc -ne 0 ] && { fail=1; failed="$failed $f"; echo "$sql" | grep FAIL | head -8; }
done
if [ $fail -ne 0 ]; then echo "FEHLGESCHLAGEN:$failed"; exit 1; fi
echo "ALLES GRÜN"
