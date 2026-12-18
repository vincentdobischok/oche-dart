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
