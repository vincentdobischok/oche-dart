# Design-Spezifikation: Dart-Trainings-App „OCHE“

Dateien im selben Ordner:
- `mockup.html` – statischer, fertig gestylter Mockup (Spiel Dart-für-Dart, Spiel Summe, Level-Pfad). **CSS-Block 1:1 übernehmen** (Tokens + Komponenten). Screenshot: `mockup.png` (3 Screens à 390×844 untereinander).
- `proto/board.js` – getestete `drawBoard(svg, opts)`-Funktion (auch unten vollständig). Screenshot: `board.png` (links klassisch mit Highlight D16, rechts Heatmap schematisch).
- `proto/shot.js` – Playwright-Screenshot-Helfer: `node proto/shot.js <abs.html> <out.png> <w> <h> [1=fullPage]`.

---

## 1. Richtung: „Chalker bei Nacht“

Die App fühlt sich an wie der Platz direkt am Oche in einem Pub kurz vor Mitternacht: dunkle Schiefertafel (leicht grünstichiges Anthrazit), Kreide-Weiß für Zahlen, und ein einziger warmer Messing-/Scheinwerferton, der immer genau das markiert, was du *jetzt* tun sollst (aktuelles Level, aktiver Dart, Bestätigen-Taste). Rot und Grün kommen ausschließlich aus dem Board (Triple/Double-Ringe) und tragen deshalb doppelte Bedeutung: Grün = Double/getroffen/bestanden, Rot = Triple/verfehlt/Boss – kein Neon, keine Verläufe außer dezentem Spotlight-Glow.

Signatur-Elemente:
1. **Spotlight**: radialer Messing-Glow oben im Screen (Body-Background) und hinter dem aktuellen Level-Knoten.
2. **Kreidestrich**: gestrichelte Kreide-Linie für noch gesperrte Pfadabschnitte; durchgezogene Messing-Linie für erledigte.
3. **Kreide-Körnung**: 5 % Noise-Overlay (`.grain::before`, inline-SVG feTurbulence), nur auf Screen-Hintergrund.
4. **Zahlen in Barlow Condensed 800**, groß, tabellarisch – wie auf der Chalker-Tafel.
5. **Board-Farbcodes**: T-Badge rot-soft, D-Badge grün-soft in jeder Anzeige eines Darts.

Verboten: Emoji als Icons, Neon auf Schwarz, Lila-Verläufe, Cartoon-Figuren, Hellblau/Holz.

---

## 2. Design-Tokens (CSS)

Root bekommt `data-theme="dark"` (Default) oder `"light"`; ohne Attribut folgt es dem System (`color-scheme: light dark`). Alle Farben über `light-dark(LIGHT, DARK)`.

```css
:root{
  color-scheme: light dark;
  --bg:        light-dark(#F2F4F3, #0D1110);   /* Phase C: hell = sauberes Weiß/Hellgrau statt Creme */
  --bg-glow:   light-dark(#FFFFFF, #1A1D17);
  --surface-1: light-dark(#FFFFFF, #151A18);   /* Karten, Deck */
  --surface-2: light-dark(#ECEEEC, #1C2220);   /* Tasten, Segmented-Hintergrund */
  --surface-3: light-dark(#DEE2DF, #252C29);   /* gedrückt, leere Balken */
  --line:      light-dark(#DADEDB, #2B3330);
  --line-strong: light-dark(#B4BBB6, #3A4440);
  --chalk:     light-dark(#151918, #EEE9DD);   /* Haupttext */
  --chalk-2:   light-dark(#454D49, #B3B7AE);   /* Sekundärtext */
  --chalk-3:   light-dark(#59615C, #8A918A);   /* Labels, Hints */
  --brass:     light-dark(#8C5A00, #E9B44C);   /* Akzent als Text/Linie */
  --brass-hi:  light-dark(#734A00, #F6CD6E);   /* Text auf brass-soft */
  --brass-soft:light-dark(#FBEFD2, #2E2716);
  --gold:      light-dark(#E0A11B, #E9B44C);   /* Phase C: Flächen (Primär-Button, Badges, OK-Taste) */
  --gold-hi:   light-dark(#F0B73A, #F6CD6E);   /* oberes Ende des Button-Verlaufs */
  --on-brass:  #1B1407;                        /* Text auf --gold (beide Themes) */
  --hit:       light-dark(#15734A, #44C487);   /* bestanden, Double */
  --hit-soft:  light-dark(#DDF0E5, #132A1F);
  --miss:      light-dark(#B3261E, #F06A5D);   /* nicht bestanden, Triple, Boss */
  --miss-soft: light-dark(#F8E0DC, #2E1714);
  --double: var(--hit);  --triple: var(--miss);
  --sh-card:   leichter Kartenschatten (hell sichtbar, dunkel kaum)

  /* Phase C (C9): Modus-Farben – Text/Icon und Fläche */
  --m-x01:     light-dark(#A3560A, #F2A541);  --m-x01-soft:     light-dark(#FDEBD5, #2F2213);   /* 501, Match, Bot */
  --m-train:   light-dark(#1F7A4D, #5CC98F);  --m-train-soft:   light-dark(#DFF2E7, #13281D);   /* Level, Scoring, Training */
  --m-cricket: light-dark(#2361A8, #6FA8E8);  --m-cricket-soft: light-dark(#E0ECF9, #14213A);   /* Cricket (Phase D) */
  --m-atc:     light-dark(#0E7477, #4CC3C0);  --m-atc-soft:     light-dark(#DBF1F0, #102A2A);   /* Doppel, Checkout, ATC */
  /* Phase D: weitere Modus-Farben (Kontrast ≥ 4,5:1 auf Fläche, Karte und Grund, beide Themes – test/phase_d.js) */
  --m-party:   light-dark(#A63D2F, #F08A6E);  --m-party-soft:   light-dark(#FBE6E0, #2E1A15);   /* Halve-It, Shanghai, Killer */
  --m-konter:  light-dark(#6B4FB0, #B79BE8);  --m-konter-soft:  light-dark(#EEE8FA, #221B33);   /* Konter-Check */
  --m-route:   light-dark(#5E6414, #C9C46A);  --m-route-soft:   light-dark(#EFF0D6, #23240F);   /* Doppel-Route */

  /* Phase C (C9): Spieler-Farben Gold, Blau, Grün, Koralle, Türkis, Violett, Oliv, Rosé; Text darauf --on-pc */
  --pc-1…8: light #9A6700 #2F6DB5 #23845A #C2522F #127D7A #7754B8 #7D6A3A #B4457A
            dark  #E9B44C #6FA8E8 #5CC98F #F08A6E #4CC3C0 #B79BE8 #CDB88A #E88FB4
  --on-pc:  light-dark(#FFFFFF, #10130F);
}
:root[data-theme="dark"]{ color-scheme: dark; }
:root[data-theme="light"]{ color-scheme: light; }
/* Farbenblind-Modus: Spielerfarben aus der Okabe-Ito-Palette
   dark  #E69F00 #56B4E9 #F0E442 #CC79A7 #2BB58A #E86A2B #D0D0D0 #9C9C9C
   light #9A6700 #0072B2 #4A4F4C #A8457E #007A5A #B3470A #6B5B95 #7D6A3A */
```

