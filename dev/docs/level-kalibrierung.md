# Level-Kalibrierung (Phase E1/E3)

Erzeugt von `dev/tools/calib_levels.js` (nicht von Hand ändern). Jedes Level wurde 2.000× mit dem Bot-Modell auf Ø A(n) durch die echte Spiel-Engine gespielt, mit anderem Zufall als bei der Kalibrierung. A(n) = 26 … 73 für Level 1–300, im Meister-Modus 73 + 0,1·(n − 300) bis 95.

**Ziel:** 1 Stern in 50–65 % der Versuche, Boss 35–50 %. „Benötigter Ø“ ist der Schnitt, bei dem ein Bot genau die Ziel-Chance hat (57,5 %, Boss 42,5 %); er sollte A(n) folgen.

| | Level im Ziel (Spanne, Mittel) | Boss im Ziel | Abweichung benötigter Ø zu A(n), RMS | größter Sprung zum Nachbarlevel (Ø, ohne Boss) |
|---|---|---|---|---|
| vorher 1–300 | 23/270 (14 %–100 %, Ø 75 %) | 0/30 (3 %–31 %, Ø 14 %) | 11,0 | 32,2 |
| neu 1–300 | 269/270 (48 %–64 %, Ø 57 %) | 30/30 (40 %–45 %, Ø 42 %) | 1,4 | 7,1 |
| Meister 301–580 | 232/252 (45 %–71 %, Ø 58 %) | 27/28 (38 %–50 %, Ø 43 %) | 2,2 | 9,5 |

## Je Typ (Level 1–300)

| Typ | vorher: 1 Stern | neu: 1 Stern | neu: 2 Sterne (Mittel) | neu: 3 Sterne (Mittel) |
|---|---|---|---|---|
| score_total | 48 %–90 % | 48 %–63 % | 30 % | 11 % |
| target_hits | 21 %–100 % | 51 %–64 % | 30 % | 11 % |
| doubles_atc | 83 %–96 % | 53 %–61 % | 29 % | 12 % |
| score_streak | 14 %–77 % | 51 %–61 % | 35 % | 21 % |
| checkout | 75 %–97 % | 54 %–62 % | 21 % | 3 % |
| konstanz_count | 66 %–97 % | 51 %–61 % | 29 % | 10 % |
| leg | 82 %–96 % | 52 %–62 % | 29 % | 10 % |
| bobs27 | 41 %–80 % | 51 %–64 % | 39 % | 26 % |
| boss | 3 %–31 % | 40 %–45 % | 22 % | 10 % |
| double_hits | 71 %–94 % | 53 %–62 % | 34 % | 12 % |

## Außerhalb des Zielbereichs

- Level 241 „61 Punkte mit 3 Darts“: 48 %
- Level 324 „5x in Folge mind. 56“: 69 %
- Level 334 „5x in Folge mind. 56“: 67 %
- Level 344 „5x in Folge mind. 56“: 71 %
- Level 354 „5x in Folge mind. 61“: 45 %
- Level 364 „5x in Folge mind. 61“: 49 %
- Level 374 „5x in Folge mind. 61“: 49 %
- Level 470 „Boss 47“: 50 %
- Level 503 „Doppel-Runde: 14 Doppel“: 49 %
- Level 506 „Konstanz: 3 von 8 ≥ 136“: 66 %
- Level 516 „Konstanz: 3 von 8 ≥ 136“: 68 %
- Level 525 „3x Checkout bis 164“: 67 %
- Level 526 „Konstanz: 3 von 8 ≥ 136“: 69 %
- Level 536 „Konstanz: 3 von 8 ≥ 136“: 69 %
- Level 545 „3x Checkout bis 170“: 67 %
- Level 546 „Konstanz: 3 von 8 ≥ 136“: 69 %
- Level 548 „501 in 16 Darts“: 65 %
- Level 555 „3x Checkout bis 153“: 69 %
- Level 556 „Konstanz: 3 von 8 ≥ 136“: 71 %
- Level 565 „3x Checkout bis 170“: 66 %
- Level 566 „Konstanz: 3 von 8 ≥ 136“: 69 %
- Level 576 „Konstanz: 3 von 8 ≥ 136“: 69 %

## Was sich geändert hat

- Typ, Messwert, Startwert (170/301/501) und Ziel je Level sind gleich geblieben, damit alte Bestwerte vergleichbar bleiben. Bereits erspielte Sterne, freigeschaltete Level, XP und Rekorde werden nicht neu berechnet.
- Angepasst sind Schwellen, Mindestpunkte (Serie, Konstanz), nötige Aufnahmen (Konstanz: 3–6 statt immer 5 von 8), Höchstzahl Aufnahmen (Serie: 8–14 statt 10), Dart-Limits, Checkout-Zahlen und bei Bob's 27 die Doppel-Auswahl.
- Passt bei Treffer-Leveln keine Schwelle, hat das Level mehr Darts (z. B. T20/T19 am Anfang), nie weniger als vorher.

## Grenzen

- Das Bot-Modell streut gleichmäßig um den Zielpunkt. Echte Spieler haben Vorlieben, Tagesform und Wurfgruppen; die Doppelquote je Ø ist ein Erfahrungswert (`botDqFor`). Die Werte sind Schätzungen, keine Messung an Menschen.
- Einzelwerte aus 2000 Runden streuen um rund ±2 Prozentpunkte.

Alle Level einzeln: `level-kalibrierung.csv`.
