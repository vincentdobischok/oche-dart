# Oche – Umsetzungsplan „veröffentlichungsreif“

Quellen: docs/review/ux.md (UX-xx), features.md (Fxx), tech.md (Txx). Der Nutzer will ausdrücklich **keine Fehler**. Jede Phase endet mit grünen Tests, Screenshots, die angesehen wurden, und einem Deploy. Bestehende Spielstände müssen immer weiter laden (migrate() erweitern, Keys nie umbenennen, strenge Validierung beibehalten).

## Grundregeln für alle Phasen
- **Source of Truth** ist das Repo `/home/user/oche-dart`: Quellcode, Tests und Werkzeuge liegen unter `dev/`, die gebaute PWA im Repo-Root (GitHub Pages, Branch main, `/`). Nichts mehr im Scratchpad pflegen.
- **Nutzerentscheidungen, die gelten:**
  - Die Doppel-Abfrage bleibt. Standard ist „Genau“. Sie soll schlank sein, aber nicht ungenau werden.
  - Checkout-Hilfe zeigt immer den Profi-Weg für den aktuellen Rest, dazu eine Alternative (siehe A1).
  - Lang drücken = Triple bleibt.
- **Plattform:**
  - Single-File-App, kein Backend, kein alert/confirm/prompt.
  - Artifact-Version: kein Download, kein Share, kein Mikrofon. Immer per Feature-Detection prüfen und die Funktion ggf. ausblenden.
  - PWA: Fonts sind lokal eingebunden.
- **Design:** „Chalker bei Nacht“ (docs/design.md). Keine Emojis als Icons. Touch-Ziele ≥ 44 px, Eingabefelder 16 px. `prefers-reduced-motion` respektieren. Dark, Light und System müssen alle funktionieren.
- **Texte:** Neue Texte nur noch über `t(key)` ab Phase A (i18n-Gerüst), Deutsch zuerst.

## Phase A – Fundament & Sofort-Fixes (Tech-P0)
- **A0 Repo-Struktur:**
  - Alle Pfade relativ machen. Tests müssen aus dem Repo laufen.
  - `dev/tools/build_all.sh` baut beide Varianten: `dev/dist/artifact.html` und die PWA im Root. Dazu gehört `dev/pwa/` mit Vorlagen für sw.js und manifest, plus build-pwa.py.
  - `dev/test/run_all.sh` muss bei einem Fehler mit Exitcode ≠ 0 enden (T12).
  - GitHub-Actions-CI (T12) anlegen, mit Playwright-Container.
  - `.gitignore` für Screenshots und Ausgaben.
- **A1 Checkout-Hilfe (Nutzerwunsch):**
  - Immer den Profi-Weg (Haupttabelle) für den aktuellen Rest anzeigen, unabhängig davon, wie viele Darts übrig sind. Die Darts, die in dieser Aufnahme noch geworfen werden können, sind hervorgehoben („jetzt“), der Rest ist gedimmt („nächste Aufnahme“).
  - Die Alternative wird genauso behandelt.
  - Keine Wege mehr, die aus der Zahl übriger Darts errechnet werden. Ausnahme: Ist der Rest mit den übrigen Darts nicht checkbar und gibt es keinen Profi-Weg (Bogey/>170), wird nichts angezeigt.
  - Gilt überall: 501, Multiplayer, Bot, Drills, Großanzeige.
- **A2 T2:** `dd` in `cleanEvents` erhalten. repro_dd als Regressionstest aufnehmen.
- **A3 T3 Wake Lock:** im Spiel aktiv; Schalter in den Einstellungen.
- **A4 T4:** Service Worker cache-first für Navigation. **T11:** Update-Toast nicht im Spiel bzw. Ergebnis-Screen, sondern oben.
- **A5 T5:**
  - Aggregate sparse speichern und nach 90 Tagen auf Monate verdichten.
  - Schlanke Tageskarte für Streak und Kalender.
  - Lokal 60 Rohsessions behalten; Byte-Limit nur für die Cloud.
  - Memoisierung (T15). Ziel: commit < 20 ms und State < 300 KB nach 5 simulierten Jahren.
- **A6:**
  - T6: Schreibfehler werden sichtbar.
  - T9: globaler Fehler-Handler.
  - T16: Restore aller Spieltypen validieren und Snapshot-Version mitführen.
  - T19: Abgleich über das storage-Event.
- **A7 T7/T8/F10 Backup:**
  - Backup als Datei: Share → Download → Zwischenablage.
  - Import per Datei.
  - Sicherung vor Import und Reset, mit Toast „Rückgängig“.
  - Backup-Erinnerung.
  - Hinweis im Safari-Tab („Zum Home-Bildschirm“) und Anzeige des Speicherstatus.
- **A8 T10:** Cloud-Sync führt Stände zusammen (Merge) statt sie zu ersetzen.
- **A9:**
  - T13: „Über Oche“ mit Version, Datenschutz und Lizenzen, plus fonts/OFL.txt.
  - T21: Statusleiste black-translucent, theme-color folgt dem In-App-Theme.
  - T22: Icons verkleinern, Manifest-shortcuts.
  - T23: toten Code entfernen.
  - T14: i18n-Gerüst `t()`.