Verwendung: Klassen `.m-x01 / .m-train / .m-cricket / .m-atc / .m-party / .m-konter / .m-route` setzen `--mc`/`--mc-soft` (Kachel-Icon, Akzentstreifen, Kopfzeilen-Linie, Ergebnis-Icon), `.pc1 … .pc8` setzen `--pc` (Avatar, Spielerkarte, Punkt in Tabellen). Messing (`--brass`) bleibt Text- und Linienfarbe, Flächen nutzen `--gold` mit dunklem Text. Brettlogik bleibt: Rot = Triple, Grün = Double/Treffer.

Hinweis: `light-dark()` ist ab Safari 17.5 / Chrome 123 verfügbar. Fallback für ältere Browser optional: dieselben Variablen in `:root[data-theme=light]{…}` doppelt definieren.

### Kontrast (WCAG 2.1, berechnet; Phase C neu berechnet)
| Paar | Dark | Light |
|---|---|---|
| chalk auf bg | 15.7 | 16.1 |
| chalk-2 auf bg | 9.3 | 7.9 |
| chalk-3 auf bg / surface-1 / surface-2 | 5.9 / 5.5 / 5.0 | 5.8 / 6.4 / 5.5 |
| brass auf bg (Text) | 10.1 | 5.3 |
| on-brass auf gold (Button) | 9.7 | 8.1 |
| hit auf surface-1 | 8.0 | 5.9 |
| miss auf surface-1 / surface-2 | 5.8 / 5.3 | 6.5 / 5.6 |
| brass-hi auf brass-soft | 9.8 | 6.8 |
| Modus-Farbe auf ihrer Fläche / auf Karte | ≥ 6.0 / ≥ 6.5 | ≥ 4.9 / ≥ 5.3 |
| on-pc auf Spielerfarbe (alle 8, auch Farbenblind-Modus) | ≥ 4.5 | ≥ 4.5 |

Geprüft automatisch in `dev/test/phase_c.js` (Tokens) und `dev/qa/contrast.js` (gerenderte Screens).

Regel: `--chalk-3` **nie** auf `--surface-3` (nur 4.3–4.4). Status nie nur über Farbe: immer Icon (Haken/X) oder Text dazu.

### Typografie
```html
<link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@500;600;700;800&family=Barlow:wght@400;500;600;700&display=swap" rel="stylesheet">
```
- `--f-display: 'Barlow Condensed'` – Zahlen, Titel (UPPERCASE), Tasten. Getestet: `tabular-nums` funktioniert (111 und 888 gleich breit).
- `--f-ui: 'Barlow'` – Fließtext, Labels, Buttons mit Wörtern.
- Zahlen immer mit Klasse `.num` → `font-variant-numeric: tabular-nums lining-nums`.

