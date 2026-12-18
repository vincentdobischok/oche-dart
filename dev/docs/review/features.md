# Feature-Review Oche (PM-Sicht, Steel-Dart)

Legende: **[Q n]** = belegt durch Quelle n (unten). **[E]** = Annahme aus Erfahrung/Marktkenntnis, nicht belegt.
Code-Stichproben: src/ui1.js, ui2.js (Coach-Regeln 846–930), ui3.js (Diktat 304–320), core.js, engine.js; coach.md.

---

## 1. Marktvergleich (kurz)

| App | Kern | Was Nutzer schätzen / bemängeln |
|---|---|---|
| **DartCounter** (Target) | X01, Cricket, Around the Clock, Shanghai, 121 Checkout, Singles-/Doubles-/Score-Training, Online-Spiel, Dartbot [Q1] | Caller (Ray Martin) sagt Name + jeden Score an [Q1]. Abo „Ultimate“ ca. 39,99 $/Jahr [Q4]. Beschwerden: Abstürze, Login-Probleme, Abo-Kauf außerhalb des App Stores [Q4]. Sehr hohe Bewertung (4,8 bei ~63k Bewertungen laut Aggregator) [Q4] |
| **My Dart Training** | Viele Trainingsvarianten (Bob's 27, Catch 40, Checkout-Training) + Multiplayer X01, Cricket, Highscore, Halve-It, Killer, Elimination, Spielerprofile, Caller-Sounds (Kirk Bevins) [Q2][Q5] | Caller wird als eines der besten Features gelobt; häufigste Beschwerde: Werbung/Monetarisierung; Statistiken teils unverständlich, aber gute Verlaufsansicht Tag/Woche/Monat [Q5] |
| **Darts Scorer 180** | X01 (Single/Double/Master In/Out), Cricket, Around the Clock, Elimination, Bot, Spielerverwaltung; Abo gegen Werbung [Q3] | – |
| **Dartsmind** | Kamera-Auto-Scoring on-device; X01, viele Cricket-Varianten, Party-Spiele (Halve-It, Killer, Shanghai, Bermuda, Gotcha), Bob's 27, Round the World, Random Checkout, Online-Lobby; Pro ca. 14,99 $/Jahr [Q6] | Praxis-Statistik gelobt, Free-Version eingeschränkt [Q6] |
| **99darts / MyDartCoach** | Trainingspläne aus Schwächenanalyse (99darts), täglich neu generierter Plan (MyDartCoach); Streaks, XP [Q2][Q7] | – |
| **Lidarts** | Browser-Online-X01 mit Webcam (Liga-Szene) [E – nicht neu recherchiert] | – |

**Was der Markt als Standard ansieht [aus Q1–Q6 abgeleitet]:** X01 + **Cricket** + Around the Clock + Party-Spiele (Shanghai, Halve-It, Killer), **Caller-Ansage**, **Spielerprofile**, Bot, Verlaufsstatistik.
**Wo der Markt schwach ist:** Werbung/Abo-Druck [Q4][Q5], unverständliche Statistiken [Q5], Abstürze/Login [Q4]. Kaum eine App hat einen echten **strukturierten Lernpfad mit Bestehens-Kriterien** – nur 99darts/MyDartCoach gehen in Richtung Plan [Q7][Q2], ohne festen Pfad [E].

→ Oche kann ohne Werbung, ohne Login, offline und mit Level-Pfad punkten. Fehlt aber bei den „Pflicht-Features“ Cricket, Caller und Profile – genau daran misst ein Darter eine App in den ersten 5 Minuten [E].

---

## 2. Top-10 (größter Unterschied, hart priorisiert)

### F01 · P0 · Caller-Ansage (TTS) + eigene Aufnahmen · Aufwand M (TTS) / L (Aufnahmen)
**Problem:** Kein Ton bei Scores. Bei Konkurrenten Standard und eines der meistgelobten Features [Q1][Q5]. Nutzer hat selbst danach gefragt (context.md).
**Vorschlag:**
- Stufe 1 (M): `speechSynthesis` (de-DE-Stimme) sagt nach jeder Aufnahme die Summe an („Einhundertachtzig!“, „Kein Score“, „Bust“), bei Rest ≤170 optional „Du brauchst 32“, beim Checkout „Game shot – und das Leg“. Settings: Caller Aus / Score / Score + Rest; Lautstärke; Stimme wählen (Liste aus `speechSynthesis.getVoices()`). Bei 180 und Highfinish ≥100 längere Betonung (Rate/Pitch). Erst nach erster Nutzer-Geste aktivieren (iOS-Autoplay-Regel) [E].
- Stufe 2 (L): Einstellungen → „Eigene Ansagen“: Liste 0–180 + Sondertexte (Bust, Game shot, No score, „Du brauchst …“). Pro Eintrag Aufnahme-Button (`getUserMedia` + `MediaRecorder`), Abspielen, Löschen. Speicherung in **IndexedDB** (nicht localStorage – 181 Clips à ~10–20 KB ≈ 2–4 MB) [E]. Fallback: nicht aufgenommene Zahl → TTS. Optional „Bausteine“: nur 1–20, 30…100 aufnehmen und zusammensetzen ist hörbar abgehackt → nicht empfehlen; besser ganze Zahlen, Top-30-Scores (26, 41, 45, 60, 81, 85, 100, 140, 180 …) zuerst vorschlagen.
- Grenzen: Mikrofon im claude.ai-Artifact-iframe vermutlich gesperrt → Aufnahme nur in der PWA anbieten, im Artifact ausblenden [E, testen]. Keine Stimmen echter Caller nachahmen (Rechte).

### F02 · P0 · Cricket (+ Around the Clock Singles) als Spielmodus für Match und Bot · Aufwand L
**Problem:** Oche hat nur X01 im Match (ui4.js). Cricket ist in allen verglichenen Apps vorhanden [Q1][Q2][Q3][Q6]; ohne Cricket fällt die App für Kneipen-/Vereinsrunden durch [E].
**Vorschlag:** Cricket Standard (15–20 + Bull, Marks 1–3, Punkte auf geschlossenen Feldern) und Cut-Throat als Option. Eingabe: Ziel-Grid 15–20/Bull mit S/D/T-Tap (vorhandenes Hold=Triple-Muster wiederverwenden), Marks-Tafel als 3-Spalten-Board (X, /, Ⓧ). Statistik: Marks per Round (MPR) – die Cricket-Kennzahl [E]. Bot: vorhandene Dart-für-Dart-Simulation (bot.js `botThrow`) mit einfacher Zielwahl (höchstes offenes Feld, sonst schließen was Gegner offen hat). Around the Clock Singles (1–20, Bull) dazu als Einsteiger-/Kinder-Modus (S).

### F03 · P0 · Onboarding + Spielerprofile statt „persönliche App“ · Aufwand M
**Problem:** App ist auf einen Nutzer zugeschnitten (brief.md „nur für ihn privat“; Footer ui1.js:491 „persönliches Dart-Training“). Ein Fremder landet ohne Erklärung im Level-Pfad bei Level 1 („26 Punkte“) – für einen Ø-60-Ligaspieler beleidigend leicht; Einstufung ist nur ein Hinweis-Kärtchen (ui1.js:191). Kein Profilwechsel für Familie/WG am selben Gerät; Multiplayer-Gäste haben keine eigene Statistik (nur H2H-Zeile, ui4.js:113).
**Vorschlag:** Erster Start: 3 Screens – (1) „Wie spielst du?“ Einsteiger / Hobby (Ø 30–45) / Liga (Ø 45–65) / Stark (Ø 65+) → setzt Startlevel vorläufig + bietet Einstufung an; (2) Eingabe erklären (Summe vs. Dart, Halten = Triple) mit 1 Probe-Aufnahme; (3) Caller an/aus. Danach **lokale Profile** (Name, Farbe, eigene Daten): Profil-Wechsel oben auf Home; im Multiplayer Profile statt freier Namen wählbar → Gäste bekommen echte Statistik. Datenmodell: `S` pro Profil unter eigenem Key.

### F04 · P0 · Adaptive Level-Schwierigkeit aus echten Daten · Aufwand M (Stufe a+b), L (c)
**Problem:** Alle Schwellen beruhen auf Schätz-Konstanten (coach.md 3.3, „[≈, nicht simuliert]“: pD, pT, pB, Faktoren 0.95/0.92/0.85). Ziel „50–65 % Bestehenschance“ ist nie überprüft. Folge: Manche Typen (z. B. T19-hits, Bob's 27) können für viele Spieler Mauern sein, andere Durchwinker [E].
**Vorschlag (drei Stufen, alle lokal ohne Backend):**
- (a) **Build-Zeit-Kalibrierung:** Die vorhandene Bot-Simulation (bot.js, `botSimStats`, `calibrateBot(avg,dq)`) spielt jeden der 300 Level 2 000-mal mit einem Bot auf Ø A(n). Schwellen in levels.json so nachziehen, dass P(Stern 1) ∈ [50 %, 65 %], Boss ∈ [35 %, 50 %]. Ergebnis-Tabelle als QA-Report. Einmalig, macht die Kurve sofort glaubwürdig.
- (b) **Persönliches Kompetenzprofil:** Aus den letzten 30 Tagen schätzen: Scoring-Ø (Aufnahmen Rest >100), pD je Doppel (`doubleThrows`), pT (T20/T19-Level + Dart-Eingabe), pB, Checkout-Quote. Jede Kategorie → „effektives Level“ = größtes n mit A(n)-Anforderung ≤ gemessener Wert. Anzeige pro Kategorie im Pfad/Statistik („Scoring: Level 140 · Doppel: Level 85“) → zeigt dem Spieler seine Baustelle.
- (c) **Selbstjustierung im Pfad:** Pro Level-Typ gleitende Bestehensquote der letzten 10 Versuche. Wenn erster Versuch ≥ 3 Sterne bei 3 aufeinanderfolgenden Leveln desselben Blocks → „Block überspringen?“-Angebot (wie skipTo, ui1.js:498). Wenn ≥ 6 Fehlversuche → kein Schwellen-Senken (Pfad bleibt vergleichbar, „Level 120“ bedeutet für alle das Gleiche), sondern **Brücken-Übung** einschieben: passender freier Drill mit eigenem kleinen Ziel (z. B. Doppel-Drill auf genau das Level-Doppel, 30 Darts, Ziel = Level-Quote), danach Level erneut. Zusätzlich vor dem Start „Deine Chance ≈ 40 %“ (Simulation mit dem persönlichen Profil aus (b) – Bot-Modell ist schon da).

### F05 · P1 · Tagesplan („Heute trainieren“) aus Coach-Regeln · Aufwand M
**Problem:** Coach-Tipps sind gut gerechnet (ui2.js:846–921), aber nur Text-Karten ohne Aktion (ui2.js:802). Der Nutzer muss selbst übersetzen „Doppel bremsen dich“ → welchen Modus starten. 99darts/MyDartCoach verkaufen genau den Plan [Q7][Q2].
**Vorschlag:** Home-Karte „Dein Training heute (≈20 Min)“: 3 Blöcke, generiert aus Kompetenzprofil (F04b) + gefeuerten Coach-Regeln: z. B. 5 Min Aufwärmen → 10 Min Doppel-Drill D8 (schwächstes Doppel) → nächstes Level. Jeder Block = ein Tap startet den Modus mit vorbefüllten Parametern; Haken nach Abschluss. Jede Coach-Tipp-Karte bekommt einen Button „Jetzt üben“ mit passendem Setup (`openSetup` + Parameter). Länge wählbar 10/20/40 Min.

### F06 · P1 · Wochenreport + Fortschritt „vorher/nachher“ · Aufwand M
**Problem:** Statistik zeigt Karriere/Modi/Historie (ui5.js), aber keinen Rückblick „was hat das Training gebracht“. Verlauf Tag/Woche/Monat wird bei der Konkurrenz ausdrücklich gelobt [Q5]; unverständliche Kennzahlen werden bemängelt [Q5].
**Vorschlag:** Jeden Montag (bzw. beim ersten Öffnen der Woche) Sheet „Deine Woche“: Darts, Trainingstage, Ø-Scoring, Checkout-%, bestes/schwächstes Doppel, neue Rekorde, Level-Fortschritt – jeweils mit Delta zur Vorwoche (grün/rot, mit Zahl). Pro Kennzahl ein Satz Klartext („Checkout-% = Legs gecheckt ÷ Darts aufs Doppel“). Dazu Monatsvergleich: Ø der ersten 30 Tage vs. letzte 30 Tage als große Zahl in Statistik („+6,4 Ø seit du angefangen hast“) – stärkster Motivator ohne Kitsch [E].

### F07 · P1 · Ergebnis teilen als Bild · Aufwand M
**Problem:** Kein Teilen; Mundpropaganda in Vereinen/WhatsApp-Gruppen ist für eine App ohne Store der wichtigste Verbreitungsweg [E].
**Vorschlag:** Auf Ergebnis-Screens (Leg, Match, Level-Boss, Wochenreport) Button „Teilen“: Karte per Canvas rendern (Design „Chalker bei Nacht“, Ø, First 9, Checkout, Highscore, Oche-Schriftzug), `navigator.share({files:[png]})` (iOS Safari unterstützt Datei-Teilen [E]); Fallback: Text in Zwischenablage. Keine Download-Links (Plattformregel).

### F08 · P1 · Party-/Trainingsspiele: Shanghai, Halve-It, Killer, JDC-Challenge · Aufwand L (gesamt), je S–M
**Problem:** Diese Spiele führen My Dart Training und Dartsmind [Q2][Q6]; DartCounter hat Shanghai [Q1]. Ohne sie fehlt Oche der Abend-mit-Freunden-Use-Case.
**Vorschlag (Reihenfolge nach Nutzen):** 1) **Halve-It** (Ziele 15/16/D/17/18/T/19/20/Bull, Fehlrunde halbiert) – gleichzeitig hervorragendes Training (S). 2) **Shanghai** (Runde n: S/D/T der Zahl n, Shanghai = Sofortsieg) (S). 3) **JDC-Challenge** als Solo-Benchmark (Shanghai 10–15, Doppel-Runde, Shanghai 15–20; feste Wertung → ideal als Wochen-Test) [E – Regeldetails vor Umsetzung prüfen] (S). 4) **Killer** 3–8 Spieler (M). Eingabe: alle über vorhandenes `hit_sdt`/`dart`-Pad.