## Phase B – Spiel-Screen & Erlebnis
- **B1 UX-01:** Querformat und Tablet zweispaltig (Skizze B).
- **B2 UX-05 Doppel-Abfrage:**
  - Kein Modal mehr, sondern eine große Inline-Zeile anstelle der Chip-Reihe direkt über der Tastatur.
  - Keine Vorauswahl. Die Eingabetasten sind gesperrt (mit Hinweis), bis man antippt: ein Tipp, kein Abdunkeln. „Zurück“ = Aufnahme zurücknehmen.
  - Checkout: dieselbe Zeile in zwei Stufen („Darts gebraucht“ → „davon aufs Doppel“). Fällt weg, wenn eindeutig, z. B. nur 1 Dart möglich.
  - Einstellung „Doppelquote erfassen: Genau (Standard) / Nur Checkout / Aus“. Bei „Aus“ zeigt die Statistik „Chancen-%“ und kennzeichnet das.
  - Einstellung „Gäste fragen: an/aus“ (Standard an).
  - Im Dart-für-Dart-Modus nur fragen, wenn es mehrdeutig ist (wie bisher).
- **B3:**
  - UX-06: Backspace und Undo trennen, Toast „Wiederherstellen“.
  - UX-08: gerade geworfener Wert groß einblenden plus Leiste „Letzte“.
  - UX-10: Auto-Dart-für-Dart im Finish ansagen und als Einstellung.
- **B4 UX-09:** Großanzeige per Tipp auf den Rest; Gegnerrest bei 2 Spielern voll deckend.
- **B5 UX-14:** Schnelltasten personalisieren (häufigste eigene Aufnahmen, Start-Set nach Spielstärke). Im Finish-Bereich Chips „Rest“ und Setup-Werte.
- **B6 UX-07 + F01 Erfolgs-Momente:**
  - Overlays für 180, Ton+ und High-Finish; Finish-Karte im Ergebnis.
  - Audio-Modul (WebAudio-Unlock, `navigator.audioSession` per Feature-Detection).
  - Caller Stufe 1: `speechSynthesis` mit den Optionen Aus / Score / Score + Rest; Stimme wählbar, deutsch oder englisch.
  - Caller Stufe 2 (nur in der PWA): eigene Aufnahmen pro Ansage (0–180, Bust, Game shot, „Du brauchst …“) per MediaRecorder in IndexedDB, mit Assistent „nächste Zahl“. Wo keine Aufnahme existiert, übernimmt TTS. Aufnahmen separat sichern. Keine echten Caller-Stimmen.
- **B7 UX-16:** Farbenblind-Modus, ✓/✕-Glyphen, `aria-live` für den Rest, Fokus-Trap (T20).

## Phase C – Struktur, Onboarding, Profile, Statistik
- **C1:**
  - UX-03 Onboarding in 3 Schritten: Ziel, Spielstärke → Startlevel bzw. Einstufung, Bot-Vorgabe und Doppel-Modus; danach Name und Eingabe-Art.
  - Coach-Hinweise beim ersten Spiel.
  - Bestehende Nutzer sehen kein Onboarding, sondern einmal „Was ist neu“.
- **C2 UX-04 Navigation:**
  - Start · Spielen · Training · Statistik. Der Pfad zieht in den Start-Screen (große Karte „Nächstes Level“ + „Ganzer Pfad“).
  - „Spielen“ = Match-Setup mit den letzten Gegnern und „Wie letztes Mal“.
  - „Training“ gruppiert in drei Abschnitte.
  - Start-Screen nach Skizze D.
- **C3 F03 Lokale Profile:**
  - Jedes Profil hat seinen eigenen State und Key; das erste Profil bleibt `oche.v1`.
  - Profilwechsel über den Start-Screen.
  - Im Multiplayer sind Profile wählbar, damit Mitspieler echte Statistik bekommen. Gäste bleiben möglich.
  - Cloud-Sync nur für das Hauptprofil.
- **C4:** UX-11: Match-Setup mit Sticky-Start, letzten Gegnern und „Mehr Optionen“. F15: Ausbullen, First-to als Standard, Anwurf sichtbar.
- **C5:**
  - UX-12: benannte Ränge mit Fortschritt; Pills erklärt.
  - UX-13: Statistik neu – Verlauf oben, KPIs mit Delta, Karriere einklappbar, Heatmap.
  - F17: Glossar (i).
  - F20: Trainingskalender.
  - F06: Wochenreport.
- **C6:**
  - UX-15: Ergebnis-Screens mit Aufnahme-Chart und Coach-Satz.
  - F07: Teilen als Bild (Canvas → share files, Fallback Text).
- **C7:**
  - UX-17: Light-Theme auffrischen.
  - UX-20: Einstellungen gruppieren, inklusive Hilfe und Regeln.
  - UX-22: Leer-Zustände.
  - UX-18 und UX-19: Pfad-Kapitel einklappbar, „Zu meinem Level“.
- **C8:**
  - F05: Tagesplan mit „Jetzt üben“.
  - F14: eigene Ziele mit Prognose.
  - F13: Tipp-Follow-up.
  - F18: „Streak in Gefahr“.