| Rolle | Font | Größe/Gewicht |
|---|---|---|
| Hero-Zahl (Aufnahme, 501-Rest) | Display 800 | 104px (501: 128px), lh .85 |
| Eingabe-Anzeige Summe | Display 800 | 96px |
| Screen-Titel | Display 700 | 22px, uppercase, +.01em |
| Kapitel-Nummer | Display 800 | 44px, brass |
| Kachel-Wert | Display 700 | 32px |
| Taste Zahl | Display 700 | 24px (Pad 28px) |
| Body | UI 500 | 15–16px |
| Eyebrow | UI 600 | 12px, uppercase, .12em, chalk-3 |
| Nav-Label | UI 600 | 12px |

### Abstände, Radius, Schatten, Motion
```css
--s1:4px; --s2:8px; --s3:12px; --s4:16px; --s5:20px; --s6:24px; --s8:32px; --s10:40px;
--r-sm:8px; --r-md:12px; --r-lg:18px; --r-xl:26px; --r-pill:999px;
--sh-1: light-dark(0 1px 2px rgb(40 30 10/.08), 0 1px 0 rgb(255 255 255/.03) inset);
--sh-2: light-dark(0 6px 18px rgb(40 30 10/.10), 0 10px 30px rgb(0 0 0/.45));
--sh-key: light-dark(0 2px 0 #CFC7B6, 0 2px 0 #0A0D0C);   /* "Tasten-Kante" */
--ease-out: cubic-bezier(.2,.8,.2,1); --ease-spring: cubic-bezier(.34,1.56,.64,1);
--t-fast:120ms; --t-med:220ms; --t-slow:420ms;
```
- Seitenrand: 16px. Kartenabstand: 12px. Deck-Innenabstand: 12px. Tasten-Gap: 8px.
- Touch-Targets: min. 44×44 (Icon-Buttons 44, Chips 44, Tasten 48–56, Nav 56 hoch).
- Motion: Tasten `:active` → translateY(2px), Schatten weg (120ms). Sheet rein: translateY(100%→0) 420ms ease-out. Screen-Wechsel: Fade+8px Slide 220ms. Aktueller Level-Knoten: Puls-Ring 2s infinite. Ergebnis-Sterne: nacheinander scale(0→1) mit ease-spring, 150ms Versatz. Zahlenwechsel der Hero-Zahl: kurzer „Kreide-Pop“ (scale 1.06→1, 160ms).
- `@media (prefers-reduced-motion: reduce)`: alle Animationen/Transitions auf .01ms, Puls aus, Sterne direkt sichtbar.
- Haptik: `navigator.vibrate?.(10)` bei Tastendruck, `[20,40,20]` bei 180 / bestanden.

### Icons
Inline-SVG-Sprite (`<symbol>`), 24er-ViewBox, Strich 2px, round caps (Lucide-Stil, selbst gezeichnet). Im Mockup vorhanden: close, mic, undo, check, lock, flame, star, target, crown, home, path, dumbbell, chart, info. Zusätzlich benötigt: play, chevron-right, settings, trophy, refresh, arrow-left, calendar, bolt. Klasse `.icon` (22px, `stroke: currentColor`).

---

## 3. Globale Komponenten (alle im Mockup-CSS)
- `.topbar` – 60px; links Icon-Button (zurück/schließen), Mitte Eyebrow + Titel, rechts optional Mic (`.mic-btn`, brass-soft).
- `.bottom-nav` – 5 Tabs: **Start, Pfad, Spielen, Training, Statistik** (Phase I; Handy quer: 44px hoch, Symbol neben Text). Aktiv = brass, `aria-current="page"`. Blur-Hintergrund. Im Spiel-, 501- und Ergebnis-Screen **ausgeblendet** (Fokus-Modus).
- `.icon-btn`, `.stat-chip`, `.seg` (Segmented Control), `.key` (+ `.fav`, `.ghost`, `.ok`, `.wide`, `.miss`), `.chips`, `.task`, `.turns` (Fortschritts-Balken pro Aufnahme: `.ok/.bad/.now`), `.dart-slot` (`.t/.d/.empty/.active`), `.tally`.
- Karte: `background: var(--surface-1); border:1px solid var(--line); border-radius: var(--r-lg); padding:16px`.
- Primär-Button (neu, analog `.key.ok`): Höhe 56, volle Breite, `--brass`/`--on-brass`, Display 700 20px uppercase, radius md.
- Sekundär-Button: transparent, Border `--line-strong`, Text chalk.

---

## 4. Screens

Rahmen: max-width 480px zentriert, Höhe 100dvh, `padding-bottom: env(safe-area-inset-bottom)`. Hintergrund mit Spotlight-Glow (`.screen`-Background im Mockup).

