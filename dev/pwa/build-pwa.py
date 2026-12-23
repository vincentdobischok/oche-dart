#!/usr/bin/env python3
"""Baut die PWA-Version von Oche.

Liest  dev/dist/pwa-src.html  (oder --src, gebaut von dev/tools/build.py)
und schreibt in den Repo-Root (GitHub Pages):  index.html, sw.js und manifest.webmanifest.
Vorlagen fuer sw.js und manifest.webmanifest liegen neben diesem Skript (dev/pwa/);
VERSION und ASSETS setzt das Skript in die Kopie im Root.

Idempotent: alles, was das Skript einfuegt, steht zwischen
<!-- pwa:... --> Markern und wird vor dem Einfuegen wieder entfernt.
Die Google-Fonts werden lokal unter fonts/ vorgehalten; aendert sich die
Google-Fonts-URL im Quell-HTML, laedt das Skript die woff2-Dateien neu.

Phase H4: strenge Content-Security-Policy (GitHub Pages kann keine Header setzen, deshalb als meta; die Skripte sind per Hash freigegeben),
Referrer-Policy, Beschreibung und Vorschau-Angaben, Rechtsseiten (recht.py) und ein Farb-Ersatz fuer Browser ohne light-dark().

Aufruf:  python3 dev/pwa/build-pwa.py [--src PFAD] [--refresh-fonts] [--out ORDNER] [--betreiber DATEI]
--out baut in einen anderen Ordner und kopiert Schriften und Icons dazu (fuer Tests und release_check.sh).
"""
import argparse
import hashlib
import json
import re
import shutil
import sys
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.dont_write_bytecode = True
import recht  # noqa: E402
from recht import appname  # noqa: E402

HERE = Path(__file__).resolve().parent            # dev/pwa (Vorlagen)
ROOT = HERE.parent.parent                         # Repo-Root = ausgelieferte PWA
DEFAULT_SRC = ROOT / 'dev' / 'dist' / 'pwa-src.html'
FONT_DIR = ROOT / 'fonts'
FONT_CSS = FONT_DIR / 'fonts.css'
FONT_SRC_URL = FONT_DIR / 'source-url.txt'
SUBSETS = ('latin', 'latin-ext')
UA = ('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 '
      '(KHTML, like Gecko) Chrome/124.0 Safari/537.36')
THEME = '#0D1110'

ICONS = ['icon.svg', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png',
         'apple-touch-icon.png', 'favicon-32.png']

# ---------------------------------------------------------------- Bausteine

DESC = 'Kostenlose Dart-App: Punkte zählen für 501, Cricket und mehr, mit 300 Trainings-Leveln, Technik-Schule und Statistik. Ohne Werbung, auch offline.'

HEAD_BLOCK = """<!-- pwa:head -->
<meta http-equiv="Content-Security-Policy" content="[[csp]]">
<meta name="referrer" content="no-referrer">
<meta name="description" content="{desc}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Oche">
<meta property="og:title" content="Oche – Dart lernen und trainieren">
<meta property="og:description" content="{desc}">
<meta property="og:locale" content="de_DE">
<meta property="og:locale:alternate" content="en_GB">
{ogurl}<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" type="image/png" sizes="32x32" href="favicon-32.png">
<link rel="icon" type="image/svg+xml" href="icon.svg">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<meta name="theme-color" content="{theme}" media="(prefers-color-scheme: dark)">
<meta name="theme-color" content="#F3EFE6" media="(prefers-color-scheme: light)">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="Oche">
<meta name="application-name" content="Oche">
{preload}<style id="pwa-fonts">
{fontcss}</style>
<style id="pwa-ui">
.pwa-toast{{position:fixed;left:50%;top:calc(10px + env(safe-area-inset-top, 0px));z-index:2147483000;
  transform:translate(-50%,-140%);opacity:0;transition:transform .32s cubic-bezier(.2,.8,.2,1),opacity .2s;
  display:flex;align-items:center;gap:10px;max-width:calc(100vw - 32px);padding:12px 16px 12px 14px;
  border-radius:var(--r-pill,999px);background:var(--surface-2,#1C2220);color:var(--chalk,#EEE9DD);
  border:1px solid var(--line-strong,#3A4440);box-shadow:0 10px 30px rgba(0,0,0,.45);
  font:600 15px/1.2 var(--f-ui,system-ui,sans-serif);white-space:nowrap;cursor:pointer;-webkit-tap-highlight-color:transparent}}
.pwa-toast.show{{transform:translate(-50%,0);opacity:1}}
.pwa-toast .dot{{width:8px;height:8px;border-radius:50%;background:var(--brass,#E9B44C);flex:none;
  box-shadow:0 0 0 4px var(--brass-soft,#2E2716)}}
.pwa-toast b{{color:var(--brass-hi,#F6CD6E);font-weight:700}}
@media (prefers-reduced-motion:reduce){{.pwa-toast{{transition:none}}}}
</style>
<!-- /pwa:head -->
"""

