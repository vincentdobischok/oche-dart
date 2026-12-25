# Oche – Änderungen

## Phase A – Fundament (Stabilität, Daten, PWA)

**A0 Repo & Build**
- Alle Skripte und Tests mit relativen Pfaden. `dev/tools/build_all.sh` baut `dev/dist/artifact.html` (Artifact) und daraus die PWA im Repo-Root (`index.html`, `sw.js`, `manifest.webmanifest`).
- PWA-Vorlagen und Build in `dev/pwa/` (`sw.js`, `manifest.webmanifest`, `build-pwa.py`); `dev/pwa-tools/` und `tools/` entfallen.
- `APP_BUILD` (Hash über Quellcode + Daten) im Build; fehlendes `dev/src/board.js` ergänzt.
- `dev/test/run_all.sh [quick|ux]` mit Exitcode ≠ 0 bei Fehlern; Tests laufen über einen lokalen HTTP-Server (`dev/test/env.js`), Screenshots nach `dev/qa/out/` (gitignored, deviceScaleFactor 1).
- GitHub-CI (`.github/workflows/ci.yml`): Build, Prüfung „gebaute PWA eingecheckt“, Tests in zwei Shards (Playwright-Container).
- Review-Skripte nach `dev/qa/` übernommen und mit Prüfungen versehen: `fuzz_engine` (Seeds 1–3), `fuzz_ui`, `fuzz_reload`, `repro_dd`, `sanity`, dazu `genstate` als Werkzeug.

**A1 Checkout-Hilfe**
- Immer der Profi-Weg für den aktuellen Rest, egal wie viele Darts noch übrig sind. Werfbare Darts „jetzt“, der Rest gedimmt „nächste“ Aufnahme (z. B. Rest 81 nach 2 Darts: **T19** jetzt, D12 nächste; Rest 40 mit 1 Dart: **D20**).
- Gilt überall: 501, Mehrspieler-Karten, Bot-Match, Checkout-Drills, Level. Zweiter Weg („oder“) wie bisher; bei „Bull vermeiden“ zuerst der Weg ohne Bull.
- Keine erfundenen Setup-Würfe mehr (`SETUP_DARTS`/`singleFor` entfernt). Test: `dev/test/unit_checkout.js`.

**A2 Doppel-Abfrage nach Reload (T2)**
- `cleanEvents` behält die Antwort `dd` bei Dart-Events; Regressionstest `qa/repro_dd.js`.
- Ungültige Summen (außerhalb 0–180, unmögliche Werte, keine Ganzzahl) werden beim Wiederherstellen verworfen statt umgebogen; die Engine begrenzt rohe Aufnahmen auf 0–180.

**A3 Bildschirm anlassen (T3)**: Wake Lock während des Spiels, Schalter in den Einstellungen (Standard an).

**A4 PWA (T4, T11)**: Service Worker startet die App cache-first (auch bei schlechtem Netz sofort). Update-Hinweis oben und nie während Spiel/Ergebnis; erscheint danach.

**A5 Datenmenge (T5, T15)**
- Aggregate sparse (Nullfelder entfallen); Tage älter als 90 Tage werden zu Monaten verdichtet, Darts/Level je Tag bleiben in `S.days` (Streak, Kalender).
- Lokal 60 Rohsessions, Byte-Grenze nur noch für die Cloud. Tages-/Monats-/Streak-Berechnung memoisiert.
- Alte Stände werden verlustfrei migriert (`dev/test/migrate_agg.js`: 1 Tag, 2 und 5 Jahre; 5 Jahre: 1151 KB → 190 KB, `commit()` ≈ 3 ms).
- Statistik „Alles“ zeigt verdichtete Monate als Punkte.

**A6 Robustheit (T6, T9, T16, T19)**
- Sichtbare Warnung, wenn Speichern fehlschlägt oder der Speicher gar nicht nutzbar ist (mit Backup-Knopf).
- Globaler Fehler-Handler: Hinweis-Karte statt weißem Bildschirm, lokales Fehlerprotokoll (kopierbar in den Einstellungen).
- Spielstand-Wiederherstellung validiert alle Spieltypen und baut die Konfiguration neu; Snapshot-Version `ver: 1` (alte Stände ohne Version laden weiter). Fehlschlag → Hinweis statt Absturz.
- Änderungen aus anderen Tabs: außerhalb des Spiels übernommen, im Spiel beim nächsten Speichern zusammengeführt.

**A7 Backup (T7, T8, F10)**
- Backup als Datei (Teilen-Menü → Download → Zwischenablage; im Artifact nur Zwischenablage), Import per Datei oder Text.
- Vor Import und Zurücksetzen automatische Sicherung mit „Rückgängig“ im Toast. Erinnerung nach ≥ 10 Spielen und > 14 Tagen (nur PWA).
- Hinweis „Zum Home-Bildschirm“ im Safari-Tab, Speicherstatus (dauerhaft/belegt) in den Einstellungen.

**A8 Cloud-Sync (T10)**: Lokaler und Cloud-Stand werden zusammengeführt (Sessions vereinigt, Level/Rekorde bester Wert, Aggregate vollständigerer Eintrag, Zurücksetzen gewinnt); hochgeladen wird nur, wenn lokal etwas Neues dazukam. Nach Zeitüberschreitung erneuter Versuch bei Rückkehr/online.

**A9 Feinschliff (T13, T14, T21, T22, T23)**
- „Über Oche“: Version, Datenschutz, Lizenzen (`fonts/OFL.txt`).
- Statusleiste `black-translucent`, `theme-color` folgt dem In-App-Theme.
- Icons verkleinert (192: 6 KB, 512: 18 KB), Manifest-Shortcuts (501, Doppel, Level) und Screenshots (`screenshots/`, erzeugt mit `dev/tools/shots.js`).
- Toter Code entfernt; Grundgerüst für Übersetzungen (`dev/src/i18n.js`, `t()`), neue Texte laufen darüber (Sprache vorerst fest Deutsch).
- Toast-Knöpfe ≥ 44 px.

## QA Phase A

Geprüft: Checkout-Hilfe für alle Reste 2–170 × 1/2/3 Darts (Bull normal/vermeiden) in 501, Match mit 2/3/4 Spielern, Bot, Drills, Level, bei 360 px; Migration echter Stände aus den Alt-Versionen bcd4ad1, facf2c2 und 2b270bf (je ~115 Sessions über 200 Tage, Level, Rekorde, Gäste/Bots, laufendes Spiel): alle Statistikwerte identisch; Backup Export→Import identisch, fremde Dateien, Artifact ohne Download; Cloud-Merge zweier Geräte mit Offline-Sessions (keine Duplikate); Wake Lock nach Tab-Wechsel.

**Behoben**
- 3–4 Spieler: lange 3-Dart-Wege mit „nächste“-Trenner wurden in den kleinen Spielerkarten (116 px) rechts abgeschnitten (z. B. 121 → T20 T11 | D14). Chips dort kompakter.
- 501: Die Aufnahmeliste zeigt nur noch ganze Zeilen (oben keine halb abgeschnittene vorletzte Aufnahme mehr), auch nach Drehen/Größenänderung.
- Speicher voll: Die Notverdichtung läuft auf einer Kopie und wird nur übernommen, wenn das Speichern danach klappt; sonst bleiben alle Rohsessions erhalten (vorher wurden sie still auf 15 verdichtet).
- Import/Zurücksetzen bei vollem Speicher: „Rückgängig“ nutzt die Sicherung im Arbeitsspeicher und kann keine ältere Sicherung mehr zurückholen.
- Unlesbarer Speicherstand wird vor dem Überschreiben unter `oche.v1.corrupt` aufgehoben.
- Match ohne Double-Out: keine Doppel-Wege mehr als hervorgehobene Tasten.
- CI: python3 wird bei Bedarf im Playwright-Container nachinstalliert.
- Neuer Regressionstest `dev/test/qa_phase_a.js`.

## Phase B – Bedienung, Layouts, Ton

**B1 Quer- und Tablet-Layouts**
- Im Spiel stehen Anzeige (`.play-main`) und Eingabe-Deck im Querformat (ab 4:3) und auf Tablets (ab 768 px) nebeneinander; Deck rechts in voller Höhe, auf großen Tablets mit größeren Tasten unten in Daumennähe.
- Geprüft bei 844×390, 932×430, 667×375, 1024×768, 768×1024, 1366×1024 (+ 390×844) in Dark/Light: Rest, Checkout-Weg, Spielerkarten und alle Tasten ohne Scrollen sichtbar, Touch ≥ 44 px (`dev/qa/ux_b.js`). Lang drücken = Triple auch quer.
- Toasts und Momente erscheinen über der Anzeige-Spalte, nicht über dem Deck.

**B2 Doppel-Abfrage als Inline-Zeile**
- Statt Modal eine große Zeile über dem Tastenfeld (Tasten ≥ 56 px, nur 0…max, keine Vorauswahl, ein Tipp antwortet; Tastatur 0–9, Backspace = zurück). Die Eingabetasten sind sichtbar gesperrt („Erst oben antippen“).
- Checkout in zwei Stufen „Wie viele Darts?“ → „Davon aufs Doppel?“; eindeutige Stufen entfallen (z. B. 141: 3 Darts, 1 aufs Doppel → keine Frage). „Zurück“ geht von Stufe 2 auf Stufe 1, dann wird die Aufnahme zurückgenommen (Eingabe bleibt stehen).
- Offene Abfrage übersteht Reload (wird mit denselben Regeln neu geplant). Regeln inkl. exaktem `dblMaxFor` unverändert.
- Einstellung „Doppelquote erfassen: Genau / Nur Checkout / Aus“ und „Gäste fragen an/aus“ (Standard an). Nicht gefragte Aufnahmen tragen `nd: 1` und zählen weder in Doppel- noch Checkout-Quote; Checkouts ohne Angabe zählen als `coU`. Bei „Nur Checkout“/„Aus“ zeigen Ergebnis, Karriere und Statistik statt der Checkout-Quote die gekennzeichnete **Chancen-Quote*** (Checkouts pro Aufnahme mit checkbarem Rest) mit Erklärung.

