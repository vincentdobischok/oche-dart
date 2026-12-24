"""Rechtsseiten der PWA: baut impressum.html, datenschutz.html, nutzungsbedingungen.html und konto-loeschen.html aus dev/pwa/recht/ und den Angaben in dev/pwa/betreiber.json.
Texte je Sprache: <seite>.de.html und <seite>.en.html. Platzhalter: {{feld}}; {{#feld}}…{{/feld}} nur mit Inhalt, {{^feld}}…{{/feld}} nur ohne.
Fehlt eine Angabe, steht dort deutlich „wird noch ergänzt“. Der Hinweis „Entwurf“ verschwindet erst, wenn nichts mehr offen und „freigegeben“ gesetzt ist.
Was noch fehlt, sagt offen(); dev/tools/release_check.sh bricht damit ab."""
import base64
import hashlib
import html
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / 'tools'))
import appname  # noqa: E402

HERE = Path(__file__).resolve().parent
SEITEN = {'impressum': ('Impressum', 'Legal notice'), 'datenschutz': ('Datenschutzerklärung', 'Privacy policy'), 'nutzungsbedingungen': ('Nutzungsbedingungen', 'Terms of use')}
PFLICHT = {'name': 'Name des Betreibers', 'strasse': 'Straße und Hausnummer', 'plz_ort': 'PLZ und Ort', 'land': 'Land', 'email': 'E-Mail-Adresse', 'server_region': 'Region des Supabase-Projekts',
           'supabase_tarif': 'Supabase-Tarif („free“ oder „pro“)', 'mail_dienst': 'Dienst für den E-Mail-Versand', 'mail_kopien_tage': 'Tage, nach denen Kopien der Code-Mails gelöscht werden', 'stand': 'Datum der Rechtstexte', 'aufsicht': 'Zuständige Datenschutz-Aufsichtsbehörde'}
# Öffentliche Seite ohne eigenen Platz im Menü: Google Play verlangt eine Adresse, unter der man das Löschen des Kontos auch ohne die App anfragen kann
EXTRA = {'konto-loeschen': ('Konto löschen', 'Delete account')}
# Privatperson oder Einzelunternehmen: was leer bleibt, erscheint nicht
EN = {'Europa': 'Europe', 'Deutschland': 'Germany'}      # Angaben, die auf der englischen Seite übersetzt werden
FREIWILLIG = {'geschaeftsbezeichnung', 'co_zeile', 'telefon', 'zweiter_kontakt', 'ust_id', 'wirtschafts_id', 'adresse_der_app'}
ERLEDIGT = {'markenpruefung_bestaetigt': f'Markenprüfung {appname.name()} bestätigt', 'server_land_geprueft': 'Genaues Land der Supabase-Region nachgesehen und bei server_region eingetragen',
            'konten_h4_sql_ausgefuehrt': 'dev/supabase/konten_h4.sql im Supabase-Projekt ausgeführt', 'supabase_vertrag_geprueft': 'Auftragsverarbeitung mit Supabase geprüft und abgelegt',
            'mail_vertrag_geprueft': 'Auftragsverarbeitung mit dem E-Mail-Dienst geprüft und abgelegt', 'rechtstexte_geprueft': 'Impressum, Datenschutzerklärung und Nutzungsbedingungen von einer fachkundigen Person geprüft',
            'auf_echten_geraeten_getestet': 'Testplan auf echten Geräten abgehakt'}


ANSCHRIFT = '{{name}}{{#geschaeftsbezeichnung}}<br>{{geschaeftsbezeichnung}}{{/geschaeftsbezeichnung}}{{#co_zeile}}<br>{{co_zeile}}{{/co_zeile}}<br>{{strasse}}<br>{{plz_ort}}<br>{{land}}'


def sha(s):
    return "'sha256-" + base64.b64encode(hashlib.sha256(s.encode('utf-8')).digest()).decode() + "'"


def lade(pfad=None):
    pfad = Path(pfad) if pfad else HERE / 'betreiber.json'
    try:
        b = json.loads(pfad.read_text(encoding='utf-8'))
    except (OSError, ValueError) as e:
        raise SystemExit(f'{pfad}: nicht lesbar ({e})')
    if not isinstance(b, dict) or not isinstance(b.get('erledigt'), dict):
        raise SystemExit(f'{pfad}: falscher Aufbau')
    soll = set(PFLICHT) | FREIWILLIG
    if set(b) - {'erledigt', 'freigegeben'} != soll or set(b['erledigt']) != set(ERLEDIGT):
        raise SystemExit(f'{pfad}: Felder fehlen oder sind unbekannt')
    if any(not isinstance(b[k], str) for k in soll) or any(not isinstance(v, bool) for v in [b.get('freigegeben'), *b['erledigt'].values()]):
        raise SystemExit(f'{pfad}: Texte in Anführungszeichen, Haken als true oder false')
    b = {k: v.strip() if isinstance(v, str) else v for k, v in b.items()}
    if b['email'] and not re.fullmatch(r'[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}', b['email']):
        raise SystemExit(f'{pfad}: "email" sieht nicht richtig aus')
    if b['ust_id'] and not re.fullmatch(r'DE\d{9}', b['ust_id'].replace(' ', '')):
        raise SystemExit(f'{pfad}: "ust_id" ist die Umsatzsteuer-ID (DE und 9 Ziffern), nicht die Steuernummer')
    if b['wirtschafts_id'] and not re.fullmatch(r'DE\d{9}(-\d{5})?', b['wirtschafts_id'].replace(' ', '')):
        raise SystemExit(f'{pfad}: "wirtschafts_id" ist die Wirtschafts-ID (DE, 9 Ziffern, eventuell -00001), nicht die Steuernummer')
    if b['adresse_der_app'] and not re.fullmatch(r'https://[A-Za-z0-9.-]+(/[A-Za-z0-9._~-]+)*/', b['adresse_der_app']):
        raise SystemExit(f'{pfad}: "adresse_der_app" muss mit https:// beginnen und mit / enden')
    if b['supabase_tarif'] not in ('', 'free', 'pro'):
        raise SystemExit(f'{pfad}: "supabase_tarif" muss "free" oder "pro" sein')
    if b['mail_kopien_tage'] and not re.fullmatch(r'\d{1,3}', b['mail_kopien_tage']):
        raise SystemExit(f'{pfad}: "mail_kopien_tage" muss eine Zahl sein')
    return b


