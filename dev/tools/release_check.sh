#!/bin/bash
# Prüft, ob Oche öffentlich beworben werden darf: Betreiberangaben vollständig, alles abgehakt, Seiten frisch gebaut, kein „Entwurf“ mehr.
# Schlägt fehl (Exitcode 1), solange etwas offen ist. Der normale Build (build_all.sh) geht trotzdem. Anleitung: dev/docs/veroeffentlichung.md
cd "$(dirname "$0")/../.."
fail=0
python3 dev/pwa/recht.py || fail=1
if [ "$(python3 dev/tools/appname.py)" = Oche ]; then echo 'OFFEN  name in dev/app-name.json: „Oche“ ist als Marke anderer eingetragen, neuen Namen festlegen'; fail=1; fi
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
if python3 dev/tools/build.py --out "$T/artifact.html" >/dev/null && python3 dev/pwa/build-pwa.py --src "$T/pwa-src.html" --out "$T/pwa" >/dev/null; then
  for f in index.html sw.js manifest.webmanifest impressum.html datenschutz.html nutzungsbedingungen.html; do
    cmp -s "$f" "$T/pwa/$f" || { echo "OFFEN  $f ist nicht frisch gebaut: dev/tools/build_all.sh ausführen und das Ergebnis committen"; fail=1; }
  done
else echo "OFFEN  Der Build läuft nicht durch"; fail=1; fi
grep -lE 'class="(gap|draft)"' impressum.html datenschutz.html nutzungsbedingungen.html 2>/dev/null | sed 's/$/ enthält noch Lücken oder den Hinweis „Entwurf“/; s/^/OFFEN  /'
[ $fail = 0 ] && echo "ALLES ERLEDIGT – bereit für die Veröffentlichung" || echo "NOCH NICHT BEREIT"
exit $fail
