# UX-/Design-Review Oche – Lead Product Design

Grundlage: eigener Durchlauf mit Playwright (390×844, dpr 1, Touch; Dark + Light; zusätzlich 844×390 Quer und 1024×768 Tablet). Skripte und Screenshots in `/tmp/claude-0/s/054306745619/scratchpad/team/review/ux/` (Dateinamen unten in Klammern). Keine Konsolenfehler im ganzen Durchlauf.

**Gesamturteil:** Die Optik („Chalker bei Nacht“) ist eigenständig und hochwertig: großer Rest, saubere Dart-für-Dart-Tastatur, Bot-Zug mit Mini-Board (30), gute Ergebnis-Screens, Touch-Ziele ≥ 44 px, fast alle Buttons mit Namen für Screenreader. Was zur Veröffentlichung fehlt: (1) ein Einstieg, der Gelegenheitsspieler und Liga-Spieler gleich gut abholt, (2) eine Spiel-Ansicht, die auch quer, auf dem Tablet und aus 2–3 m funktioniert, (3) weniger Unterbrechungen bei der Eingabe und (4) Momente, die Spaß machen (180, Checkout, Sieg). Heute wirkt die App wie eine sehr gute Trainings-App, die Multiplayer „auch kann“. DartCounter und Co. sind beim schnellen Spielen stärker.

---

## Priorisierte Punkte

### P0 – muss vor Veröffentlichung

**UX-01 · P0 · Querformat und Tablet sind im Spiel unbrauchbar** · Aufwand M
- Problem: Bei 844×390 (Handy quer, typisch im Ständer neben dem Board) sind der Rest **und** die Bestätigen-Taste nicht zu sehen. Man sieht nur Kopf und Tastatur, die ✓-Taste ist abgeschnitten (`16-x01-landscape.png`). Bei 1024×768 (Tablet am Oche) gibt es nur eine 480-px-Spalte mit viel leerem Rand; das Label „Ø 3-Dart“ wird von der Tastatur überdeckt (`17-x01-tablet.png`). In `style.css` gibt es nur `@media (min-width:600px)` (Zeile 590, nur Rahmen) und Höhen-Regeln, keine Regel für Querformat.
- Vorschlag: `@media (orientation:landscape) and (min-aspect-ratio:4/3)` mit zwei Spalten (siehe Skizze B). Links Anzeige: Rest, Checkout-Weg, Spielerkarten. Rechts die Tastatur mit fester Höhe von 100dvh. Gleiches Layout ab 768 px Breite für Tablets. Die Bottom-Nav im Spiel ist ohnehin ausgeblendet, also nichts zu verschieben.

**UX-02 · P0 · Bildschirm geht während des Spiels aus** · Aufwand S
- Problem: Weder `navigator.wakeLock` noch ein Ersatz kommen im Code vor (grep: 0 Treffer). Auf dem iPhone ist Auto-Sperre meist 30 s; zwischen Aufnahmen und beim Pfeile-Ziehen geht das Display aus. Dann: entsperren, Face ID, App suchen. Das ist der häufigste Grund, warum Scorer-Apps sofort gelöscht werden.
- Vorschlag: Beim Start jedes Spiels `navigator.wakeLock.request('screen')` aufrufen. Bei `visibilitychange` neu anfordern, beim Ergebnis-Screen freigeben. Schalter in den Einstellungen: „Display anlassen im Spiel“ (Standard An). Safari kann das seit 16.4; im Homescreen-Modus erst seit iOS 18.4 zuverlässig. Also zusätzlich im Hinweis-Text erwähnen.