def offen(b):
    return [f'{k}: {t}' for k, t in PFLICHT.items() if not b[k]] + [f'erledigt.{k}: {t}' for k, t in ERLEDIGT.items() if not b['erledigt'][k]] + ([] if b['freigegeben'] else ['freigegeben: noch nicht auf true gesetzt'])


def fuellen(txt, b, lang):
    txt = appname.setze(txt)          # vor den Angaben des Betreibers
    v = {k: x for k, x in b.items() if isinstance(x, str)}
    v.update(h4='1' if b['erledigt']['konten_h4_sql_ausgefuehrt'] else '', tarif=b['supabase_tarif'], tarif_free='1' if b['supabase_tarif'] == 'free' else '', tarif_pro='1' if b['supabase_tarif'] == 'pro' else '')
    for art, k in re.findall(r'\{\{([#^])(\w+)\}\}', txt):
        txt = re.sub(r'\{\{' + re.escape(art) + k + r'\}\}(.*?)\{\{/' + k + r'\}\}', lambda m: m.group(1) if bool(v[k]) == (art == '#') else '', txt, count=1, flags=re.S)
    if lang == 'en':
        v.update({k: EN[v[k]] for k in ('land', 'server_region') if v[k] in EN})
    fehlt = 'will be added' if lang == 'en' else 'wird noch ergänzt'
    namen = {'name': ('Name', 'name'), 'strasse': ('Straße und Hausnummer', 'street and number'), 'plz_ort': ('PLZ und Ort', 'postcode and town'), 'land': ('Land', 'country'), 'email': ('E-Mail-Adresse', 'email address')}

    def wert(m):
        k = m.group(1)
        if k == 'email' and v[k]:
            e = html.escape(v[k])
            return f'<a href="mailto:{e}">{e}</a>'
        if v[k]:
            return html.escape(v[k])
        n = namen.get(k)
        return f'<span class="gap">[{n[lang == "en"] + ": " if n else ""}{fehlt}]</span>'
    txt = re.sub(r'\{\{(\w+)\}\}', wert, txt)
    if '{{' in txt:
        raise SystemExit('Rechtstexte: Platzhalter nicht aufgelöst')
    return txt


def seiten(b, fontcss):
    """→ {dateiname: html}"""
    aus, entwurf = {}, bool(offen(b))
    schale = appname.setze((HERE / 'recht' / 'seite.html').read_text(encoding='utf-8'))
    for s, (de, en) in {**SEITEN, **EXTRA}.items():
        w = {'titel': f'{de} – {appname.name()}', 'titel_en': f'{en} – {appname.name()}', 'fonts': fontcss.strip(), 'andere': ''.join(f'<a class="other" href="{o}.html"><span class="l-de" lang="de">{d}</span> <span class="l-en" lang="en">{e}</span></a>\n' for o, (d, e) in SEITEN.items() if o != s).strip(),
             'entwurf_de': '<p class="draft">Entwurf, noch nicht rechtlich geprüft.</p>' if entwurf else '', 'entwurf_en': '<p class="draft">Draft, not yet legally reviewed.</p>' if entwurf else ''}
        for l in ('de', 'en'):
            w[l] = fuellen((HERE / 'recht' / f'{s}.{l}.html').read_text(encoding='utf-8').strip().replace('{{anschrift}}', ANSCHRIFT), b, l)
        h = re.sub(r'\[\[(\w+)\]\]', lambda m: w[m.group(1)] if m.group(1) in w else m.group(0), schale)
        js, css = re.search(r'<script>(.*?)</script>', h, re.S).group(1), re.search(r'<style>(.*?)</style>', h, re.S).group(1)
        h = h.replace('[[csp]]', f"default-src 'none'; script-src {sha(js)}; style-src {sha(css)}; img-src 'self'; font-src 'self'; base-uri 'none'; form-action 'none'")
        aus[s + '.html'] = h
    return aus


def fragmente(b):
    """→ {seite: {t: [de, en], h: [de, en]}} für die App im Store: dieselben Texte, dort als Ansicht in der App (dev/src/native.js)"""
    entwurf, aus = bool(offen(b)), {}
    for s, titel in {**SEITEN, **EXTRA}.items():
        h = [fuellen((HERE / 'recht' / f'{s}.{l}.html').read_text(encoding='utf-8').strip().replace('{{anschrift}}', ANSCHRIFT), b, l) for l in ('de', 'en')]
        h = [re.sub(r'<h1>.*?</h1>\n?', '', x, count=1) for x in h]            # Überschrift steht in der Kopfzeile
        aus[s] = {'t': list(titel), 'h': [f'<p class="draft">{e}</p>' * entwurf + x for x, e in zip(h, ('Entwurf, noch nicht rechtlich geprüft.', 'Draft, not yet legally reviewed.'))]}
    return aus


if __name__ == '__main__':
    rest = offen(lade(sys.argv[1] if len(sys.argv) > 1 else None))
    for r in rest:
        print('OFFEN  ' + r)
    sys.exit(1 if rest else 0)
