"""Baut die Artifact-Variante von Oche: dev/dist/artifact.html (eine Datei, kein Backend).

Aufruf:  python3 dev/tools/build.py [--out PFAD]
Alle Pfade sind relativ zu diesem Skript. Die PWA entsteht daraus mit dev/pwa/build-pwa.py.
"""
import argparse, hashlib, json, pathlib

DEV = pathlib.Path(__file__).resolve().parent.parent
SRC, DATA = DEV / 'src', DEV / 'data'

# Reihenfolge der Quelldateien. Wichtig: ui3.js kommt zuletzt, weil es ACT aus
# MP_ACT (ui4.js) und STATS_ACT (ui5.js) zusammensetzt und danach start() aufruft.
JS_ORDER = ['i18n.js', 'core.js', 'engine.js', 'bot.js', 'ui1.js', 'ui2.js', 'ui4.js', 'ui5.js', 'ui6.js', 'ui3.js']


def build():
    levels = json.loads((DATA / 'levels.json').read_text(encoding='utf-8'))
    cos = json.loads((DATA / 'checkouts.json').read_text(encoding='utf-8'))
    alt = json.loads((DATA / 'checkouts_alt.json').read_text(encoding='utf-8'))
    lv = 'const LEVELS = [\n' + ',\n'.join(json.dumps(l, ensure_ascii=False, separators=(',', ':')) for l in levels) + '\n];'
    co = 'const CHECKOUTS = ' + json.dumps(cos, separators=(',', ':')) + ';'
    co += ('\n/* Alternative Wege ohne Bull bzw. auf beliebte Doppel (aus checkouts_alt.json, erzeugt von checkouts_alt.py) */\n'
           'const CHECKOUTS_ALT = ' + json.dumps(alt, separators=(',', ':')) + ';')
    parts = [(SRC / f).read_text(encoding='utf-8') for f in JS_ORDER if (SRC / f).exists()]
    body_js = '\n'.join(parts)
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