- **C9 Design-Auffrischung (vom Nutzer so freigegeben, verbindlich für ganz Phase C):** Ziel ist eine klassische, starke Dart-App, nutzerfreundlich und nicht mehr „krass monoton“, aber auch nicht crazy.
  - Grundstil bleibt dunkel, ruhig, große Tafel-Zahlen (Barlow Condensed). Kein Neon, keine wilden Verläufe.
  - Modusfarben (gedeckt, in Dark und Light kontrastgeprüft) ziehen sich durch Kachel, Kopfzeile und Ergebnis: X01 Gold/Orange, Training/Level Grün, Cricket Blau, Around the Clock Türkis (weitere Modi aus Phase D bekommen eigene Töne aus derselben Familie).
  - Spielerfarben im Multiplayer (z. B. Gold, Blau, Grün, Koralle) für Karte, Rahmen und Statistik; aktiver Spieler sofort erkennbar. Farbenblind-Modus bleibt korrekt (Spielerfarben dort unterscheidbar halten).
  - Board-Logik konsequent: Rot = Triple, Grün = Doppel/getroffen.
  - Startseite: Karte „Heute“ (Tagesplan, Serie, großer Knopf „Spiel starten“), darunter Modi als farbige Kacheln mit schlichten Linien-Icons (SVG, keine Emoji), unten Tab-Leiste Start · Spielen · Training · Statistik.
  - Statistik: KPI-Kacheln (Average, Doppelquote, 180er, höchstes Finish) mit Delta, farbige Verlaufskurven.
  - Light Mode: sauberes Weiß/Hellgrau statt Creme-Braun, Gold kräftiger (UX-17).
  - Feinschliff: leichte Schatten auf Karten, dezente Verläufe nur auf Hauptknöpfen, kurze Animationen bei 180/Checkout (prefers-reduced-motion beachten).
  - Spiel-Screen bleibt aufgeräumt wie in Phase B, bekommt nur Modus-/Spielerfarbe.
  - design.md mit den neuen Tokens aktualisieren; Kontraste WCAG AA in beiden Themes prüfen; Screenshots (dev/tools/shots.js) vorher/nachher.

## Phase D – Spielmodi
- **D1 F02 Cricket:** Standard und Cut-Throat, Marks-Tafel, MPR-Statistik, Bot-Zielwahl. Dazu Around the Clock als Solo- und Multi-Modus mit **Varianten (Nutzerwunsch)**: Feld-Modus **Einzel** (jedes Segment der Zahl zählt: S/D/T), **nur Single**, **Doppel** (bisheriges Doppel-Training D1–D20 + Bull), **Triple** (T1–T20); Optionen Reihenfolge 1→20 / 20→1 / zufällig, Bull am Ende an/aus, „Treffer überspringen“ (D/T zählt als 2/3 Felder weiter) an/aus. Statistik je Variante (Darts bis Ende, Trefferquote pro Zahl, Heatmap).
- **D2 F08 Party- und Trainingsspiele:** Halve-It, Shanghai, Killer. Die JDC-Challenge nur, wenn die Regeln sicher belegt sind; sonst weglassen.
- **D3 F19 Bot-Leiter:** 6 fiktive Gegner (keine echten Namen), Best of 5.
- Alle Modi im Multiplayer, mit Profilen, Bots, Statistik pro Modus und Reload-Festigkeit.

- **D-Extra (Nutzerwunsch, aus 2 Trainingsvideos; eigene Namen, Regeln wie unten):**
  - **„Konter-Check“** (2–4 Spieler oder gegen Bot): Runde = jeder wirft 1 Aufnahme auf Score (so hoch wie möglich). Danach muss jeder den Score seines Vorgängers (Spieler 1 den von Spieler 2 usw., bei 2 Spielern über Kreuz) mit Double-Out auschecken, in möglichst wenigen Darts (Bust = Rest bleibt). Wer zuerst checkt (wenigste Darts; Gleichstand → beide 1 Punkt), bekommt 1 Punkt. Score > 170 oder nicht checkbar (z. B. 169, 168, 166, 165, 163, 162, 159) → Score wird auf den nächsten checkbaren Wert ≤ 170 gekappt, Regel in der Hilfe erklärt. Spiel auf N Runden (Standard 10) oder First-to. Checkout-Route (Profi + Alternative) wird angezeigt. Statistik: Scoring-Schnitt der 1. Aufnahme, Darts pro Checkout, Checkout-Quote nach Bereich. Bot-Variante nutzt bestehende Bot-Engine.
  - **„Doppel-Route“** (Solo, 2+ Spieler oder Bot): pro Aufnahme 3 Darts auf eine feste Doppel-Kette, ein Dart je Doppel (Standard: Runde A D20 → D10 → D5, Runde B D16 → D8 → D4, abwechselnd). Jeder Treffer = 1 Punkt, Eingabe Treffer/Fehler je Dart (oder Single/Doppel/daneben für Statistik). N Runden (Standard 10), meiste Punkte gewinnt. Eigene Routen frei festlegbar (Liste von Doppeln inkl. Bull, beliebige Länge, Vorlagen z. B. D18→D9, D12→D6→D3). Statistik: Trefferquote pro Doppel fließt in die Doppel-Heatmap und Doppelquote-Übersicht (als Trainingswert getrennt von Match-Doppelquote).

## Phase E – Trainingsqualität
- **E1 F04a:** Alle 300 Level mit dem Bot-Modell auf Ø A(n) simulieren (2 000×) und die Schwellen auf P(1 Stern) 50–65 % setzen, Boss 35–50 %. QA-Report dazu. Bestehende Sterne der Nutzer bleiben gültig.
- **E2 F04b/c:**
  - Kompetenzprofil pro Kategorie.
  - Brücken-Übung nach 6 Fehlversuchen; Angebot zum Überspringen.
  - „Deine Chance ≈ x %“.
