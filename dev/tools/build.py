"""Baut Oche als eine Datei (kein Backend):
  dev/dist/artifact.html  – Claude-Artifact: Code zwischen /*<pwa>*/ und /*</pwa>*/ entfernt
                            (z. B. Datei-Download über Blob-URL, B8: im Artifact kein toter Download-Code)
  dev/dist/pwa-src.html   – Vorlage der PWA; daraus baut dev/pwa/build-pwa.py die PWA im Root.
Drittes Bauziel „native“ (Android und iOS): dev/tools/build_native.py ruft build(native=True) auf. Code zwischen /*<native>*/ und /*</native>*/
steht nur dort; in Artifact und PWA fällt er zuerst weg, dann erst zählen die pwa-Marker. Die Hülle enthält also PWA-Code und nativen Code.

Aufruf:  python3 dev/tools/build.py [--out PFAD]
Alle Pfade sind relativ zu diesem Skript.
"""
import argparse, base64, hashlib, json, os, pathlib, re, sys
import appname

DEV = pathlib.Path(__file__).resolve().parent.parent
SRC, DATA = DEV / 'src', DEV / 'data'

# Reihenfolge der Quelldateien. Wichtig: ui3.js kommt zuletzt, weil es ACT aus
# MP_ACT (ui4.js) und STATS_ACT (ui5.js) zusammensetzt und danach start() aufruft.
JS_ORDER = ['native.js', 'i18n.js', 'i18n_en.js', 'i18n_school.js', 'i18n_native.js', 'core.js', 'engine.js', 'bot.js', 'levelgen.js', 'modes.js', 'profiles.js', 'merge3.js', 'i18n_acct.js', 'account.js', 'qr.js', 'friend.js', 'legal.js', 'ui1.js', 'ui2.js', 'ui4.js', 'ui5.js', 'ui6.js', 'audio.js', 'ui7.js', 'ui8.js', 'ui9.js', 'school_fig.js', 'school.js', 'back.js', 'ui3.js']
# Zugang zum Konto-Server (Phase H): einzige Stelle ist dev/src/config.json. Leer = Konto-Funktion aus, kein Netzwerkaufruf.
# OCHE_ACCT_CONFIG=<Datei> ersetzt sie nur für Tests (dann ist auch http://127.0.0.1 erlaubt).
CONFIG = SRC / 'config.json'
PWA_RE = re.compile(r'/\*<pwa>\*/.*?/\*</pwa>\*/', re.S)
NATIVE_RE = re.compile(r'/\*<native>\*/.*?/\*</native>\*/', re.S)


def acct_config():
    """Konto-Zugang prüfen: nur der öffentliche Schlüssel darf in die App. Alles andere bricht den Build ab."""
    over = os.environ.get('OCHE_ACCT_CONFIG')
    path = pathlib.Path(over) if over else CONFIG
    try:
        c = json.loads(path.read_text(encoding='utf-8'))
    except (OSError, ValueError) as e:
        sys.exit(f'{path}: nicht lesbar ({e})')
    vals = c.values() if isinstance(c, dict) else [c]
    for v in vals:                                  # geheime Schlüssel in jedem Feld suchen, Wert nie ausgeben
        if not isinstance(v, str):
            sys.exit(f'{path}: nur Texte erlaubt')
        if 'sb_secret_' in v or jwt_role(v) not in (None, 'anon'):
            sys.exit(f'{path}: Das ist ein GEHEIMER Schlüssel. Er darf nie in die App. Bitte im Supabase-Dashboard erneuern und den Publishable Key eintragen.')
    if set(c) - {'url', 'key'}:
        sys.exit(f'{path}: nur "url" und "key" sind erlaubt')
    url, key = c.get('url', '').strip().rstrip('/'), c.get('key', '').strip()
    if not url and not key:
        return {'url': '', 'key': ''}
    if not (re.fullmatch(r'https://[a-z0-9]+\.supabase\.co', url) or (over and re.fullmatch(r'http://127\.0\.0\.1:\d+', url))):
        sys.exit(f'{path}: "url" muss die Form https://<projekt>.supabase.co haben')
    if not (re.fullmatch(r'sb_publishable_[A-Za-z0-9_-]+', key) or jwt_role(key) == 'anon'):
        sys.exit(f'{path}: "key" muss der Publishable Key sein (beginnt mit sb_publishable_)')
    return {'url': url, 'key': key}