**B3 Eingabe**
- UX-06: Backspace (Ziffer löschen, eigenes Icon) und Undo getrennt; die Undo-Taste zeigt, was zurückgenommen wird. Nach Undo 5 s „Wiederherstellen“ (auch im Match samt Bot-Aufnahmen).
- UX-08: Geworfener Wert groß über dem Rest („−60“, „Bust“, „Check“), im Match in der Spielerkarte; „Letzte“ Aufnahmen des Spielers am Zug.
- UX-10: Im Finish (Rest ≤ 40) automatisch Dart für Dart, einmalig angesagt mit „Immer Summe“; Einstellung „Im Finish Dart für Dart“. Die Eingabe-Art wird pro Spieler gemerkt.

**B4 Großanzeige**: Tipp auf den Rest → Rest bildschirmfüllend mit Profi-Weg („jetzt“/„nächste“) und zweitem Weg, im Match Name und Gegnerrest; Tipp oder Escape zurück. Gegnerrest bei 2 Spielern voll deckend.

**B5 Schnelltasten**: die häufigsten eigenen Aufnahmen der letzten 30 Tage (ab 30 Aufnahmen), vorher ein Start-Set nach Spielstärke (Ø bzw. Einstufung). Im Finish zuerst „Rest checken“, dann Setup-Werte des Profi-Wegs (mit Rest-Doppel als Unterzeile).

**B6 Momente, Ton, Caller**
- 180 / Ton+ / High Finish (≥ 100) dezent eingeblendet („Chalker bei Nacht“, kein Konfetti), nur für eigene/menschliche Würfe; blockiert nie, jeder Tipp schließt sofort; bei reduzierter Bewegung ohne Animation. Abschaltbar; optional kurze Töne (WebAudio, Freigabe nach erster Geste, `audioSession` per Feature-Erkennung).
- Ergebnis: Finish-Karte (Rest, bei Dart für Dart die Darts, Anzahl Darts), auch im Match.
- Caller (speechSynthesis): Aus / Score / Score + Rest, Deutsch oder Englisch, Stimme wählbar mit Probe; Bust, Game shot, „Anna, du brauchst 141“.
- Eigene Ansagen nur in der PWA (Mikrofon, MediaRecorder, IndexedDB `oche-calls`, getrennt vom Spielstand): Assistent springt zur nächsten fehlenden Zahl, Abspielen, Löschen, separat sichern/laden; wo keine Aufnahme existiert, spricht die Gerätestimme. Im Artifact ausgeblendet.

**B7 Barrierefreiheit**: Farbenblind-Modus (Blau/Orange, zusätzliche ✓/✕- und ◆-Zeichen), Rest und Weg nach jeder Aufnahme per `aria-live`, Fokus-Trap in Dialogen/Sheets mit Rückgabe des Fokus, Tastenkürzel per `aria-keyshortcuts`.

**B8 Backup im Artifact**: `window.claude.use('downloads')`; vorhanden → „Backup speichern“ ruft `dl.save({ filename: 'oche-backup-JJJJ-MM-TT.json', data })` nur auf Klick (Fehler → Hinweis), sonst „Backup kopieren“ in die Zwischenablage. Download-Code (`<a download>`, Teilen) steckt zwischen `/*<pwa>*/`-Markern und wird nur in die PWA gebaut (`dist/pwa-src.html`).

**Einstellungen** neu gruppiert: Spiel · Ton & Caller · Darstellung & Gerät.

**Tests**: neue Suite `dev/test/phase_b.js` (134 Prüfungen, Mocks für speechSynthesis, MediaRecorder/getUserMedia, Audio, `claude.use('downloads')`), UX-Matrix `dev/qa/ux_b.js`; UI-Fuzzer bedient die Inline-Zeile, Reload-Fuzzer prüft offene Abfragen. Bestehende Tests nur dort angepasst, wo die UI bewusst geändert wurde (Doppel-Dialog → Inline-Zeile, eindeutige Checkout-Stufe entfällt, personalisierte Schnelltasten → fehlender Wert per Tastenfeld, Eingabe-Art pro Spieler).

**Kleine Höhen**: Bei 2 Spielern steht „Jetzt wirft“ nur noch als Badge auf der Karte; unter 760 px Höhe entfallen die „Letzte“-Chips im Duo und bei Dart für Dart; Wert-Einblendung unter 700 px kleiner; Rest-Knopf der kompakten Karten hat 44 px Tippfläche ohne die Karte zu vergrößern. Aufnahmeliste schneidet keine Zeile mehr an (unterschiedlich hohe Zeilen werden aufsummiert).

**Bekannte Grenzen**: Bei „Nur Checkout“ werden Doppel-Darts nur in Checkout-Aufnahmen erfasst – die Doppelquote dieser Zeit ist daher zu hoch und die Statistik zeigt bewusst die Chancen-Quote. Bei „Aus“ wird die Dartzahl eines Checkouts weiter gefragt, wenn sie mehrdeutig ist (sonst stimmt der Schnitt nicht).

## QA Phase B

Geprüft: Doppel-Abfrage in Summe und Dart für Dart (Rest 40 mit bewusstem S20, Reload während der Abfrage, Undo danach), Modi Genau/Nur Checkout/Aus, Checkout-Training, Layout 360×640, 390×844, 768×1024, quer 844×390 in beiden Themes, Artifact-Build auf Mikrofon-/Download-Code.

**Behoben**
- Checkout-Training: Jeder Dart bei checkbarem Rest zählte automatisch als Doppelversuch (Rest 40, bewusst S20 → Fehlversuch auf D20) und die Einstellung „Doppelquote erfassen“ wurde ignoriert. Jetzt dieselbe Inline-Abfrage wie im Leg (nur wenn mehrdeutig, Treffer zählt sofort), inkl. Reload/Undo und „Nur Checkout“/„Aus“. Alte Spielstände ohne Antwort zählen wie bisher.
- Artifact: Code für eigene Ansagen (Mikrofon, MediaRecorder) wird nur noch in die PWA gebaut (`/*<pwa>*/`-Marker), vorher nur zur Laufzeit abgeschaltet.
- 360×640: Rest-Knopf (Großanzeige) bei 3+ Spielern und im Finish unter 44 px Tippfläche.

**Tests**: `dev/test/qa_phase_b.js`.

## Phase C – Struktur, Onboarding, Profile, Statistik