BODY_BLOCK = """<!-- pwa:body -->
<noscript><p style="padding:24px;font:18px/1.5 system-ui,sans-serif">Oche braucht JavaScript. Bitte schalte es im Browser ein. – Oche needs JavaScript. Please turn it on in your browser.<br><a href="impressum.html">Impressum / Legal notice</a> · <a href="datenschutz.html">Datenschutz / Privacy</a> · <a href="nutzungsbedingungen.html">Nutzungsbedingungen / Terms</a></p></noscript>
<script id="pwa-boot">
(function () {
  /* Daten moeglichst dauerhaft speichern (iOS/Android raeumen sonst schneller auf) */
  try {
    var st = navigator.storage;
    if (st && st.persist) {
      Promise.resolve(st.persisted ? st.persisted() : false).then(function (p) {
        if (!p) return st.persist();
      }).catch(function () {});
    }
  } catch (e) {}

  /* Service Worker + Update-Hinweis */
  try {
    if (!('serviceWorker' in navigator)) return;
    var refreshing = false, asked = false, pending = null;
    /* Nie im Spiel oder auf dem Ergebnis-Screen (ein Tipp auf den Toast laedt neu);
       die App meldet ihre Route per Event 'oche:route' und body[data-route]. */
    function busy() {
      var r = document.body && document.body.getAttribute('data-route');
      return r === 'game' || r === 'result';
    }
    function toast(reg) {
      try {
        if (busy()) { pending = reg; return; }
        if (document.querySelector('.pwa-toast')) return;
        var t = document.createElement('button');
        t.type = 'button';
        t.className = 'pwa-toast';
        t.setAttribute('role', 'status');
        var en = document.documentElement.lang === 'en';   /* App-Sprache (applyLang in ui1.js) */
        t.innerHTML = '<span class="dot"></span><span>' + (en ? '<b>New version</b> \\u2013 tap to update' : '<b>Neue Version</b> \\u2013 tippen zum Aktualisieren') + '</span>';
        t.addEventListener('click', function () {
          asked = true;
          t.textContent = en ? 'Updating\\u2026' : 'Wird aktualisiert\\u2026';
          var w = reg.waiting;
          if (w) w.postMessage({ type: 'SKIP_WAITING' }); else location.reload();
        });
        t._reg = reg;
        document.body.appendChild(t);
        requestAnimationFrame(function () { requestAnimationFrame(function () { t.classList.add('show'); }); });
      } catch (e) {}
    }
    window.addEventListener('oche:route', function () {
      var t = document.querySelector('.pwa-toast');
      if (busy()) { if (t && !asked) { pending = t._reg; t.remove(); } return; }
      if (pending) { var r = pending; pending = null; toast(r); }
    });
    function watch(reg) {
      if (reg.waiting && navigator.serviceWorker.controller) toast(reg);
      reg.addEventListener('updatefound', function () {
        var nw = reg.installing;
        if (!nw) return;
        nw.addEventListener('statechange', function () {
          if (nw.state === 'installed' && navigator.serviceWorker.controller) toast(reg);
        });
      });
    }
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (refreshing) return;
      if (!asked) return; /* erster Install oder nicht angetippt: kein Reload */
      refreshing = true;
      location.reload();
    });
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js', { scope: './' }).then(function (reg) {
        watch(reg);
        /* beim Zurueckkehren in die App nach Updates schauen */
        document.addEventListener('visibilitychange', function () {
          if (document.visibilityState === 'visible') { try { reg.update(); } catch (e) {} }
        });
      }).catch(function () {});
    });
  } catch (e) {}
})();
</script>
<!-- /pwa:body -->
"""

# ---------------------------------------------------------------- Fonts


def fetch(url, binary=False):
    req = urllib.request.Request(url, headers={'User-Agent': UA})
    with urllib.request.urlopen(req, timeout=30) as r:
        data = r.read()
    return data if binary else data.decode('utf-8')