### F09 · P1 · Spracheingabe auch auf dem iPhone (PWA) · Aufwand S–M
**Problem:** Spracheingabe läuft nur über `claude.use('dictation')` (ui3.js:304–315). In der PWA – dem Hauptweg auf dem iPhone – ist das null → Feature faktisch weg für den Zielnutzer. Darts in der Hand → Sprache ist der Komfort-Killer-Feature [E].
**Vorschlag:** Fallback auf `window.SpeechRecognition || webkitSpeechRecognition` (Safari iOS hat das seit iOS 14.5, setzt Siri/Diktat voraus [E, testen]), `lang='de-DE'`, `continuous=false`, Mic-Taste groß. Vorhandenen Parser `onSpeech`/`parseDartsDE` weiterverwenden. Mit F01 kombiniert: App wiederholt erkannten Score per Caller → Bestätigung ohne Hinschauen.

### F10 · P1 · Backup, das Normalnutzer verstehen · Aufwand S
**Problem:** Datensicherung = JSON-Text in Textarea kopieren/einfügen (ui1.js:483–488). Für „jeden“ unverständlich; Datenverlust beim Handywechsel/Löschen der Homescreen-App = Hauptursache für 1-Stern-Frust [E].
**Vorschlag:** „Sicherung erstellen“ → `navigator.share` mit Datei `oche-backup-JJJJ-MM-TT.json` (in iCloud/Dateien/WhatsApp an sich selbst speicherbar); „Wiederherstellen“ → `<input type=file accept=.json>` (Datei *öffnen* ist erlaubt, keine Kamera/kein Download). `navigator.storage.persist()` beim Start anfragen. Erinnerung alle 30 Tage, wenn > 500 Darts seit letzter Sicherung. Textvariante als „Erweitert“ behalten. Eigene Caller-Aufnahmen (F01) separat sichern (Größe).