### 4.1 Home / Dashboard (Tab „Start“)
Von oben:
1. Topbar ohne Back: Eyebrow „Guten Abend“, Titel „OCHE“; rechts Icon-Button Einstellungen (Theme-Umschalter dort).
2. **Streak-Zeile**: `.stat-chip`s – Flamme „6 Tage“, Stern „58/150“, „Heute: 3 Level“.
3. **Nächstes-Level-Hero-Karte** (größte Fläche, ~220px): links Eyebrow „Nächstes Level · Kapitel 1“, Titel Display 32px „27 · Triple-Jagd“, Aufgabentext 15px chalk-2, darunter Primär-Button „Weiter spielen“ (Play-Icon). Rechts oben die Levelnummer als 72px brass-Kreis (wie Pfad-Knoten `current`). Hintergrund: surface-1 + Spotlight-Glow oben rechts (`radial-gradient` brass 14 %).
4. **Schnitt-Trend-Karte**: Eyebrow „3-Dart-Schnitt · 30 Tage“, große Zahl „47,3“ + Delta-Pill (`+2,1` mit Pfeil, hit-Farbe / miss bei negativ), darunter Sparkline 64px hoch (2px brass-Linie, keine Achsen, letzter Punkt 8px Kreis).
5. **Schnellstart** (2×2 Grid, Kacheln 96px hoch): 501, Doppel-Training, Checkout-Trainer, Scoring-Drill – jeweils Icon (brass) + Name + kleine Zeile „zuletzt: 52,4 Ø“.
6. Coach-Tipp des Tages (Karte mit Info-Icon, chalk-2-Text), z. B. „Ab Ø 50 landet die 60 öfter als die 26 – bis dahin: 26 ist normal, bleib auf der 20.“

### 4.2 Level-Pfad (Tab „Pfad“) – siehe Mockup Screen 3
- Kopf: Titel + Chips (Streak, Sterne gesamt, Ø).
- **Kapitel-Karte** (`.chapter`) alle 50 Level: große Nummer „01“, Name, Untertitel, „26/50 Level“, Fortschrittsstrich unten (`--p` = Prozent). Wird beim Scrollen `position: sticky; top: 0` (z-index 2) bis zum nächsten Kapitel.
- **Pfad**: Level 1 oben, läuft nach **unten**. Knotenposition: `x = 50% + sin(n·1.05 + 0.4)·88px`, `y = i·104px`. Verbindungen als kubische Bézier `M a C a.x a.y+57 b.x b.y-57 b`. Erledigt = 4px brass durchgezogen; offen = 4px `--line-strong`, `stroke-dasharray: 2 12` (Kreidepunkte).
- **Knoten-Zustände**:
  - `passed`: 64px Kreis, surface-1, 2px brass-Ring, Zahl chalk; darunter Sterne-Pill (3× 14px-Stern, brass/surface-3), Pill maskiert den Pfad (bg + line-Border).
  - `current`: 84px brass-Kreis, Zahl on-brass 34px, Glow + Puls-Ring + Spotlight-Kegel; daneben Sprechblase „Starten“ (chalk auf bg), Seite abhängig von x (Klasse `cta-left`, wenn rechts von Mitte).
  - `locked`: 64px surface-2, Lock-Icon chalk-3, Levelnummer als kleine Pill unten.
  - `boss` (n % 10 == 0): 92px auf die Spitze gestelltes abgerundetes Quadrat (rotate 45°, radius 24), 2px miss-Border + 5px miss-soft-Halo, Krone + Nummer, Label „BOSS“ darunter. Level 50/100/… = Kapitel-Boss: zusätzlich Größe 108px und Label „KAPITEL-BOSS“.
- Beim Öffnen: `scrollIntoView({block:'center'})` auf aktuellen Knoten. Tippen auf passed/current öffnet das Level-Sheet; locked → kurzer Shake (6px, 240ms) + Toast „Erst Level 27 schaffen“.
- Kapitelnamen (Vorschlag): 1–50 „Am Oche“, 51–100 „Triple-Jagd“, 101–150 „Doppel-Druck“, 151–200 „Checkout-Schule“, 201–250 „Konstanz“, 251–300 „Bühnenreif“.

### 4.3 Level-Detail-Sheet
Bottom-Sheet über abgedunkeltem Hintergrund (`rgb(0 0 0 / .55)`, Light: `/ .3`).
- surface-1, Radius oben 26px, Griff 40×4 (line-strong) oben mittig, Padding 20/16, max-height 80dvh.
- Eyebrow „Level 27 · Kapitel 1“, Titel Display 28px; bei Boss: miss-Eyebrow „Boss-Level“.
- Aufgabe: Karte surface-2 mit Ziel-Icon und Satz („Triff mind. 3× Triple 20 in 5 Aufnahmen“).
- 3-Spalten-Infozeile: „Bestwert“, „Versuche“, „Sterne“ (je Display 24px Wert + Eyebrow).
- Sterne-Kriterien als Liste mit 3 kleinen Sternen: 1★ bestanden, 2★ …, 3★ ….
- Coach-Hinweis (kursiv nein; chalk-2, Info-Icon).
- Primär-Button „Starten“ (56px), darunter Ghost „Schließen“. Schließen auch per Swipe-down und Tap auf Overlay.