def refresh_fonts(css_url):
    print(f'Lade Fonts: {css_url}')
    css = fetch(css_url)
    FONT_DIR.mkdir(exist_ok=True)
    out, keep = [], set()
    for m in re.finditer(r'/\*\s*([a-z-]+)\s*\*/\s*@font-face\s*\{(.*?)\}', css, re.S):
        subset, body = m.group(1), m.group(2)
        if subset not in SUBSETS:
            continue
        fam = re.search(r"font-family:\s*'([^']+)'", body).group(1)
        style = (re.search(r'font-style:\s*(\w+)', body) or [None, 'normal'])[1]
        weight = re.search(r'font-weight:\s*(\d+)', body).group(1)
        url = re.search(r'url\((https://[^)]+\.woff2)\)', body).group(1)
        rng = re.search(r'unicode-range:\s*([^;]+);', body).group(1)
        name = f"{fam.replace(' ', '')}-{weight}{'' if style == 'normal' else style}-{subset}.woff2"
        (FONT_DIR / name).write_bytes(fetch(url, binary=True))
        keep.add(name)
        out.append(f"/* {fam} {weight} {subset} */\n@font-face{{font-family:'{fam}';font-style:{style};"
                   f"font-weight:{weight};font-display:swap;src:url(fonts/{name}) format('woff2');"
                   f"unicode-range:{rng};}}")
    if not out:
        raise RuntimeError('Keine @font-face-Regeln in der Google-Fonts-Antwort gefunden')
    for f in FONT_DIR.glob('*.woff2'):
        if f.name not in keep:
            f.unlink()
    FONT_CSS.write_text('\n'.join(out) + '\n', encoding='utf-8')
    FONT_SRC_URL.write_text(css_url + '\n', encoding='utf-8')


def ensure_fonts(html, force):
    m = re.search(r'''<link[^>]+href=["'](https://fonts\.googleapis\.com/css2?\?[^"']+)["']''', html)
    css_url = m.group(1).replace('&amp;', '&') if m else None
    have = FONT_SRC_URL.read_text().strip() if FONT_SRC_URL.exists() else None
    if css_url and (force or not FONT_CSS.exists() or have != css_url):
        try:
            refresh_fonts(css_url)
        except Exception as e:  # offline o. ae.: vorhandene Fonts weiterverwenden
            if not FONT_CSS.exists():
                sys.exit(f'Fonts konnten nicht geladen werden: {e}')
            print(f'WARNUNG: Fonts nicht aktualisiert ({e}), nutze vorhandene.')
    if not FONT_CSS.exists():
        sys.exit('fonts/fonts.css fehlt und im Quell-HTML ist kein Google-Fonts-Link.')
    return FONT_CSS.read_text(encoding='utf-8')


# ---------------------------------------------------------------- HTML


def strip_previous(html):
    return re.sub(r'<!-- pwa:(head|body) -->.*?<!-- /pwa:\1 -->\n?', '', html, flags=re.S)


def csp(html):
    """So streng wie mit einer Einzeldatei moeglich: nur die eigenen Skripte (Hash), Netz nur zum eigenen Konto-Server.
    style-src braucht 'unsafe-inline', weil die App style-Attribute setzt; Skripte sind davon nicht betroffen."""
    skripte = re.findall(r'<script\b[^>]*>(.*?)</script>', html, re.S)
    m = re.search(r'const ACCT_CFG = (\{[^\n]*?\}), ACCT_ON', html)
    api = (json.loads(m.group(1)).get('url') or '') if m else ''
    return '; '.join(["default-src 'none'", 'script-src ' + ' '.join(recht.sha(x) for x in skripte), "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:", "font-src 'self'",
                      ("connect-src 'self' " + api).strip(), "media-src 'self' blob:", "worker-src 'self'", "child-src 'self'", "manifest-src 'self'", "frame-src 'none'", "object-src 'none'", "base-uri 'none'", "form-action 'none'"])


def light_dark(wert, i):
    """light-dark(A, B) → A (i=0) oder B (i=1), auch mehrfach und mit Klammern in den Werten"""
    aus = ''
    while (p := wert.find('light-dark(')) >= 0:
        k, teile, q = 1, [''], p + 11
        while k:
            c = wert[q]
            k += (c == '(') - (c == ')')
            if k == 1 and c == ',':
                teile.append('')
            elif k:
                teile[-1] += c
            q += 1
        if len(teile) != 2:
            sys.exit('light-dark() mit mehr als zwei Teilen: ' + wert[:80])
        aus += wert[:p] + teile[i].strip()
        wert = wert[q:]
    return aus + wert