**C9 Design-Auffrischung (verbindlich für ganz Phase C)**
- Neue Tokens (`design.md`): Light Mode sauberes Weiß/Hellgrau statt Creme, kräftigeres Gold (`--gold`, Text-Gold `--brass` #8C5A00), leichte Karten-Schatten (`--sh-card`), dezenter Verlauf nur auf Hauptknöpfen.
- Modusfarben (`--m-x01` Gold/Orange, `--m-train` Grün, `--m-cricket` Blau, `--m-atc` Türkis, jeweils mit `-soft`-Fläche) auf Kacheln, Kopfzeilen, Ergebnis und Training.
- Spielerfarben `--pc-1…8` (Gold, Blau, Grün, Koralle, Türkis, Violett, Oliv, Rosé) für Karten, Rahmen, Setup-Liste und Ergebnis; Profile behalten ihre Farbe. Farbenblind-Modus: Okabe-Ito-Töne.
- Schlichte Linien-Icons (SVG, keine Emoji), kurze Animationen nur ohne `prefers-reduced-motion`.
- Vorher/Nachher-Screenshots: `dev/qa/out/c_before*`, `dev/qa/out/c_after*` (`dev/tools/shots.js`); Manifest-Screenshots neu erzeugt.

**C1 Onboarding und „Was ist neu“**
- Neue Nutzer: 3 Schritte – Ziel (Spaß/Training/Bot schlagen/Liga), Spielstärke → empfohlenes Startlevel oder Einstufungstest, Bot-Vorgabe und Doppel-Modus; danach Name und Eingabe-Art. „Überspringen“ lässt alle Standardwerte.
- Coach-Hinweise im ersten Spiel (3 Schritte, nicht modal, Eingabe bleibt bedienbar).
- Bestehende Nutzer: kein Onboarding (`ob` fehlt → 1), einmal „Was ist neu“ (`news` < `NEWS_VER`). Daten bleiben unverändert unter `oche.v1`.

**C2 Navigation und Start-Screen (UX-04)**
- Tab-Leiste Start · Spielen · Training · Statistik. Pfad und Einstellungen sind vom Start-Screen erreichbar (Karte „Nächstes Level“ + „Ganzer Pfad“, Zahnrad).
- Start: Profil-Avatar, Chips (Serie, Sterne, Tagesziel – antippbar mit Erklärung), Karte „Heute“ (Tagesplan, großer Knopf „Spiel starten“), „Wie letztes Mal“, Level-Karte, Ziel-Karte, farbige Modus-Kacheln, Trend und Tipp.
- Training in drei Abschnitten: Scoring · Doppel & Finish · Kopf, Level-Pfad oben.

**C3 Lokale Profile (F03)**
- Register `oche.profiles`; erstes Profil bleibt `oche.v1`, weitere `oche.v1.p.<id>`. Wechsel über den Avatar (nie während eines Spiels), Anlegen mit Name und Farbe, Löschen mit Bestätigung.
- Im Match als Mitspieler wählbar: Würfe landen im Stand des jeweiligen Profils (eigene Statistik, Gegner aus ihrer Sicht), Gäste bleiben möglich. Cloud-Sync nur für das Hauptprofil.
- Laufendes Spiel merkt sich das Profil; nach Reload wird es wieder aktiviert.

**C4 Spielen / Match-Setup (UX-11, F15)**
- Ein Screen „Spielen“: Umschalter Freunde/Bot, „Wie letztes Mal“, letzte Gegner und Profile als Chips, Format First-to 3 Legs als Standard, „Mehr Optionen“ (Double-In/-Out, Sets) eingeklappt, Start-Knopf mit Zusammenfassung unten fixiert.
- Ausbullen: Jeder tippt, wer näher am Bull war (Bot-Dart simuliert); Anwurf als Pille auf der Karte und in der Kopfzeile.

**C5 Ränge, Statistik, Glossar, Kalender, Wochenreport**
- 15 benannte Ränge (Kneipe I … Bühne III) mit Fortschrittsbalken; XP-/Rang-Pills erklären sich beim Antippen.
- Statistik: Verlauf oben, vier große KPI-Kacheln (3-Dart-Ø, Doppelquote, 180er, höchstes Finish) mit Delta zum Vorzeitraum, kleine Kacheln, Heatmap, Trainingskalender (Tage mit Darts/Level), Karriere einklappbar. Werte stammen unverändert aus `avgOf`/`dblPct`.
- Glossar (i) an Kennzahlen und in „Hilfe & Regeln“. Wochenreport zur Vorwoche einmal pro Woche beim ersten Öffnen (wenn gespielt wurde) und jederzeit aus der Statistik.

**C6 Ergebnis**
- Aufnahme-Chart (100+/140+/180/Bust farbig) und Coach-Satz (Vergleich mit dem 30-Tage-Schnitt), Rang-Pill.
- Teilen: in der PWA als Bild (Canvas → `navigator.share` mit Datei, sonst Text); im Artifact Text in die Zwischenablage (kein Share-/Download-Code im Artifact).

**C7 Einstellungen, Leer-Zustände, Pfad**
- Einstellungen gruppiert: Profil & Daten · Spiel · Ton & Gerät · Darstellung · Hilfe & Regeln (X01, Doppelquote, Match, Ränge, Glossar, Über Oche).
- Leer-Zustände mit Tafel-Grafik und klarer Aktion (Statistik, Modi, Spiele).
- Pfad: Kapitel einklappbar (nur das aktuelle offen, „empfohlen ab Ø“), „Zu meinem Level“; gesperrte Level zeigen eine Vorschau statt nur zu wackeln. UX-18: Punkte-Balken mit Stern-Marken in Score-Levels.

**C8 Motivation**
- Tagesplan (10/20/40 Minuten) aus Aufwärmen, Schwäche-Übung und nächstem Level; „Jetzt üben“ startet die nächste offene Übung.
- Eigene Ziele (Average, Doppelquote, Checkout-Quote, Level) mit Prognose aus dem Trend.
- Tipp-Follow-up: Nach einem befolgten Tipp vergleicht der Start-Screen vorher/nachher.
- „Streak in Gefahr“ ab 18 Uhr, wenn heute noch nicht gespielt wurde. In der PWA zusätzlich Trainings-Erinnerung als Kalender-Datei (.ics mit Wochenregel).

**Abweichungen**
- Mehrspieler und Bot sind von „Training“ nach „Spielen“ umgezogen (Training enthält nur noch Übungen).
- Ausbullen: Eingabe „wer war näher“ statt Entfernungsmessung; der Bot-Dart wird mit dem Bot-Modell simuliert.
- Onboarding-Stufen kalibriert auf Ø 25/30/44/62 (Startlevel über die bestehende Einstufung), damit „Liga“ nicht zu hoch einsteigt.
- „Letzte Eingabe korrigieren“ gibt es im Match-Ergebnis weiterhin nicht; Profil-Einträge eines Matches werden deshalb nur einmal geschrieben.
- Test-Hook `window.__ocheNoIntro`: unterdrückt Onboarding, Neuigkeiten, Wochenreport und Coach-Hinweise in den Test-Suiten (wird von `dev/test/env.js` eingesetzt, außer mit `{ intro: true }`).

**Tests**: neue Suite `dev/test/phase_c.js` (729 Prüfungen inkl. UX-Matrix 360×640, 390×844, 768×1024, 844×390 × Dark/Light + Farbenblind, Touch ≥ 44 px, Eingaben 16 px, kein Überlauf), Demo-Stand `dev/qa/demo.js`, `qa/contrast.js` um Onboarding, Profile, Spielen, Ausbullen, Statistik, Wochenreport, Einstellungen, Glossar, Pfad und Training erweitert (Dark/Light × Farbenblind). Angepasst, weil die UI bewusst geändert wurde: Pfad/Einstellungen über den Start-Screen (`smoke`, `full`, `levels`, `qa/ux`, `qa/contrast`), Match-Setup über „Spielen“ (`match`, `round3`, `qa/match_ui`, `qa/ux2`, `qa/ux3`, `qa/ux_b`, `qa/fit3`), gesperrtes Level zeigt Vorschau (`qa/flow`). `qa/harness.js` erzeugt pro Aufruf eine eigene Testdatei.

## QA Phase C

Geprüft: echter Bestandsstand aus dem Phase-B-Build (`dev/test/fixtures/phaseb_state.json`, erzeugt mit `qa/gen_phaseb_fixture.js` über startGame → dispatch → finishGame des alten Builds, mit Tages-/Monatsaggregaten und laufendem Bot-Match) ohne Test-Hook; Profile anlegen/wechseln/löschen mit Reloads; Match mit Profil-Mitspieler (Reload in der Abschluss-Pause, Undo/Wiederherstellen, Abbruch); Cloud-Sync; Kennzahlen gegen unabhängig aus den Rohdaten nachgerechnete Werte (Ø, Doppelquote inkl. bewusstem S20 bei Rest 40, 180er, höchstes Finish, Wochenreport, Ziel-Prognose, Ränge); Artifact-Build auf verbotene APIs und Capabilities; Screenshots 360×640, 390×844, 768×1024, quer 844×390, Dark/Light, Farbenblind.

**Behoben**
- Cloud: Wurde das Profil gewechselt, während die Cloud-Verbindung des Hauptprofils noch lief (bis 10 s), landete der Cloud-Stand des Hauptprofils im anderen Profil (bei leerem Profil komplett übernommen, sonst hineingemischt), und das Hauptprofil wurde danach nie mehr mit der Cloud abgeglichen. Jetzt wird die Verbindung in dem Fall verworfen und beim Wechsel zurück aufs Hauptprofil neu aufgebaut.
- Profil-Mitspieler: Ein unlesbarer Profil-Stand wurde beim Eintragen eines Matches kommentarlos überschrieben; die Rohdaten werden jetzt wie beim Laden unter `<Schlüssel>.corrupt` aufgehoben. Bei vollem Speicher wird der Profil-Stand wie der eigene stärker verdichtet und erneut gespeichert.
- Laufendes Spiel ohne Profil-Kennung gehört immer dem Hauptprofil (vorher: dem zuletzt in irgendeinem Tab gewählten Profil). Der Spielstand eines inzwischen gelöschten Profils wird nicht mehr in einem anderen Profil fortgesetzt.
- `qa/fuzz_reload.js`: Der gelegentliche Fund „mehr Ereignisse nach Reload“ war kein App-Fehler. Der Bot-Timer wirft zwischen Messung und Reload bzw. direkt nach dem Reload regulär weiter (gespeichert, keine doppelte Aufnahme). Der Fuzz akzeptiert jetzt nur hinten angehängte Bot-Darts. Eine eigene Prüfung bestätigt, dass ein Reload mitten in einer Bot-Aufnahme genau 3 Bot-Darts ergibt.

**Tests**: `dev/test/qa_phase_c.js` (48 Prüfungen).

## Phase D – Spielmodi

Alle neuen Modi laufen über einen gemeinsamen Spieltyp `party` (`dev/src/modes.js`, Reducer über Dart-Events wie alle anderen Typen; Undo = Replay) mit 1–8 Spielern: Du, Gäste, Profile und Bots (bestehende Bot-Engine auf echter Brett-Geometrie, Zielwahl je Modus). UI, Ergebnis, Statistik und Texte in `dev/src/ui8.js`. Start über „Spielen“ (Modus-Chips), Kacheln auf dem Start-Screen (Cricket, Around the Clock, Party-Spiele, Bot-Leiter) und den neuen Abschnitt „Spielmodi“ unter Training (Solo).

**Modi**
- **Cricket** (2–8): 15–20 und Bull, 3 Marks schließen, Überschuss punktet, solange ein Gegner offen hat. Varianten Standard und Cut-Throat (Punkte gehen an alle, die noch offen haben; wenigste Punkte gewinnt). Sieg: alles zu und nicht hinten (sofort, auch mitten in der Aufnahme). Optionales Rundenlimit 15/20/25 (Standard 20): Punkte, dann Marks, sonst Unentschieden. Kennzahl MPR (Marks pro Runde).
- **Around the Clock** (1–8): Varianten Einzel (S/D/T), nur Single, nur Doppel, nur Triple; Reihenfolge 1→20, 20→1 oder zufällig; Bull am Ende an/aus (bei Doppel/Triple zählt nur das Bull 50); „Treffer überspringen“ (nur Einzel: Doppel +2, Triple +3, nie übers Bull). Wer zuerst durch ist, gewinnt. Trefferquote je Zahl und Bestwert je Variante.
- **Halve-It** (1–8): Ziele 15, 16, beliebiges Doppel, 17, 18, beliebiges Triple, 19, 20, Bull; Treffer zählen mit Wert, eine Aufnahme ohne Treffer halbiert den Stand (aufgerundet).
- **Shanghai** (1–8): Runde n zielt auf n, 7/10/20 Runden; Single + Double + Triple der Zahl in einer Aufnahme = Sofortsieg.
- **Killer** (2–8): jeder bekommt eine eigene Zahl (zufällig, verschieden), 3 oder 5 Leben; eigenes Doppel → Killer; Killer nehmen mit dem Doppel eines Gegners 1 Leben; eigenes Doppel als Killer kostet 1 Leben; 0 Leben = raus, Letzter gewinnt. Eigene Tastatur mit den Doppeln aller Spieler.
- **Konter-Check** (D-Extra, 2–4): Runde = jeder eine Scoring-Aufnahme (Summe oder Dart für Dart), danach checkt jeder den Score seines Nachfolgers mit Double-Out (Spieler 1 den von Spieler 2 …, der Letzte den von Spieler 1). Scores über 170 bzw. Bogeys werden auf den nächsten checkbaren Wert gekappt (unter 2 → 2). Bust: Rest wie vor der Aufnahme. Wer mit den wenigsten Darts checkt, bekommt den Punkt (Gleichstand: alle). 5/10/15 Runden oder First to 3/5/7; höchstens 6/9/12 Darts pro Checkout. Während des Checks zeigt die Checkout-Hilfe Profi-Weg und Alternativ-Route, die Tastatur hebt die Zahlen des Wegs hervor.
- **Doppel-Route** (D-Extra, 1–8): pro Aufnahme ein Dart auf jedes Doppel der Route; Standard abwechselnd Runde A D20→D10→D5 und Runde B D16→D8→D4, dazu D18→D9, D12→D6→D3 oder eine eigene Route (1–6 Doppel inkl. Bull). 1 Punkt je Treffer; „Single der Zahl“ zählt nur als knapp daneben für die Statistik.
- **Bot-Leiter**: sechs feste Bots (Ø 32 bis 90), 501 Double-Out, Best of 5 Legs; ein Sieg schaltet die nächste Stufe frei (`profile.lad`, 0–6).

**Ergebnis, Profile, Statistik**
- Ergebnis-Screen in Modusfarbe mit Kennzahlen, Endstand-Tabelle, Revanche/Neues Spiel und „Letzte Eingabe korrigieren“ (nimmt auch die Einträge der Profil-Mitspieler zurück). Profil-Mitspieler bekommen das Spiel genau einmal in ihre eigene Statistik (eigene Sicht, Reload-fest).
- Modus-Kennzahlen landen als additive Zähler in `sm.q` (Präfix je Modus, z. B. `cr_`, `ck_`, `rt_`; strikt validiert, beim Verdichten summiert); abgebrochene Spiele zählen Darts und Würfe, aber kein Spiel/Ergebnis. Spielverlauf je Sitzung in `pg` (Spieler, Ergebnis, Darts). Neue Modi schreiben nie `log.sv`/`log.dbl`/`log.co*` – 3-Dart-Ø, Doppel- und Checkout-Quote der X01-Statistik bleiben unverfälscht (Engine-Test über alle Modi und Fuzzer).
- „Statistik → Pro Modus“: eigene Gruppe je Modus (Spiele, Siege, MPR, Bestwerte, Ø Darts, Trefferquote je Zahl/Doppel, Konter-Quote nach Score-Bereich, Varianten-Umschalter). Doppel-Heatmap mit Umschalter Match/Training: die Doppel-Route-Trefferquote erscheint nur unter „Training“, getrennt von der Match-Doppelquote.
- Rekorde: Around the Clock je Variante (Darts), Cricket-MPR (ab 5 Runden), Halve-It.
- Hilfe & Regeln: Regeltext für jeden Modus (Einstellungen und ⓘ im Spiel). „Was ist neu“ (Version 4) stellt die Modi vor.
- Neue Modusfarben `--m-party`, `--m-konter`, `--m-route` (siehe `docs/design.md`), Icons Raster, Uhr, Hälfte, Ebenen, Kreuz, Tausch, Route, Leiter.

**Abweichungen / bewusst weggelassen**
- **JDC-Challenge weggelassen**: Die Quellen widersprechen sich bei den Regeln (u. a. Darts pro Shanghai-Zahl, Wertung der Doppel-Runde, Maximalpunktzahl). Ohne eindeutig verifizierte Regeln keine Umsetzung.
- **Killer**: Kernregeln sind in den Quellen einheitlich; uneinheitliche Hausregeln sind festgelegt und in der Hilfe erklärt: Zahlen werden zufällig verteilt (statt mit der schwachen Hand geworfen), Killer-Status mit einem Treffer des eigenen Doppels, eigenes Doppel als Killer kostet ein Leben, Bull spielt keine Rolle.
- **Halve-It**: Startstand 0; ungerade Stände werden beim Halbieren aufgerundet.
- **Konter-Check**: Darts-Limit pro Checkout (6/9/12, Standard 9) ergänzt, damit eine Runde immer endet; Scores < 2 werden auf 2 gesetzt.
- Doppel-Route: eigene Routen als eine Route (keine A/B-Paare). Die bisherige Übung „Doppel-Runde“ bleibt unverändert und separat.
- Start-Screen: Konter-Check und Doppel-Route nicht als eigene Kacheln (zu viele Kacheln), sondern über „Spielen“ und Training.
- Der Modus im „Spielen“-Screen wird (wie die übrigen Setup-Optionen) nicht über einen Reload gemerkt; „Wie letztes Mal“ bleibt X01-Matches vorbehalten.

**Tests**: neue Suite `dev/test/phase_d.js` (Engine-Regeln aller Modi inkl. Randfällen, Undo/Replay-Treue über Zufallsspiele, strikte Parameter/Validierung, UI-Flows mit Reload/Undo/Korrektur, Bots in allen Modi, Profile genau einmal, X01-Werte unverändert, Hilfe, Bot-Leiter, Fixture Phase B, UX-Matrix 360×640/390×844/768×1024/844×390 × Dark/Light + Farbenblind, Touch ≥ 44 px, kein Überlauf, Kontrast der neuen Farben). Fuzzer `qa/fuzz_engine.js`, `qa/fuzz_ui.js`, `qa/fuzz_reload.js` spielen die neuen Modi mit (inkl. Bots, ungültiger Summen und Reloads). Angepasst, weil die UI bewusst geändert wurde: `qa/ux2.js` (Modus-Chips im „Spielen“-Screen sind auf dem Handy eine horizontal scrollende Leiste wie die bestehenden Modus-Chips; ab 700 px brechen sie um), `test/phase_c.js` (Start-Screen jetzt 10 Kacheln; „Was ist neu“ zeigt für Bestandsnutzer 3 neue + 6 Punkte aus Phase C).

## QA Phase D

**Behoben**
- **Cricket Cut-Throat:** Hatte jemand alles geschlossen und wurde durch den Wurf eines anderen Spielers zum Führenden, lief das Spiel weiter. Jetzt endet es sofort (Prüfung nach jedem Treffer für alle Spieler, der Werfer zuerst). Der Bot punktet im Cut-Throat bevorzugt auf Zahlen, die ein besser stehender Gegner noch offen hat.
- **Around the Clock mit „Treffer überspringen“:** Bots ab Ø 55 zielen auf das Triple (3 Felder weiter) statt immer auf die Single.
- **Spielstand-Karten** aller neuen Modi: Name, Zahl und Unterzeile überlappten sich (geerbte −9-px-Ränder der X01-Karte).
- **Aktuelles Ziel** in der Zahlenleiste (Around the Clock) und den Ziel-Chips (Halve-It) war ohne Hintergrund und im hellen Design unsichtbar: Die Modusfarbe fehlte in Spielzone und Tastenfeld.
- **Konter-Check 360×640:** abgeschnittene Zeile unter dem Tastenfeld entfernt; kurze Anzeige „3 Darts ✓“ statt abgeschnittenem Text.
- **Cricket-Tastatur** eine Zeile kürzer; **Bot-Leiter** auf schmalen Handys mit lesbarem Namen und Text beim nächsten Gegner.
- Verständlichere Hinweise unter dem Ziel („Jedes Feld der Zahl zählt“, „Ohne Treffer wird halbiert“); kein loser Trennpunkt mehr hinter „Halve-It“.
- Endstand Doppel-Route zählt auch Darts einer nicht beendeten Aufnahme.

**Tests:** neue Suite `dev/test/qa_phase_d.js` (eigene Regel-Randfälle, Bot-Simulation in allen Modi, Bot-Sieg mit Korrektur und Reload, Abbruch, Verdichtung, Cloud-Merge, X01-Werte unverändert, Karten-Layout). Mit `SHOTS=1` entstehen Screenshots unter `qa/out/qa_d`.

## Phase E – Trainingsqualität

**E1 Level-Kalibrierung (F04a)**
- Alle 300 Level mit dem Bot-Modell auf Ø A(n) durchgespielt (2 000 Runden je Level, `dev/tools/calib_levels.js`) und Schwellen neu gesetzt. 1 Stern: 269 von 270 Leveln in 50–65 % (vorher 23), Boss: 30 von 30 in 35–50 % (vorher 0). Der größte Sprung zwischen Nachbar-Leveln sinkt von 32 auf 7 Punkte Ø. Report: `dev/docs/level-kalibrierung.md`, Einzelwerte in der `.csv`.
- Typ, Messwert, Startwert und Ziel je Level bleiben; erspielte Sterne, freigeschaltete Level, XP und Rekorde sind unverändert. Der Generator liegt jetzt in `dev/src/levelgen.js`, `dev/tools/levels.py` entfällt.

**E2 Kompetenzprofil, Chance, Brücke (F04b/c)**
- Statistik: Profil für Scoring, Doppel, Triple, Bull und Checkout (letzte 30 Tage) mit ungefährem Level je Bereich, „Baustelle“ und passender Übung. Zu wenig Daten werden so benannt.
- Vor dem Level „Deine Chance ≈ x %“, nur mit genug eigenen Daten, auf 5 % gerundet und als Schätzung gekennzeichnet.
- Nach 6 Fehlversuchen: Brücken-Übung zum Level-Thema mit eigenem Ziel; die Level-Schwelle bleibt gleich. Nach drei Leveln in Folge mit 3 Sternen im ersten Versuch: Rest des Blocks überspringbar.

**E3 Meister-Modus (F11)**: nach Level 300 geht es ab 301 weiter (A = 73 + 0,1·(n − 300) bis Ø 95; Level bis 3000, ab 581 wiederholen sich die Aufgaben auf Ø 95). Sterne getrennt vom Pfad (/900).

**E4 Einstufung (F12)**: 2 Legs 501 + 15 Darts aufs Lieblingsdoppel, Startlevel nicht mehr bei 300 gekappt. Laufende alte Tests werden wie begonnen beendet. Liegen Scoring und Doppel deutlich über dem aktuellen Level, bietet der Start-Screen das Überspringen an („Nicht jetzt“ = 14 Tage Ruhe).

**E5 Spracheingabe in der PWA (F09)**: Mikrofon-Taste über die Spracherkennung des Browsers, nur in der PWA und nur wenn vorhanden. Bei gesperrtem Dienst verschwindet die Taste mit Hinweis. Das Artifact enthält keinen Mikrofon-Code.

**Korrekturen aus der QA von Phase D**
- Around the Clock: Bestwert und „Ø Darts bis Ende“ getrennt nach mit/ohne Bull und mit/ohne Überspringen; frühere Werte bleiben als „ohne Regel-Trennung“ sichtbar.
- Konter-Check: ein Bust zählt als volle 3 Darts.
- Bot-Leiter: ein zurückgenommener Sieg kommt über den Cloud-Abgleich nicht zurück.
- Optik: Text im Wochenreport-Knopf links, mehr Luft in den Knöpfen der Level-Karte.

**Tests:** neue Suite `dev/test/phase_e.js`. Angepasst wegen gewollter Änderungen: `levels.js`, `full.js`, `qa/flow.js` (neue Schwellen, neuer Einstufungstest), `phase_c.js` (News-Anzahl, Meister-Abschnitt im Pfad, Demo-Daten), `phase_d.js` (Rekord je Regel), `qa_phase_d.js` (Bust = 3 Darts).

## QA Phase E

Geprüft: Update echter Stände (Phase B und Build der Phase D, dort je ein Level, Boss und Einstufungstest angefangen): Sterne, XP, Rekorde, Verlauf und laufendes Spiel identisch. 42 Level (inkl. Bosse, 241, 300 → 310, ab 581) mit eigener Board-Simulation nur aus den Leveltexten nachgerechnet; Texte aller 3 000 Level passen zu Schwellen und Dart-Limits.

**Behoben**
- Laufendes Level nach dem Update: Es wird mit den Schwellen, Zahlen und Dart-Limits beendet, mit denen es begonnen wurde. Vorher wurden die Eingaben auf die neuen Checkout-Zahlen bzw. das neue Dart-Limit nachgespielt (falscher Rest, sofortiges Ende, doppelt gezählte Legs).
- „Letzte Eingabe korrigieren“: Partie, Sterne, XP und Rekorde kommen über den Cloud-Abgleich nicht mehr zurück (vorher nach Neuladen innerhalb von 2 Sekunden oder ohne Netz). Hat ein anderes Gerät inzwischen weitergespielt, wird nur die Partie aus dem Verlauf entfernt.
- „Letzte Eingabe korrigieren“ verwirft keine Partien mehr, die während des Spiels aus einem anderen Tab oder bei offenem Ergebnis aus der Cloud dazukamen.
- Einstufungstest beim Zusammenführen: Der neuere Test gilt, nicht der des zuletzt gespeicherten Geräts.
- Angebot „Zu leicht?“ sagt, dass der Boss mit übersprungen wird. Der Hinweis danach nennt nur die wirklich übersprungenen Level.
- 360×640: Summen-Zahl lag auf der Aufgaben-Karte; Zahl und Aufnahmen stehen dort nebeneinander. Mehr Rand im Knopf der Brücken-Karte.
- Neuer Regressionstest `dev/test/qa_phase_e.js`.

## Phase F – Englisch

**F1 Zwei Sprachen**
- Alle sichtbaren Texte laufen über `t()`: Oberfläche, `aria-label`, Level, Regeln, Statistik, Onboarding, Hinweise, Einheiten, Plural, Datum, Zahlen, Update-Hinweis der PWA. Die deutschen Texte sind wortgleich geblieben. Englisch steht vollständig in `dev/src/i18n_en.js` (britisches Dart-Englisch: visit, treble, checkout, bust, bull).
- Sprache in den Einstellungen unter „Darstellung“ und im ersten Schritt des Onboardings: Automatisch / Deutsch / English. Automatisch heißt Gerätesprache: Deutsch bei `de-*`, sonst Englisch. Umschalten wirkt sofort; laufendes Spiel, offene Doppel-Frage und angefangene Eingaben bleiben.
- **Wo gespeichert:** `profile.settings.lang` im jeweiligen Profil, Voreinstellung `auto`. So kann jede Person an einem gemeinsamen Gerät ihre Sprache haben, und eine bewusste Wahl wandert beim Hauptprofil über Cloud und Backup mit. Mit `auto` entscheidet weiter jedes Gerät selbst. Neue Profile und „Alles zurücksetzen“ behalten die aktuelle Wahl.
- Cloud-Merge: `settings.langTs` merkt sich den Zeitpunkt der Wahl; die spätere Wahl gilt, auch wenn der andere Stand sonst neuer ist.
- **Gespeicherte Daten sprachunabhängig:** Schlüssel, Modus-IDs und Rekorde enthielten nie Übersetztes. Verlaufstitel und Ergebnisse werden weiter in der bisherigen (deutschen) Fassung gespeichert (`stored()`/`tS()`) und erst beim Anzeigen übertragen (`loc()`, Namen: `pn()`). Alte Verläufe erscheinen dadurch auf Englisch; Unbekanntes bleibt, wie es ist.
- Ansage: „Sprache der Ansage“ hat neu „Wie App“ (Standard). Die alte Voreinstellung Deutsch wird dazu, eine Wahl von Englisch bleibt. Stimme: en-GB vor anderen englischen. Eigene Aufnahmen gelten in beiden Sprachen.
- Spracheingabe folgt der App-Sprache. Englischer Parser: „one hundred and forty“, „ton forty“, „one eighty“, „twenty-six“, „no score“, „treble twenty“, „double sixteen“, „tops“, „outer bull“, „bull“, „miss“. Der deutsche Parser ist unverändert.
- Doppel-Auswahl (Drill, Route): Spaltenzahl passt sich an, damit jede Taste auch bei 360 px mindestens 44 px breit ist.
- Eigennamen der Bot-Leiter und das PWA-Manifest bleiben, wie sie sind.

**Fix Mikrofon-Taste (PWA):** Meldet der Browser das Ende der Spracherkennung nie, bricht ein Sicherheits-Timeout die Aufnahme ab und gibt die Taste frei (20 s nach dem Start, 3 s nach Ergebnis oder Stopp).

**Tests:** `dev/test/phase_f.js` (Schlüssel und Platzhalter, Quellcode-Suche nach festen Texten über `src_texts.js`, Rundgang `tour.js` durch alle Ansichten auf Englisch, Umschalten im Spiel, Parser-Tabellen, Ansage, Mikrofon). Alle übrigen Suiten laufen fest mit `de-DE`.

## QA Phase F

Geprüft: Bestand aus dem Build vor Phase F → Update: Stand auf DE und EN identisch; Bestand aus Phase B → Update → Spielen auf Englisch mit laufendem Umschalten und Neuladen: Sterne, XP, Rekorde, Verlauf, Statistik und Modus-Filter identisch zu denselben Eingaben auf Deutsch; alle Titelarten; Namen wie „Doppel“, „Bull“, „Einstufung“; Cloud-Merge, Import, Umschalten im Bot-Zug und im Cricket; eigene Tabelle für englische Zahlen und Darts; alle englischen Texte gegengelesen; Englisch in 667×375, 844×390, 768×1024, 1024×768.

**Behoben**
- Beim Speichern auf 40 Zeichen gekürzte Texte (Around the Clock mit „Treffer überspringen“, „Niederlage · langer Name“) blieben auf Englisch halb deutsch.
- Import eines Backups stellte eine später gewählte Sprache zurück; jetzt gilt wie beim Cloud-Merge die zuletzt getroffene Wahl.
- Englische Dart-Eingabe: „treble twenty five“ verlor die T20, „twenty, five, one“ wurde zu 25 und 1.
- Englisch: „1 darts“/„1 levels“/„1 days“ bei mehreren Zahlen im Text; „a 81.2 average“; „Loss“/„Lost“ und „stray visits“/„low visits“ vereinheitlicht; Konter-Check „You has to counter it“.
- Deutsch: Onboarding „Level 1 bis 101 werden übersprungen“ bei Start ab 101 (jetzt bis 100); Rang-Hilfe nennt Oberliga statt Profi; „Du hat den Anwurf“, „damit muss Du kontern“.
- Kleines Handy quer: Name des Werfers war im Match zu zweit bis auf den ersten Buchstaben gekürzt; „Finish“-Einblendung ragte aus der Karte.

**Tests:** `dev/test/qa_phase_f.js`.

## Phase G – Alle Spiele gegen Freunde oder Bot

**G1 Spiele**
- Bob's 27, Doppel-Drill, Doppel-Runde, 121-Leiter, Zufalls-Checkouts und Scoring-Drill gibt es jetzt auch für 2 bis 8 Spieler: gegen Gäste, Profile und Bots (auch „Auf meinem Level“). Regeln und Sieger: PLAN.md, Phase G.
- Technik: `type:'party'` wie die Modi aus Phase D (`VS_MODES` in `modes.js`). Pro Spieler läuft der unveränderte Solo-Reducer; Runde, Wechsel und Sieger kommen dazu. Solo-Spiel, Tagesplan, Level und gespeicherte Solo-Partien laufen über denselben Code wie bisher.
- Bots werfen Dart für Dart mit dem vorhandenen Bot-Modell auf das jeweilige Ziel.

**G2 Oberfläche**
- Setup-Blatt der Spiele: „Gegner“ mit Allein (Voreinstellung) / Freunde / Bot. Freunde und Bot führen mit den gewählten Optionen zum Spielen-Screen; dort stehen die sechs Spiele auch direkt in der Leiste. Mit nur einem Spieler startet dort das normale Solo-Spiel.
- Spielansicht, Doppel-Abfrage, Rückgängig über Spieler- und Bot-Züge, „Letzte Eingabe korrigieren“, Revanche, Rangliste und Unentschieden wie in den Modi aus Phase D.
- Bilanz (Siege, Niederlagen, Remis) gegen Gäste und Bots je Spiel: im Ergebnis, im Spielen-Screen und unter Statistik → Pro Modus.
- Die Spielauswahl rückt das gewählte Spiel in den sichtbaren Bereich.

**G3 Daten**
- Nur eigene Würfe zählen in Statistik und Doppelquote. Rekorde gemeinsam mit dem Solo-Spiel, da die Regeln gleich sind, aber nur wenn das eigene Spiel ganz zu Ende gespielt ist (Bob's 27 mit vorzeitigem Sieg oder eine nicht beendete Doppel-Runde zählen nicht).
- Profile bekommen ihre Partie, Doppelquote und Rekorde.
- Neues Feld `vsg` (höchstens 40 Gäste, die zuletzt gespielten bleiben), streng geprüft in `migrate()`, Cloud-Merge mit dem größeren Wert je Zähler. Die X01-Bilanz (`vs`) bleibt getrennt.

**Behoben**
- Ansagen für Screenreader kamen in den Spielmodi aus Phase D nie an (falsches Element). Jetzt: Ergebnis der Aufnahme und wer dran ist; „Du bist dran“ statt „Du ist dran“.
- Ein Gast namens „Spieler“ hieß auf Englisch „Player“.

**Tests:** neue Suite `dev/test/phase_g.js`. `fuzz_ui`, `fuzz_reload` und der Rundgang `tour.js` spielen die neuen Varianten mit. Angepasst wegen gewollter Änderung: Anzahl der „Was ist neu“-Punkte in `phase_c.js` und `phase_f.js`.

### QA Phase G (unabhängige Prüfung)
- Einzahl: „1 Dart“ statt „1 Darts“ in Spielerkarten und Fortschritt (Deutsch; Englisch war richtig).
- „Spielen“ auf kleinen Displays: Die Startleiste deckt den Inhalt darunter ab, vorher liefen Spielname und Überschrift ineinander.

**Tests:** `dev/test/qa_phase_g.js` – 2400 Zufallspartien gegen eine eigene Nachrechnung der Regeln, Profile (Korrektur, Revanche, Reload, korrupter Stand), Partien gegen zwei Bots mit Rückgängig und Reload, Layout mit 2/4/8 Spielern, Weg vom Setup ins Spiel.
- Testfix: `qa/ux2.js` brach ab, wenn der zufällige Bot für das Leg länger als 60 Schritte brauchte.

## Phase H – Konten (H1 Anmelden, H2 Abgleich)
Nur in der PWA und erst sichtbar, wenn `dev/src/config.json` ausgefüllt ist. Bis dahin ändert sich für niemanden etwas und es gibt keinen Netzwerkaufruf. Einrichtung: `dev/docs/konten-setup.md`.

**H1 Anmelden** (`account.js`, Texte in `i18n_acct.js`)
- Per E-Mail und Code, ohne Passwort. Meldungen für falschen oder abgelaufenen Code, zu viele Versuche, offline und Serverpause; „Erneut senden“ nach 60 s. Lädt iOS die App neu, während man in der Mail nachsieht, geht es an derselben Stelle weiter.
- Benutzername: eindeutig ohne Groß-/Kleinschreibung, gesperrte Namen, änderbar.
- Sitzung nur in `oche.acct`, nie im Spielstand, Backup oder Fehlerbericht. Mehrere Tabs erneuern sie gemeinsam nur einmal.
- Einstieg: eine Zeile in den Einstellungen, ein Link im Willkommen-Screen und ein Hinweis auf „Start“ nach fünf Spielen, der sich dauerhaft wegtippen lässt.

**H2 Abgleich** (`merge3.js`, `dev/supabase/konten.sql`)
- Ein Konto gehört zu genau einem lokalen Profil. Liegen dort schon Daten, fragt die App: verbinden (mit Sicherung vorher) oder eigenes Profil anlegen.
- Automatisch nach Änderungen, beim Start, bei Rückkehr in die App und wieder online. Während einer Partie, auf dem Ergebnis-Screen und beim Tippen wird der Stand nie ausgetauscht.
- Neuer Drei-Wege-Abgleich mit dem letzten gemeinsamen Stand. Damit stimmen XP, Bilanzen (`vs`, `vsg`), Versuche je Level, Statistik und Tageskarte auch, wenn zwei Geräte parallel spielen (bisher zählte nur das Gerät mit dem größeren Wert). Zurückgenommene Partien bleiben weg. Das Format des Spielstands bleibt; neu ist nur `sv` (Version des enthaltenen Konto-Stands, nur PWA).
- Beim ersten Verbinden gibt es noch keinen gemeinsamen Stand: Nachweislich getrennt gespielte Stände werden addiert, sonst gilt je Zähler weiter der größere Wert, damit nichts doppelt zählt.
- Abmelden (Daten behalten oder vom Gerät löschen) und Konto löschen direkt in der App.
- Unverändert: der Cloud-Sync der Claude-Artifact-Version. Er kennt den gemeinsamen Stand nicht und nimmt bei Zählern weiter den größeren Wert.

**Build:** `build.py` prüft die Konfiguration und bricht bei geheimen Schlüsseln ab. PWA-Marker wirken jetzt auch in `style.css`.

**Behoben:** Spielernamen können beim Kürzen kein halbes Emoji mehr behalten.

**Tests:** `dev/test/phase_h.js` (Server-Nachbau in `mock_supabase.js`) und `dev/test/sql_konten.sh` (Rechte, RLS, Sperre und Löschen gegen ein lokales PostgreSQL; ohne PostgreSQL übersprungen).

## QA Phase H
**Abgleich**
- Zurücksetzen oder Import auf einem Gerät verwarf alles, was ein anderes Gerät seit dem letzten Abgleich gespielt hatte. Jetzt kommen diese Partien dazu, exakt gezählt.
- „Rückgängig“ nach Import/Zurücksetzen löschte Partien, die in der Zwischenzeit vom anderen Gerät kamen.
- Defekter oder leerer Stand im Konto konnte den Stand auf dem Gerät löschen, ein verlorener Stand auf dem Gerät den im Konto. Beides wird erkannt. Hat ein Stand nach dem Abgleich deutlich weniger Partien, gibt es immer Sicherung und „Rückgängig“.
- Voller Speicher: Zuerst weichen Sicherung und Basis-Stände des Kontos, erst dann wird der Spielstand verdichtet. Ohne Platz für die Basis wurde vorher gar nichts mehr hochgeladen.
- Reset-Zeitpunkt steigt immer, auch wenn die Uhr eines Geräts falsch geht.
- Bei Dauerkonflikt stand „Synchronisiert“, obwohl nichts hochgeladen war. Nach einem abgebrochenen Spiel in einem zweiten Tab blieb der Abgleich hängen.
- Wechselt das Konto eines Profils, während eine Anfrage wartet, wird sie nicht mehr mit der neuen Anmeldung gesendet.

**Anmelden**
- Code mit 6 bis 10 Ziffern, auch mit Leerzeichen eingefügt. Eigene Meldung, wenn der E-Mail-Versand (SMTP) scheitert. Wer dieselbe Adresse noch einmal eingibt, kommt zum schon verschickten Code zurück.
- Endgültig abgelehnte Erneuerung der Sitzung führt zu „Bitte neu anmelden“ statt zu Dauerversuchen.
- Knopf in der Konto-Zeile der Einstellungen mit Abstand zum Rand.

**Sonst:** Ohne Konfiguration bekommt der Spielstand kein zusätzliches Feld. Der Build sucht geheime Schlüssel in allen Quellen.

**Tests:** `dev/test/qa_phase_h.js`.

## Phase I – Navigation und Übersicht
- **Leiste unten** mit fünf Punkten: Start · Pfad · Spielen · Training · Statistik. Die Pfad-Karte im Training entfällt, die auf „Start“ bleibt.
- **Spielen in zwei Schritten:** erst alle Spiele als Karten (Klassiker, Party, Trainingsduelle), dann Spieler, Bot und Regeln. Die waagerechte Modus-Leiste entfällt. „Nochmal wie zuletzt“ steht ganz oben.
- **Training** gruppiert: Vorbereiten, Scoring, Doppel, Checkout, Treffsicherheit, Matchpraxis.
- Hilfe: neuer Eintrag „So findest du dich zurecht“. „Was ist neu“: drei Einträge.

**Behoben**
- „Nochmal wie zuletzt“ startete still mit weniger Spielern, wenn ein Profil gelöscht war. Jetzt öffnet sich das Setup mit Hinweis.
- Der Match-Entwurf behielt nach einem Profilwechsel die Spieler des alten Profils und nach dem Löschen eines Profils dessen Eintrag.
- Die Bot-Leiter setzte die gewählten Mitspieler zurück.
- Kachel „Multiplayer“ zeigte nach einem anderen Spiel dessen Setup statt X01.
- Cricket, Killer und Konter-Check boten mit nur einem Spieler „Allein spielen“ an (gesperrter Knopf).

**Tests:** `dev/test/phase_i.js`.

**Behoben (unabhängige Prüfung)**
- Ein Doppel-Tipp auf ein Spiel bediente schon das Setup darunter: X01 sprang auf „Gegen Bot“ und verlor die Mitspieler, die Bot-Leiter startete im Querformat sofort ein Duell.
- Tastatur und Screenreader: Nach der Spielwahl steht der Fokus auf dem gewählten Spiel statt am Seitenanfang.
- Der Knopf auf „Start“ heißt wie auf „Spielen“: „Nochmal“ statt „Wie letztes Mal“.
- 320 px: „Anderes Spiel“ ist dort nur ein Symbol, damit mehr vom Setup zu sehen ist. Große Schrift: „Einstufungstest“ ragt nicht mehr aus der Kachel.

**Tests:** `dev/test/qa_phase_i.js`; `dev/test/fixtures/phase_i_cfgs.json` hält die Spiel-Konfigurationen von vor Phase I fest.

## Phase H3 – Matches mit Freunden (nur PWA)
- **„Freund mit Konto“** im Setup: QR-Bild und 8 Ziffern. Der Freund bestätigt in der eigenen App und steht dann als Mitspieler in der Liste, 12 Stunden lang auch für weitere Matches.
- **„Bei einem Freund mitspielen“** ganz unten auf „Spielen“ und im Konto. Links aus dem QR-Bild öffnen die Bestätigung direkt.
- Nach dem Match wartet beim Freund ein **offenes Match** mit Gegner, Ergebnis und Average: übernehmen oder ablehnen. Erst beim Übernehmen zählt es, genau einmal, ohne XP. Offline wird es später nachgeschickt, Korrekturen ersetzen das alte Ergebnis.
- Neues SQL: `dev/supabase/konten_h3.sql`, Schritt 1b in `konten-setup.md`. Ohne das SQL läuft alles andere normal.

**Behoben**
- 320 px mit großer Schrift: Die vier Vorlagen der Doppel-Route stehen zwei mal zwei statt zu breit in einer Reihe.

**QA:** Server räumt immer nur in einem Aufruf zugleich auf (kein Deadlock), Zurücknehmen unbekannter Kennungen zählt ins Limit, höchstens 20 MB je Gastgeber. App verwirft in Party-Spielen mehr Treffer als Versuche und erfundene Ergebnisse, hält eine Annahme bei vollem Speicher vorgemerkt, Restzeit wird nicht mehr jede Sekunde vorgelesen, Leiste unten wechselt die Farbe bei „Bewegung reduzieren“ sofort. Neue Suite `qa_phase_h3.js`.

**Tests:** `dev/test/phase_h3.js`, `dev/test/sql_konten_h3.sh` (echtes PostgreSQL). Vorlagen für die QR-Bilder stammen aus einer unabhängigen Bibliothek (`fixtures/h3_qr.json`).

## Phase J – Zurück-Taste und „Nochmal“ für alle Spiele
- **Zurück-Taste und -Geste** gehen in der installierten App und im Browser einen Schritt zurück, statt die App zu schließen. Im Spiel kommt die gewohnte Nachfrage, ein zweites Zurück schließt nur sie. Im Claude-Artifact unverändert.
- **„Nochmal wie zuletzt“** gibt es für alle 15 Spiele, mit denselben Regeln und Mitspielern. Die Karten auf „Start“ und „Spielen“ zeigen Spiel, Regeln und Mitspieler in der Farbe des Spiels. Neues Feld `profile.lastGame`; `lastMatch` bleibt für X01-Matches.
- Gelöschte Profile, abgelaufene oder beendete Freigaben eines Freundes und gesperrte Gegner der Bot-Leiter: Setup mit Hinweis statt stiller Änderung.
- „Was ist neu“: ein Eintrag für beides, in der PWA mit Konto zusätzlich „Freund mit Konto“. Hilfe angepasst.

**Behoben**
- Anmeldung: Der Countdown „Erneut senden“ wurde Screenreadern jede Sekunde vorgelesen.
- „Start“: Text im Knopf „Anderes Match“ (jetzt „Anderes Spiel“) reichte bis an den Rand.
- Artifact-Abgleich: Vom letzten Match gilt das später gestartete, nicht das aus dem zuletzt gespeicherten Stand.

**QA**
- Zurück-Knopf in Chrome: Zweimal Zurück im Spiel ohne Berührung dazwischen schloss die App statt nur die Nachfrage (das Spiel blieb gespeichert). Chrome überspringt Verlaufseinträge, die ohne Antippen entstehen. Jetzt entstehen neue Einträge nur noch nach einem Tipp.
- Ging die Uhr eines anderen Geräts vor, holte der Konto-Abgleich ein älteres Spiel als „zuletzt“ zurück. Unsinnig große Zeitpunkte im Stand gelten nicht mehr.
- Hinweis „Freigabe abgelaufen“ bei „Nochmal wie zuletzt“ kommt bis 90 Tage nach Ablauf (vorher rund 8), danach ist der Freund ein normaler Gast.
- Doppel-Tipp auf „Nochmal“ auf „Start“ trug je nach Lage des Knopfs gleich einen Dart ins neue Spiel ein. Der zweite Tipp wird jetzt verworfen.

**Tests:** `dev/test/phase_j.js`, `dev/test/qa_phase_j.js` (mit dem echten Zurück-Knopf von Chrome, wenn Xvfb da ist).

## Phase K – Technik-Schule und Fehlerhilfe
- **Technik-Schule:** 12 kurze Lektionen in drei Stufen, vom Abstand zum Board bis zum Doppel unter Druck. Jede mit eigener Zeichnung (hell/dunkel, Rechts-/Linkshänder), häufigem Fehler und einer Übung, die sofort startet. Lektionen lassen sich abhaken und jederzeit wiederholen, nichts ist gesperrt.
- **Fehlerhilfe:** „Was passiert bei dir?“ mit 10 Fehlerbildern, möglichen Ursachen, Selbstcheck und je einer Sache zum Ausprobieren. Bei Schmerzen gibt es keine Übung, sondern den Rat zur Pause und zur ärztlichen Abklärung.
- Übungen zählen für Tagesziel, Serie und XP (1 je Dart), nicht für Average, Doppelquote und Rekorde.
- Einstieg oben im Tab „Training“, in der Hilfe und für Anfänger als ausblendbarer Hinweis auf „Start“. Zurück-Taste geht in Lektion, Fehlerhilfe und Übung genau einen Schritt.
- Neues Feld `profile.tech` (Fortschritt, Wurfhand). Der Abgleich vereinigt erledigte Lektionen mehrerer Geräte, ältere App-Versionen löschen nichts.
- Quellen und Belegstand: `dev/docs/technik-quellen.md`.

**Tests:** `dev/test/phase_k.js`. Bestehende Suiten: nur Zahl der Neuigkeiten, `NEWS_VER` und der neue Abschnitt im Training angepasst.

**QA Phase K** (unabhängige Prüfung)
- Zeichnung „Ziel wechseln“: Der Pfeil zur Triple 18 endete im Feld 1. Er zeigt jetzt auf die 18.
- Zeichnungen klarer: Gewichtspfeil beim Stand zeigt nach unten, Darts liegen auf ihren Flugbahnen, die Füße der Routine stehen wie in der Lektion „Der Stand“ (auch für Linkshänder), „Rest 32“/„Rest 16“ statt nackter Zahlen neben dem Feld 16, gelbe Darts und Pfeile auf hellen Feldern mit dunklem Rand.
- „Weiter“ in einer Lektion verstellte die Blätterposition der Übersicht. Behoben.
- Doppel-Tipp auf „Zurück“ übersprang eine Seite. Der zweite Tipp wird in der ganzen Schule verworfen.
- Lange Überschriften („Darts fallen heraus oder stecken schräg“) waren auf kleinen Handys abgeschnitten und brechen jetzt um.
- Abmelden mit Löschen warnt jetzt auch, wenn nur Lektionen noch nicht gesichert sind.
- `profile.tech`: Lektionsnamen, die wie eingebaute JavaScript-Eigenschaften heißen, gingen beim Vereinigen verloren; Zeitangaben am erlaubten Rand gingen beim Umschalten verloren.
- Texte: Daumentest beginnt mit offenen Augen, Handyvideo je nach Fehler von der Seite oder von hinten, Belegangaben zu Griff, Nachschwingen und gemischtem Üben zurückhaltender, Schmerzhinweis eindeutiger.
- Nach dem Abgleich mit den Originalquellen: Zeitfenster beim Loslassen berichtigt (etwa zwei bis acht statt „höchstens zwei“ Tausendstelsekunden), lockeres Schnippen aus dem Handgelenk gilt nicht mehr als Fehler, neue Ursachen „Handgelenk schnippt ungleichmäßig“ (zu hoch) und „Körper dreht sich mit“ (seitlich, je Wurfhand), 2,44 m beim E-Dart als verbreitet genannt, Schmerzhinweis um weitere Warnzeichen und den eigenen Punkt „Notruf“ ergänzt.
- Test `qa_phase_f.js`: Der Testtreiber verbrauchte in der Pause vor dem Ergebnis je nach Rechnertakt verschieden viele Zufallszahlen und schlug deshalb auch auf älteren Ständen fehl. Er wartet die Pause jetzt ab.

**Test:** `dev/test/qa_phase_k.js`.

## Phase H4 – Vorbereitung für eine öffentliche App
Nur PWA und Server; im Artifact ändert sich nur der Name.
- **Impressum, Datenschutzerklärung und Nutzungsbedingungen** als eigene Seiten (`impressum.html`, `datenschutz.html`, `nutzungsbedingungen.html`), deutsch und englisch, hell/dunkel, offline. Erreichbar vom Start-Screen, aus dem Onboarding, den Einstellungen, „Über Oche“ und dem Konto-Blatt; zurück geht es genau dorthin, wo man war. Es sind Entwürfe: Fehlende Angaben und der Hinweis „Entwurf“ sind deutlich zu sehen. `dev/tools/release_check.sh` schlägt fehl, solange etwas offen ist.
- **Eigene Daten:** „Alle meine Daten exportieren“ (alle Profile, Aufnahmen, Gerätedaten und alles aus dem Konto, ohne Anmelde-Schlüssel) und wieder einlesen, „Alles von diesem Gerät löschen“. „Daten exportieren“ im Konto-Blatt gab bisher nur den Stand des aktiven Profils aus.
- **Anmelden:** Mindestalter 16 und Link zur Datenschutzerklärung stehen vor „Code senden“. Das Alter wird nicht gespeichert, bestehende Konten bleiben.
- **Spracheingabe:** Vor dem ersten Mal sagt die App, dass der Browser die Aufnahme an seinen Anbieter schicken kann. Bestätigung nur auf dem Gerät, in den Einstellungen unter „Daten“ zurücknehmbar.
- **Neuer Name DartPath** (vorher Oche), Untertitel „Dart lernen und trainieren“ / „Learn and train darts“. Er steht an einer Stelle (`dev/app-name.json`) und gilt für Texte, Titel, Manifest, Rechtsseiten, Dateinamen und das geteilte Bild, auch im Artifact. Daten, alte Backups, Codes und installierte Apps laufen weiter. Eintrag in „Was ist neu“ (`NEWS_VER` 12).
- **Sicherheit:** Content-Security-Policy (nur eigene Skripte, Netz nur zum eigenen Konto-Server), kein Referrer. `dev/supabase/konten_h4.sql`: Schreibbremse, Bremse und Regeln für Benutzernamen, Datenauskunft, Anmelde-Protokoll wird mitgelöscht, nie bestätigte Adressen verschwinden frühestens 7 Tage nach der letzten Anforderung. Die App läuft mit und ohne das Skript.
- **Meldungen:** Bremst der Server, sagt die App „Abgleich macht kurz Pause“ und sendet später erneut. Eigene Meldung, wenn zu viele Codes angefordert wurden.
- **Ältere Browser** (Safari vor 17.5, Chrome vor 123, Firefox vor 120) zeigen jetzt die richtigen Farben. Hinweis, wenn JavaScript aus ist. Beschreibung und Vorschau-Angaben für geteilte Links.
- **Dokumente:** `veroeffentlichung.md` (Checkliste), `recht-quellen.md` (Belege und ungeprüfte Aussagen).

**Tests:** `dev/test/phase_h4.js`, `dev/test/sql_konten_h4.sh`. Ältere Suiten: nur Name, Untertitel, Zahl der Neuigkeiten und der Knopf „Alle meine Daten exportieren“ angepasst.

### Prüfung von H4
- **Server** (`konten_h4.sql`, noch nicht ausgeführt): Das Aufräumen hätte eine alte, nie bestätigte Adresse auch dann gelöscht, wenn gerade ein neuer Code angefordert war (der Code wäre ungültig geworden). Jetzt zählt die letzte Anforderung, Adressen mit Sitzung oder bestätigtem Telefon bleiben, und ihr Eintrag im Anmelde-Protokoll geht mit. „Konto löschen“ konnte sich mit einem gleichzeitigen Speichern verklemmen und fehlschlagen.
- **Alle meine Daten:** Auf einem gemeinsamen Gerät standen auch E-Mail-Adresse, Anmeldungen und Freunde der anderen Profile in der Datei. Jetzt nur noch das Konto des aktiven Profils (die Spielstände aller Profile bleiben als Sicherung dabei). Ohne `konten_h4.sql` sagt die App, dass die Liste der Anmeldungen fehlt; die Datei klappt auch, wenn der Server die Funktion sperrt.
- **Löschen vom Gerät:** Die Warnung vor Verlust gilt jetzt auch für andere Profile und für Ergebnisse, die noch nicht beim Freund sind, ebenso beim Abmelden mit Löschen.
- **Datenschutzerklärung:** beschreibt den Server so, wie er ohne `konten_h4.sql` wirklich arbeitet (Anmelde-Protokoll, Zähler). Nach dem Ausführen den Haken `konten_h4_sql_ausgefuehrt` setzen und neu bauen.
- **CI:** holt die ganze Historie, sonst wurde die Update-Prüfung dort still übersprungen.

**Tests:** `dev/test/qa_phase_h4.js` (Update der ausgelieferten Dateien vom Stand 82fedd1 unter `/oche-dart/`), `dev/test/sql_qa_h4.sh`.

## Phase M – App für Android und iPhone
DartPath gibt es jetzt als echte App (Ordner `mobile/`, Capacitor). Aussehen, Funktionen und Daten sind gleich. Artifact und PWA verhalten sich wie bisher.
- **Alles in der App:** Oberfläche, Schriften und Rechtsseiten sind eingebaut. Nur Konto, Abgleich und „Freund mit Konto“ brauchen Internet und sagen das ohne Netz.
- **Zweite Sicherung:** Der Spielstand liegt zusätzlich als Datei auf dem Gerät. Räumt das Handy den Web-Speicher, ist beim nächsten Start alles wieder da, auch ein laufendes Spiel. Auch eigene Ansagen haben eine Kopie. In die Handy-Sicherung kommt nur der Spielstand, keine Anmelde-Schlüssel.
- **Bedienung:** Zurück mit Taste und Geste (Android) oder Wischen vom linken Rand (iPhone), Abstände zu Kerbe und Gestenleiste, passende Statusleiste, Startbild ohne Aufblitzen, Bildschirm bleibt im Spiel an, Vibration.
- **Teilen und Dateien** über das Menü des Handys. **Spracheingabe und Ansager** über die Dienste des Handys; die Berechtigung kommt erst beim Antippen des Mikrofons, der Hinweis nennt Google bzw. Apple.
- **Freunde:** Der QR-Code führt weiter auf die kleine Seite im Web. Dort steht am Handy jetzt „In der App öffnen“.
- **Weg fällt in der App** alles, was nur zur Browser-Fassung gehört. Dafür stehen Version und Baunummer in den Einstellungen und ein Hilfeabschnitt „Umzug“.
- **Rechtstexte** gelten für App und Webseite (Stores, Handy-Sicherung, Sprachdienste). Neue Seite `konto-loeschen.html`.
- **Bauen und testen auf GitHub:** `mobile.yml` baut Test-APK, AAB und die iPhone-Fassung und spielt im Emulator und Simulator ein Spiel. `store.yml` signiert für die Stores (noch nie gelaufen).
- **Dokumente:** `store.md` (neu), `veroeffentlichung.md` und `pruefung-fuer-fachleute.md` auf die Store-App umgestellt.
- Keine Werbung, keine Käufe eingebaut.

**Tests:** `dev/test/phase_m.js` mit einer Attrappe der Handy-Schnittstelle.

### QA Phase M (unabhängige Prüfung)
**Zweite Sicherung** (nur App)
- War der Web-Speicher beschädigt, die Datei aber heil und gleich alt, begann die App von vorn und überschrieb danach die gute Datei. Jetzt gilt die Datei.
- War die Datei weiter, die Uhr aber zurückgestellt oder gleich, ging der letzte Schritt verloren. Jetzt wird zusammengeführt.
- Ein gelöschtes Profil konnte nach einem Verlust wieder auftauchen, und die gelöschten Daten standen noch im Stand davor (`alt.json`). Beim Löschen wird jetzt sofort geschrieben und auch der Stand davor entfernt.
- Ein laufendes Spiel kam in seltenen Fällen nicht zurück oder ein älteres blieb stehen.
- iPhone: Eine mitten in einem Umlaut abgeschnittene Datei galt als „nicht lesbar“ und schaltete die Sicherung dauerhaft ab. Ist nur der neueste Stand kurz nicht lesbar, wird vor dem Schreiben noch einmal nachgesehen.
**Bedienung**
- **Eingabe verdeckt** (nur App): Auf kleinen Handys lagen eingegebene Punkte oder Darts teilweise unter den Tasten, etwa im 501 zu zweit auf 360 × 640 mit drei Tasten unten, auf dem iPhone SE und auf dem iPhone mini. Die Regeln für kleine Höhen ziehen jetzt Statusleiste, Gestenleiste und große Schrift ab, dazu gibt es eine sehr kompakte Stufe.
- Handy quer mit Kerbe (nur App): Die Seiten waren unnötig schmal, der Hinweis im Spiel lief in die Eingabe.
- Ältere Browser und Android-WebViews: Texte ragten aus Tasten mit zwei Zeilen heraus, etwa beim Bot im Match-Setup.
- „Nochmal“-Karte: Eine lange eigene Zielliste machte die Startseite zu breit.
- Zurück direkt nach dem letzten Dart zeigte kurz „Spiel beenden?“. Ein Tipp darauf hätte das fertige Spiel als abgebrochen gewertet.
- Startete ein neues Spiel, während das alte gerade fertig wurde, beendete das alte das neue (Fehlerkarte). Jetzt wird das alte zuerst gespeichert.

**Tests:** `dev/test/qa_phase_m.js`. In `qa_phase_j.js` prüft die Zufallsfolge das von selbst erscheinende Ergebnis und den einen Schritt vom Match-Ergebnis zu Start jetzt genau, dazu ein eigener Test für „letzter Dart, dann Zurück“.

### Erste Läufe im Emulator und im iPhone-Simulator (25.12.2026)
- Android 16 (Emulator) und iPhone 17 (Simulator, iOS 26.5): Start, ein Leg 501, Neustart, Wiederherstellung aus der zweiten Sicherung, Einstellungen, Rechtstexte – alles grün.
- Behoben: Die Kurzanleitung im ersten Spiel lag beim Kaltstart auf dem iPhone über der Kopfzeile, weil sie ihre Lage nur einmal maß. Schritt 1 verdeckt außerdem nicht mehr die Restpunkte, die er erklärt.
- Behoben: Beim Mitspielen riet die App, „die App zu öffnen“.
- Rauchtest Android: wartet, bis der Emulator ruhig ist, und meldet Hänger und Abstürze der App als Fehler.
- Behoben (iPhone): Die Liste der Stimmen kann auf einem frisch eingerichteten Gerät über 20 Sekunden dauern. Solange warteten auch die zweite Sicherung und das Ausblenden des Startbilds, weil alle Bausteine eine Warteschlange teilen. Die Abfrage läuft jetzt als eigener kleiner Baustein daneben (`StimmenPlugin` in `CapacitorView.swift`).

## 2 gegen 2 (25.12.2026)
- **X01 und Cricket als Teamspiel:** Schalter „Jeder für sich / 2 gegen 2“ in der Spielerauswahl (genau 4 Spieler, Bots dürfen dabei sein). Spieler 1 und 3 spielen gegen 2 und 4, geworfen wird in der Reihenfolge der Liste; mit den Pfeilen tauscht man die Teams.
- **Regeln:** Jedes Team hat einen gemeinsamen Rest (bei Double-In auch gemeinsam geöffnet) bzw. gemeinsame Marks und Punkte. Der Anwurf wechselt Leg für Leg durch alle vier.
- **Statistik:** Aufnahmen, Schnitt, Doppel und Finish zählen je Spieler. Ein Leg gehört beiden, deshalb entstehen aus Teamspielen keine Leg-Kennzahlen und keine Leg-Rekorde (wenigste Darts, bester 501-Schnitt, First 9). Der Partner zählt nicht als Gegner in der direkten Bilanz.
- **Grenze:** Ergebnisse von Teamspielen werden nicht an Freundeskonten geschickt; die App sagt das in der Auswahl.
- Technik: `params.team`, Helfer `isTeam`/`sameSide`/`sideName` in `engine.js`. Test: `dev/test/team.js` (140 Spiele gegen einen eigenen Zähler, Oberfläche in fünf Größen, deutsch und englisch).
- **Ganz kleine Handys (320×568):** Das Eingabefeld war bei zwei Karten halb verdeckt und der Name der aktiven Karte fehlte; beides ist jetzt sichtbar.