---

## 3. Weitere Punkte (P1/P2)

### F11 · P1 · Level-Pfad endet bei Ø 73 · M
**Problem:** A(n) = 26 … 73 (coach.md 3.3). Ab Ø ~75 (obere Liga, ambitionierte Spieler) gibt es nach Einstufung kaum Herausforderung; Level 300 ist das Ende.
**Vorschlag:** Nach Level 300 „Meister-Modus“: endlose Level mit A = 73 + 0,1·(n−300) bis Ø 95, gleiche Typ-Rotation (Generator gibt es als levels.py; in JS für n>300 portieren oder 100 weitere Level einbetten). Einstufung kappt nicht mehr bei 300.

### F12 · P1 · Einstufung zu dünn · S
**Problem:** 1 Leg 501 + 10 Darts D16 (engine.js:445–453). Ein Leg streut ±10 Ø [E] → Startlevel kann um 50+ Level danebenliegen.
**Vorschlag:** 2 Legs + 15 Darts auf ein frei wählbares Lieblingsdoppel; danach laufende Re-Einstufung über F04b („Dein Scoring liegt bei Level 160 – Level 101–150 überspringen?“).

### F13 · P1 · Coach-Tipps: Doppelte Arbeit, keine Wirkungskontrolle · S
**Problem:** Regeln feuern, aber niemand prüft, ob der Tipp half. `t_26` + `ctx26` + FACTS erzählen oft dasselbe (ui2.js:857, 910, core.js FACTS).
**Vorschlag:** Bei jedem Tipp die Bezugskennzahl speichern (z. B. 26-Quote 9 %); nach 14 Tagen Follow-up: „Vor 2 Wochen: 9 % 26er – jetzt 6 %. Weiter so.“ / „unverändert – probier die 19“. Dubletten zusammenlegen.

