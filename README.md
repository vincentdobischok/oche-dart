# Oche – Dart-Training (PWA)

Installierbare Version der Dart-Trainings-App. Läuft nach dem ersten Öffnen komplett offline.

## Installieren

**iPhone (Safari)**
1. Seite in **Safari** öffnen (nicht Chrome oder die In-App-Browser).
2. Unten auf **Teilen** (Quadrat mit Pfeil) tippen.
3. **Zum Home-Bildschirm** wählen und **Hinzufügen**.
4. Oche jetzt über das Icon starten. Dann läuft die App im Vollbild, ohne Browserleiste.

**Android (Chrome)**
1. Seite in **Chrome** öffnen.
2. Oben rechts auf **⋮** und dann **App installieren** (bzw. „Zum Startbildschirm hinzufügen“).
3. Bestätigen. Das Icon liegt danach im App-Drawer und auf dem Homescreen.

## Updates

1. Neue App-Version bauen: `python3 tools/build-pwa.py`
   (liest `/home/user/dartapp/index.html`, schreibt `index.html` und setzt die Cache-Version in `sw.js` automatisch).
2. Den Ordner auf GitHub Pages hochladen (committen und pushen).
3. Beim nächsten Öffnen mit Internet lädt die App die neue Version im Hintergrund. Unten erscheint
   **„Neue Version – tippen zum Aktualisieren“**. Antippen, dann lädt die App neu.

Optional: `--src <pfad>` für eine andere Quelldatei, `--refresh-fonts`, um die Schriften neu zu laden.

## Deine Daten

- Alle Trainingsdaten liegen **nur auf diesem Gerät** (im Speicher der App bzw. des Browsers). Es gibt keine Cloud und keinen Server.
- App löschen oder Website-Daten leeren heißt: Daten weg.
- **Backup:** In der App unter **Einstellungen → Export als Text** kopieren und irgendwo sichern (Notizen, Mail an dich selbst).
  Zurückspielen geht unter **Einstellungen → Import per Einfügen**.
- iPhone und Android sind getrennte Speicher. Zum Umziehen auf ein anderes Gerät nimmst du Export und Import.

## Dateien

| Datei | Zweck |
|---|---|
| `index.html` | App (gebaut, nicht direkt bearbeiten) |
| `manifest.webmanifest` | Name, Icons, Vollbild |
| `sw.js` | Service Worker (Offline-Cache, Updates) |
| `icon.svg`, `icon-*.png`, `apple-touch-icon.png`, `favicon-32.png` | Icons |
| `fonts/` | Barlow und Barlow Condensed lokal (woff2) |
| `tools/build-pwa.py` | Build-Skript |
| `.nojekyll` | GitHub Pages liefert die Dateien unverändert aus |