### 4.4 Spiel-/Eingabe-Screen (zentral) – Mockup Screens 1+2
Aufbau (oben → unten), keine Bottom-Nav:
1. Topbar: Schließen (X, fragt per eigenem Inline-Dialog, nicht `confirm`), Eyebrow „Level 27 · Kapitel 1“, Titel, rechts Mic-Button (nur wenn Dictation verfügbar; aktiv = brass-Hintergrund + Puls).
2. **Task-Karte** (`.task`): Aufgabensatz (Schlüsselteil fett), rechts Ziel/Treffer groß in brass, darunter `.turns`-Balken (eine Zelle je Aufnahme: grün = erfüllt, rot = nicht, brass = aktuell), Meta-Zeile „Aufnahme 3 von 5“ / „Bestwert …“ bzw. „Versuche übrig“.
3. **Aufnahme-Zone** (flex:1, zentriert): Hero-Zahl 104px (Summe der aktuellen Aufnahme) + `PKT`; drei `.dart-slot`s (T/D-Badge farbig, leerer Slot gestrichelt, aktiver Slot brass-Ring); Hint-Zeile. Im Summe-Modus: Eingabe 96px mit blinkendem brass-Caret und `.tally` der bisherigen Aufnahmen (Haken/X-Icon).
4. **Deck** (Daumenzone, surface-1, Radius 26 oben, Schatten sh-2):
   - Segmented „Summe | Dart für Dart“ (Wahl wird gemerkt).
   - **Dart-für-Dart**: Multiplikator-Reihe Single/Double/Triple (48px; aktiv: Single = chalk, Double = hit, Triple = miss gefüllt). Zahlen-Raster 5×4 (1–20, 52px). Aktiver Multiplikator wird als Mini-Präfix (T/D in Ringfarbe) an allen Zahlen gezeigt. `.fav` (brass-soft) für die Zahlen des aktuellen Ziels/der Nachbarn (bei 20-Zielen: 5, 20, 1; im Mockup 5/19/20). Letzte Reihe: 25, Bull, Miss (ghost, miss-Text), Undo (wide ghost). Multiplikator springt nach jedem Dart auf Single zurück. Long-Press (400ms) auf Zahl = Triple, Doppeltipp = Double (Abkürzung). 25 mit Double = Bull. Nach dem 3. Dart: Aufnahme wird nach 600ms automatisch übernommen (Undo bleibt möglich).
   - **Summe**: 9 Schnelltasten-Chips (26, 41, 45, 60, 81, 85, 100, 140, 180; 44px, 9 Spalten; typische Werte wie 26/45/60 brass-umrandet), Nummernblock 3×4 (56px): 1–9, Löschen (ghost, Undo-Icon), 0, OK (brass, Haken). Validierung: >180 oder unmögliche Summen (163, 166, 169, 172, 173, 175, 176, 178, 179) → Eingabefeld wackelt + miss-Text „Nicht möglich“. Chip-Tap übernimmt sofort.
5. Feedback pro Aufnahme: Zelle in `.turns` füllt sich (220ms), Hero-Zahl blitzt kurz grün/rot (Textfarbe, 300ms) – plus Icon in `.tally`.
- Gesamthöhe ist auf 390×844 verifiziert (passt ohne Scroll). Bei < 700px Höhe: Hero-Zahl auf 72px, Tasten auf 46px.

### 4.5 Ergebnis-Screen
- Volle Fläche, keine Nav. Oben großer Status: Icon im 96px-Kreis (bestanden: hit-soft + Haken in hit; nicht: miss-soft + X in miss), Titel Display 40px „Geschafft!“ / „Knapp daneben“.
- 3 Sterne (48px) nebeneinander, gefüllte poppen nacheinander ein (spring).
- Werte-Grid 2×2 Kacheln: „Dein Wert“, „Ziel“, „Ø dieser Runde“, „Bestwert“ (neu = brass-Pill „Neuer Rekord“).
- Coach-Tipp-Karte (brass-soft-Hintergrund, brass-hi-Titel „Coach“, Text chalk): kontextabhängig, z. B. bei vielen 1/5: „Die 20 ist nur ca. 3 cm breit – 1 und 5 sind normal. Halte die Wurfhand ruhig und zähl die 26 als solide Aufnahme.“
- Buttons unten (Daumenzone): Sekundär „Nochmal“ (Refresh-Icon) + Primär „Weiter“ (nur bei bestanden; sonst Primär = „Nochmal“, Sekundär = „Zum Pfad“).

### 4.6 Training-Hub (Tab „Training“)
- Titel „Training“, Untertitel chalk-2 „Freies Spiel ohne Level-Druck“.
- Liste von Karten (je 88px, volle Breite, 12px Abstand): links 48px-Icon-Kachel (surface-2, Icon brass), Mitte Name (Display 22px uppercase) + Beschreibung (14px chalk-2), rechts Bestwert (Display 20px) + Chevron.
  1. 501-Training – „Double-Out, mit Checkout-Hilfe“ – Icon target
  2. Doppel-Training – „Alle Doppel D1–D20 + Bull“ – Icon ring
  3. Bob's 27 – „Start 27 Punkte, Doppel 1 bis Bull“ – Icon trophy
  4. Checkout-Trainer – „Zufällige Reste 2–170 auschecken“ – Icon bolt
  5. Scoring-Drill – „10 Aufnahmen auf die 20/19“ – Icon chart
  6. Checkout-Quiz – „Wege kennen ohne Werfen“ – Icon info
