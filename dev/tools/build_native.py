#!/usr/bin/env python3
"""Drittes Bauziel „native“: die Oberfläche für die App bei Google Play und im App Store.
Schreibt mobile/www/ (nicht eingecheckt): index.html, Schriften, alt.html. Alles liegt in der App, nichts wird nachgeladen.
Gleicher Code wie die PWA, dazu die Teile zwischen /*<native>*/ und /*</native>*/; ohne Service Worker, Manifest, Installations- und Aktualisierungs-Hinweise.
Version und Adresse kommen aus mobile/app.json, Betreiberangaben aus dev/pwa/betreiber.json, Lizenzen aus mobile/lizenzen.json.

Aufruf:  python3 dev/tools/build_native.py [--out ORDNER] [--betreiber DATEI]      (mobile/tools/bereit.mjs ruft es auf)
"""
import argparse
import html as H
import importlib.util
import json
import re
import shutil
import sys
from pathlib import Path

TOOLS = Path(__file__).resolve().parent
ROOT = TOOLS.parent.parent
sys.dont_write_bytecode = True
sys.path[:0] = [str(TOOLS), str(TOOLS.parent / 'pwa')]
import appname  # noqa: E402
import build  # noqa: E402
import recht  # noqa: E402

spec = importlib.util.spec_from_file_location('build_pwa', TOOLS.parent / 'pwa' / 'build-pwa.py')
pwa = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pwa)

ALT = '''<!DOCTYPE html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>Oche</title>
<style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0D1110;color:#EEE9DD;font:18px/1.5 system-ui,sans-serif}div{max-width:30em;padding:32px}h1{font-size:24px}</style></head>
<body><div><h1>Oche braucht ein Update deines Handys</h1><p>Öffne den Play Store, suche „Android System WebView“ und tippe auf „Aktualisieren“. Danach startet Oche. Dein Spielstand bleibt erhalten.</p>
<h1 lang="en">Oche needs an update of your phone</h1><p lang="en">Open the Play Store, search for “Android System WebView” and tap “Update”. Oche will then start. Your progress is kept.</p></div></body></html>
'''


def js(x):
    return json.dumps(x, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/').replace('<!--', '<\\!--')


def seiten(b):
    s = recht.fragmente(b)
    ofl = '<pre>' + H.escape((pwa.FONT_DIR / 'OFL.txt').read_text(encoding='utf-8').strip()) + '</pre>'
    s['OFL'] = {'t': ['Schriften: Lizenz', 'Fonts: licence'], 'h': [ofl, ofl]}
    liz = json.loads((ROOT / 'mobile' / 'lizenzen.json').read_text(encoding='utf-8'))
    s['lizenzen'] = {'t': ['Lizenzen', 'Licences'], 'h': [f'<p>{x}</p>' + ''.join(f'<h2>{H.escape(t["name"])}</h2><p class="small">{H.escape(t["lizenz"])}</p><pre>{H.escape(t["text"])}</pre>' for t in liz)
                                                       for x in ('Diese freien Bausteine stecken in der App. Danke an alle, die sie gebaut haben.', 'These free components are part of the app. Thanks to everyone who built them.')]}
    # „</“ steht in den Texten; damit das Skript nicht endet, maskiert js() es
    return s


def bau(b):
    app = json.loads((ROOT / 'mobile' / 'app.json').read_text(encoding='utf-8'))
    web = b['adresse_der_app'] or app['web']
    if not re.fullmatch(r'https://[A-Za-z0-9.-]+(/[A-Za-z0-9._~-]+)*/', web):
        sys.exit('mobile/app.json: "web" muss mit https:// beginnen und mit / enden')
    h = build.build(native=True)
    if h.count('/*[[nativ]]*/') != 1:
        sys.exit('Platz für die nativen Angaben fehlt')
    h = h.replace('/*[[nativ]]*/', f"const APP_VER = {js({'version': app['version'], 'build': str(app['build'])})}, APP_WEB = {js(web)}, NV_PAGES = {js(seiten(b))};")
    h = re.sub(r'<link\b[^>]*fonts\.(?:googleapis|gstatic)\.com[^>]*>\n?|<meta name="claude:search"[^>]*>\n?', '', h)
    css = re.search(r'<style>(.*?)</style>\n?', h, re.S)
    h = h[:css.end()] + '<style id="farben">\n' + pwa.farb_ersatz(css.group(1)) + '</style>\n' + h[css.end():]
    kopf = f'''<meta http-equiv="Content-Security-Policy" content="[[csp]]">
<meta name="referrer" content="no-referrer">
<meta name="format-detection" content="telephone=no,date=no,address=no,email=no">
<style id="schriften">
{pwa.FONT_CSS.read_text(encoding='utf-8')}</style>
'''
    m = re.search(r'<meta name="viewport"[^>]*>\n', h)
    h = h[:m.end()] + kopf + h[m.end():]
    # Dieselben strengen Regeln wie in der PWA. „self“ ist in der Hülle https://localhost (Android) und capacitor://localhost (iOS).
    # Die Brücke selbst kommt über die Hülle herein (kein Skript der Seite) und braucht hier keine Freigabe.
    return h.replace('[[csp]]', pwa.csp(h).replace("worker-src 'self'", "worker-src 'none'").replace("child-src 'self'", "child-src 'none'").replace("manifest-src 'self'", "manifest-src 'none'"), 1)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', type=Path, default=ROOT / 'mobile' / 'www')
    ap.add_argument('--betreiber', type=Path, default=None)
    a = ap.parse_args()
    out = bau(recht.lade(a.betreiber))
    if a.out.exists():
        shutil.rmtree(a.out)
    (a.out / 'fonts').mkdir(parents=True)
    (a.out / 'index.html').write_text(out, encoding='utf-8')
    (a.out / 'alt.html').write_text(appname.setze(ALT), encoding='utf-8')
    for f in pwa.FONT_DIR.glob('*.woff2'):
        shutil.copyfile(f, a.out / 'fonts' / f.name)
    print(f'OK: {a.out} (index.html {len(out) // 1024} KB)')


if __name__ == '__main__':
    main()
