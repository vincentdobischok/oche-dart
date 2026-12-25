# DartPath veröffentlichen – Checkliste

DartPath erscheint als **App bei Google Play und im App Store**. Diese Liste enthält, was vorher zu klären ist: Name, Angaben, Server, Rechtstexte. Den Weg in die Stores beschreibt **[store.md](store.md)**. Die Fassung im Browser bleibt nur zum Testen; die Rechtsseiten bleiben öffentlich, die Stores verlangen sie.

**Wo stehe ich?** `dev/tools/release_check.sh` zeigt jederzeit, was noch offen ist, mit `store` dahinter auch für die Stores. Solange etwas fehlt, steht auf den Rechtsseiten „Entwurf“.

## 0. Name prüfen – zuerst!
Die App heißt jetzt vorläufig **DartPath**. Der alte Name „Oche“ ist nach unserer Recherche als Marke eines anderen Unternehmens eingetragen, unter anderem in den USA. „DartPath“ selbst ist noch **nicht geprüft**.

- [ ] „DartPath“ suchen: [DPMA-Register](https://register.dpma.de), [EUIPO eSearch](https://euipo.europa.eu/eSearch), App Store, Google Play und eine normale Websuche. Auch ähnliche Namen zählen („Dart Path“, „DartsPath“). Im Zweifel fachlich klären lassen.
- [ ] Alles frei? Dann `markenpruefung_bestaetigt` in `dev/pwa/betreiber.json` auf `true`.
- [ ] Den neuen Namen in Supabase eintragen: Absendername und Mail-Vorlagen aus `konten-setup.md`, Schritte 3 und 4.

**Doch ein anderer Name?** Nur `dev/app-name.json` ändern (höchstens 18 Zeichen), dann `dev/tools/build_all.sh` und `node dev/tools/shots.js` (Bilder für den Installationsdialog). `python3 dev/tools/appname.py --mail` zeigt die passenden Mail-Vorlagen. In `dev/supabase/konten_h4.sql` den Namen bei `name_reserved` ergänzen, damit sich niemand als die App ausgibt.

Gespeicherte Daten und alte Backups funktionieren weiter. Im App-Symbol steht kein Name, es kann bleiben. Bei schon installierten Apps zeigt das Handy den neuen Namen unter dem Symbol eventuell erst nach dem Neuinstallieren. **Vorher exportieren oder anmelden**, denn beim Entfernen der App können die Daten verloren gehen.

## 1. Eigene Angaben eintragen
Datei `dev/pwa/betreiber.json` öffnen und zwischen die Anführungszeichen schreiben:

- [ ] `name`, `strasse`, `plz_ort`, `land`: eine Anschrift, unter der dich Post erreicht. Sie ist danach für jeden im Internet sichtbar.
- [ ] `email`: eine Adresse, die du regelmäßig liest. Am besten eine neue nur für DartPath.
- [ ] `telefon` oder `zweiter_kontakt`: ein zweiter schneller Weg neben der E-Mail. Für geschäftliche Anbieter nötig, sonst empfohlen. Telefon ist nicht zwingend.
- [ ] `co_zeile`: nur bei einer Adresse mit „c/o …“.
- [ ] Nur mit Gewerbe: `geschaeftsbezeichnung` (dein Name muss trotzdem dastehen), `ust_id` und `wirtschafts_id`, falls du sie hast. **Nie** die normale Steuernummer eintragen.
- [ ] `stand`: Datum der Datenschutzerklärung, zum Beispiel `1. Februar 2027`.

Danach `dev/tools/build_all.sh` ausführen und die Änderungen committen.

Leere freiwillige Felder erscheinen nicht.

### Du willst deine Wohnadresse nicht zeigen?
- Ein **Postfach** oder eine Packstation reicht nicht.
- An der Adresse muss Post wirklich zugestellt und angenommen werden können, auch Post vom Gericht.
- Eine Firma, die Post **nur weiterleitet**, ist riskant (OLG München, 29 U 8/17). Kläre vor dem Vertrag schriftlich zwei Dinge: Hat der Anbieter eine **Vollmacht, Zustellungen für dich anzunehmen**? Erlaubt er die Adresse ausdrücklich **im Impressum**?
- Ein Kleingewerbe allein löst das nicht: Auch dort muss die Adresse stehen, unter der du erreichbar bist.
- Lass die gewählte Lösung in Schritt 3 mitprüfen.

**Gewerbe ja oder nein?** Werbung und Abo sind geplant, also besteht die Absicht, Geld zu verdienen. Damit spricht viel für eine Anmeldung **vor dem Store-Start**, spätestens vor der ersten Werbung. Frag beim Gewerbeamt oder der IHK nach dem Stichtag. Auch eine Bedingung von Supabase spricht für eine berufliche Nutzung (siehe Schritt 2).

## 2. Supabase einrichten
- [ ] **Neues Skript ausführen:** Dashboard → SQL Editor → New query → ganzen Inhalt von `dev/supabase/konten_h4.sql` einfügen → Run. Es bremst Missbrauch und räumt beim Löschen gründlicher auf. Vorhandene Daten bleiben. Danach in `betreiber.json` `konten_h4_sql_ausgefuehrt` auf `true` setzen.
- [ ] **Region nachsehen:** Project Settings → General (oder Infrastructure). Zurzeit steht dort nur „Europa“. Das genaue Land bei `server_region` eintragen, zum Beispiel `Frankfurt, Deutschland (eu-central-1)`. „Europe“ kann auch London oder Zürich sein, also außerhalb der EU. Danach `server_land_geprueft` auf `true`. Liegt das Projekt nicht in der EU, sag vor der Veröffentlichung Bescheid: Die Region lässt sich nicht mehr ändern, man muss in ein neues Projekt umziehen. Das geht jetzt mit wenigen Nutzern noch leicht.
- [ ] **Tarif wählen** und bei `supabase_tarif` `free` oder `pro` eintragen:

| | Free | Pro |
|---|---|---|
| Preis | 0 $ | ab 25 $ im Monat |
| Pausiert bei wenig Nutzung | ja, nach etwa 7 Tagen | nein |
| Automatische Sicherungen | keine | täglich, 7 Tage aufbewahrt |

  Quelle: [supabase.com/pricing](https://supabase.com/pricing) und [Free project pausing](https://supabase.com/docs/guides/platform/free-project-pausing), Dezember 2026. Bei einer Pause läuft DartPath weiter, nur Konten gehen nicht. Vor der Pause kommt eine Mail von Supabase, aufwecken kannst du es im Dashboard. Für den Anfang reicht Free.
- [ ] **Vertrag zur Auftragsverarbeitung:** [supabase.com/legal/dpa](https://supabase.com/legal/dpa) lesen und als PDF ablegen. Er gehört zu den Nutzungsbedingungen. Frag bei der Rechtsprüfung, ob das so reicht. Dann `supabase_vertrag_geprueft` auf `true`.
- [ ] **Berufliche Nutzung:** In den [Nutzungsbedingungen](https://supabase.com/terms) (Punkt 3 e) sicherst du zu, Supabase beruflich und nicht als Verbraucher zu nutzen. Kläre bei der Rechtsprüfung, was das für dich als Privatperson heißt.
- [ ] **Liste der Unterauftragnehmer abonnieren:** [supabase.com/legal/subprocessors](https://supabase.com/legal/subprocessors). Dann erfährst du von Änderungen.
- [ ] **Anmelde-Protokoll ausschalten:** Authentication → Audit Logs → „Write audit logs to the database“ aus. Dann stehen E-Mail-Adressen nicht doppelt in der Datenbank.

## 3. Rechtstexte prüfen lassen
- [ ] Zum Einstieg gibt es eine kurze Übersicht: `dev/docs/pruefung-fuer-fachleute.md`.
- [ ] `impressum.html`, `datenschutz.html`, `nutzungsbedingungen.html` und `konto-loeschen.html` samt `dev/docs/recht-quellen.md` einer fachkundigen Person geben (Anwalt für IT-Recht, Verbraucherzentrale oder Datenschutz-Beratung). In `recht-quellen.md` steht, welche Aussagen noch ungeprüft sind.
- [ ] Änderungen in `dev/pwa/recht/` eintragen, immer deutsch **und** englisch. Dann `rechtstexte_geprueft` auf `true`.

- [ ] **Aufsichtsbehörde:** Eingetragen ist die Landesbeauftragte für den Datenschutz Sachsen-Anhalt (Feld `aufsicht`). Prüfe Name und Anschrift auf [datenschutz.sachsen-anhalt.de](https://datenschutz.sachsen-anhalt.de) und merke dir, wo man Pannen meldet. Ziehst du in ein anderes Bundesland, ändert sich die Behörde.
- [ ] **Verzeichnis der Verarbeitungen:** Eine Seite für dich, nicht öffentlich: Was speicherst du, wofür, bei wem, wie lange? Die Datenschutzerklärung ist die Vorlage dafür. Die Pflicht dazu soll 2027 für kleine Anbieter weitgehend wegfallen, sinnvoll bleibt es.
- [ ] **Plan für eine Datenpanne** (zum Beispiel: jemand kommt in dein Supabase-Konto):
  1. Zugang sperren: Passwörter und Schlüssel ändern.
  2. Aufschreiben, was wann passiert ist und wer betroffen ist. Das gilt für **jede** Panne.
  3. Innerhalb von **72 Stunden** der Aufsichtsbehörde melden, außer es besteht voraussichtlich kein Risiko für die Betroffenen.
  4. Bei hohem Risiko auch die Nutzer informieren.
- [ ] **Bestätigung in zwei Schritten** bei Supabase, GitHub, Mail-Dienst und Domain-Anbieter einschalten. Die Mails von Supabase wirklich lesen: Dorthin kommen auch Meldungen über Pannen.

## 4. Eigene Adresse und eigener Mail-Versand
Beides hängt zusammen: Für gute Mails brauchst du eine eigene Domain.

- [ ] **Domain kaufen**, erst wenn der Name geprüft ist (Schritt 0). Das hat noch einen Vorteil: In der jetzigen Adresse steht dein GitHub-Name.
- [ ] **Mail-Dienst mit der Domain verbinden.** **Kein privates Gmail für die öffentliche App:** Dafür gibt es nach unserer Recherche keinen Vertrag zur Auftragsverarbeitung. Gmail ist nur für den Test mit Freunden gedacht. Resend erlaubt gratis 3.000 Mails im Monat, höchstens 100 am Tag ([Quelle](https://resend.com/pricing)). So geht der Wechsel: `konten-setup.md`, Schritt 3.
- [ ] `mail_dienst` und `mail_kopien_tage` in `betreiber.json` eintragen. Resend hebt Daten 30 Tage auf. Solange du mit Gmail testest, lösche regelmäßig den Ordner „Gesendet“.
- [ ] Vertrag des Mail-Dienstes ablegen, dann `mail_vertrag_geprueft` auf `true`.
- [ ] **Limits erhöhen:** Supabase → Authentication → Rate Limits. Mit eigenem Mail-Dienst sind anfangs 30 Mails pro Stunde erlaubt ([Quelle](https://supabase.com/docs/guides/auth/auth-smtp)).

### Umzug auf die eigene Domain – Vorsicht, Daten!
Das betrifft nur die Fassung im Browser. In der Store-App hängen die Spielstände nicht an der Adresse. Der Umzug von der Browser-Fassung zur Store-App steht in `store.md`, Teil A7.

Spielstände liegen im Browser und gehören zur Adresse. Unter der neuen Adresse startet DartPath leer. Deshalb:

1. **Zuerst ankündigen.** Alle, die schon spielen, melden sich an **oder** speichern „Einstellungen → Daten → Alle meine Daten exportieren“.
2. **Die alte Adresse nicht abschalten.** Leg für die neue Domain ein zweites GitHub-Repo mit derselben App an und verbinde die Domain dort. Trag sie nicht im alten Repo ein: Dann leitet GitHub die alte Adresse vermutlich um, und niemand kommt mehr an seine Daten.
3. Auf der neuen Adresse anmelden oder die Datei über „Datei wählen“ einlesen. Prüfen: Stimmen Level und Anzahl der Spiele?
4. App vom Home-Bildschirm entfernen – aber erst jetzt – und von der neuen Adresse neu installieren.
5. In Supabase unter Authentication → URL Configuration die Site URL ändern.
6. `adresse_der_app` in `betreiber.json` eintragen, zum Beispiel `https://deine-domain.de/`. Dann zeigt ein geteilter Link auch ein Bild.
7. Die alte Adresse mindestens drei Monate stehen lassen.

Eigene Ansagen (Aufnahmen) sind nur in der Export-Datei enthalten, nicht im Konto.

## 5. Auf echten Handys testen
Für die Store-App gilt die Tabelle in `store.md`, Teil I. Die folgende ist für die Fassung im Browser.

Automatisch getestet ist nur Chrome. Diese Punkte bitte auf **einem iPhone (Safari)** und **einem Android-Handy (Chrome)** abhaken, wenn möglich auch in Firefox.

| Schritt | Erwartung | iPhone | Android |
|---|---|---|---|
| Adresse öffnen | Begrüßung mit Farben und richtiger Schrift, unten „Impressum · Datenschutz“ | ☐ | ☐ |
| Einrichten, dann „Impressum“ antippen, zurück | Du bist wieder in DartPath | ☐ | ☐ |
| Zum Home-Bildschirm hinzufügen, von dort starten | Vollbild ohne Browserleiste | ☐ | ☐ |
| In der installierten App: Einstellungen → Datenschutz → „Zurück zu DartPath“ | Wieder in den Einstellungen | ☐ | ☐ |
| Flugmodus an, App neu starten, ein Leg 501 spielen, „Datenschutz“ öffnen | Alles geht | ☐ | ☐ |
| Flugmodus aus, anmelden: für den Code zur Mail-App wechseln und zurück | Eingabefeld für den Code ist noch da | ☐ | ☐ |
| Auf dem zweiten Handy anmelden | Gleicher Stand | ☐ | ☐ |
| Freund per QR-Bild dazuholen, Match beenden | Ergebnis wartet beim Freund auf „Start“ | ☐ | ☐ |
| Mikrofon im Spiel antippen, Hinweis bestätigen, „sechzig“ sagen | 60 wird erkannt, oder ein klarer Hinweis erscheint | ☐ | ☐ |
| Ansager einschalten, eigene Ansage aufnehmen und abspielen | Du hörst beides | ☐ | ☐ |
| „Alle meine Daten exportieren“, Datei wieder einlesen | Datei lässt sich sichern und einlesen | ☐ | ☐ |
| Zurück-Geste in Menü, Blatt und Spiel | Immer ein Schritt, das Spiel fragt nach | ☐ | ☐ |
| 20 Minuten spielen | Bildschirm bleibt an, nichts hängt | ☐ | ☐ |
| Mit einem Testkonto „Konto löschen“ | Unter Authentication → Users ist der Nutzer weg | ☐ | ☐ |

- [ ] Alles abgehakt: `auf_echten_geraeten_getestet` auf `true`.

Ältere Geräte: DartPath braucht mindestens Safari 16.2, Chrome 111 oder Firefox 113 (Annahme aus den benutzten Funktionen, nicht auf solchen Geräten getestet).

## 6. Freigeben
- [ ] `freigegeben` in `betreiber.json` auf `true` setzen, `dev/tools/build_all.sh` ausführen, committen.
- [ ] `dev/tools/release_check.sh` meldet „ALLES ERLEDIGT“. Erst dann veröffentlichen und bewerben.

## 7. Danach im Blick behalten
- [ ] Einmal pro Woche ins Supabase-Dashboard schauen: Nutzerzahl, Fehler, Mail-Versand. Wird viel Unsinn angemeldet, unter Settings → Authentication → Bot and Abuse Protection ein CAPTCHA einrichten. **Achtung:** Nicht einfach einschalten – die App kann das noch nicht und niemand könnte sich mehr anmelden. Vorher muss die App angepasst werden, und die Datenschutzerklärung auch.
- [ ] Mails an deine Kontaktadresse innerhalb eines Monats beantworten, vor allem Fragen zu Daten.
- [ ] **Neue Nutzungsbedingungen** gelten für bestehende Konten nur mit Zustimmung. Wer schon vor dieser Version ein Konto hatte, hat ihnen noch nicht zugestimmt.
- [ ] Neue Funktion, neuer Anbieter oder neuer Tarif? Erst die Datenschutzerklärung anpassen.
- [ ] **Bevor Werbung oder Abo dazukommen:** `store.md`, Teil H abarbeiten. GitHub Pages ist nicht für Online-Geschäfte gedacht ([Quelle](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits)). Reine Rechts- und Hilfeseiten sind nach dem Wortlaut wohl in Ordnung; die spielbare Fassung im Browser solltest du dann abschalten oder umziehen.

## Lizenzen
- **Schriften:** Barlow und Barlow Condensed, SIL Open Font License 1.1. Sie dürfen mit der App ausgeliefert werden, wenn der Lizenztext dabei ist. Er liegt in `fonts/OFL.txt` und ist unter „Über DartPath“ und im Impressum verlinkt.
- **Töne:** Die App erzeugt sie selbst, es gibt keine Tondateien.
- **Symbole und Zeichnungen:** stehen als eigener Code im Projekt, ohne Hinweis auf eine fremde Sammlung.
- **Fremde Programmbibliotheken:** in der Browser-Fassung keine. In der Store-App Capacitor und Erweiterungen (MIT) sowie AndroidX und Kotlin (Apache 2.0). Die Liste steht in `mobile/lizenzen.json` und in der App unter „Über DartPath“ → Lizenzen.
- **Eigener Code:** Im Repo steht keine Lizenz. Ist das Repo öffentlich, darf man den Code ansehen, aber nicht ohne Weiteres weiterverwenden. Willst du das anders, brauchst du eine LICENSE-Datei.