def jwt_role(v):
    """Rolle aus einem alten JWT-Schlüssel; None = kein JWT, '?' = JWT ohne lesbare Rolle"""
    m = re.search(r'eyJ[A-Za-z0-9_-]*\.([A-Za-z0-9_-]+)', v)
    if not m:
        return None
    try:
        return str(json.loads(base64.urlsafe_b64decode(m.group(1) + '=' * (-len(m.group(1)) % 4))).get('role', '?'))
    except (ValueError, AttributeError):
        return '?'


def build(pwa=False, native=False):
    pwa = pwa or native
    nv = (lambda s: s.replace('/*<native>*/', '').replace('/*</native>*/', '')) if native else (lambda s: NATIVE_RE.sub(lambda m: '', s))
    levels = json.loads((DATA / 'levels.json').read_text(encoding='utf-8'))
    cos = json.loads((DATA / 'checkouts.json').read_text(encoding='utf-8'))
    alt = json.loads((DATA / 'checkouts_alt.json').read_text(encoding='utf-8'))
    lv = 'const LEVELS = [\n' + ',\n'.join(json.dumps(l, ensure_ascii=False, separators=(',', ':')) for l in levels) + '\n];'
    lv += '\n/* Meister-Modus: kalibrierte Werte ab Level 301 (aus master.json, siehe levelgen.js) */\nconst MASTER_K = ' + json.dumps(json.loads((DATA / 'master.json').read_text(encoding='utf-8')), separators=(',', ':')) + ';'
    co = 'const CHECKOUTS = ' + json.dumps(cos, separators=(',', ':')) + ';'
    co += ('\n/* Alternative Wege ohne Bull bzw. auf beliebte Doppel (aus checkouts_alt.json, erzeugt von checkouts_alt.py) */\n'
           'const CHECKOUTS_ALT = ' + json.dumps(alt, separators=(',', ':')) + ';')
    parts = [x for f in JS_ORDER if (SRC / f).exists() and (x := nv((SRC / f).read_text(encoding='utf-8'))).strip()]
    body_js = '\n'.join(parts)
    body_js = body_js.replace('/*<pwa>*/', '').replace('/*</pwa>*/', '') if pwa else PWA_RE.sub('/* (nur PWA) */', body_js)
    css = nv((SRC / 'style.css').read_text(encoding='utf-8'))
    if not pwa:
        css = PWA_RE.sub('', css)
    # Build-Kennung: Hash über Quellen und Daten (für „Über Oche“ und Fehlerberichte)
    h = hashlib.sha256()
    for p in sorted(list(SRC.iterdir()) + list(DATA.iterdir())):
        if p.is_file():
            h.update(p.name.encode()); h.update(p.read_bytes())
    cfg = acct_config()
    build_id = h.hexdigest()[:10]
    js = '\n'.join([
        "'use strict';",
        f"const APP_BUILD = '{build_id}';",
        *([f'const ACCT_CFG = {json.dumps(cfg)}, ACCT_ON = !!(ACCT_CFG.url && ACCT_CFG.key);'] if pwa else []),
        *(['/*[[nativ]]*/'] if native else []),             # Version, Adresse, Rechtsseiten: setzt build_native.py ein
        '/* ===== Daten: 300 Level (aus levels.json) ===== */', lv,
        '/* ===== Checkout-Wege 2–170, Double-Out (aus checkouts.json) ===== */', co,
        '/* ===== Dartboard (inline SVG) ===== */', (SRC / 'board.js').read_text(encoding='utf-8'),
        body_js])
    # Letzte Kontrolle: kein geheimer Schlüssel irgendwo in den Quellen (Wert nie ausgeben)
    if re.search(r'sb_secret_[A-Za-z0-9]', js) or any(jwt_role(m) not in (None, 'anon') for m in re.findall(r'eyJ[A-Za-z0-9_-]+\.eyJ[A-Za-z0-9_-]+', js)):
        sys.exit('GEHEIMER Schlüssel in den Quellen gefunden. Er darf nie in die App. Bitte entfernen und im Supabase-Dashboard erneuern.')
    return appname.setze(f'''<!DOCTYPE html>
<html lang="de">
<head>
<title>Oche – Dart lernen und trainieren</title>
<meta name="claude:search" content="Persönliche Dart-Trainings-App mit Level-Pfad aus 300 Challenges, 501-Training, Doppel- und Checkout-Drills und Statistik. Dunkler Kreidetafel-Look mit Dartboard-Heatmap. Ähnlich einem Dart-Trainer bzw. Darts-Scorer.">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@500;600;700;800&family=Barlow:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
{css}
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
''')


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
