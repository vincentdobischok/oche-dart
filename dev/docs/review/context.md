# Review-Kontext: Oche (Dart-Trainings-App)

Stand: fertige, getestete App, eine Datei /home/user/dartapp/index.html (~390 KB), gebaut aus /tmp/claude-0/s/054306745619/scratchpad/team/src/ via build.py. Läuft als PWA (iPhone Safari, Homescreen; Daten in localStorage) und als claude.ai-Artifact.
Specs: team/brief.md, team/coach.md (Trainingskonzept, 300 Level), team/design.md (Design "Chalker bei Nacht"). Screenshots: team/qa/shots3/, team/shots3/, team/shots2/. Tests: team/test/, team/qa/ (run_all.sh).

Features heute: Level-Pfad (300 Level, Sterne, Boss), Einstufung, 501/301/701-Training, Doppel-Training, Bob's 27, 121-Leiter, Checkout-Trainer, Scoring-Drill, Checkout-Quiz, Aufwärmen, lokaler Multiplayer 2–8 (Legs/Sets, Double-In/Out), Bots (Ø 20–110, "auf meinem Level", Dart-für-Dart-Simulation), Statistik (Karriere, pro Modus, Historie, Doppel-Heatmap, Coach-Tipps), XP/Streak/Rekorde, Spracheingabe (nur Chromium), Eingabe Summe oder Dart-für-Dart (Halten=Triple), Doppel-Abfrage nach jeder Aufnahme mit Doppelchance, 2 Checkout-Wege (Profi + Alternative), Export/Import als Text, Light/Dark.

Nutzerfeedback bisher: will sie "perfekt", so dass man sie veröffentlichen könnte und sie bei jedem Darter gut ankommt; "vielleicht Design-technisch bisschen übersichtlicher". Hatte nach Caller-Sounds gefragt (Ansage der Punkte wie bei Dart-Apps, optional eigene Aufnahmen) – zurückgestellt. Bekannter Bug (wird ohnehin gefixt): Checkout-Vorschlag bei 1–2 Darts übrig zeigt komische Wege; künftig immer Profi-Weg für den aktuellen Rest.
Sprache: App ist Deutsch.

Plattform-Grenzen: Single-File-HTML, kein Backend, kein App Store, keine externen Requests außer CDN-Libs/Google Fonts (PWA hat Fonts lokal). Kein alert/confirm/prompt.

Ausgabeformat für jedes Review: Markdown, priorisierte Liste. Jeder Punkt: ID, Priorität (P0 = muss / P1 = sollte / P2 = nice), Problem (konkret, mit Screen/Datei:Zeile wo möglich), Vorschlag (konkret umsetzbar), Aufwand (S/M/L). Max. ~25 Punkte, keine Füllpunkte, nichts Vages. Keine Code-Änderungen an src/ oder index.html!