def farb_ersatz(css):
    """Safari vor 17.5, Chrome vor 123 und Firefox vor 120 kennen light-dark() nicht und zeigten sonst keine Farben. Fuer sie dieselben Regeln noch einmal
    einzeln fuer hell und dunkel. Nur Regeln der obersten Ebene; steht light-dark() woanders, bricht der Build ab."""
    css = re.sub(r'/\*.*?\*/', '', css, flags=re.S)
    regeln, i, n_stellen = [], 0, 0
    while (a := css.find('{', i)) >= 0:
        k, q = 1, a + 1
        while k:
            k += (css[q] == '{') - (css[q] == '}')
            q += 1
        sel, body = css[i:a].strip().split(';')[-1].strip(), css[a + 1:q - 1]
        i = q
        if 'light-dark(' not in body:
            continue
        if sel.startswith('@'):
            sys.exit('light-dark() in einer verschachtelten Regel: ' + sel)
        teile = [d.strip() for d in body.split(';') if 'light-dark(' in d]
        n_stellen += sum(d.count('light-dark(') for d in teile)
        # --sh-*: light-dark() nimmt nur Farben, keine Schatten; diese Werte sind ueberall ungueltig (kein Schatten) und bleiben es auch hier
        teile = [d for d in teile if not d.startswith('--sh-')]
        if teile:
            regeln.append((sel, teile))

    def zu(sel, bed):
        return ','.join(x.strip().replace(':root', ':root' + bed, 1) if x.strip().startswith(':root') else f':where(:root{bed}) {x.strip()}' for x in sel.split(','))

    def block(bed, w):
        return '\n'.join(f"{zu(sel, bed)}{{{';'.join(light_dark(d, w) for d in t)}}}" for sel, t in regeln)
    if css.count('light-dark(') != n_stellen:
        sys.exit('light-dark(): nicht alle Stellen erkannt')
    return f"@supports not (color:light-dark(#000,#fff)){{\n{block('', 0)}\n@media (prefers-color-scheme:dark){{\n{block(':where(:not([data-theme=light]))', 1)}\n}}\n{block(':where([data-theme=dark])', 1)}\n}}\n"


def transform(html, fontcss, url=''):
    html = strip_previous(html)
    # claude:search-Meta entfernen
    html = re.sub(r'[ \t]*<meta\s+name=["\']claude:search["\'][^>]*>[ \t]*\n?', '', html, flags=re.I)
    # Google Fonts: preconnect + Stylesheet-Links, ggf. @import in CSS
    html = re.sub(r'[ \t]*<link\b[^>]*fonts\.(?:googleapis|gstatic)\.com[^>]*>[ \t]*\n?', '', html, flags=re.I)
    html = re.sub(r'@import\s+url\(["\']?https://fonts\.googleapis\.com[^)]*\)\s*;?', '', html, flags=re.I)
    # vorhandene, kollidierende PWA-Metas aus dem Quell-HTML entfernen
    html = re.sub(r'[ \t]*<meta\s+name=["\'](?:theme-color|apple-mobile-web-app-[\w-]+|mobile-web-app-capable)["\'][^>]*>[ \t]*\n?',
                  '', html, flags=re.I)
    html = re.sub(r'[ \t]*<link\s+rel=["\'](?:manifest|apple-touch-icon|icon)["\'][^>]*>[ \t]*\n?', '', html, flags=re.I)

    # die latin-Schnitte vorladen, damit die erste Anzeige ohne Font-Sprung kommt
    pre = ''.join(f'<link rel="preload" href="fonts/{n}" as="font" type="font/woff2" crossorigin>\n'
                  for n in sorted(set(re.findall(r'url\(fonts/([^)]+-latin\.woff2)\)', fontcss)))
                  if re.match(r'(BarlowCondensed-(700|800)|Barlow-(500|600))-latin', n))
    ogurl = f'<meta property="og:url" content="{url}">\n<meta property="og:image" content="{url}icon-512.png">\n<link rel="canonical" href="{url}">\n' if url else ''
    head = appname.setze(HEAD_BLOCK).format(theme=THEME, fontcss=fontcss, preload=pre, desc=DESC, ogurl=ogurl)
    # Farb-Ersatz direkt nach dem Stylesheet der App
    css = re.search(r'<style>(.*?)</style>\n?', html, re.S)
    if css:
        html = html[:css.end()] + '<!-- pwa:head -->\n<style id="pwa-farben">\n' + farb_ersatz(css.group(1)) + '</style>\n<!-- /pwa:head -->\n' + html[css.end():]

    # nach dem viewport-Meta einfuegen, sonst vor </head>
    m = re.search(r'<meta\s+name=["\']viewport["\'][^>]*>\s*\n?', html, flags=re.I)
    if m:
        html = html[:m.end()] + head + html[m.end():]
    elif re.search(r'</head>', html, flags=re.I):
        html = re.sub(r'</head>', lambda _: head + '</head>', html, count=1, flags=re.I)
    else:
        sys.exit('Weder viewport-Meta noch </head> im Quell-HTML gefunden.')

    # Body-Script vor dem letzten </body>
    idx = html.lower().rfind('</body>')
    body = appname.setze(BODY_BLOCK)
    html = (html[:idx] + body + html[idx:]) if idx >= 0 else html + body
    return html.replace('[[csp]]', csp(html), 1)