**UX-03 · P0 · Kein Onboarding, Start-Screen setzt nur auf den Level-Pfad** · Aufwand M
- Problem: Beim ersten Start landet man direkt auf „Guten Abend · OCHE“. Ohne Namen gibt es keine Anrede; ganz oben steht „0 Tage · 0/900 · Heute 0/150“ (drei Nullen ohne Erklärung). Die große Karte zeigt nur „Level 1 · Scoring“ (`01-first.png`). Wer einfach 501 mit Freunden spielen will, findet Multiplayer und Bot erst nach dem Scrollen als 5./6. Kachel (`36-home-tall-light.png`) oder im Tab „Training“ unter der Zeile „Freies Spiel ohne Level-Druck“. Ein Liga-Spieler muss außerdem selbst merken, dass er die Einstufung machen sollte, sonst startet er bei „26 Punkte mit 3 Darts“.
- Vorschlag: 3 Schritte im Vollbild, jederzeit überspringbar (siehe Skizze A):
  1. „Was willst du?“ – Trainieren / Mit Freunden spielen / Gegen Bot.
  2. „Wie spielst du?“ – Einsteiger (Ø < 30) / Hobby (30–50) / Verein-Liga (50–70) / Stark (70+). Setzt das Start-Level (oder bietet direkt die Einstufung an) und die Bot-Stärke vor.
  3. Name und Eingabe-Art (Summe / Dart für Dart), mit Mini-Animation der beiden Arten.

  Das Ziel aus Schritt 1 bestimmt die große Karte auf dem Start-Screen (siehe UX-04). Danach führt ein Coach-Hinweis über die Spiel-Tastatur (Chips, ✓, Undo, „lange halten = Triple“), aber nur beim ersten Spiel.

**UX-04 · P0 · Informationsarchitektur: „Spielen“ ist versteckt, „Training“ ist überladen** · Aufwand M
- Problem: Die Nav heißt Start / Pfad / Training / Statistik. Multiplayer und Bot liegen im Tab „Training“ (`08-train.png`, ui1.js:352 „Freies Spiel ohne Level-Druck“), der zehn gleich gewichtete Karten untereinander zeigt. Der Start-Screen wiederholt sechs davon als „Schnellstart“-Kacheln (ui1.js:197), aber in anderer Reihenfolge. Klicks bis zum ersten Wurf in einem 501 gegen einen Freund: Training → Multiplayer → Name tippen → Dazu → scrollen → Match starten = 6 Schritte plus Tastatur.
- Vorschlag: Die Nav wird **Start · Spielen · Training · Statistik**. Der Pfad wandert in den Start-Screen (große Karte „Nächstes Level“ plus Link „Ganzer Pfad“), denn er ist der Kern des Trainings und braucht keinen eigenen Tab neben „Training“.
  - „Spielen“ = X01-Match (lokal, Gäste, Bots) mit **zuletzt benutzten Spielern als Chips** und einem Button „Wie letztes Mal“.
  - „Training“ = die acht Drills, gruppiert in drei Abschnitte (Scoring · Doppel & Finish · Kopf/Quiz) statt Filter-Tabs plus Liste.
  - Schnellstart auf dem Start-Screen zeigt nur noch die **3 zuletzt gespielten** Modi mit letzter Einstellung, kein festes 6er-Raster mit „noch nicht gespielt“.

**UX-05 · P0 · Zu viele Dialoge bei der Eingabe („Darts aufs Doppel?“)** · Aufwand M
- Problem: Nach jeder Aufnahme mit möglichem Doppel kommt ein Pflicht-Dialog (ui2.js:474–487), z. B. Rest 81 → 41 geworfen (`15-x01-after-dblchance.png`) oder 121 → 81 geworfen (`24-mp-dblq.png`). Beim Checkout kommt zusätzlich „Gecheckt! – Darts aufs Doppel 1/2“, sogar im Dart-für-Dart-Modus, wo die App die Darts kennt (`31-checkout-dlg-light.png`). Im Multiplayer bremst das bei jeder Übergabe und verdeckt die Spielerkarten. Hobby-Spieler interessiert die Doppelquote meist nicht. Die ✓-Taste wird in der Hektik zum Zwei-Schritt-Vorgang.
- Vorschlag:
  1. Einstellung **„Doppelquote erfassen: Genau / Nur beim Checkout / Aus“**. Standard „Nur beim Checkout“ für Hobby, „Genau“ für Liga (aus Onboarding-Schritt 2).
  2. Statt Modal eine **Zeile direkt über der Tastatur** (siehe Skizze C) mit vorausgewähltem wahrscheinlichstem Wert. Sie wird beim nächsten Tastendruck automatisch übernommen, Antippen ändert den Wert. Kein Abdunkeln, kein „Zurück“.
  3. Im Dart-für-Dart-Modus nie fragen, sondern aus den Segmenten ableiten (ein Treffer auf ein Doppel zählt als Doppel-Dart). Fragen nur, wenn ein Single auf einem Doppel-Rest geworfen wurde („war das ein Doppel-Versuch?“), und auch das nur über die Inline-Zeile.
  4. Gäste-Spieler im Multiplayer nie fragen, ihre Doppelquote fließt nirgends ein.