- Oben optional Segment „Alle | Scoring | Finishing“.

**Stand Phase I:** Gruppen mit Überschrift statt einer langen Liste. „Vorbereiten“ als zwei Kacheln, jede weitere Gruppe als eine Karte mit Zeilen (72px, Trennlinie).

### 4.6a Spielen (Tab „Spielen“, Phase I)
- **Schritt 1 `.play-pick`:** `.last-btn` („Nochmal wie zuletzt“), dann drei Gruppen in drei Formen, damit es nicht monoton wird: `.gm-hero` (X01, große Karte mit Kreide-Board), `.mode-tile` (2 Spalten), `.gm-lines` (Liste in einer Karte). Farben = Modusfarben, auch `.last-btn` (Phase J: Spiel · Regeln, darunter Mitspieler, je höchstens zwei Zeilen).
- **Schritt 2:** `.gm-bar` (Fläche `--mc-soft`) zeigt das gewählte Spiel und führt mit „Anderes Spiel“ zurück; darunter Gegner, Spieler, Regeln, Start-Knopf (sticky, im Handy-Querformat neben der Zusammenfassung).

### 4.7 501-Screen
- Topbar: „501 · Leg 2“, rechts Mic.
- **Restpunkte** zentriert: Display 800 128px, darunter Checkout-Vorschlag als 3 Chips (z. B. `T20` `T19` `D12`; T-Chips miss-soft/miss, D-Chips hit-soft/hit, Single surface-2), wenn Rest ≤ 170 und checkbar; sonst Text „Kein Checkout – Setup: auf 32 stellen“ (chalk-3). Bei Rest ≤ 40 gerade: Hinweis „Dein Doppel: D16“.
- Live-Zeile: drei Mini-Kennzahlen (Ø 3-Dart, Darts, Höchste Aufnahme) als Display 22px mit Eyebrow.
- **Aufnahme-Liste** (scrollbar, max 5 sichtbar): Zeilen „#7 · 60 · Rest 141“, letzte Zeile hervorgehoben; Bust = miss-Text „Überworfen“.
- Unten das gleiche Deck wie 4.4 (Summe/Dart-für-Dart). Im Finish-Bereich wechselt Default auf Dart-für-Dart (Doppel nötig).
- Leg gewonnen → Ergebnis-Screen mit Dart-Anzahl, Ø, Checkout-Quote.

### 4.8 Statistik (Tab „Statistik“)
- Zeitraum-Segment oben: „7 T | 30 T | Alles“ (eine Reihe, steuert alles darunter).
- **Kennzahlen-Kacheln** (2-spaltig, 92px): 3-Dart-Ø, First-9-Ø, Doppel-Quote, Checkout-Quote, 100+, 140+, 180er, Level geschafft. Wert Display 32px, Eyebrow, Delta-Pill.
- **Verlauf-Linienchart 3-Dart-Ø**: SVG, 100 % × 200px, eine Serie → keine Legende. Linie 2px brass, Fläche darunter brass 10 % → 0, Raster nur horizontale Linien `--line` 1px (3–4 Linien), Achsenlabels 12px chalk-3 tabular. Letzter Punkt 8px Kreis mit 2px bg-Ring + Direktlabel. Interaktion: Touch/Hover zeigt Crosshair (1px chalk-3) + Tooltip-Karte (surface-2, Datum + Wert). Gestrichelte waagerechte Ziellinie optional (z. B. Ø 50) mit Label rechts.
- **Doppel-Heatmap**: `drawBoard(svg, { mode:'heatmap', geometry:'schematic', heat })`, 300px; Legende darunter: 5 Stufen-Kästchen 0–20–40–60–80–100 %, „keine Daten“ = gestreiftes surface-Kästchen. Tippen auf Segment → Tooltip „D16: 34 % (17/50)“. Darunter Liste „Beste Doppel“ / „Schwächste Doppel“ (je 3).
- **Rekorde**: Liste mit Trophy-Icon: höchste Aufnahme, bester Ø (501), kürzestes Leg (Darts), höchster Checkout, längster Streak.
- Tabellenansicht-Toggle (Icon-Button „Tabelle“) unter dem Chart für die Rohwerte.

---

### 4.9 Konto-Blatt (Phase H, nur PWA)
Ein Bottom-Sheet (`.ac-sheet`) mit einem Schritt pro Ansicht: E-Mail, Code, Benutzername, Datenfrage, Übersicht, Abmelden, Löschen. Je Schritt ein Hauptknopf. Meldungen stehen direkt unter dem Feld (`.ac-msg`, Rand in `--miss`, `role="alert"`). Codefeld groß und mittig (`.ac-code`, 26 px, Ziffern-Tastatur, `one-time-code`). Status mit dem vorhandenen `.sync`-Punkt. Gehört das Profil schon zu einem anderen Konto, ist „Eigenes Profil“ der Hauptknopf.