### F14 · P1 · Ziele selbst setzen · S
**Problem:** Einziges Ziel = Tagesdarts 100/150/250 (ui1.js:470). Darter denken in „bis Saisonstart Ø 50“ oder „Checkout 30 %“ [E].
**Vorschlag:** 1 aktives Ziel (Ø, Checkout-%, Doppel X %, Level n) mit Datum; Fortschrittsbalken auf Home, Prognose aus Trend der letzten 4 Wochen („bei aktuellem Tempo erreicht im März“).

### F15 · P1 · Matchplay-Details für Liga-Spieler · M
**Problem:** Legs/Sets, Double-In/Out vorhanden (context.md). Es fehlen [E]: Ausbullen um den Anwurf, Anwurf-Wechsel pro Leg/Set sichtbar, „Best of“ vs. „First to“, Master-Out, Match-Statistik pro Spieler mit 100+/140+/180/Highfinish/Darts-pro-Leg als Tabelle zum Teilen (F07).
**Vorschlag:** Diese Optionen im Match-Setup, Default „First to 3 Legs, Double-Out, Anwurf wechselt“.

### F16 · P1 · Doppel-Abfrage konfigurierbar · S
**Problem:** Abfrage „Darts aufs Doppel?“ nach jeder Aufnahme mit Doppelchance (context.md) – korrekt für die Checkout-%, aber im Kneipen-Match nervig [E]; DartCounter-Nutzer schalten so etwas typischerweise ab [E].
**Vorschlag:** Setting „Doppel-Abfrage: Immer / Nur beim Checkout / Aus“. Bei „Aus“ Checkout-% nur als Chancen-% (Legs ÷ Aufnahmen mit Finish-Rest) ausweisen und kennzeichnen.