### P1 – sollte

**UX-06 · P1 · Löschen und Undo teilen sich eine Taste mit demselben Symbol** · Aufwand S
- Problem: `g.del` (ui2.js:374) löscht eine Ziffer, wenn etwas eingetippt ist, sonst nimmt es die **letzte Aufnahme zurück**. Beides zeigt das Undo-Pfeil-Icon. Wer „140“ mit dreimal Tippen löscht und einmal zu viel tippt, nimmt still die vorherige Aufnahme zurück. Es gibt keinen Toast und kein Rückgängig dafür (getestet: 100 eingetragen → Undo → Rest 501, `#layer` leer).
- Vorschlag: Zwei Zustände sichtbar machen. Ist etwas eingetippt, zeigt die Taste ⌫ (Backspace-Icon). Ist das Feld leer, zeigt sie Undo mit Mini-Label „100 zurück“. Nach einer zurückgenommenen Aufnahme kommt ein Toast „Aufnahme 100 zurückgenommen · Wiederherstellen“ (5 s).

**UX-07 · P1 · Keine Erfolgs-Momente bei 180, High-Finish, Sieg** · Aufwand M
- Problem: Nach einer 180 springt nur der Rest weiter (`27-180-moment.png`). Es gibt kein Banner, keine Vibration auf dem iPhone (`navigator.vibrate` gibt es in iOS-Safari nicht, core.js:73) und keinen Ton. Das Checkout-Ergebnis zeigt das Finish nicht („Fertig! 501“, Checkout „33 %“, aber nicht „40 mit D10“; `32-x01-result-light.png`). Der Sieg-Screen ist ordentlich, aber statisch (`26-mp-result.png`). Konkurrenz-Apps leben von diesen Momenten.
- Vorschlag: Ein Overlay „ONE HUNDRED AND EIGHTY“ (Barlow 800, Messing, 1,2 s, Kreide-Staub-Partikel in Canvas, bei `prefers-reduced-motion` nur Einblendung). Varianten: „TON+“ ab 100 (dezent), „CHECKOUT 121“ mit Weg-Chips, „HIGH FINISH“ ab 100. Auf dem Ergebnis-Screen das Finish groß als Karte („Checkout 40 · S20 D10 · 2 Darts“) und einen Vergleich „Ø 88,4 – dein bestes 501 diese Woche“. Ton über WebAudio (kurzer „Thock“ pro Eingabe, Fanfare bei 180) mit Schalter in den Einstellungen. Darauf baut später der gewünschte Caller auf (Basis: `speechSynthesis` mit deutscher Stimme, eigene Aufnahmen per MediaRecorder in IndexedDB).

**UX-08 · P1 · Der gerade geworfene Wert ist kaum sichtbar** · Aufwand S
- Problem: Solo steht die letzte Aufnahme nur in der dünnen Zeile „#3 · 180 · Rest 81“, die die Tastatur halb abschneidet (`14-x01-81.png`). Darunter ist nur ein Eintrag zu sehen. Im Multiplayer steht „Lisa: 81“ in 14 px unter dem Eingabefeld (`23-mp-mid.png`). Wer nach dem Pfeile-Ziehen zurückkommt, sieht nicht, ob die Eingabe stimmt.
- Vorschlag: Nach Bestätigen 1,5 s lang den geworfenen Wert groß über dem Rest einblenden („−180“, fliegt in den Rest). Danach bleibt eine Chip-Leiste „Letzte: 100 · 140 · 180“ (horizontal, max. 5) unter dem Rest. Die abgeschnittene History-Zeile entfällt.

**UX-09 · P1 · Lesbarkeit aus 2–3 m: Großanzeige fehlt** · Aufwand M
- Problem: Der Solo-Rest hat 128 px Schrift (≈ 105 px Ziffernhöhe), das ist gut. Im Multiplayer ist der Rest in der Karte nur halb so groß, der Rest des Gegners grau mit niedriger Deckkraft (`23-mp-mid.png`). Der Checkout-Weg steht in 12–14-px-Chips, die man vom Oche (2,37 m) nicht lesen kann. Gerade das braucht man aber beim nächsten Wurf.
- Vorschlag: Ein Tipp auf den Rest schaltet die **Großanzeige** um. Dann gibt es nur Rest (≈ 40 % der Höhe) plus Checkout-Weg in 40-px-Chips, die Tastatur fährt ein. Ein Tipp irgendwo holt sie zurück. Im Querformat (UX-01) ist das die linke Spalte. Bei 2 Spielern auch den Rest des Gegners voll deckend (Farbe chalk-2), aktiv nur über Rahmen und „WIRFT“-Pill markieren.

