# Coach-Konzept: Dart-Trainings-App (Input für Programmierer)

Begleitdateien (alle in diesem Ordner, maschinell erzeugt + geprüft):
- `checkouts.json` – Checkout-Wege 2–170 (Generator/Prüfer: `checkouts.py`)
- `levels.json` – alle 300 Level fertig generiert (seit Phase E kalibriert: `dev/src/levelgen.js` + `dev/tools/calib_levels.js`, Ergebnis in `level-kalibrierung.md`; die Formeln unten sind der ursprüngliche Entwurf). **Empfehlung: `levels.json` direkt einbetten (~90 KB) statt Generator nach JS zu portieren.**
- `levels_first30.json` – Level 1–30 (auch unten in Abschnitt 3.6)

Markierung **[≈]** = Schätzwert aus Trainererfahrung, nicht empirisch belegt → im Code als Konstante zentral halten, damit man nachjustieren kann.

---

## 1. Was macht einen besseren Darter → welche Features

| Fähigkeit | Warum | Trainiert durch |
|---|---|---|
| Scoring / Gruppierung | Punkte pro Aufnahme = Basis von allem. Fehlwürfe auf 1/5 statt 20 kosten am meisten. | Level-Typen `score_total`, `target_hits`(20/19/18), Drill „100 Darts auf 20“ |
| Präzision (Triple/Bull) | Ab Schnitt ~50 kommt der Fortschritt über Triple-Quote. | `target_hits` T20/T19/BULL |
| Doppel | Legs werden auf dem Doppel gewonnen; Doppel-Quote ist meist der größte Hebel für Amateure. | `doubles_atc`, `double_hits`, `bobs27` |
| Checkout-Wissen + Ausführung | Richtigen Weg kennen (z. B. 2 Darts übrig lassen, Bogeys vermeiden) und unter Zeitdruck spielen. | `checkout`-Level, Checkout-Trainer, Checkout-Quiz |
| Konstanz | Wenige Ausreißer nach unten (Aufnahmen < 26) zählen mehr als seltene 100er. | `score_streak`, `konstanz_count` |
| Druck | Bestehen „jetzt oder Versuch weg“: Boss-Level am Stück, Leg in max. X Darts. | `leg`, `boss` |
| Routine | Gleiches Aufwärmen → gleicher Wurf. | Aufwärm-Routine, Tagesziel/Streak |

**Lehrinhalt (in App als Info-Karten, Typ-Tipps):** Die 20 ist schmal (Triple-Feld nur wenige cm breit **[≈ Video: ~3 cm]**), daneben liegen 1 und 5 → typischer Fehlwurf „26“ (20+5+1). Bei Schnitt ~40 kommt 26 etwa doppelt so oft wie 60; erst ab Schnitt ~50 kommt 60 öfter als 26 (Aussage aus dem Video, nicht selbst verifiziert **[≈]**). Daraus: Gruppierung > einzelne Treffer; wer viel nach links streut → 19er (Nachbarn 7/3) testen.

### Die 8 Kernfeatures
1. **Level-Pfad** (Kern): 300 Level, feste Reihenfolge, Level n+1 erst nach Bestehen von n. Sterne 1–3. Boss alle 10.
2. **501/301-Training (frei)** mit voller Statistik (Average, First-9, Checkout-%, 100+/140+/180).
3. **Doppel-Training**: Around the Clock auf Doppel, Bob’s 27 (voll D1–D20+Bull), Einzel-Doppel-Drill.
4. **Checkout-Trainer**: „121-Leiter“ und Zufalls-Checkouts in Bereich.
5. **Scoring-Drill**: „100 Darts auf 20“ (bzw. 19), Ergebnis = Punkte/Darts.
6. **Checkout-Quiz**: Zahl wird gezeigt, Weg eintippen/auswählen, gegen `checkouts.json` prüfen (alternative gültige Wege akzeptieren, s. 5.2).
7. **Statistik & Coach-Tipps**: Kennzahlen, Verlauf, Doppel-Heatmap, regelbasierte Hinweise.
8. **Tagesziel, Streak, Aufwärm-Routine** (XP, Rekorde, ohne Kitsch).

---

## 2. Eingabearten (global)

| `input` | UI | Gespeichert als |
|---|---|---|
| `visit` | Ziffernblock 0–180 + Schnelltasten (26, 41, 45, 60, 81, 85, 100, 140, 180) + „Bust“ | `{t, sum}` pro Aufnahme |
| `dart` | Segmentauswahl pro Dart: Multiplier-Toggle S/D/T + 1–20 + `25` + `BULL` + `MISS` | `"T20"`,`"D16"`,`"S5"`,`"25"`,`"BULL"`,`"MISS"` |
| `hit_sdt` | 4 Riesen-Buttons: MISS / S / D / T (für festes Zielsegment) | `"MISS"`,`"S20"`,`"D20"`,`"T20"` |
| `hit_bull` | 3 Buttons: MISS / 25 / BULL | `"MISS"`,`"25"`,`"BULL"` |
| `hit_miss` | 2 Buttons: TREFFER / DANEBEN | `"D16"` bzw. `"MISS"` |
| `hits_per_round` | 4 Buttons: 0 / 1 / 2 / 3 Treffer | Zahl 0–3 |

Segment-Wert: `S x = x`, `D x = 2x`, `T x = 3x`, `25 = 25`, `BULL = 50` (zählt als Doppel), `MISS = 0`.
Spracheingabe (optional): Wörter „zwanzig“, „triple zwanzig“, „doppel sechzehn“, „bull“, „daneben“ → Segment-Token; Zahl allein bei `visit` = Summe.
Rückgängig-Button (letzte Eingabe) in jeder Eingabeart Pflicht.

---

## 3. Level-Pfad