- **E3 F11:** Meister-Modus nach Level 300.
- **E4 F12:** Einstufung mit 2 Legs + 15 Darts aufs Lieblingsdoppel; laufende Re-Einstufung.
- **E5 F09:** Spracheingabe-Fallback über webkitSpeechRecognition (PWA/iOS), wenn die Plattform-Diktierfunktion fehlt.

## Phase F – Englisch
- **F1:** Alle Texte über `t()`. Englische Übersetzung, Sprache wählbar (Standard: Gerätesprache). Zahlwort-Parser für EN, Caller-TTS in EN.

## Phase G – Alle Spiele gegen Freunde oder Bot
- **Ziel (Nutzerwunsch):** Jedes sinnvolle Spiel geht auch gegen Gäste, Profile und Bots (inkl. „Auf meinem Level“), mit denselben Bausteinen wie die Phase-D-Modi (Typ `party`, 2–8 Spieler, Reihenfolge und Anwurf wie dort). Solo bleibt Voreinstellung und unverändert.
- **Regeln:**
  - **Bob's 27 (`bobs`):** Alle spielen dieselbe Doppel-Folge D1 bis Bull, rundenweise abwechselnd. Wer auf 0 oder darunter fällt, ist raus. Sieger: höchste Punktzahl am Ende. Ist nur noch einer drin, gewinnt er sofort – die laufende Runde wird zu Ende gespielt, damit alle gleich viele Darts hatten. Fallen alle Verbliebenen in derselben Runde raus: Unentschieden zwischen diesen.
  - **Doppel-Training (`drill`):** Gleiches Doppel, gleiche Dartzahl, je 3 Darts abwechselnd. Meiste Treffer gewinnen.
  - **Around the Clock auf Doppel (`atc`):** Wer zuerst fertig ist, gewinnt. Die Runde wird zu Ende gespielt; bei gleicher Runde entscheidet die geringere Dartzahl, sonst Unentschieden.
  - **Checkout-Leiter (`ladder`):** Gleiche Startzahl und Rundenzahl, jeder klettert auf seiner eigenen Leiter. Sieger: höchster geschaffter Checkout, dann mehr geschaffte Checkouts, sonst Unentschieden.
  - **Zufalls-Checkouts (`random`):** Alle bekommen dieselben Zahlen in derselben Reihenfolge. Meiste Checkouts, dann weniger Darts in den geschafften, sonst Unentschieden.
  - **100 Darts Scoring (`score100`):** Gleiches Ziel, gleiche Aufnahmen. Meiste Punkte.
  - Checkout-Spiele: Eine Runde ist eine Zahl; darin wird Aufnahme um Aufnahme abgewechselt, bis jeder seine Zahl geschafft oder seine Darts verbraucht hat.
  - Warm-up, Einstufung und Quiz bleiben solo.
- **Daten:** Nur eigene Würfe zählen in Statistik, Rekorde und Doppelquote. Rekorde gelten für Solo und Mehrspieler gemeinsam, weil die Regeln gleich sind – aber nur, wenn man selbst bis zum Ende gespielt hat. Siegerbilanz gegen Gäste und Bots je Spiel, getrennt von der X01-Bilanz.

## Phase H – Konten
- **Ziel (Nutzerwunsch):** Mit E-Mail und einmaligem Benutzernamen anmelden; der Stand ist auf allen Geräten gleich. Später: Freunde melden sich beim Spiel auf einem fremden Handy an, und die Partie zählt in ihrer Statistik. Ohne Konto bleibt alles voll spielbar. Nur in der PWA; die Claude-Artifact-Version behält ihren eigenen Cloud-Sync.
- **Server:** Supabase (Gratis-Stufe). Zugang nur in `dev/src/config.json` (Projekt-Adresse und Publishable Key). Leer = Funktion unsichtbar, kein Netzwerkaufruf. Geheime Schlüssel brechen den Build ab. Einrichtung: `dev/docs/konten-setup.md`.
- **H1 Anmelden:**
  - E-Mail → Code aus der Mail, kein Passwort, kein Link (der öffnet auf iOS außerhalb der installierten App). Erneut senden nach 60 s; klare Meldungen bei falschem Code, Limit, offline, Serverpause.
  - Benutzername: 3–20 Zeichen (A–Z, Ziffern, `_ . -`), eindeutig ohne Groß-/Kleinschreibung, gesperrte Namen, änderbar.
  - Sitzung nur in `oche.acct`; Erneuerung unter einer Sperre für alle Tabs; Abmelden.