def update_sw(version, out):
    sw = out / 'sw.js'
    src = (HERE / 'sw.js').read_text(encoding='utf-8')
    fonts = sorted(f'./fonts/{p.name}' for p in FONT_DIR.glob('*.woff2'))
    assets = ['./', './index.html', './manifest.webmanifest'] + [f'./{s}.html' for s in recht.SEITEN] + [f'./{i}' for i in ICONS if (ROOT / i).exists()] + fonts + ['./fonts/OFL.txt']
    new, n1 = re.subn(r"^const VERSION = .*?;$", f"const VERSION = '{version}';", src, count=1, flags=re.M)
    new, n2 = re.subn(r"^const ASSETS = \[.*?\];$", 'const ASSETS = ' + json.dumps(assets, indent=2).replace('"', "'") + ';',
                      new, count=1, flags=re.M | re.S)
    if not (n1 and n2):
        sys.exit('sw.js: VERSION- oder ASSETS-Zeile nicht gefunden.')
    sw.write_text(new, encoding='utf-8')
    return len(assets)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--src', type=Path, default=DEFAULT_SRC)
    ap.add_argument('--refresh-fonts', action='store_true')
    ap.add_argument('--out', type=Path, default=ROOT)
    ap.add_argument('--betreiber', type=Path, default=None)
    a = ap.parse_args()
    ziel = a.out.resolve()
    if ziel != ROOT:
        (ziel / 'fonts').mkdir(parents=True, exist_ok=True)
        for f in [p for p in FONT_DIR.iterdir() if p.suffix in ('.woff2', '.txt')]:
            shutil.copyfile(f, ziel / 'fonts' / f.name)
        for i in ICONS:
            shutil.copyfile(ROOT / i, ziel / i)

    b = recht.lade(a.betreiber)
    html = a.src.read_text(encoding='utf-8')
    (ziel / 'manifest.webmanifest').write_text(appname.setze((HERE / 'manifest.webmanifest').read_text(encoding='utf-8')), encoding='utf-8')
    fontcss = ensure_fonts(html, a.refresh_fonts)
    out = transform(html, fontcss, b['adresse_der_app'])
    (ziel / 'index.html').write_text(out, encoding='utf-8')
    h = hashlib.sha256(out.encode('utf-8'))
    for name, seite in recht.seiten(b, fontcss).items():
        (ziel / name).write_text(seite, encoding='utf-8')
        h.update(seite.encode('utf-8'))

    for p in sorted(FONT_DIR.glob('*.woff2')) + [FONT_DIR / 'OFL.txt'] + [ROOT / i for i in ICONS if (ROOT / i).exists()] + [ziel / 'manifest.webmanifest']:
        h.update(p.read_bytes())
    version = h.hexdigest()[:12]
    n = update_sw(version, ziel)
    print(f'OK: index.html ({len(out)//1024} KB), sw.js VERSION={version}, {n} Dateien im Precache')
    rest = recht.offen(b)
    if rest and ziel == ROOT:
        print(f'Hinweis: Vor der Veröffentlichung sind noch {len(rest)} Punkte offen (dev/tools/release_check.sh).')


if __name__ == '__main__':
    main()
