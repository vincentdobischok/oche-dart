"""Baut Oche als eine Datei (kein Backend):
  dev/dist/artifact.html  – Claude-Artifact: Code zwischen /*<pwa>*/ und /*</pwa>*/ entfernt
                            (z. B. Datei-Download über Blob-URL, B8: im Artifact kein toter Download-Code)
  dev/dist/pwa-src.html   – Vorlage der PWA (alles enthalten); daraus baut dev/pwa/build-pwa.py die PWA im Root.

Aufruf:  python3 dev/tools/build.py [--out PFAD]
Alle Pfade sind relativ zu diesem Skript.
"""
import argparse, hashlib, json, pathlib, re

DEV = pathlib.Path(__file__).resolve().parent.parent
SRC, DATA = DEV / 'src', DEV / 'data'

# Reihenfolge der Quelldateien. Wichtig: ui3.js kommt zuletzt, weil es ACT aus
# MP_ACT (ui4.js) und STATS_ACT (ui5.js) zusammensetzt und danach start() aufruft.
JS_ORDER = ['i18n.js', 'i18n_en.js', 'core.js', 'engine.js', 'bot.js', 'levelgen.js', 'modes.js', 'profiles.js', 'ui1.js', 'ui2.js', 'ui4.js', 'ui5.js', 'ui6.js', 'audio.js', 'ui7.js', 'ui8.js', 'ui9.js', 'ui3.js']
PWA_RE = re.compile(r'/\*<pwa>\*/.*?/\*</pwa>\*/', re.S)


def build(pwa=False):
    levels = json.loads((DATA / 'levels.json').read_text(encoding='utf-8'))
    cos = json.loads((DATA / 'checkouts.json').read_text(encoding='utf-8'))
    alt = json.loads((DATA / 'checkouts_alt.json').read_text(encoding='utf-8'))
    lv = 'const LEVELS = [\n' + ',\n'.join(json.dumps(l, ensure_ascii=False, separators=(',', ':')) for l in levels) + '\n];'
    lv += '\n/* Meister-Modus: kalibrierte Werte ab Level 301 (aus master.json, siehe levelgen.js) */\nconst MASTER_K = ' + json.dumps(json.loads((DATA / 'master.json').read_text(encoding='utf-8')), separators=(',', ':')) + ';'
    co = 'const CHECKOUTS = ' + json.dumps(cos, separators=(',', ':')) + ';'
    co += ('\n/* Alternative Wege ohne Bull bzw. auf beliebte Doppel (aus checkouts_alt.json, erzeugt von checkouts_alt.py) */\n'
           'const CHECKOUTS_ALT = ' + json.dumps(alt, separators=(',', ':')) + ';')
    parts = [(SRC / f).read_text(encoding='utf-8') for f in JS_ORDER if (SRC / f).exists()]
    body_js = '\n'.join(parts)
    body_js = body_js.replace('/*<pwa>*/', '').replace('/*</pwa>*/', '') if pwa else PWA_RE.sub('/* (nur PWA) */', body_js)
    # Build-Kennung: Hash über Quellen und Daten (für „Über Oche“ und Fehlerberichte)
    h = hashlib.sha256()
    for p in sorted(list(SRC.iterdir()) + list(DATA.iterdir())):
        if p.is_file():
            h.update(p.name.encode()); h.update(p.read_bytes())
    build_id = h.hexdigest()[:10]
    js = '\n'.join([
        "'use strict';",
        f"const APP_BUILD = '{build_id}';",
        '/* ===== Daten: 300 Level (aus levels.json) ===== */', lv,
        '/* ===== Checkout-Wege 2–170, Double-Out (aus checkouts.json) ===== */', co,
        '/* ===== Dartboard (inline SVG) ===== */', (SRC / 'board.js').read_text(encoding='utf-8'),
        body_js])
    return f'''<!DOCTYPE html>
<html lang="de">
<head>
<title>Oche – Dart-Training</title>
<meta name="claude:search" content="Persönliche Dart-Trainings-App mit Level-Pfad aus 300 Challenges, 501-Training, Doppel- und Checkout-Drills und Statistik. Dunkler Kreidetafel-Look mit Dartboard-Heatmap. Ähnlich einem Dart-Trainer bzw. Darts-Scorer.">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@500;600;700;800&family=Barlow:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
{(SRC / 'style.css').read_text(encoding='utf-8')}
</style>
</head>
<body>
{(SRC / 'body.html').read_text(encoding='utf-8')}
<script>
{{
{js}
}}
</script>
</body>
</html>
'''


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', type=pathlib.Path, default=DEV / 'dist' / 'artifact.html')
    a = ap.parse_args()
    html = build()
    a.out.parent.mkdir(parents=True, exist_ok=True)
    a.out.write_text(html, encoding='utf-8')
    print(f'OK: {a.out} ({len(html) // 1024} KB)')
    pw = a.out.with_name('pwa-src.html')
    pw.write_text(build(pwa=True), encoding='utf-8')
    print(f'OK: {pw}')