- **H2 Abgleich:**
  - Ein Konto gehört zu genau einem lokalen Profil. Liegen dort schon Daten, wird immer gefragt: verbinden (mit Sicherung vorher) oder eigenes Profil.
  - Ein Spielstand je Nutzer mit Versionsnummer. Geschrieben wird nur auf die erwartete Version; sonst laden, zusammenführen, erneut schreiben. Nie während einer Partie oder auf dem Ergebnis-Screen austauschen.
  - Zusammenführen mit dem letzten gemeinsamen Stand (Drei-Wege, `merge3.js`): Zähler sind exakt L + R − Basis.
  - Zurücksetzen/Import auf einem Gerät gilt überall. Was ein anderes Gerät seit dem letzten Abgleich neu gespielt hat, kommt dazu; dort gibt es Sicherung und „Rückgängig“.
  - Bekommt der Spielstand später neue Felder oder Bedeutungen, die ältere App-Versionen beim Hochladen verlieren würden: `v` im Konto-Dokument erhöhen (`acPayload`/`acApply`), dann warten ältere Versionen mit „Bitte aktualisieren“.
  - Rechte: RLS an allen Tabellen, nur Lesen des Eigenen, Schreiben nur über Funktionen, ohne Anmeldung nichts.
  - Abmelden (Daten behalten oder vom Gerät löschen), Konto löschen in der App.
- **H3 Matches mit Freunden:** Ein Freund mit eigenem Konto spielt auf dem Handy des Gastgebers mit; das Match zählt danach auch in der Statistik des Freundes. Server: `dev/supabase/konten_h3.sql` (nach `konten.sql`). App: `friend.js`, `qr.js`.
  - **Verbinden:** Der Gastgeber zeigt QR-Bild und 8 Ziffern (10 min, einmal verwendbar). Der Freund tippt den Code ein oder scannt, sieht den Benutzernamen des Gastgebers und bestätigt. Der Zifferncode steht zuerst, weil ein QR-Link auf iOS den Browser statt der installierten App öffnet. Der Code steht im Link nur hinter `#` und wird sofort aus der Adresse entfernt.
  - **Freigabe:** 12 Stunden, vom Freund jederzeit beendbar. Der Gastgeber bekommt nur den Benutzernamen, nie Zugriff auf Spielstand oder Konto des Freundes. Im Match ist der Freund ein Gast mit `fr` (Freigabe) und `fo` (Angebot); beides steht nie im Spielstand.
  - **Angebot:** Nach dem Match gehen nur die Würfe des Freundes und das Ergebnis auf den Server (von anderen Name, Art, Legs). Offline wartet es auf dem Gerät. Kennung und Fassung machen doppeltes Senden folgenlos. „Letzte Eingabe korrigieren“ nimmt das Angebot zurück, das neue Ergebnis ersetzt es. Hat der Freund schon übernommen, bleibt seine Fassung; der Gastgeber sieht das. Abgebrochene Matches werden nicht verschickt.
  - **Übernehmen:** Die App des Freundes rechnet Average, Doppelquote, Finishes und Rekorde selbst aus den Würfen und verwirft Unmögliches. Übernommen wird nur die Fassung, die der Freund gesehen hat. Die Partie hat die feste Kennung `h3-<Angebot>`, deshalb zählt sie auch auf mehreren Geräten genau einmal.
  - **Was zählt:** Average, Doppelquote, Verlauf, Rekorde, Darts und Tagesziel wie bei einem mitspielenden Profil. Nur X01 zählt in Average und Doppelquote des X01. Keine Level, keine Sterne, keine Siegerbilanz gegen Gäste oder Bots.
  - **0 XP, bewusst:** Die Zahlen gibt jemand anders ein, zwei Freunde könnten sich also beliebig viele XP zuschieben. Außerdem werden XP beim Abgleich addiert: Nehmen zwei Geräte gleichzeitig an, kämen sie doppelt an.
  - **Spiele:** alle mit mehreren Spielern (X01 und 13 weitere). Die Bot-Leiter nicht: Dort spielt der Gastgeber allein gegen Bots.
  - **Grenzen:** 30 Codes pro Stunde, 10 falsche Versuche in 15 min, 60 Angebote je Freigabe, 100 offene je Freund, offene Angebote 30 Tage, 128 KB je Angebot, 20 MB je Gastgeber (mit Übernommenem). Aufgeräumt wird nebenbei, ohne Cron.
  - **Abfragen:** nur bei offenem Code-Dialog im kurzen Takt, sonst beim Öffnen und beim Zurückkehren in die App. Fehlt das SQL, fragt die App 12 Stunden lang nicht von selbst nach.
  - **Daten:** keine neuen Felder im Spielstand, `v` bleibt 1. Ältere Versionen zeigen übernommene Partien wie jede andere.
  - **Restrisiko:** Ein Gastgeber kann falsche, aber mögliche Würfe eintragen. Schutz: Der Freund sieht Ergebnis und Average und kann ablehnen.