### 3.1 Level-Objekt
```json
{"n":1,"type":"score_total","title":"…","desc":"…","params":{…},"pass":{"metric":"sum","op":">=","stars":[s1,s2,s3]}}
```
- Bestanden ⇔ `metric op stars[0]`. Sterne = Anzahl erfüllter Schwellen (`op` `>=` bzw. `<=`).
- Level n+1 freigeschaltet, sobald n bestanden (≥1 Stern). Bestwert (max. Sterne, bester Metrikwert) wird gespeichert, Wiederholen jederzeit.
- Versuche unbegrenzt. Abbruch = Fehlversuch (zählt in Statistik `attempts`).
- Nach 5 Fehlversuchen am selben Level: Coach-Tipp zum Level-Typ anzeigen (Texte Abschnitt 4.4).

### 3.2 Level-Typen (exakt)

| type | params | input | Ablauf | metric (Berechnung) |
|---|---|---|---|---|
| `score_total` | `visits` k | visit | k Aufnahmen | `sum` = Σ Aufnahmen |
| `target_hits` | `target` ("20","19","18","T20","T19","BULL"), `darts`, `scoring` ("marks"/"hits") | hit_sdt / hit_miss / hit_bull | `darts` Darts | `marks`: S=1,D=2,T=3 (BULL-Ziel: 25=1, BULL=2); `hits`: Anzahl Treffer des exakten Ziels |
| `doubles_atc` | `darts` (30), `sequence` [D1..D20,BULL] | hit_miss | aktuelles Ziel = sequence[progress]; Treffer → progress++ ; Ende nach `darts` Darts oder Sequenz fertig | `progress` = Anzahl getroffener Doppel |
| `double_hits` | `target` (z. B. "D16"), `darts` (15) | hit_miss | `darts` Darts | `hits` |
| `score_streak` | `min`, `run`, `maxVisits` | visit | bis `maxVisits` Aufnahmen; **vorzeitig fertig**, wenn `longestRun ≥ run+2` oder Bestehen rechnerisch unmöglich (verbleibende Aufnahmen < run − aktuellerRun und longestRun < run) | `longestRun` = längste Folge Aufnahmen mit sum ≥ min |
| `konstanz_count` | `visits` (8), `min` | visit | 8 Aufnahmen | `countAtLeast` = Anzahl Aufnahmen ≥ min |
| `checkout` | `starts` [..], `dartsEach` (9 oder 6) | dart | Für jede Startzahl: bis `dartsEach` Darts; Double-Out; Bust (Rest <0, =1, oder 0 ohne Doppel/BULL) → Rest auf Stand vor der Aufnahme, restliche Darts der Aufnahme verfallen | `checkouts` = Anzahl gecheckter Startzahlen. Vorschlag-Weg aus `checkouts.json` live anzeigen. |
| `leg` | `start` (170/301/501), `maxDarts`, `doubleOut` | visit | 501-Logik mit Summen; Bust-Taste; bei Rest 0 fragt App „Mit Dart 1/2/3 gecheckt?“ und „Darts aufs Doppel in dieser Aufnahme?“ (0–3, für Statistik). Abbruch wenn Darts > maxDarts | `darts` = benötigte Darts (op `<=`); nicht gecheckt → durchgefallen |
| `bobs27` | `doubles` (z. B. D1..D10), `start` 27 | hits_per_round | Score=27; pro Doppel d (Wert w=2·Zahl, BULL w=50): h Treffer → Score += h·w; h=0 → Score −= w. Score ≤ 0 → sofort Ende | `roundsSurvived` = Anzahl abgeschlossener Runden mit Score>0; `endScore` = Endscore, 0 wenn ausgeschieden |
| `boss` | `stages` [Teil-Level ohne n/desc] | je Stage | Stages nacheinander am Stück; scheitert eine (stars[0] nicht erreicht) → Boss gescheitert | Sterne = min(Sterne aller Stages) |

Dauer: alle Typen ≤ ~3 Min bei normalem Tempo; Boss ~4 Min (bewusst länger, Drucksituation).

### 3.3 Generator (ursprünglicher Entwurf, abgelöst durch die Kalibrierung aus Phase E)
Hilfsgrößen (alle **[≈]**, zentral als Konstanten):
```
A(n)  = 26 + 47·(n−1)/299          // Ziel-3-Dart-Schnitt bei Level n: 26 … 73
pD(a) = 0.06  + 0.0038·(a−26)      // Trefferquote pro Dart aufs anvisierte Doppel: 6 % … 24 %
pT(a) = 0.03  + 0.0035·(a−26)      // Triple-Quote: 3 % … 19,5 %
pB(a) = 0.08  + 0.005·(a−26)       // 25/Bull-Quote beim Zielen aufs Bull: 8 % … 31,5 %
r(x)  = floor(x+0.5);  r5(x) = 5·r(x/5)
blk = floor((n−1)/10);  pos = (n−1) mod 10;  a = A(n)
```
Kategorie-Rotation nach `pos` (Abwechslung Scoring → Präzision → Doppel → Konstanz → Checkout):

