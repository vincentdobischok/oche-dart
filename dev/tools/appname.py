"""Sichtbarer Name der App. Einzige Stelle: dev/app-name.json. Danach dev/tools/build_all.sh, dann node dev/tools/shots.js (Bilder im Installationsdialog).
In den Quellen steht überall der frühere Name „Oche“ als Platzhalter; der Build setzt den echten Namen ein: Titel, Texte DE/EN, Manifest, Rechtsseiten, Dateinamen, geteiltes Bild.
Technische Kennungen bleiben für immer gleich, sonst gehen Daten verloren: oche.v1 und alle anderen oche.*-Schlüssel, Cache- und IndexedDB-Namen, "app": "oche-…" in Dateien.
Aufruf:  python3 dev/tools/appname.py          zeigt den Namen
         python3 dev/tools/appname.py --mail   Mail-Vorlagen für Supabase mit diesem Namen
OCHE_APP_NAME=<Name> ersetzt die Datei (nur für Tests)."""
import json
import os
import re
import sys
from pathlib import Path

DATEI = Path(__file__).resolve().parent.parent / 'app-name.json'
ARBEITSNAME = 'Oche'          # Platzhalter in den Quellen
# Dateinamen, die Nutzer sehen (beim Einlesen zählt nur der Inhalt)
DATEINAMEN = ['oche-backup-', 'oche-alle-daten-', 'oche-ansagen-{d}', 'oche-calls-{d}', 'oche-training.ics']
# Hier meint „Oche“ die Abwurflinie, nicht die App: bleibt stehen
FACHWORT = ["'Am Oche'"]
MAIL = '''Betreff (für „Confirm sign up“ und „Magic Link“):
Dein Oche-Code

Text:
<h2>Dein Code für Oche</h2>
<p style="font-size:28px;letter-spacing:4px"><b>{{ .Token }}</b></p>
<p>Gib ihn in der App ein. Er gilt eine Stunde. Wenn du dich nicht anmelden wolltest, ignoriere diese Mail.</p>

Absendername (SMTP Settings → Sender name):
Oche'''


def name():
    try:
        n = os.environ.get('OCHE_APP_NAME') or json.loads(DATEI.read_text(encoding='utf-8'))['name']
    except (OSError, ValueError, KeyError, TypeError) as e:
        sys.exit(f'{DATEI}: nicht lesbar ({e})')
    if not isinstance(n, str) or not re.fullmatch(r'[A-Za-zÄÖÜäöüß0-9](?:[A-Za-zÄÖÜäöüß0-9 -]{0,16}[A-Za-zÄÖÜäöüß0-9])?', n):
        sys.exit(f'{DATEI}: Der Name darf 1 bis 18 Zeichen haben: Buchstaben, Ziffern, Leerzeichen, Bindestrich')
    return n


def kurz(n):
    """Name für Dateinamen: klein, ohne Umlaute und Leerzeichen"""
    for a, b in (('ä', 'ae'), ('ö', 'oe'), ('ü', 'ue'), ('ß', 'ss')):
        n = n.lower().replace(a, b)
    return re.sub(r'[^a-z0-9]+', '-', n).strip('-')


def setze(txt):
    """Arbeitsname → echter Name. Nur auf eigene Quelltexte anwenden, nie auf Angaben des Betreibers."""
    n = name()
    if n == ARBEITSNAME:
        return txt
    for i, w in enumerate(FACHWORT):
        txt = txt.replace(w, f'\0{i}\0')
    for d in DATEINAMEN:
        txt = txt.replace(d, kurz(n) + d[4:])
    txt = txt.replace("'oche-' + dayKey()", f"'{kurz(n)}-' + dayKey()").replace("'OCHE'", f"'{n.upper()}'")
    if n[0].lower() not in 'aeiou':
        txt = re.sub(r'\b([Aa])n Oche\b', r'\1 Oche', txt)
    txt = re.sub(r'\bOche\b', n, txt)
    return re.sub('\0(\\d)\0', lambda m: FACHWORT[int(m.group(1))], txt)


if __name__ == '__main__':
    print(setze(MAIL) if '--mail' in sys.argv else name())