**UX-10 · P1 · Automatischer Wechsel zu Dart-für-Dart ohne Ankündigung** · Aufwand S
- Problem: Bei Rest ≤ 40 schaltet die Tastatur von „Summe“ auf „Dart für Dart“ um (ui2.js:58). Im Multiplayer passiert das plötzlich mitten in der Übergabe (`24c.png`), die Ziffern-Tastatur ist weg. Wer 3 Darts auf D20 summiert eintippen will („0“ für alle vorbei), sucht die Ziffern.
- Vorschlag: Beim ersten Mal ein Toast „Im Finish: Dart für Dart – genauer für deine Doppelquote · Immer Summe“. Einstellung „Im Finish automatisch Dart für Dart: An/Aus“. Pro Spieler merken, ob er manuell zurückgeschaltet hat.

**UX-11 · P1 · Multiplayer-Setup: Start-Button unter dem Falz, Spieler nicht gemerkt** · Aufwand S
- Problem: „Match starten“ liegt bei 844 px Höhe unter der Bottom-Nav und muss gescrollt werden (`19-mp-setup-full.png`). Der Text „Mindestens 2 Spieler – Gast oder Bot hinzufügen“ steht ganz unten. Für jedes neue Match tippt man die Namen neu.
- Vorschlag: Ein Sticky-Footer mit Zusammenfassung „501 · Best of 3 · Double-Out“ und dem Button „Match starten“ (deaktiviert mit Grund). Darüber eine Chip-Zeile der letzten 6 Gegner („+ Lisa“, „+ Bot Liga“). Selten genutzte Optionen (Double-In, Sets, Anwurf) unter „Mehr Optionen“ einklappen.

**UX-12 · P1 · „Rang 0 · 0 XP“ und unerklärte Zähler** · Aufwand S
- Problem: `rank = floor(sqrt(xp/100))` (core.js:490) liefert stundenlang „Rang 0“ (nach 3 Spielen weiterhin, `26-mp-result.png`, `32-…`). In den Einstellungen steht „Rang 0 · 0 XP“ (ui1.js:463). Die Pills „0 Tage · 0/900 · Heute 0/150“ haben keine Beschriftung. 900 sind die Sterne, 150 die Darts des Tagesziels, aber das erfährt man nicht.
- Vorschlag: Benannte Ränge mit Fortschrittsbalken („Kneipe I → Kneipe II: 40/100 XP“) und Start bei Rang 1. Die Pills tippbar machen und ein Bottom-Sheet mit Erklärung zeigen. Beschriftung im Pill: „🔥 0 Tage“ wird zu „Serie 0“, „Heute 0/150“ wird zu „Heute 0/150 Darts“ (Ring füllt sich).

**UX-13 · P1 · Statistik doppelt und ohne Verlauf vorne** · Aufwand M
- Problem: Im Überblick zeigt die Karriere-Karte Ø, Doppelquote, F9, Checkout, darunter wiederholen die 30-Tage-Kacheln dieselben Kennzahlen (`34-stats-light.png`). Der Trend (Hauptmotivation: „werde ich besser?“) kommt erst weit unten.
- Vorschlag: Oben ein großer Ø-Verlaufs-Chart (letzte 20 Sessions, Zeitraum-Umschalter direkt am Chart). Darunter 4 KPI-Kacheln mit Delta zum Vorzeitraum („Ø 88,4 ▲ 3,1“). Die Karriere-Werte als einklappbare Tabelle „Alle Zeiten“. Die Doppel-Heatmap prominent als zweite Karte.