| pos | type | Formel |
|---|---|---|
| 0 | score_total | k = [1,3,5][blk mod 3]; f = {1:1.0, 3:0.95, 5:0.92}; s1 = r(k·a·f); k=1: s2=r(1.2·s1), s3=r(1.4·s1); sonst s2=r(1.12·s1), s3=r(1.25·s1) |
| 1 | target_hits marks | target = ["20","19","20","18"][blk mod 4]; darts 9; s1 = max(1, r(9·a·0.0142·0.9)); stars [s1, s1+2, s1+4] |
| 2 | Doppel | blk gerade: doubles_atc, 30 Darts, s1 = max(1, r(30·pD·0.85)), [s1,s1+2,s1+4]. blk ungerade: double_hits, target = DBL_CYCLE[floor(blk/2) mod 10] mit DBL_CYCLE = [D20,D16,D8,D18,D10,D12,D4,D14,D6,D2], 15 Darts, s1 = max(1, r(15·pD·0.9)), [s1,s1+1,s1+3] |
| 3 | score_streak | min = r(0.9·a); run = min(5, 3 + floor(blk/8)); maxVisits = 10 (im Boss 8); stars [run, run+1, run+2] |
| 4 | checkout | R = clamp(r(40 + (a−26)·2.4), 40, 150); lo = max(2, r(0.6·R)); 3 Startzahlen aus [lo, R] per PRNG mulberry32(seed = n·7919), ohne Bogeys/Duplikate; dartsEach = n>150 ? 6 : 9; stars [1,2,3] |
| 5 | konstanz_count | visits 8; min = r(0.8·a); stars [5,6,7] |
| 6 | Präzision | blk mod 3 = 0: target_hits BULL marks, 12 Darts, s1 = max(1, r(12·pB·1.25·0.85)), [s1,s1+2,s1+4]; =1: T20 hits; =2: T19 hits; 12 Darts, s1 = max(1, r(12·pT·0.85)), [s1,s1+1,s1+2] |
| 7 | leg | start = a<35 ? 170 : a<50 ? 301 : 501; maxDarts = 3·ceil(((start−40)/(a/3) + 1/pD + 3)/3); stars (op `<=`) [md, md−3, md−6] |
| 8 | bobs27 | doubles = (a≥45 und blk ungerade) ? D11–D20 : D1–D10. Erwartungsrechnung: s=27; für jedes Doppel w: s += w·3·pD − w·(1−pD)³; bei s≤0 Abbruch; rounds = überlebte Runden. Wenn rounds < Anzahl Doppel (L): metric `roundsSurvived`, s1 = min(max(2,rounds), L−2), stars [s1, min(L−1,s1+2), L]. Sonst metric `endScore`, s1 = max(1, r5(0.8·s)), stars [s1, max(s1+5, r5(1.3·s1)), max(s1+10, r5(1.6·s1))] |
| 9 | boss | n mod 50 = 0 („Meilenstein-Boss“): Stages [leg, checkout, score_streak]; sonst [score_total(k=3, s1=r(3·a), f=1.0), checkout, score_streak]. Checkout-Stage nur 1 Startzahl (erste aus PRNG), stars [1,1,1]; Streak-Stage maxVisits 8 |

Sterne-Regel generisch: bei `>=` wird erzwungen s2 ≥ s1+1, s3 ≥ s2+1; bei `<=` analog fallend.
Gewollte Bestehenswahrscheinlichkeit bei passendem Spielniveau: ~50–65 % pro Versuch, Boss ~35–50 % **[≈, nicht simuliert]**. Nach Nutzung nachjustieren: Faktoren (0.95/0.92/0.9/0.85/0.8) sind die Stellschrauben.

Mulberry32 (identisch in JS):
```js
function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;}}
```

### 3.4 Einstufung (optional, empfohlen)
Damit ein Spieler mit Schnitt 45 nicht 100 Level „Pflicht“ spielt: „Einstufungstest“ = 2 Legs 501 + 15 Darts aufs Lieblingsdoppel (seit Phase E; ursprünglich 1 Leg + 10 Darts auf D16). Startlevel = größtes n mit A(n) ≤ gemessener Average·0.95, abgerundet auf Zehnerblock+1 (z. B. Average 45 → A(n)≤42,75 → n=107 → Start bei Level 101). Level davor gelten als bestanden mit 0 Sternen (später 1–3 Sterne nachholbar).

### 3.5 Sterne & Freischaltungen
- Sterne gesamt (max 900) als Fortschrittsanzeige.
- Je 10 Level ein „Abschnitt“ mit Name nach Ø-Ziel, z. B. „Ø 26–28“ … sachlich, kein Fantasy-Kitsch.