- **H4 Vorbereitung für alle (gebaut, Freigabe offen):** Die App ist für jeden gedacht; die Anschrift im Impressum bleibt vorerst eine Lücke.
  - Regeln: Betreiberangaben stehen nur in `dev/pwa/betreiber.json` (außerhalb von `dev/src`, damit sich das Artifact nicht ändert). „Entwurf“ auf den Rechtsseiten verschwindet erst, wenn nichts mehr offen **und** freigegeben ist (`recht.py`, `release_check.sh`).
  - Inline-Skripte der PWA sind per Hash in der Content-Security-Policy freigegeben (`build-pwa.py` rechnet sie aus). Neue Netzziele, Skripte oder Einbettungen brauchen dort eine Änderung **und** eine in der Datenschutzerklärung. Keine Inline-Handler (`onclick=`), kein `eval`.
  - `light-dark()` nur mit Farben und nur in Regeln der obersten Ebene; der Build erzeugt daraus den Ersatz für ältere Browser und bricht sonst ab.
  - Neue Daten auf Gerät oder Server: `lgCollect()`/`export_account()`, `lgWipe()`/Kaskade und `dev/pwa/recht/datenschutz.*.html` mitziehen.
  - **Name:** Die App heißt vorläufig „DartPath“ („Oche“ ist eine Marke anderer). In den Quellen steht „Oche“ als Platzhalter, der Build setzt den Namen aus `dev/app-name.json` ein (`dev/tools/appname.py`). Neue Texte also weiter mit „Oche“ schreiben, neue Dateinamen dort eintragen. Nur im Kapitelnamen „Am Oche“ ist die Abwurflinie gemeint. Technische Kennungen (`oche.*`, Cache, IndexedDB, `"app": "oche-…"`, Repo, Web-Adresse, Manifest-`id`, SQL-Schema `oche_private`) ändern sich nie.
  - Vor der ersten Spracheingabe steht ein Hinweis (`oche.mic`, `micAsk()`); Suiten ohne Onboarding überspringen ihn über `__ocheNoIntro`.
  - Konto ab 16, ohne Ausnahme über die Eltern. Nutzungsbedingungen gelten beim Anlegen des Kontos, die Datenschutzerklärung informiert nur.
  - Rechtsseiten öffnen im selben Fenster; `oche.ret` (sessionStorage) merkt sich den Rückweg.
  - SQL: `konten_h4.sql` hängt Bremsen vor die vorhandenen Funktionen. Reihenfolge `konten.sql` → `konten_h3.sql` → `konten_h4.sql`. HTTP 429 heißt für die App immer „später noch einmal“, nie „verwerfen“.
  - QA: Update-Prüfung immer mit den ausgelieferten Dateien aus dem Repo-Root (`qa_phase_h4.js`), Server mit `sql_qa_h4.sh`. Auf gemeinsamen Geräten gehört in den Export nur das Konto des aktiven Profils. In Server-Funktionen `limits` immer zuerst sperren, dann den Rest (sonst Verklemmung).
  - Offen: `dev/docs/veroeffentlichung.md` (Betreiber), CAPTCHA gegen Massen-Anmeldungen, Prüfung auf echten Geräten.

## Phase I – Navigation und Übersicht
- **Ziel (Nutzerwunsch):** Der Pfad ist von überall mit einem Tipp erreichbar, die Spiele stehen übersichtlich auf einem eigenen Screen, das Training ist nach dem sortiert, was man verbessern will. Ersetzt die Navigation aus C2 und die Modus-Leiste aus D/G.
- **I1 Leiste unten:** Start · Pfad · Spielen · Training · Statistik. Der Pfad ist ein Tab ohne Zurück-Pfeil. Die Karte auf „Start“ bleibt, die Karte im Training entfällt. Handy quer: flache Leiste.
- **I2 Spielen in zwei Schritten:**
  - Schritt 1 (Tab „Spielen“): „Nochmal wie zuletzt“, dann Klassiker (X01, Cricket, Bot-Leiter), Party (Killer, Halve-It, Shanghai, Konter-Check) und Trainingsduelle (die übrigen acht).
  - Schritt 2: gewähltes Spiel mit „Anderes Spiel“, Gegner, Spieler, Regeln, Start. Spieler und Regeln bleiben beim Wechsel des Spiels stehen.
  - Direkteinstiege (Kacheln auf „Start“, Training, Revanche, Einführung) öffnen gleich Schritt 2; die Kachel „Party & Spiele“ öffnet die Auswahl beim Abschnitt Party.
  - „Nochmal wie zuletzt“ gilt wie bisher für das letzte X01-Match (`lastMatch`; seit Phase J für alle Spiele). Fehlt ein Mitspieler (Profil gelöscht), geht erst das Setup mit Hinweis auf.
- **I3 Training:** Vorbereiten (Aufwärmen, Einstufungstest), Scoring, Doppel, Checkout, Treffsicherheit, Matchpraxis.
- **Daten:** keine neuen Felder, keine Migration. `NEWS_VER` = 9 (seit Phase J: 10) in beiden Varianten; die Konto-Neuigkeit (8) sieht nur, wer sie noch nicht hatte.

## Phase J – Zurück-Taste und „Nochmal“ für alle Spiele
- **J1 Zurück (nur PWA, `back.js`):** Zurück-Taste, -Geste und Browser-Zurück gehen genau einen Schritt zurück: Blatt/Dialog → Setup → Spielauswahl → Start → App verlassen. Tab-Seiten und Einstellungen führen zu „Start“, das Ergebnis dorthin, wohin auch sein „Fertig“ führt, das Willkommen eine Frage zurück.
  - Laufendes Spiel: große Anzeige zu, Doppel-Abfrage zu, sonst die Nachfrage des Beenden-Knopfs. Zweites Zurück schließt nur die Nachfrage. Beendet wird nie von selbst.
  - Der Verlauf enthält nur die Tiefe (`history.state = {oche: n}`), höchstens vier Einträge. Geht die App selbst zurück, wird still zurückgeblättert. „Vorwärts“ hat keine Wirkung.
  - Chrome überspringt beim Zurück-Knopf Einträge, die ohne Berührung angelegt wurden; `history.back()` im Test zeigt das nicht. Deshalb: `pushState` nur nach einem Tipp (`BK.hand`), sonst Vorblättern in den vorhandenen Eintrag (`BK.top`). Bei der Nachfrage nach „Zurück“ steht der Verlauf bis zum nächsten Tipp eine Ebene niedriger als die App.
  - `replaceState` an anderer Stelle (Shortcut, Code aus dem QR-Link) muss `history.state` behalten.
  - Im Artifact und eingebettet in fremde Seiten aus: Die Einträge eines iframes landen im Verlauf der umgebenden Seite, dort liefe „Zurück“ anders als erwartet.