### F17 · P2 · Statistik-Glossar · S
**Problem:** Kennzahlen wie First 9, Scoring-Ø, Checkout-% vs. Chancen-%, Ausrutscher-Quote – My-Dart-Training-Nutzer klagen über unverständliche Stats [Q5].
**Vorschlag:** (i)-Icon an jeder KPI (ui3.js `kpi()`) → Bottom-Sheet mit 1-Satz-Definition + „gut ist bei Ø 50 etwa …“-Richtwert [E-Richtwerte klar kennzeichnen].

### F18 · P2 · Trainings-Erinnerung · S
**Problem:** Kein Weg, an Training zu erinnern; Streak ohne Erinnerung bricht still [E].
**Vorschlag:** Web-Push ist für iOS-Homescreen-PWAs seit iOS 16.4 möglich, braucht aber einen Push-Server → außerhalb der Plattform. Stattdessen: beim Öffnen „Streak in Gefahr“ ab 18 Uhr + „In Kalender eintragen“ als `.ics`-Share (navigator.share mit Datei) für einen festen Trainingstermin.

### F19 · P2 · Bot-Persönlichkeiten mit Namen statt nur Ø · S
**Problem:** Bots = „Ø 20–110“ (ui4.js:13) – funktional, aber trocken.
**Vorschlag:** 6 feste Gegner mit fiktivem Namen, Ø, Doppelquote und Stil (z. B. „sicherer Scorer, schwache Doppel“) → Rangliste „Bot-Leiter“: besiege Gegner 1–6 nacheinander (Best of 5). Liefert Langzeitziel für Match-Spieler. Keine Namen echter Profis.