### 3.6 Level 1–30 (ursprünglicher Entwurf vor der Kalibrierung)
```json
[
{"n":1,"type":"score_total","title":"26 Punkte mit 3 Darts","desc":"Eine Aufnahme (3 Darts) auf die 20: mind. 26 Punkte.","params":{"visits":1,"input":"visit"},"pass":{"metric":"sum","op":">=","stars":[26,31,36]}},
{"n":2,"type":"target_hits","title":"3 Marks auf die 20","desc":"9 Darts auf die 20. Single=1, Double=2, Triple=3 Marks. Nebensegmente zählen nicht.","params":{"target":"20","darts":9,"scoring":"marks","input":"hit_sdt"},"pass":{"metric":"marks","op":">=","stars":[3,5,7]}},
{"n":3,"type":"doubles_atc","title":"Doppel-Runde: 2 Doppel","desc":"Doppel der Reihe nach ab D1. Pro Treffer zum nächsten. 30 Darts, schaffe mind. D2.","params":{"darts":30,"sequence":["D1","D2","D3","D4","D5","D6","D7","D8","D9","D10","D11","D12","D13","D14","D15","D16","D17","D18","D19","D20","BULL"],"input":"hit_miss"},"pass":{"metric":"progress","op":">=","stars":[2,4,6]}},
{"n":4,"type":"score_streak","title":"3x in Folge mind. 24","desc":"Bis zu 10 Aufnahmen. Schaffe 3 Aufnahmen hintereinander mit mind. 24 Punkten.","params":{"min":24,"run":3,"maxVisits":10,"input":"visit"},"pass":{"metric":"longestRun","op":">=","stars":[3,4,5]}},
{"n":5,"type":"checkout","title":"Checkout bis 42","desc":"Checke 30, 41, 29 (Double-Out). Je 9 Darts pro Zahl.","params":{"starts":[30,41,29],"dartsEach":9,"input":"dart"},"pass":{"metric":"checkouts","op":">=","stars":[1,2,3]}},
{"n":6,"type":"konstanz_count","title":"Konstanz: 8 Aufnahmen ≥ 21","desc":"8 Aufnahmen. Mind. 5 davon mit 21+ Punkten.","params":{"visits":8,"min":21,"input":"visit"},"pass":{"metric":"countAtLeast","op":">=","stars":[5,6,7]}},
{"n":7,"type":"target_hits","title":"Bull: 1 Mark","desc":"12 Darts aufs Bull. 25=1 Mark, Bull=2 Marks.","params":{"target":"BULL","darts":12,"scoring":"marks","input":"hit_bull"},"pass":{"metric":"marks","op":">=","stars":[1,3,5]}},
{"n":8,"type":"leg","title":"170 in 33 Darts","desc":"Spiel 170 Double-Out. Fertig in max. 33 Darts.","params":{"start":170,"maxDarts":33,"doubleOut":true,"input":"visit"},"pass":{"metric":"darts","op":"<=","stars":[33,30,27]}},
{"n":9,"type":"bobs27","title":"Bob's 27 (D1–D10): 6 Runden","desc":"Start 27. Je 3 Darts pro Doppel: Treffer +Doppelwert, kein Treffer −Doppelwert. Überlebe 6 Runden.","params":{"doubles":["D1","D2","D3","D4","D5","D6","D7","D8","D9","D10"],"start":27,"input":"hits_per_round"},"pass":{"metric":"roundsSurvived","op":">=","stars":[6,8,10]}},
{"n":10,"type":"boss","title":"Boss 1","desc":"Alle Stufen am Stück bestehen. Sterne = schwächste Stufe.","params":{"stages":[{"type":"score_total","title":"82 Punkte mit 9 Darts","params":{"visits":3,"input":"visit"},"pass":{"metric":"sum","op":">=","stars":[82,92,103]}},{"type":"checkout","title":"Checkout bis 43","params":{"starts":[34],"dartsEach":9,"input":"dart"},"pass":{"metric":"checkouts","op":">=","stars":[1,1,1]}},{"type":"score_streak","title":"3x in Folge mind. 25","params":{"min":25,"run":3,"maxVisits":8,"input":"visit"},"pass":{"metric":"longestRun","op":">=","stars":[3,4,5]}}]},"pass":{"metric":"allStages","op":"min_stars","stars":[1,2,3]}},
{"n":11,"type":"score_total","title":"79 Punkte mit 9 Darts","desc":"Wirf 3 Aufnahmen auf die 20. Zusammen mind. 79 Punkte.","params":{"visits":3,"input":"visit"},"pass":{"metric":"sum","op":">=","stars":[79,88,99]}},
{"n":12,"type":"target_hits","title":"3 Marks auf die 19","desc":"9 Darts auf die 19. Single=1, Double=2, Triple=3 Marks. Nebensegmente zählen nicht.","params":{"target":"19","darts":9,"scoring":"marks","input":"hit_sdt"},"pass":{"metric":"marks","op":">=","stars":[3,5,7]}},
{"n":13,"type":"double_hits","title":"1x D20 in 15 Darts","desc":"15 Darts auf D20. Triff mind. 1-mal.","params":{"target":"D20","darts":15,"input":"hit_miss"},"pass":{"metric":"hits","op":">=","stars":[1,2,4]}},
{"n":14,"type":"score_streak","title":"3x in Folge mind. 25","desc":"Bis zu 10 Aufnahmen. Schaffe 3 Aufnahmen hintereinander mit mind. 25 Punkten.","params":{"min":25,"run":3,"maxVisits":10,"input":"visit"},"pass":{"metric":"longestRun","op":">=","stars":[3,4,5]}},
{"n":15,"type":"checkout","title":"Checkout bis 45","desc":"Checke 45, 37, 32 (Double-Out). Je 9 Darts pro Zahl.","params":{"starts":[45,37,32],"dartsEach":9,"input":"dart"},"pass":{"metric":"checkouts","op":">=","stars":[1,2,3]}},
{"n":16,"type":"konstanz_count","title":"Konstanz: 8 Aufnahmen ≥ 23","desc":"8 Aufnahmen. Mind. 5 davon mit 23+ Punkten.","params":{"visits":8,"min":23,"input":"visit"},"pass":{"metric":"countAtLeast","op":">=","stars":[5,6,7]}},
{"n":17,"type":"target_hits","title":"1x T20 in 12 Darts","desc":"12 Darts auf T20. Nur Triple zählt.","params":{"target":"T20","darts":12,"scoring":"hits","input":"hit_miss"},"pass":{"metric":"hits","op":">=","stars":[1,2,3]}},
{"n":18,"type":"leg","title":"170 in 33 Darts","desc":"Spiel 170 Double-Out. Fertig in max. 33 Darts.","params":{"start":170,"maxDarts":33,"doubleOut":true,"input":"visit"},"pass":{"metric":"darts","op":"<=","stars":[33,30,27]}},
{"n":19,"type":"bobs27","title":"Bob's 27 (D1–D10): 6 Runden","desc":"Start 27. Je 3 Darts pro Doppel: Treffer +Doppelwert, kein Treffer −Doppelwert. Überlebe 6 Runden.","params":{"doubles":["D1","D2","D3","D4","D5","D6","D7","D8","D9","D10"],"start":27,"input":"hits_per_round"},"pass":{"metric":"roundsSurvived","op":">=","stars":[6,8,10]}},
{"n":20,"type":"boss","title":"Boss 2","desc":"Alle Stufen am Stück bestehen. Sterne = schwächste Stufe.","params":{"stages":[{"type":"score_total","title":"87 Punkte mit 9 Darts","params":{"visits":3,"input":"visit"},"pass":{"metric":"sum","op":">=","stars":[87,97,109]}},{"type":"checkout","title":"Checkout bis 47","params":{"starts":[47],"dartsEach":9,"input":"dart"},"pass":{"metric":"checkouts","op":">=","stars":[1,1,1]}},{"type":"score_streak","title":"3x in Folge mind. 26","params":{"min":26,"run":3,"maxVisits":8,"input":"visit"},"pass":{"metric":"longestRun","op":">=","stars":[3,4,5]}}]},"pass":{"metric":"allStages","op":"min_stars","stars":[1,2,3]}},
{"n":21,"type":"score_total","title":"134 Punkte mit 15 Darts","desc":"Wirf 5 Aufnahmen auf die 20. Zusammen mind. 134 Punkte.","params":{"visits":5,"input":"visit"},"pass":{"metric":"sum","op":">=","stars":[134,150,168]}},
{"n":22,"type":"target_hits","title":"3 Marks auf die 20","desc":"9 Darts auf die 20. Single=1, Double=2, Triple=3 Marks. Nebensegmente zählen nicht.","params":{"target":"20","darts":9,"scoring":"marks","input":"hit_sdt"},"pass":{"metric":"marks","op":">=","stars":[3,5,7]}},
{"n":23,"type":"doubles_atc","title":"Doppel-Runde: 2 Doppel","desc":"Doppel der Reihe nach ab D1. Pro Treffer zum nächsten. 30 Darts, schaffe mind. D2.","params":{"darts":30,"sequence":["D1","D2","D3","D4","D5","D6","D7","D8","D9","D10","D11","D12","D13","D14","D15","D16","D17","D18","D19","D20","BULL"],"input":"hit_miss"},"pass":{"metric":"progress","op":">=","stars":[2,4,6]}},
{"n":24,"type":"score_streak","title":"3x in Folge mind. 27","desc":"Bis zu 10 Aufnahmen. Schaffe 3 Aufnahmen hintereinander mit mind. 27 Punkten.","params":{"min":27,"run":3,"maxVisits":10,"input":"visit"},"pass":{"metric":"longestRun","op":">=","stars":[3,4,5]}},
{"n":25,"type":"checkout","title":"Checkout bis 49","desc":"Checke 40, 43, 41 (Double-Out). Je 9 Darts pro Zahl.","params":{"starts":[40,43,41],"dartsEach":9,"input":"dart"},"pass":{"metric":"checkouts","op":">=","stars":[1,2,3]}},
{"n":26,"type":"konstanz_count","title":"Konstanz: 8 Aufnahmen ≥ 24","desc":"8 Aufnahmen. Mind. 5 davon mit 24+ Punkten.","params":{"visits":8,"min":24,"input":"visit"},"pass":{"metric":"countAtLeast","op":">=","stars":[5,6,7]}},
{"n":27,"type":"target_hits","title":"1x T19 in 12 Darts","desc":"12 Darts auf T19. Nur Triple zählt.","params":{"target":"T19","darts":12,"scoring":"hits","input":"hit_miss"},"pass":{"metric":"hits","op":">=","stars":[1,2,3]}},
{"n":28,"type":"leg","title":"170 in 30 Darts","desc":"Spiel 170 Double-Out. Fertig in max. 30 Darts.","params":{"start":170,"maxDarts":30,"doubleOut":true,"input":"visit"},"pass":{"metric":"darts","op":"<=","stars":[30,27,24]}},
{"n":29,"type":"bobs27","title":"Bob's 27 (D1–D10): 6 Runden","desc":"Start 27. Je 3 Darts pro Doppel: Treffer +Doppelwert, kein Treffer −Doppelwert. Überlebe 6 Runden.","params":{"doubles":["D1","D2","D3","D4","D5","D6","D7","D8","D9","D10"],"start":27,"input":"hits_per_round"},"pass":{"metric":"roundsSurvived","op":">=","stars":[6,8,10]}},
{"n":30,"type":"boss","title":"Boss 3","desc":"Alle Stufen am Stück bestehen. Sterne = schwächste Stufe.","params":{"stages":[{"type":"score_total","title":"92 Punkte mit 9 Darts","params":{"visits":3,"input":"visit"},"pass":{"metric":"sum","op":">=","stars":[92,103,115]}},{"type":"checkout","title":"Checkout bis 51","params":{"starts":[42],"dartsEach":9,"input":"dart"},"pass":{"metric":"checkouts","op":">=","stars":[1,1,1]}},{"type":"score_streak","title":"3x in Folge mind. 28","params":{"min":28,"run":3,"maxVisits":8,"input":"visit"},"pass":{"metric":"longestRun","op":">=","stars":[3,4,5]}}]},"pass":{"metric":"allStages","op":"min_stars","stars":[1,2,3]}}
]
```