- **J2 „Nochmal wie zuletzt“ für alle 15 Spiele:** neues Feld `profile.lastGame` = `{m, vs, players, o, startMode, ts}` für alles außer X01-Matches; die stehen weiter in `lastMatch`. Es gilt der Eintrag mit dem späteren `ts`. So bleibt es richtig, wenn eine ältere App-Version nur `lastMatch` schreibt.
  - Gemerkt wird beim Start aus „Spielen“ und aus dem Training (auch allein, auch 501 allein) und in der Bot-Leiter. Level, Tagesplan, Tipps, Quiz, Aufwärmen und Einstufung zählen nicht.
  - `cleanLastGame()` ist streng: unbekanntes Spiel, unbekannter Regelwert oder falsche Spielerzahl → Eintrag leer, nie stillschweigend andere Regeln. Was ausgelost wird (Killer-Zahlen, Reihenfolge, Checkouts), wird neu ausgelost.
  - Gelöschtes Profil oder eigener Name gleich Gastname → Setup mit Hinweis. Gäste sind nur Namen und starten immer. Bot-Leiter: derselbe Gegner; ist er gesperrt, öffnet sich die Leiter.
  - Freund mit Konto: Im Spielstand steht nur der Name. Gilt die Freigabe noch, ist er wieder verbunden. Ist sie seit dem letzten Spiel abgelaufen oder beendet, öffnet sich das Setup mit Hinweis; wer dann startet, spielt mit Gast und wird nicht wieder gefragt. Das wissen nur die Freigaben im Gerätespeicher (dort 90 Tage nach Ablauf, die 40 neuesten), danach ist der Freund ein gewöhnlicher Gast.
  - Abgleich: Das später gestartete Spiel gilt. Ältere Versionen schreiben den Stand ohne das Feld zurück – ein fehlender Eintrag löscht deshalb nie (`lastGame3()`), nur Zurücksetzen/Import tut das. Der Kontostand bekommt keine höhere `v`: Sie würde ältere Versionen für ein Komfort-Feld aussperren.
- **J3 Neuigkeiten:** `NEWS_VER` = 10. Artifact: ein Eintrag („Nochmal“). PWA: Zurück-Taste und „Nochmal“ in einem Eintrag, mit Konto-Konfiguration dazu „Freund mit Konto“. Die Phase-I-Einträge sieht nur noch, wer unter 9 steht.
- **J4 Anmeldung:** Der Countdown „Erneut senden“ ist für Screenreader ausgeblendet, der Knopf heißt immer gleich; am Ende kommt eine Meldung.
- **Tests:** `dev/test/phase_j.js`, `dev/test/qa_phase_j.js`.

## Phase K – Technik-Schule und Fehlerhilfe
- **K1 Schule (`school.js`, Texte `i18n_school.js`, Zeichnungen `school_fig.js`):** 12 Lektionen in 3 Stufen (Grundlagen 4, Sicher werden 5, Fortgeschritten 3). „Wechseln“ und „Stand anpassen bei blockiertem Feld“ sind eine Lektion. Aufbau je Lektion: Zeichnung, Schritte, drei Punkte „Darauf achten“, häufiger Fehler, Übung, Belege. Nichts ist gesperrt, „Als Nächstes“ ist nur ein Vorschlag.
- **K2 Fehlerhilfe:** 10 Fehlerbilder mit drei bis vier möglichen Ursachen, Selbstcheck und einer Sache zum Ausprobieren. Keine Rangfolge nach Wahrscheinlichkeit, weil sie nicht belegt ist. Bei Schmerzen: Pause und ärztlicher Rat, keine Lektion, keine Übung.
- **K3 Zeichnungen:** eigene SVGs als Funktionen, Farben über CSS-Klassen. Gezeichnet ist der Rechtshänder; `fgFlip()` spiegelt je Feld, Schrift und Scheiben nie.
- **K4 Übungen:** eigener Modus `tech` aus `target_hits`/`multi`. Aufbau kommt nur aus `LESSONS`, nie aus dem Spielstand. Er schreibt weder Punkte noch Doppel-Versuche: Average, Doppelquote, Rekorde, Coach-Tipps, `lastTrain` und `lastGame` bleiben unberührt. Darts zählen für Tagesziel, Serie und XP (1 je Dart). Abhaken gibt keine XP.
- **K5 Daten:** `profile.tech` = `{hand, handTs, done: {Lektion: ±Zeit}, off}`. Positiv = erledigt, negativ = wieder geöffnet; je Lektion gilt der spätere Eintrag (`mergeTech()`, `tech3()`). Ein fehlendes Feld (ältere App-Version) löscht nie, nur Zurücksetzen/Import. Unbekannte Kennungen bleiben stehen (höchstens 40).
- **K6 Einstieg:** oben im Tab „Training“, Hilfe, und auf „Start“ ein ausblendbarer Hinweis nur für Anfänger, solange Stufe 1 offen ist. Tab-Leiste und Wochenreport unverändert.
- **K7 Zurück:** Route `school` mit eigenem Stapel; jede Seite, Übung und jedes Ergebnis ist ein Schritt (`schDepth()`). „Weiter“ ersetzt die Lektion.
- **Fachliches:** Jede Aussage steht mit Art und Belegstand in `dev/docs/technik-quellen.md`. Am 23.12.2026 am Original abgeglichen, außer T4 (Seite ohne Inhalt) und S5 (nicht geöffnet).
- `NEWS_VER` = 11, ein Eintrag. **Tests:** `dev/test/phase_k.js`, `dev/test/qa_phase_k.js`.
- **QA:** Zeichnungen und Übungstexte werden gerechnet geprüft (Pfeil im richtigen Feld, Text = Aufbau der Übung, Zahlen DE = EN). Jeder Seitenwechsel der Schule sperrt den zweiten Tipp eines Doppel-Tipps (`goT`).