**UX-14 · P1 · Statische „heiße“ Schnelltasten ohne Bedeutung** · Aufwand S
- Problem: 26/45/60 sind immer messing umrandet (`HOT_CHIPS`, ui2.js:371), für jeden Spieler gleich. Das sieht aus wie „empfohlen“ oder „ausgewählt“ und lenkt ab. 41/81/85 sind für einen Ø-80-Spieler selten. Auf dem Level-Screen fehlt BUST, solo ist er da. Das ist konsistent, aber erklärt sich nicht.
- Vorschlag: Die Chips **personalisieren** (die 9 häufigsten eigenen Aufnahmen der letzten 30 Tage, Start-Set nach Spielstärke aus dem Onboarding). Keine Hervorhebung. Im Finish-Bereich (Rest ≤ 170) die Chips durch „Rest checken“ (= Rest-Wert) und die Setup-Werte des Checkout-Wegs ersetzen.

**UX-15 · P1 · Ergebnis-Screens haben eine tote Mitte** · Aufwand S
- Problem: Level-Ergebnis (`06-level-result.png`) und 501-Ergebnis (`32-…`) haben 200–250 px Leerraum zwischen den Kacheln und den Buttons. Zugleich fehlen Inhalte wie Verlauf der Aufnahmen, Bestwert-Vergleich und Coach-Tipp.
- Vorschlag: In die Mitte ein Mini-Chart der Aufnahmen dieses Legs (Balken je Aufnahme, 100+/140+/180 farbig) plus eine Zeile Coach-Feedback („Erste 9 stark, ab Rest 170 Tempo raus – übe 121-Leiter“ mit Link zum Drill).

**UX-16 · P1 · Farbe allein trägt Bedeutung (Rot/Grün)** · Aufwand S
- Problem: T-Chips rot und D-Chips grün sind lesbar, weil „T“/„D“ draufsteht. Bei den Level-Zellen „ok/bad“ (ui2.js:122 ff.), der Doppel-Heatmap und dem Pfad-Status unterscheidet aber nur die Farbe. Bei Rot-Grün-Schwäche (ca. 8 % der Männer, und Darts ist männerlastig) fällt das weg. Die Ergebnis-Sterne sind `aria-hidden`, der Screenreader hört nur „Geschafft!“.
- Vorschlag: Zellen mit ✓/✕-Glyph. Heatmap zusätzlich mit Prozentzahl beim Antippen und einer Helligkeitsskala statt Rot→Grün. Sterne-Container mit `aria-label="3 von 3 Sternen"`. Beim Rest eine `aria-live`-Ansage „Rest 81, Vorschlag T19 D12“ (heute ist nur `#entry` live). Einstellung „Farbenblind-Modus“ (Blau/Orange statt Grün/Rot).