---

## 4. Freie Trainingsmodi (außerhalb Level-Pfad)

| ID | Name | params | input | Ablauf / Wertung |
|---|---|---|---|---|
| `x01` | 501/301 Training | `start` 501/301, `doubleOut` true, `checkoutHint` true | visit (Standard) oder dart (umschaltbar) | Wie `leg`, ohne Limit. Bei Rest ≤170 und nicht Bogey: Weg aus `checkouts.json` anzeigen. Bei Checkout-Aufnahme Abfrage „Darts aufs Doppel?“ (0–3) — bei `visit`-Input auch bei Aufnahmen mit Rest ≤ 50 nach Bust/Fehlwurf fragen („Darts aufs Doppel geworfen?“ 0–3), sonst ist Checkout-% nicht messbar. |
| `atc_doubles` | Around the Clock Doppel | `sequence` D1–D20, BULL | hit_miss | Bis fertig. Wertung: Darts gesamt (weniger = besser). |
| `bobs27_full` | Bob’s 27 | D1–D20, BULL | hits_per_round | Regeln wie Level-Typ. Wertung: Endscore (Max 1437). |
| `double_drill` | Lieblings-/Schwachdoppel | `target`, `darts` 30 | hit_miss | Wertung: Treffer-%. |
| `ladder121` | 121-Leiter | `start` 121, `dartsEach` 9, `rounds` 10 | dart | Gecheckt → Ziel +1; nicht gecheckt → Ziel −1 (min 121). Wertung: höchstes erreichtes Ziel. |
| `random_co` | Zufalls-Checkouts | `min`,`max` (z. B. 61–100), `count` 10, `dartsEach` 6 | dart | Wertung: x/10 gecheckt. |
| `score100` | 100 Darts auf 20 | `target` "20"/"19", `darts` 99 (33 Aufnahmen) | visit | Wertung: Ø pro Aufnahme (=3-Dart-Avg), Anzahl Aufnahmen <26 („Ausrutscher“), Anzahl 60+, 100+. |
| `quiz` | Checkout-Quiz | `min`,`max`, `count` 10 | Weg-Eingabe über `dart`-Tastatur (bis 3 Tokens) | Richtig, wenn Summe = Zahl, letzter Dart D/BULL, ≤3 Darts. „Profi-Weg“ = exakt Tabelle → Bonus. Hinweis zeigen, falls Weg gültig aber unüblich (z. B. Bogey als Rest nach 1. Dart). |
| `warmup` | Aufwärmen (~5 Min) | fest | gemischt | 1) 9 Darts auf 20 (hit_sdt) → 2) 9 Darts auf 19 → 3) 6 Darts D16, 6 Darts D20 (hit_miss) → 4) 3 Darts Bull. Kein Bestehen; zählt fürs Tagesziel. |

