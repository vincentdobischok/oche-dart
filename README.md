# DartPath – Dart-Training

App für **Android und iPhone** (Ordner `mobile/`), dazu eine Fassung im Browser zum Testen. Beide haben dieselbe Oberfläche aus `dev/src/` und laufen ohne Internet.

- **In die Stores, aufs eigene iPhone, Test-APK:** `dev/docs/store.md`
- **App bauen:** `cd mobile && npm ci && npm run bereit` (Node 24), dann `cd android && ./gradlew assembleProbe`. Auf GitHub baut und testet `mobile.yml` beide Fassungen; `store.yml` signiert sie.

Der Rest dieser Seite beschreibt die Fassung im Browser (PWA).

## Installieren

**iPhone (Safari)**
1. Seite in **Safari** öffnen (nicht Chrome oder die In-App-Browser).
2. Unten auf **Teilen** (Quadrat mit Pfeil) tippen.
3. **Zum Home-Bildschirm** wählen und **Hinzufügen**.
4. DartPath jetzt über das Icon starten. Dann läuft die App im Vollbild, ohne Browserleiste.

**Android (Chrome)**
1. Seite in **Chrome** öffnen.
2. Oben rechts auf **⋮** und dann **App installieren** (bzw. „Zum Startbildschirm hinzufügen“).
3. Bestätigen. Das Icon liegt danach im App-Drawer und auf dem Homescreen.

## Updates

1. Alles bauen: `dev/tools/build_all.sh`
   (baut `dev/dist/artifact.html` aus `dev/src/`, daraus `index.html` und `sw.js` mit neuer Cache-Version im Repo-Root).
2. Testen: `dev/test/run_all.sh` (Playwright/Chromium; `quick` ohne die langen UX-Matrizen). Die CI auf GitHub macht dasselbe.
3. Committen und pushen (GitHub Pages).
4. Beim nächsten Öffnen mit Internet lädt die App die neue Version im Hintergrund. Oben erscheint
   **„Neue Version – tippen zum Aktualisieren“**, aber nie während eines laufenden Spiels.

Vor der öffentlichen Freigabe: `dev/tools/release_check.sh` und die Checkliste `dev/docs/veroeffentlichung.md`.

Optional für `dev/pwa/build-pwa.py`: `--src <pfad>` für eine andere Quelldatei, `--refresh-fonts`, um die Schriften neu zu laden.
Manifest-Screenshots neu erzeugen: `node dev/tools/shots.js`.

## Deine Daten

- Ohne Konto liegen alle Trainingsdaten **nur auf diesem Gerät** (im Speicher der App bzw. des Browsers). Mit dem freiwilligen Konto liegt der Stand
  des Profils zusätzlich auf einem Server (Supabase) und ist auf allen Geräten gleich. Einrichtung: `dev/docs/konten-setup.md`.
- App löschen oder Website-Daten leeren heißt: Daten weg.
- **Backup:** In der App unter **Einstellungen → Daten → Backup speichern**. Je nach Gerät öffnet sich das Teilen-Menü
  (Dateien, Mail, AirDrop) oder die Datei wird heruntergeladen. Die App erinnert daran, wenn länger kein Backup gemacht wurde.
  Zurückspielen unter **Einstellungen → Daten → Datei wählen** (oder Text einfügen). Vor Import und Zurücksetzen legt die App
  eine Sicherung an, die sich über **Rückgängig** sofort wiederherstellen lässt.
- **Alles exportieren oder löschen:** Einstellungen → Daten. Ein Konto löschst du unter Einstellungen → Konto → Verwalten.
- iPhone und Android sind getrennte Speicher. Zum Umziehen auf ein anderes Gerät nimmst du Backup und Import.
- Im normalen Safari-Tab kann iOS Website-Daten nach 7 Tagen ohne Nutzung löschen. Deshalb DartPath zum Home-Bildschirm hinzufügen.

## Dateien

| Datei | Zweck |
|---|---|
| `index.html` | App (gebaut, nicht direkt bearbeiten) |
| `impressum.html`, `datenschutz.html`, `nutzungsbedingungen.html`, `konto-loeschen.html` | Rechtsseiten (gebaut aus `dev/pwa/recht/` und `dev/pwa/betreiber.json`; zurzeit Entwürfe) |
| `manifest.webmanifest` | Name, Icons, Shortcuts, Screenshots (Vorlage: `dev/pwa/manifest.webmanifest`) |
| `sw.js` | Service Worker (Offline-Cache, Updates; Vorlage: `dev/pwa/sw.js`) |
| `icon.svg`, `icon-*.png`, `apple-touch-icon.png`, `favicon-32.png` | Icons |
| `fonts/` | Barlow und Barlow Condensed lokal (woff2), Lizenz in `fonts/OFL.txt` |
| `screenshots/` | Bilder für den Installationsdialog (nicht im Offline-Cache) |
| `mobile/` | App für Android und iPhone (Capacitor): Projekte, Kennung und Version (`app.json`), Rauchtests (`test/`), Store-Bilder (`store/`) |
| `dev/` | Quellcode (`src/`), Daten, Build (`tools/`, `pwa/`), Tests (`test/`, `qa/`), Konzepte (`docs/`) |
| `.nojekyll` | GitHub Pages liefert die Dateien unverändert aus |