## 5. Dartboard-Komponente

### Geometrie (Steel-Board, mm, Ursprung = Bull-Mitte, viewBox -214…214)
| Ring | innen | außen |
|---|---|---|
| Bull (50) | 0 | 6.35 |
| Outer Bull (25) | 6.35 | 15.9 |
| Single innen | 15.9 | 99 |
| Triple | 99 | 107 |
| Single außen | 107 | 162 |
| Double | 162 | 170 |
| Zahlenring (Text) | r = 192 | – |
| Rand | – | 214 |

- Reihenfolge im Uhrzeigersinn ab oben: 20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5. Segment i hat Mittelwinkel i·18° (0° = oben, im Uhrzeigersinn), Grenzen ±9°.
- Punkt: `x = r·sin(θ)`, `y = −r·cos(θ)`.
- Ringsektor-Pfad: `M außen(a0) A r1 r1 0 0 1 außen(a1) L innen(a1) A r0 r0 0 0 0 innen(a0) Z`.
- Farben: gerade i (20, 18, 13, …) → Single schwarz `#1B1D1C`, D/T rot `#C8372D`; ungerade i (1, 4, 6, …) → Single creme `#E9DFC6`, D/T grün `#1F7A4D`. Outer Bull grün, Bull rot. Drähte `#9AA19D` 0.9mm. Rand `#161A18` mit 2mm Linie `#2A302D`. Zahlen Barlow Condensed 700, 26 Einheiten, `#EDE6D3`.
- `geometry:'schematic'` (für Heatmaps): Bull 11, Outer 24, Triple 82–106, Double 136–170 → Ringe gut antippbar/sichtbar.
- Heatmap-Rampe (sequenziell, ein Farbton Messing, dunkel→hell, 5 Stufen): `#4A3A22, #6E5020, #A0701F, #D69A2A, #F5C451`. Keine Daten: `#262B29`/`#2E3432` abwechselnd. Für Light-Theme `heatRamp` übergeben: `#F3E3C0, #E6C17A, #C99434, #9C6A12, #6B4508` und `colors:{noData:'#E3DDD0', noDataAlt:'#D8D1C2', rim:'#EFEAE0', numbers:'#1A1F1D', wire:'#B9B1A1'}`.
- Segment-IDs: `S20`, `D20`, `T20`, `OB`, `BULL` (beide Single-Flächen tragen `S20`).