---

## 5. Statistik

### 5.1 Datenmodell (pro Wurf-Session)
```json
{"id":"uuid","ts":1734500000000,"mode":"x01|level|…","levelN":12,"visits":[{"sum":45,"darts":3,"segs":["S20","S5","T20"],"rem":456,"bust":false,"dblDarts":0,"dblTarget":null,"checkout":false}],"doubleThrows":[{"target":"D16","hit":true}],"result":{"metric":"sum","value":82,"stars":2,"passed":true}}
```
`segs` nur bei dart-Input. `doubleThrows` sammelt **jede** Doppel-Zielwurf-Info aus allen Modi (hit_miss, dart-Input mit Doppel-Ziel = aktueller Rest ≤40 gerade bzw. 50).

### 5.2 Kennzahlen (exakte Definitionen)
- **3-Dart-Average** = Σ gewertete Punkte / Σ geworfene Darts · 3. Bust-Aufnahme: 0 Punkte, 3 Darts (bzw. tatsächlich geworfene Darts bei dart-Input). Checkout-Aufnahme: nur geworfene Darts (1–3).
- **First-9-Average** = Punkte der ersten 3 Aufnahmen eines 501-Legs / 9 · 3.
- **Scoring-Average** = Average nur über Aufnahmen mit Rest vor Aufnahme > 100 (reines Scoring ohne Checkout-Phase).
- **Checkout-%** = gecheckte Legs / Darts aufs Doppel · 100 (Profi-Definition). Zusätzlich **Checkout-Chancen-%** = gecheckte Legs / Aufnahmen mit Rest ≤ 170 (ohne Bogey).
- **Doppel-Treffer-% pro Doppel** = Treffer / Würfe aus `doubleThrows`, gruppiert nach target (D1–D20, BULL). Erst ab ≥10 Würfen anzeigen.
- **Darts pro Leg** = Σ Darts bis Checkout (nur abgeschlossene Legs).
- **Höchstes Finish**, **Anzahl 60+, 100+, 140+, 180** pro Session/gesamt.
- **Ausrutscher-Quote** = Aufnahmen < 26 / alle Scoring-Aufnahmen.
- **26-Quote** = Aufnahmen mit sum = 26 / alle Scoring-Aufnahmen (bei dart-Input zusätzlich: Anteil Darts in 1 bzw. 5 beim Ziel 20).
- **Streuungsprofil 20** (nur dart-Input, Ziel 20 angenommen bei Rest > 100): Anteile Darts in {20, 1, 5, Sonstiges}; Triple-Quote = T20 / Darts.
- **Konstanz (Std-Abw.)** = Standardabweichung der Aufnahme-Summen (Scoring-Phase), niedriger = konstanter.
- **Trainingsvolumen** = Darts pro Tag.

### 5.3 Charts
1. Linie: 3-Dart-Average pro Tag (Punkte) + gleitender Schnitt 7 Sessions (Linie).
2. Linie: Checkout-% pro Woche.
3. Doppel-Heatmap: Dartscheiben-Ring (inline SVG), Doppelfeld eingefärbt nach Treffer-% (grau = <10 Würfe).
4. Balken: Verteilung Aufnahmen in Buckets 0–25, 26–40, 41–59, 60–80, 81–99, 100–139, 140–179, 180.
5. Balken: Darts pro Tag (Volumen, letzte 30 Tage).
6. Level-Fortschritt: Sterne pro Zehnerblock.

### 5.4 Coach-Tipps (regelbasiert; nach jeder Session prüfen, max. 1–2 anzeigen, Priorität = Reihenfolge; jeden Tipp max. 1× pro 7 Tage)
Mindestdaten: Regel nur feuern, wenn angegebene Stichprobe erreicht.