**UX-17 · P1 · Light-Theme wirkt braun und flach** · Aufwand S
- Problem: Messing im Light-Theme ist `#8A5A0B` und wird bei großen Flächen (Los-Geht's-Button, Level-Kreis, `33-…`/`36-home-tall-light.png`) zu Kakao-Braun. Auf Cremegrund entsteht ein „Holz“-Look, den design.md ausdrücklich verbietet.
- Vorschlag: Für Flächen einen helleren, gesättigten Messington (z. B. `#C98A12` mit Text `#1B1407`, Kontrast > 7:1). `#8A5A0B` nur für Text auf Hell. Karten einen Hauch kühler (`#FFFDF8`), damit der Screen nicht komplett beige ist.

### P2 – nice

**UX-18 · P2 · Level-HUD: Balken voll bei 0 Punkten** · Aufwand S
- Problem: Bei Level 1 (1 Aufnahme) ist die Fortschrittsleiste von Anfang an komplett messing (`04-level-game.png`), weil die einzige Zelle „now“ ist. Das liest sich als „100 % geschafft“.
- Vorschlag: Die „now“-Zelle als Umriss bzw. pulsierend statt gefüllt. Bei einer Aufnahme statt Zellen einen Punkte-Balken bis zum Ziel (0 → 26 → 31 → 36 mit Sternmarken).

**UX-19 · P2 · Pfad: 300 Knoten, wenig Orientierung** · Aufwand M
- Problem: Der Pfad scrollt endlos (`07-path.png`), Kapitel 2–6 sind sichtbar, aber gesperrt. Gesperrte Knoten zeigen nur ein Schloss, kein Inhalt. Neugier („was kommt?“) wird nicht bedient.
- Vorschlag: Kapitel als einklappbare Abschnitte mit Vorschau-Text („Kapitel 3 · Doppel-Druck – ab Ø 45 empfohlen“). Ein Sticky-Button „Zu meinem Level“. Gesperrte Knoten antippbar mit Vorschau statt nur Toast.

**UX-20 · P2 · Einstellungen fehlen typische Erwartungen** · Aufwand S
- Problem: Es fehlen Ton/Caller, Display an, Doppel-Abfrage (UX-05), Finish-Auto-Dart (UX-10), Farbenblind (UX-16), Linkshänder/Tastatur-Position, „Über / Hilfe / Regeln“. Name steht oben, Rang hat dort nichts zu suchen (`10-settings-full.png`).
- Vorschlag: Gruppen bilden: **Spiel** (Eingabe, Doppel-Abfrage, Auto-Dart, Checkout-Hilfe, Bull) · **Ton & Gerät** (Ton, Caller, Display an, Vibration nur Android) · **Darstellung** (Theme, Farbenblind, Großanzeige-Standard) · **Profil & Daten** · **Hilfe** (Regeln X01, Doppelquote erklärt, Version).

**UX-21 · P2 · Einhand-Bedienung: Spiel-Abbruch oben links** · Aufwand S
- Problem: Das ✕ oben links (44 px) ist mit dem Daumen schwer erreichbar. Die Tastatur ist gut erreichbar, aber der Modus-Umschalter liegt ganz oben im Deck. „Lange halten = Triple“ wird nur als Hinweis erklärt.
- Vorschlag: Die Tastatur-Spalten für Linkshänder spiegeln (✓ links unten). Den Modus-Umschalter als kleinen Toggle in die Kopfzeile verschieben und so 56 px für größere Ziffern-Tasten gewinnen. Für Triple/Double in Dart-für-Dart: Wischgeste nach oben = Triple, nach rechts = Double, als Option.

**UX-22 · P2 · Leer-Zustände nur textlich** · Aufwand S
- Problem: Statistik leer, „3-Dart-Schnitt · 30 Tage – Noch keine Aufnahmen“, „noch nicht gespielt“ auf 6 Kacheln (`01-first.png`, `09-stats-empty.png`). Das ergibt viel grauen Text und keine Handlung.
- Vorschlag: Jeder Leer-Zustand bekommt eine kleine Kreide-Illustration (Board-Outline, schon in `drawBoard` vorhanden) und einen Button („Erstes 501 spielen“). Die Kachel-Zeile „noch nicht gespielt“ entfällt durch UX-04.

---

## Layout-Skizzen

### A · Onboarding (3 Schritte, 390×844)
```
┌──────────────────────────────┐   ┌──────────────────────────────┐   ┌──────────────────────────────┐
│ ● ○ ○                Überspr.│   │ ○ ● ○                Überspr.│   │ ○ ○ ●                        │
│                              │   │                              │   │                              │
│   [Board-Outline, Glow]      │   │  WIE SPIELST DU?             │   │  WIE SOLL ICH DICH NENNEN?   │
│                              │   │                              │   │  ┌────────────────────────┐  │
│  WAS WILLST DU?              │   │ ┌──────────────────────────┐ │   │  │ Name                   │  │
│ ┌──────────────────────────┐ │   │ │ Einsteiger      Ø < 30   │ │   │  └────────────────────────┘  │
│ │ ◎ Besser werden          │ │   │ ├──────────────────────────┤ │   │                              │
│ │   Level-Pfad & Drills    │ │   │ │ Hobby          Ø 30–50   │ │   │  EINGABE                     │
│ ├──────────────────────────┤ │   │ ├──────────────────────────┤ │   │ ┌────────────┐┌────────────┐ │
│ │ 👥 Mit Freunden spielen  │ │   │ │ Verein/Liga    Ø 50–70   │ │   │ │  Summe     ││ Dart für   │ │
│ │   501 an einem Handy     │ │   │ ├──────────────────────────┤ │   │ │  [140]     ││ Dart [T20] │ │
│ ├──────────────────────────┤ │   │ │ Stark          Ø 70+     │ │   │ │ schnell    ││ genaue     │ │
│ │ ⚙ Gegen Bot              │ │   │ └──────────────────────────┘ │   │ └────────────┘│ Stats      │ │
│ └──────────────────────────┘ │   │  Weiß nicht → Einstufung     │   │               └────────────┘ │
│                              │   │                              │   │                              │
│ [        WEITER          ]   │   │ [        WEITER          ]   │   │ [      LOS GEHT'S        ]   │
└──────────────────────────────┘   └──────────────────────────────┘   └──────────────────────────────┘
```
Die Icons in der Skizze sind nur Platzhalter. Umgesetzt werden die vorhandenen SVG-Icons (`i-target`, `i-users`, `i-cpu`), keine Emojis.

### B · Spiel im Querformat / Tablet (844×390 bzw. 1024×768)
```
┌───────────────────────────────────────────┬─────────────────────────────────┐
│ ✕  501 · Leg 1 · Bo3          [Σ | 1·1·1] │  26   41   45   60   81   BUST   │
│                                           │  85  100  140  180               │
│   DU ▸ WIRFT                 Lisa         │ ┌───────┬───────┬───────┐        │
│  ┌───────────────────┐   ┌───────────┐    │ │   1   │   2   │   3   │        │
│  │      121          │   │   275     │    │ ├───────┼───────┼───────┤        │
│  │  T20  T11  D14    │   │ Ø 75,3    │    │ │   4   │   5   │   6   │        │
│  │  Ø 126,7 · 9 D    │   │ Legs 0    │    │ ├───────┼───────┼───────┤        │
│  └───────────────────┘   └───────────┘    │ │   7   │   8   │   9   │        │
│   Letzte: 100 · 140 · 180                 │ ├───────┼───────┼───────┤        │
│                                           │ │  ⌫/↶  │   0   │   ✓   │        │
└───────────────────────────────────────────┴─────────────────────────────────┘
   links 55 %: Anzeige (Rest ≥ 45 % der Höhe)     rechts 45 %: Deck, volle Höhe
```

### C · Inline-Doppelabfrage statt Modal (390×844, unterer Teil)
```
│                 40                       │   ← Rest, groß
│            [ D20 ]  oder 20 · D10        │
│   Letzte: 41                             │
├──────────────────────────────────────────┤
│ Darts aufs Doppel?  ( 0 )[ 1 ]( 2 )  ⓘ  │   ← vorausgewählt „1“, wird beim nächsten
├──────────────────────────────────────────┤     Tastendruck übernommen; kein Abdunkeln
│  26   41   45   60   81   BUST           │
│  …Tastatur unverändert…                  │
```
Nur sichtbar, wenn „Doppelquote erfassen = Genau“ ist und der Wurf ein Doppel möglich machte. Beim Checkout dieselbe Zeile mit „Darts gebraucht: 1 2 3“.

### D · Start-Screen nach UX-03/04 (390×844)
```
┌──────────────────────────────┐
│ Guten Abend, Max      ⚙     │
│ Serie 3 Tage · ★ 42 · ◔ 80/150 Darts
│ ┌──────────────────────────┐ │
│ │ SCHNELL SPIELEN          │ │  ← primär, falls Ziel „Spielen“
│ │ 501 · Du vs. Lisa · Bo3  │ │
│ │ [ ▶ WIE LETZTES MAL    ] │ │
│ │ Andere Spieler / Bot ›   │ │
│ └──────────────────────────┘ │
│ ┌──────────────────────────┐ │
│ │ NÄCHSTES LEVEL 37 ★★☆    │ │  ← primär, falls Ziel „Besser werden“
│ │ Doppel-Druck · D16 6/10  │ │
│ │ [ ▶ STARTEN ]  Pfad ›    │ │
│ └──────────────────────────┘ │
│ ZULETZT                      │
│ [501 Training] [Doppel] [121]│  ← nur gespielte Modi
│ Ø 30 Tage  ▁▂▃▃▅▄▆  58,2 ▲  │
├──────────────────────────────┤
│ Start  Spielen  Training  Statistik │
└──────────────────────────────┘
```

---

## Was gut ist und bleiben soll
- Großer Solo-Rest (128 px), Checkout-Chips mit T/D-Farbcode und Text-Kürzel, Alternativweg.
- Dart-für-Dart-Tastatur mit Single/Double/Triple-Leiste und Nachbar-Hinweis (`18-dart-mode.png`).
- Bot-Zug mit Mini-Board, „zielt auf T20“ und Schnell-Button (`30-bot-throwing.png`): das hat kaum eine Konkurrenz-App so.
- Match-Statistik-Tabelle mit Legende, Sterne-Animation beim Level, Bestätigung beim Abbrechen.
- Durchgehend benannte Buttons (0 unbenannte in Start/Pfad/Spiel), `focus-visible`-Stil vorhanden, `prefers-reduced-motion` berücksichtigt.