### Funktion (getestet, Screenshot `board.png`)
```js
/* drawBoard(svg, opts) – Steel-Dartboard als inline SVG (Einheit: mm, Ursprung = Bull-Mitte) */
const BOARD = {
  order: [20,1,18,4,13,6,10,15,2,17,3,19,7,16,8,11,14,9,12,5],
  // schematic: übertriebene Ringe für Heatmaps (Doppel-/Triple-Quote gut sichtbar)
  schematic: { bull: 11, outerBull: 24, tripleIn: 82, tripleOut: 106, doubleIn: 136, doubleOut: 170, numbers: 192, rim: 214 },
  r: { bull: 6.35, outerBull: 15.9, tripleIn: 99, tripleOut: 107, doubleIn: 162, doubleOut: 170, numbers: 192, rim: 214 }
};
function drawBoard(svg, opts = {}) {
  const NS = 'http://www.w3.org/2000/svg';
  const o = Object.assign({
    geometry: 'real',         // 'real' (Steel-Maße in mm) | 'schematic'
    mode: 'classic',          // 'classic' | 'heatmap' | 'mono'
    heat: {},                 // { 'D20': 0.42, 'T19': 0.1, 'S5': 0.3, 'OB': .., 'BULL': .. } Werte 0..1, fehlend = keine Daten
    heatRamp: null,           // function(v)->css color; default: Amber-Rampe
    numbers: true, wire: true,
    highlight: [],            // z.B. ['D16'] – bekommt Outline + Puls
    onSelect: null,           // function(id, el) – macht Segmente klickbar
    colors: {}
  }, opts);
  const c = Object.assign({
    black: '#1B1D1C', cream: '#E9DFC6', red: '#C8372D', green: '#1F7A4D',
    wire: '#9AA19D', rim: '#161A18', rimLine: '#2A302D', numbers: '#EDE6D3', noData: '#262B29', noDataAlt: '#2E3432'
  }, o.colors);
  const ramp = o.heatRamp || (v => {
    // sequenziell, ein Farbton (Amber), dunkel -> hell; 5 Stufen
    const steps = ['#4A3A22','#6E5020','#A0701F','#D69A2A','#F5C451'];
    return steps[Math.min(4, Math.floor(v * 5))];
  });
  const R = o.geometry === 'schematic' ? BOARD.schematic : BOARD.r;
  while (svg.firstChild) svg.removeChild(svg.firstChild);
  svg.setAttribute('viewBox', `${-R.rim} ${-R.rim} ${R.rim*2} ${R.rim*2}`);
  svg.setAttribute('role', 'img');
  const pt = (r, deg) => { const a = deg * Math.PI / 180; return [+(r*Math.sin(a)).toFixed(3), +(-r*Math.cos(a)).toFixed(3)]; };
  const sector = (r0, r1, a0, a1) => {
    const [x0,y0] = pt(r1,a0), [x1,y1] = pt(r1,a1), [x2,y2] = pt(r0,a1), [x3,y3] = pt(r0,a0);
    return `M${x0} ${y0}A${r1} ${r1} 0 0 1 ${x1} ${y1}L${x2} ${y2}A${r0} ${r0} 0 0 0 ${x3} ${y3}Z`;
  };
  const el = (tag, attrs, parent = svg) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); parent.appendChild(e); return e; };
  const fillFor = (id, base, i) => {
    if (o.mode === 'heatmap') { const v = o.heat[id]; return v == null ? (i % 2 ? c.noDataAlt : c.noData) : ramp(Math.max(0, Math.min(1, v))); }
    if (o.mode === 'mono') return i % 2 ? c.noDataAlt : c.noData;
    return base;
  };
  el('circle', { r: R.rim - 1, fill: c.rim, stroke: c.rimLine, 'stroke-width': 2 });
  const g = el('g', { 'stroke': o.wire ? c.wire : 'none', 'stroke-width': o.wire ? 0.9 : 0, 'stroke-linejoin': 'round' });
  const segs = [];
  BOARD.order.forEach((n, i) => {
    const a0 = i*18 - 9, a1 = i*18 + 9, dark = i % 2 === 0;
    const single = dark ? c.black : c.cream, ring = dark ? c.red : c.green;
    const rings = [
      ['D'+n, R.doubleIn, R.doubleOut, ring],
      ['S'+n, R.tripleOut, R.doubleIn, single],
      ['T'+n, R.tripleIn, R.tripleOut, ring],
      ['S'+n, R.outerBull, R.tripleIn, single]
    ];
    rings.forEach(([id, r0, r1, base], k) => {
      const p = el('path', { d: sector(r0, r1, a0, a1), fill: fillFor(id, base, i), 'data-seg': id }, g);
      segs.push(p);
    });
    if (o.numbers) {
      const [x, y] = pt(R.numbers, i*18);
      const t = el('text', { x, y, 'text-anchor': 'middle', 'dominant-baseline': 'central', fill: c.numbers,
        'font-family': "'Barlow Condensed', system-ui, sans-serif", 'font-weight': 700, 'font-size': 26, 'pointer-events': 'none' });
      t.textContent = n;
    }
  });
  el('circle', { r: R.outerBull, fill: fillFor('OB', c.green, 0), 'data-seg': 'OB' }, g);
  el('circle', { r: R.bull, fill: fillFor('BULL', c.red, 1), 'data-seg': 'BULL' }, g);
  // Highlights
  o.highlight.forEach(id => g.querySelectorAll(`[data-seg="${id}"]`).forEach(p => {
    const h = p.cloneNode(); h.setAttribute('fill', 'none'); h.setAttribute('stroke', '#F5C451'); h.setAttribute('stroke-width', 4);
    h.setAttribute('class', 'seg-hl'); h.removeAttribute('data-seg'); h.setAttribute('pointer-events', 'none'); svg.appendChild(h);
  }));
  if (o.onSelect) {
    svg.style.cursor = 'pointer';
    svg.addEventListener('click', e => { const s = e.target.closest('[data-seg]'); if (s) o.onSelect(s.dataset.seg, s); });
  }
  // Titel für Screenreader/Tooltips im Heatmap-Modus
  if (o.mode === 'heatmap') segs.concat([...g.querySelectorAll('circle[data-seg]')]).forEach(p => {
    const v = o.heat[p.dataset.seg]; const t = document.createElementNS(NS, 'title');
    t.textContent = `${p.dataset.seg}: ${v == null ? 'keine Daten' : Math.round(v*100) + ' %'}`; p.appendChild(t);
  });
  return { segments: segs, ramp };
}
```

Verwendung:
```js
drawBoard(svgEl);                                                   // klassisch
drawBoard(svgEl, { highlight:['D16'] });                            // Ziel markieren (Doppel-Training)
drawBoard(svgEl, { mode:'heatmap', geometry:'schematic', heat:{ D20:.42, D16:.61, BULL:.1 } });
drawBoard(svgEl, { onSelect:(id)=>addDart(id) });                   // optional: Eingabe per Board-Tap
```

---

## 6. Barrierefreiheit & Details
- Alle Icon-Buttons mit `aria-label`; Segmented/Multiplikator mit `aria-pressed`; Nav mit `aria-current`.
- Fokus-Ring: 2px brass, Offset 2px.
- Eingaben auch per Hardware-Tastatur (Desktop): Ziffern, Enter = OK, Backspace = Undo, `s/d/t` = Multiplikator.
- Toasts statt `alert`: unten über dem Deck, surface-2, 14px, 2.5s.
- Zahlenformat deutsch (`toLocaleString('de-DE', {maximumFractionDigits:1})` → „47,3“).