| ID | Bedingung | Tipp (Text, sinngemäß) |
|---|---|---|
| `t_26` | Letzte 100 Scoring-Aufnahmen: 26-Quote ≥ 6 % ODER (dart-Input, ≥90 Darts aufs 20er-Feld) Anteil 1+5 ≥ 35 % | „Viele Darts landen auf 1/5. Das ist normal – die 20 ist schmal. Teste eine Session auf die 19 (Nachbarn 7 und 3 kosten weniger). Wenn dein 19er-Average ≥ 20er-Average, nimm die 19 als Ausweich-Ziel.“ |
| `t_left_right` | dart-Input, ≥90 Darts auf 20: Anteil 5 ≥ 2× Anteil 1 (oder umgekehrt) | „Du streust deutlich nach links (5) / rechts (1). Prüf Stand-Position und ob der Ellbogen gerade nach vorn geht.“ |
| `t_switch19` | ≥ 2 `score100`-Sessions je Ziel, Avg(19) > Avg(20) + 3 | „Auf die 19 scorst du im Schnitt X Punkte mehr. Probier sie im Match.“ |
| `t_fav_double` | ≥ 3 Doppel mit je ≥ 20 Würfen | „Dein bestes Doppel ist D16 (32 %). Plane Checkouts so, dass du dort landest.“ + schlechtestes Doppel → `double_drill` vorschlagen |
| `t_double_weak` | Checkout-% (in %) < Average/2, z. B. Avg 50 → < 25 % (Faustregel **[≈]**), ≥ 30 Darts aufs Doppel | „Deine Doppel bremsen dich mehr als dein Scoring. Mach heute Bob’s 27 statt Scoring.“ |
| `t_scoring_weak` | Checkout-% ≥ 30 % und Average < 45 | „Doppel sind solide – mehr Punkte bringt jetzt Scoring: 100 Darts auf 20.“ |
| `t_first9_drop` | ≥ 5 Legs: First-9-Avg − Gesamt-Avg ≥ 12 | „Start stark, dann Einbruch: Achte im Leg auf gleiche Routine pro Aufnahme (atmen, gleicher Stand).“ |
| `t_odd_left` | dart-Input ≥ 20 Checkout-Situationen: Anteil Aufnahmen mit Rest ungerade ≤ 40 (nach 1./2. Dart) ≥ 30 % | „Du lässt oft ungerade Reste. Setup-Dart so wählen, dass gerades Doppel bleibt (z. B. 32, 40, 16).“ |
| `t_bogey` | Rest nach Aufnahme ∈ Bogey-Liste ≥ 3× in 10 Legs | „159/162/163/165/166/168/169 sind nicht checkbar. Bei 170er-Rest-Bereich vorher auf einen checkbaren Rest spielen (z. B. 19er statt 20er).“ |
| `t_bust` | Busts ≥ 20 % der Aufnahmen mit Rest ≤ 40 | „Viele Busts: Bei ungeradem Rest erst Single zum Doppel stellen, nicht direkt aufs Doppel.“ |
| `t_consistency` | Ausrutscher-Quote ≥ 25 % (≥ 50 Aufnahmen) | „Jede 4. Aufnahme unter 26. Ziel: weniger Tiefschläge statt mehr 100er – Konstanz-Level wiederholen.“ |
| `t_volume` | 3 Tage ohne Training nach Streak ≥ 5 | „Kurz-Session reicht: 5 Minuten Aufwärm-Routine halten den Rhythmus.“ |
| `t_level_stuck` | ≥ 5 Fehlversuche am selben Level | typ-spezifisch: score → „Ziel nicht wechseln, Gruppierung zählt“; checkout → Weg aus Tabelle zeigen; doubles → „Bleib auf einem Doppel, statt nach jedem Fehlwurf zu wechseln; gleicher Rhythmus wie beim Scoring“; bobs27 → „Bei niedrigem Score vorsichtig: 1 Treffer reicht zum Überleben“ |

---