## Phase M – App für Google Play und App Store
- **M1 Ziel:** DartPath ist eine App, keine Webseite. Die Fassung im Browser (PWA) bleibt vorerst zum Testen, die Rechtsseiten bleiben öffentlich. Aussehen, Funktionen und Daten sind in allen Fassungen gleich.
- **M2 Bau:** drittes Bauziel „native“ (`dev/tools/build_native.py` → `mobile/www`). Marker `/*<native>*/…/*</native>*/` fällt in Artifact und PWA vollständig weg; `/*<pwa>*/` bleibt in der nativen Fassung erhalten. Hülle: Capacitor 9 in `mobile/`, alles gebündelt, nie `server.url`. `npm run bereit` überträgt Kennung, Name und Version (`mobile/app.json`, `dev/app-name.json`) nach iOS; Android liest sie selbst.
- **M3 Kennungen:** Store `com.dartpath.app` (nach dem ersten Hochladen fest), Testfassung mit `.test`. Der Schlüssel der Testfassung ist absichtlich öffentlich (`probe.keystore`); Store-Schlüssel stehen nie im Repo.
- **M4 Zweite Sicherung (`native.js`):** `stand/stand.json` neben dem Web-Speicher, geschrieben über `neu.json` mit Umbenennen, der Stand davor bleibt als `alt.json`. Marker `oche.nativ` = {Linie, Zähler}. Gleiche Linie: der höhere Zähler gilt, Unlesbares wird ersetzt, bei zurückgestellter Uhr wird zusammengeführt; Profile, die in der weiteren Datei fehlen, gelten als gelöscht. Andere Linie: zusammenführen. Nicht lesbar: nichts überschreiben, später erneut lesen. Nie in der Datei: Anmelde-Schlüssel, Abgleich-Basen, Fehlerbericht. Neue `oche.*`-Schlüssel mit Geheimnissen müssen in `NV_SKIP`.
- **M5 Gerätesicherung:** Google/iCloud bekommt nur den Ordner `stand/`. Web-Speicher (Schlüssel) und Tonaufnahmen bleiben draußen.
- **M6 Zurück:** Android-Taste und -Geste und auf dem iPhone das Wischen vom linken Rand gehen über `bkStep()`; auf „Start“ geht Android in den Hintergrund.
- **M7 Links:** `dartpath://m/<8 Ziffern>` und sonst nichts. Das QR-Bild zeigt auf `web` aus `mobile/app.json`; die Seite dort bietet am Handy „In der App öffnen“ an.
- **M8 Nicht enthalten:** Werbung, Käufe, Analyse. Andockpunkt später: beim Verlassen des Ergebnisbildschirms, nie blockierend, offline übersprungen (`store.md`, Teil H).
- **Tests:** `dev/test/phase_m.js` mit Attrappe der Brücke (`native_bridge.js`); auf Emulator und Simulator `mobile/test/` über `.github/workflows/mobile.yml`. `store.yml` signiert und lädt hoch, bisher nie gelaufen.
- **Anleitung für die Stores:** `dev/docs/store.md`.

## Abschluss jeder Phase
1. Tests:
   - `dev/test/run_all.sh` grün.
   - Neue Tests für alles Neue.
   - Fuzz (Engine, UI, Reload) grün.
   - UX-Matrix (360/390/430/Quer/Tablet × Dark/Light/System): kein Overflow, Touch ≥ 44 px, keine Konsolenfehler.
2. Unabhängige QA-Prüfung.
3. Deploy: PWA (Push auf main) und Claude-Artifact.

## Nachtrag (nach Phase A)
- **B8 Artifact-Backup:** In der Artifact-Variante das Backup als Datei über die Plattform-Funktion `downloads` anbieten: `const dl = await window.claude?.use?.('downloads')`. Ist das `null`, den Button ausblenden und auf die Zwischenablage zurückfallen. Sonst `await dl.save({filename:'oche-backup-JJJJ-MM-TT.json', data: jsonString})` nur auf Klick aufrufen, mit try/catch, denn der Nutzer kann ablehnen. Die Deklaration übernimmt der Orchestrator. Download-Code (`<a download>`/Blob) nur in der PWA-Variante ausführen bzw. ausliefern, damit die Artifact-Version keinen toten Download-Link enthält.
