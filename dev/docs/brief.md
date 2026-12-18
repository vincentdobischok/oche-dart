# Projekt-Brief: persönliche Dart-Trainings-App

Nutzer: deutschsprachiger Steel-Dart-Spieler (spielt sehr viel, will besser werden). App ist NUR für ihn privat, wird nicht veröffentlicht.
Sprache der App: Deutsch, locker (du-Form).

Inspiration (Video, das er geschickt hat; NICHT kopieren — kein Name, keine Grafiken, kein Look übernehmen):
- Level-Pfad mit festen Trainings-Challenges in fester Reihenfolge, erst bestehen, dann nächstes Level frei.
- Beispiele: "Level 1: mind. 26 Punkte mit 3 Darts", "Level 50: 4x in Folge mind. 30 (Konstanz-Test)".
- Lehrinhalt im Video: Wer auf die 20 zielt, trifft oft 1 oder 5; die 20 ist nur ~3 cm breit; 26 (20-5-1) kommt bei Schnitt 40 doppelt so oft wie 60, erst ab Schnitt ~50 kommt 60 öfter als 26.

Technische Plattform (fix):
- EINE HTML-Datei (inline CSS/JS, keine Build-Tools), läuft als claude.ai-Artifact im Handy-Browser (iPhone/Android, Hochformat, 360–430px breit, aber auch Desktop ok).
- Keine externen Requests außer Libraries von cdnjs/jsdelivr/unpkg und Google Fonts. Keine Bilder von außen (nur inline SVG).
- Kein alert/confirm/prompt, keine Downloads, keine Kamera.
- Persistenz: Plattform-DB (`await claude.use("db")`, kann null sein) + localStorage-Fallback.
- Optional: Spracheingabe (`claude.use("dictation")`, nur Chromium; kann null sein) — beim Dartwerfen hat man Darts in der Hand, Sprache wäre praktisch.
- Eingabe erfolgt manuell: Nutzer wirft an echter Scheibe und tippt Ergebnis ein (pro Aufnahme Summe ODER pro Dart Segment). Kein Kamera-Scoring.