## 6. Checkout-Tabelle (Double-Out, max. 3 Darts)
Notation: `S5`, `D16`, `T20`, `25` (Outer Bull), `BULL` (50, zählt als Doppel). Jeder Weg rechnerisch geprüft (`checkouts.py`: Summe korrekt, letzter Dart Doppel/BULL, ≤3 Darts, alle Zahlen 2–170 außer Bogeys abgedeckt → 162 Einträge).
Bogey-Zahlen ohne Weg: **159, 162, 163, 165, 166, 168, 169** (nicht im Objekt). Zusätzlich ist natürlich jede Zahl > 170 nicht checkbar.
Stil: Standard-Wege (wo möglich Rest D20/D16/D8; Bull-Wege bei 101/104/107/110, 132, 161/164/167/170). Bei einigen Zahlen gibt es gleichwertige Alternativen (z. B. 82: `T14 D20` statt `BULL D16`; 125: `T15 T20 D10`; 50: `S10 D20` statt `BULL`) – Quiz muss jeden gültigen Weg akzeptieren, Tabelle ist nur die Empfehlung.
```json
{
"2":"D1", "3":"S1 D1", "4":"D2", "5":"S1 D2", "6":"D3", "7":"S3 D2", "8":"D4", "9":"S1 D4",
"10":"D5", "11":"S3 D4", "12":"D6", "13":"S5 D4", "14":"D7", "15":"S7 D4", "16":"D8", "17":"S1 D8",
"18":"D9", "19":"S3 D8", "20":"D10", "21":"S5 D8", "22":"D11", "23":"S7 D8", "24":"D12", "25":"S9 D8",
"26":"D13", "27":"S11 D8", "28":"D14", "29":"S13 D8", "30":"D15", "31":"S15 D8", "32":"D16", "33":"S1 D16",
"34":"D17", "35":"S3 D16", "36":"D18", "37":"S5 D16", "38":"D19", "39":"S7 D16", "40":"D20", "41":"S9 D16",
"42":"S10 D16", "43":"S11 D16", "44":"S12 D16", "45":"S13 D16", "46":"S6 D20", "47":"S15 D16", "48":"S16 D16", "49":"S17 D16",
"50":"BULL", "51":"S19 D16", "52":"S20 D16", "53":"S13 D20", "54":"S14 D20", "55":"S15 D20", "56":"S16 D20", "57":"S17 D20",
"58":"S18 D20", "59":"S19 D20", "60":"S20 D20", "61":"T15 D8", "62":"T10 D16", "63":"T13 D12", "64":"T16 D8", "65":"T19 D4",
"66":"T10 D18", "67":"T17 D8", "68":"T20 D4", "69":"T19 D6", "70":"T18 D8", "71":"T13 D16", "72":"T16 D12", "73":"T19 D8",
"74":"T14 D16", "75":"T17 D12", "76":"T20 D8", "77":"T19 D10", "78":"T18 D12", "79":"T19 D11", "80":"T20 D10", "81":"T19 D12",
"82":"BULL D16", "83":"T17 D16", "84":"T20 D12", "85":"T15 D20", "86":"T18 D16", "87":"T17 D18", "88":"T20 D14", "89":"T19 D16",
"90":"T20 D15", "91":"T17 D20", "92":"T20 D16", "93":"T19 D18", "94":"T18 D20", "95":"T19 D19", "96":"T20 D18", "97":"T19 D20",
"98":"T20 D19", "99":"T19 S10 D16", "100":"T20 D20", "101":"T17 BULL", "102":"T20 S10 D16", "103":"T19 S6 D20", "104":"T18 BULL", "105":"T20 S13 D16",
"106":"T20 S6 D20", "107":"T19 BULL", "108":"T20 S16 D16", "109":"T20 S17 D16", "110":"T20 BULL", "111":"T20 S19 D16", "112":"T20 S20 D16", "113":"T20 S13 D20",
"114":"T20 S14 D20", "115":"T20 S15 D20", "116":"T20 S16 D20", "117":"T20 S17 D20", "118":"T20 S18 D20", "119":"T19 T12 D13", "120":"T20 S20 D20", "121":"T20 T11 D14",
"122":"T18 T20 D4", "123":"T19 T16 D9", "124":"T20 T14 D11", "125":"25 T20 D20", "126":"T19 T19 D6", "127":"T20 T17 D8", "128":"T18 T14 D16", "129":"T19 T16 D12",
"130":"T20 T20 D5", "131":"T20 T13 D16", "132":"BULL BULL D16", "133":"T20 T19 D8", "134":"T20 T14 D16", "135":"T20 T17 D12", "136":"T20 T20 D8", "137":"T20 T19 D10",
"138":"T20 T18 D12", "139":"T19 T14 D20", "140":"T20 T20 D10", "141":"T20 T19 D12", "142":"T20 T14 D20", "143":"T20 T17 D16", "144":"T20 T20 D12", "145":"T20 T15 D20",
"146":"T20 T18 D16", "147":"T20 T17 D18", "148":"T20 T16 D20", "149":"T20 T19 D16", "150":"T20 T18 D18", "151":"T20 T17 D20", "152":"T20 T20 D16", "153":"T20 T19 D18",
"154":"T20 T18 D20", "155":"T20 T19 D19", "156":"T20 T20 D18", "157":"T20 T19 D20", "158":"T20 T20 D19", "160":"T20 T20 D20", "161":"T20 T17 BULL", "164":"T20 T18 BULL",
"167":"T20 T19 BULL", "170":"T20 T20 BULL"
}
```

---

## 7. Gamification (ohne Kitsch)
- **XP**: 1 XP pro geworfenem Dart (Volumen belohnen) + Level bestanden: 20 XP · Sterne (nur Verbesserung: neue Sterne zählen, nicht erneut alte) + Boss bestanden: +50 + neuer Rekord: +25. Spieler-Rang = floor(sqrt(XP/100)) (Rang 10 ≈ 10 000 XP ≈ 6–7 Std. reines Werfen **[≈]**). Rang nur als Zahl, kein Titel-Spam.
- **Tagesziel** (einstellbar, Standard 150 Darts **oder** 1 bestandenes Level). Fortschritts-Ring auf Startseite.
- **Streak** = Anzahl aufeinanderfolgender Kalendertage (lokale Zeit) mit erfülltem Tagesziel; heute nicht erfüllt bricht Streak erst um 23:59. 1 „Ruhetag“-Joker pro 7 Streak-Tage (automatisch eingesetzt) – verhindert Frust, fördert trotzdem Regelmäßigkeit.
- **Rekorde** (persönliche Bestwerte, mit Datum): bester Average (Leg 501), bester First-9, wenigste Darts 501-Leg, höchstes Finish, meiste 180/Session, Bob’s 27 Highscore, ATC-Doppel schnellste Darts, 121-Leiter höchstes Ziel, 100-Darts-auf-20 Bestwert, längster Streak. Neuer Rekord → dezente Hervorhebung + Vergleich zum alten Wert.
- **Kein** Konfetti-Overload, keine Lootboxen, keine erfundenen Badges. Feedback immer mit Zahl („+4,2 Avg ggü. letzter Woche“).

## 8. Persistenz-Schema (Kurz)
`profile{xp, streak, lastGoalDate, jokers, settings{dailyGoal, defaultInput, preferredScoreTarget}}`, `levelProgress{[n]: {stars, best, attempts, passedAt}}`, `sessions[]` (5.1), `records{key:{value, ts}}`, `tipsShown{id: ts}`. Alles in einem JSON-Blob speicherbar; Sessions bei > 2 000 Einträgen zu Tagesaggregaten verdichten.