### F20 · P2 · Training-Volumen-Heatmap (Kalender) · S
**Problem:** Streak ist eine Zahl; Regelmäßigkeit wird nicht gezeigt.
**Vorschlag:** GitHub-artiger Kalender (12 Wochen) in Statistik, Farbe = Darts/Tag; Tap → Tageszusammenfassung. Daten liegen schon vor (`dayMap()`, core.js:419).

---

## 4. Trainingskonzept wirksamer machen (Zusammenfassung)

1. **Fortschritt sichtbar:** Wochenreport (F06), Start-vs-jetzt-Vergleich, Kompetenzprofil pro Kategorie (F04b), Volumen-Kalender (F20). Immer Zahl + Delta, nie leeres Lob (passt zu coach.md §7).
2. **Motivation ohne Kitsch:** Eigene Ziele mit Prognose (F14), Tipp-Follow-ups mit messbarer Wirkung (F13), Bot-Leiter (F19), Teilen (F07). Konfetti/Badges bleiben draußen.
3. **Personalisierung:** Tagesplan aus Schwächen (F05), Brücken-Übungen statt Hängenbleiben (F04c), Ausweichziel 19 bei Links-/Rechts-Streuung (Regel existiert bereits, braucht nur Aktion-Button).
4. **Schwierigkeit selbstjustierend:** F04 in drei Stufen – zuerst (a) Simulation der 300 Level mit dem bestehenden Bot-Modell (billig, größter Qualitätsgewinn), dann (b) persönliches Profil, dann (c) Brücken/Skip-Angebote. Feste Schwellen bleiben (Vergleichbarkeit), angepasst wird der *Weg* dorthin.

## 5. Was macht Oche einzigartig – und wie schärfen

**Heute einzigartig [E, nach Marktvergleich Q1–Q7]:** (1) 300-Level-Lernpfad mit klaren Bestehens-Kriterien und Bossen – kein Konkurrent im Vergleich hat einen festen Pfad dieser Art; (2) Coach, der aus *deinen* Würfen konkrete Regeln ableitet (1/5-Streuung, ungerade Reste, Bogeys); (3) Bot, der Dart für Dart simuliert und „auf deinem Level“ spielt; (4) keine Werbung, kein Konto, offline – genau die Top-Beschwerden der Konkurrenz [Q4][Q5].

**Schärfen:**
- Positionierung in einem Satz auf Startscreen/Onboarding: **„Dein Dart-Trainer: vom ersten 26er bis Ø 70 – Level für Level, ohne Werbung, ohne Konto.“**
- Den Pfad als roten Faden überall zeigen: jede freie Übung sagt, welcher Level-Kategorie sie hilft („+ Doppel-Kompetenz“), Tagesplan führt immer zum nächsten Level.
- Pflicht-Features (Cricket, Caller, Profile) nachziehen, damit niemand wegen Fehlendem abspringt – aber nicht in die Breite gehen (keine 20 Cricket-Varianten, kein Online-Spiel: ohne Backend nicht machbar und nicht Kern).

---

## 6. Bewusst NICHT vorgeschlagen
- Online-Multiplayer, Ranglisten, Cloud-Konten: brauchen Backend (Plattform-Grenze).
- Kamera-Auto-Scoring wie Dartsmind [Q6]: Plattformregel „keine Kamera“, Aufwand XL.
- Stimmen bekannter Caller: Rechte.

## Quellen
- [Q1] DartCounter, App Store (US/DE): https://apps.apple.com/us/app/dartcounter/id999533915 · https://apps.apple.com/DE/app/id999533915
- [Q2] My Dart Training, App Store: https://apps.apple.com/us/app/my-dart-training/id1529123323 · MyDartCoach: https://apps.apple.com/us/app/mydartcoach/id1525120073
- [Q3] Darts Scorer 180, App Store: https://apps.apple.com/app/id1438279364
- [Q4] DartCounter Reviews (Aggregatoren): https://justuseapp.com/en/app/999533915/dartcounter/reviews · https://appgoblin.info/apps/999533915
- [Q5] My Dart Training Reviews: https://justuseapp.com/en/app/1529123323/my-dart-training/reviews · https://gamebrain.co/game/my-dart-training
- [Q6] Dartsmind, App Store: https://apps.apple.com/us/app/dartsmind/id1018594473
- [Q7] 99darts Training Coach, App Store: https://apps.apple.com/app/id6809687143
Hinweis: Store-Texte sind Herstellerangaben und können je Region/Version abweichen; Review-Aggregatoren sind Näherungen.
