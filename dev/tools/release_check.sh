#!/bin/bash
# Prüft, ob Oche öffentlich beworben werden darf: Betreiberangaben vollständig, alles abgehakt, Seiten frisch gebaut, kein „Entwurf“ mehr.
# Aufruf mit „store“: zusätzlich alles, was die App für Google Play und den App Store braucht (Anleitung: dev/docs/store.md).
# Schlägt fehl (Exitcode 1), solange etwas offen ist. Der normale Build (build_all.sh) geht trotzdem. Anleitung: dev/docs/veroeffentlichung.md
cd "$(dirname "$0")/../.."
fail=0
python3 dev/pwa/recht.py || fail=1
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
if python3 dev/tools/build.py --out "$T/artifact.html" >/dev/null && python3 dev/pwa/build-pwa.py --src "$T/pwa-src.html" --out "$T/pwa" >/dev/null; then
  for f in index.html sw.js manifest.webmanifest impressum.html datenschutz.html nutzungsbedingungen.html konto-loeschen.html; do
    cmp -s "$f" "$T/pwa/$f" || { echo "OFFEN  $f ist nicht frisch gebaut: dev/tools/build_all.sh ausführen und das Ergebnis committen"; fail=1; }
  done
else echo "OFFEN  Der Build läuft nicht durch"; fail=1; fi
grep -lE 'class="(gap|draft)"' impressum.html datenschutz.html nutzungsbedingungen.html konto-loeschen.html 2>/dev/null | sed 's/$/ enthält noch Lücken oder den Hinweis „Entwurf“/; s/^/OFFEN  /'
if [ "${1:-}" = store ]; then
  python3 - <<'PY' || fail=1
import json, re, subprocess, sys
app, name = json.load(open('mobile/app.json')), json.load(open('dev/app-name.json'))['name']
offen = []
xc = open('mobile/ios/App/App/App.xcconfig').read()
for z in (f"APP_ID = {app['id']}", f"APP_NAME = {name}", f"MARKETING_VERSION = {app['version']}"):
    if z not in xc: offen.append(f"App.xcconfig passt nicht zu mobile/app.json ({z}): im Ordner mobile „npm run bereit“ ausführen und committen")
ziel = int(re.search(r'targetSdkVersion = (\d+)', open('mobile/android/variables.gradle').read())[1])
if ziel < 36: offen.append(f'Android-Zielversion {ziel} ist zu alt, Google Play verlangt mindestens 36')
b = json.load(open('dev/pwa/betreiber.json'))
if not b.get('email'): offen.append('E-Mail in dev/pwa/betreiber.json fehlt: Datenschutzseite und konto-loeschen.html brauchen sie')
pr = open('mobile/ios/App/App/PrivacyInfo.xcprivacy').read()
quellen = json.dumps(json.load(open('mobile/package.json'))['dependencies'])
if re.search(r'admob|ads|purchase|billing', quellen, re.I): offen.append('Werbe- oder Kauf-Baustein eingebaut: erst alle Texte aus store.md, Teil H ändern (dann diese Prüfung anpassen)')
if '<key>NSPrivacyTracking</key>' not in pr: offen.append('PrivacyInfo.xcprivacy ist unvollständig')
geheim = [f for f in subprocess.run(['git', 'ls-files'], capture_output=True, text=True).stdout.split('\n') if re.search(r'\.(jks|keystore|p8|p12|mobileprovision)$', f) and f != 'mobile/android/app/probe.keystore']
if geheim: offen.append('Geheime Schlüssel im Repo: ' + ', '.join(geheim))
for o in offen: print('OFFEN  ' + o)
print(f"Store-Angaben: {name}, {app['id']}, Version {app['version']}, Android-Ziel {ziel}. Von Hand: store.md Teile D bis I")
sys.exit(1 if offen else 0)
PY
fi
[ $fail = 0 ] && echo "ALLES ERLEDIGT – bereit für die Veröffentlichung" || echo "NOCH NICHT BEREIT"
exit $fail
