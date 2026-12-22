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

Aufruf:  python3 dev/pwa/build-pwa.py [--src PFAD] [--refresh-fonts]
"""
import argparse
import hashlib
import json
import re
import sys
import urllib.request
from pathlib import Path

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

HEAD_BLOCK = """<!-- pwa:head -->
<link rel="manifest" href="manifest.webmanifest">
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


def transform(html, fontcss):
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
    head = HEAD_BLOCK.format(theme=THEME, fontcss=fontcss, preload=pre)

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
    html = (html[:idx] + BODY_BLOCK + html[idx:]) if idx >= 0 else html + BODY_BLOCK
    return html


def update_sw(version):
    sw = ROOT / 'sw.js'
    src = (HERE / 'sw.js').read_text(encoding='utf-8')
    fonts = sorted(f'./fonts/{p.name}' for p in FONT_DIR.glob('*.woff2'))
    assets = ['./', './index.html', './manifest.webmanifest'] + [f'./{i}' for i in ICONS if (ROOT / i).exists()] + fonts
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
    a = ap.parse_args()

    html = a.src.read_text(encoding='utf-8')
    (ROOT / 'manifest.webmanifest').write_text((HERE / 'manifest.webmanifest').read_text(encoding='utf-8'), encoding='utf-8')
    fontcss = ensure_fonts(html, a.refresh_fonts)
    out = transform(html, fontcss)
    (ROOT / 'index.html').write_text(out, encoding='utf-8')

    h = hashlib.sha256(out.encode('utf-8'))
    for p in sorted(FONT_DIR.glob('*.woff2')) + [ROOT / i for i in ICONS if (ROOT / i).exists()] + [ROOT / 'manifest.webmanifest']:
        h.update(p.read_bytes())
    version = h.hexdigest()[:12]
    n = update_sw(version)
    print(f'OK: index.html ({len(out)//1024} KB), sw.js VERSION={version}, {n} Dateien im Precache')


if __name__ == '__main__':
    main()
