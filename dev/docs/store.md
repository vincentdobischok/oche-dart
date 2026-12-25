# DartPath in die App-Stores – Schritt für Schritt

Stand: 25. Dezember 2026. Für dich mit **iPhone und Windows-PC**, ohne Mac.
Das ist keine Rechts- oder Steuerberatung. **(prüfen)** heißt: Wir haben es nur in Suchergebnissen gesehen, nicht auf der Originalseite. Lies es dort nach, bevor du dich darauf verlässt.

**Wo stehe ich?** `dev/tools/release_check.sh store` zeigt, was vor dem Store noch fehlt.

| Teil | Was du brauchst | Kosten |
|---|---|---|
| A. App auf dein iPhone | Apple-Entwicklerkonto | 99 $ im Jahr |
| B. Test auf einem Android-Handy | nur GitHub | nichts |
| C. Google Play | Google-Play-Konto, 12 Tester | 25 $ einmalig |

## Vorher: zwei Dinge, die sich später nicht mehr ändern lassen
- [ ] **Name.** Erst „DartPath“ endgültig prüfen (`veroeffentlichung.md`, Schritt 0).
- [ ] **App-ID.** Sie steht in `mobile/app.json` und heißt jetzt `com.dartpath.app`. Nach dem ersten Hochladen ist sie **für immer fest**, bei Apple und bei Google. Gefällt sie dir nicht, ändere sie **jetzt**. Eine eigene Domain brauchst du dafür nicht.

Die Testfassung hat eine eigene ID (`com.dartpath.app.test`). Sie läuft neben der Store-App und teilt keine Daten mit ihr.

---

## A. DartPath auf dein iPhone (ohne Mac)
Apple lässt Apps nur mit Entwicklerkonto auf iPhones. Der Weg heißt **TestFlight**. Den Mac leiht uns GitHub.

### A1. Entwicklerkonto
1. Du musst volljährig sein und die Zwei-Faktor-Anmeldung für deinen Apple Account nutzen.
2. Lade auf dem iPhone die App **Apple Developer**, melde dich an, tippe auf „Account“ → „Enroll“. Als **Individual** (Einzelperson) anmelden.
3. Ausweis bereithalten, 99 $ im Jahr bezahlen. Die Prüfung kann ein paar Tage dauern.
4. Im Store steht später dein **richtiger Name** als Verkäufer.

### A2. App-ID anlegen
1. Am PC: [developer.apple.com/account](https://developer.apple.com/account) → **Identifiers** → **+** → **App IDs** → **App**.
2. Description: `DartPath`. Bundle ID: **Explicit**, `com.dartpath.app`. Sonst nichts ankreuzen. → Register.
3. Unter **Membership details** steht deine **Team ID** (10 Zeichen). Notieren.

### A3. App in App Store Connect anlegen
1. [appstoreconnect.apple.com](https://appstoreconnect.apple.com) → **Apps** → **+** → **New App**.
2. Platform iOS, Name `DartPath`, Sprache Deutsch, Bundle ID `com.dartpath.app`, SKU `dartpath`.

### A4. Schlüssel für GitHub
1. App Store Connect → **Users and Access** → **Integrations** → **App Store Connect API** → Team Keys → **+**.
2. Name `GitHub`, Zugriff **Admin**. (Damit darf GitHub das Zertifikat bei Apple selbst anlegen. Du musst keins erstellen.)
3. **Issuer ID** und **Key ID** notieren, die Datei `AuthKey_….p8` herunterladen. **Das geht nur einmal.** Bewahre sie im Passwort-Manager auf, nie im Projektordner, nie in Mails oder Chats.
4. GitHub → dein Repo → **Settings → Secrets and variables → Actions → New repository secret**. Vier Stück:

| Name | Inhalt |
|---|---|
| `ASC_KEY_ID` | Key ID |
| `ASC_ISSUER_ID` | Issuer ID |
| `ASC_KEY_P8` | ganzer Text der .p8-Datei (mit dem Editor öffnen, alles kopieren) |
| `APPLE_TEAM_ID` | Team ID |

Wird der Schlüssel bekannt: in App Store Connect sofort „Revoke“, dann einen neuen anlegen.

### A5. Bauen und hochladen
1. GitHub → **Actions** → **Store-Fassung** → **Run workflow** → `iphone`.
2. Grün? Nach etwa 10 bis 60 Minuten steht der Build in App Store Connect unter **TestFlight**.
3. **Ehrlich gesagt:** Dieser Schritt ist vorbereitet, aber noch nie gelaufen, weil das Konto fehlt. Wird er rot, kopiere die Fehlermeldung.

### A6. Installieren
1. TestFlight → **Internal Testing** → **+** → Gruppe anlegen → dich selbst hinzufügen. Dafür prüft Apple nichts.
2. Auf dem iPhone die App **TestFlight** laden, Einladung annehmen, DartPath installieren.
3. Ein Test-Build läuft nach **90 Tagen** ab. Dann Schritt A5 wiederholen. Deine Daten bleiben.
4. Freunde: **External Testing**. Den ersten Build sieht sich Apple vorher an.

### A7. Deine Spielstände von der Web-App mitnehmen
Die neue App startet leer. **Lösch die alte App vom Home-Bildschirm erst, wenn alles da ist.**

**Weg 1 – mit Konto:** in der alten App anmelden, warten, bis „Synchronisiert“ dasteht, in der neuen App mit derselben E-Mail anmelden. Eigene Ansagen kommen so nicht mit.
**Weg 2 – mit Datei:**
1. Alte App: Einstellungen → Daten → **Alle meine Daten exportieren** → **In Dateien sichern**.
2. Neue App: Einstellungen → Daten → **Datei wählen** → die Datei antippen.
3. Prüfen: Stimmen Level und Zahl der Spiele?

Dieselbe Anleitung steht in der App unter „Hilfe“.

### A8. In den App Store
1. App Store Connect → deine App → Texte (Teil E), Bilder (Teil F), Datenschutz (Teil D), Altersfreigabe (Teil D) eintragen.
2. **Datenschutz-URL:** `…/datenschutz.html`. **Support-URL:** `…/impressum.html`. Beide mit deiner Adresse davor, beide müssen ausgefüllt sein.
3. **Händlerstatus** (Digital Services Act) angeben, siehe Teil G.
4. **App Review Information:** „Alles ist ohne Anmeldung nutzbar. Das Konto ist freiwillig und dient nur dem Abgleich.“ Trag einen Testzugang ein oder erkläre, dass der Code per E-Mail kommt.
5. Lizenzvertrag: Apples Standard-EULA lassen.
6. Build auswählen → **Add for Review**.

---

## B. Test auf einem Android-Handy
1. GitHub → **Actions** → **App (Android und iPhone)** → neuester grüner Lauf → unten **Artifacts** → `DartPath-Test-APK`.
2. ZIP entpacken. `DartPath-Test.apk` aufs Handy bringen (USB-Kabel oder Cloud-Ordner).
3. Datei antippen. Android fragt, ob du Apps aus dieser Quelle erlaubst → einmal erlauben. Warnt Play Protect, „Trotzdem installieren“.
4. Eine neue Test-APK einfach drüber installieren. Die Daten bleiben.

**Wichtig:** Der Schlüssel der Testfassung liegt absichtlich öffentlich im Repo. Jeder könnte eine Datei bauen, die sich als Update ausgibt. Gib die APK nur an Leute, die du kennst, nimm sie nur aus deinem eigenen Lauf und stell sie nirgends öffentlich zum Laden bereit.

---

## C. Google Play
### C1. Konto
1. [play.google.com/console](https://play.google.com/console) → Einzelperson (**Personal**), 25 $ einmalig, Ausweis.
2. Google will auch ein echtes Android-Handy bestätigt haben **(prüfen)**. Leih dir dafür eins.

### C2. Schlüssel erstellen und sicher aufbewahren
1. Auf dem PC **Java** installieren: [adoptium.net](https://adoptium.net), Version 21.
2. PowerShell öffnen, in einen Ordner **außerhalb** des Projekts wechseln und eingeben:
   ```
   keytool -genkeypair -keystore dartpath-upload.jks -alias hochladen -keyalg RSA -keysize 4096 -validity 10000
   ```
   Langes Passwort wählen. Bei den Fragen reicht der App-Name.
3. Datei **und** Passwort an zwei Orten sichern (Passwort-Manager und USB-Stick).
4. Für GitHub in Text umwandeln und in die Zwischenablage legen:
   ```
   [Convert]::ToBase64String([IO.File]::ReadAllBytes("$PWD\dartpath-upload.jks")) | Set-Clipboard
   ```
5. Drei Secrets wie in A4 anlegen: `ANDROID_KEYSTORE_BASE64` (einfügen), `ANDROID_KEYSTORE_PASSWORT`, `ANDROID_KEY_ALIAS` (= `hochladen`).

Das ist der **Upload-Schlüssel**. Den eigentlichen App-Schlüssel verwaltet Google („Play App Signing“, eingeschaltet lassen). Geht deiner verloren, kann Google ihn zurücksetzen.

### C3. Bauen und hochladen
1. Actions → **Store-Fassung** → `android` → Artifact `DartPath-Store-AAB` laden, ZIP entpacken.
2. Play Console → **App erstellen**: Name, Deutsch, App (nicht Spiel), kostenlos.
3. **Testen → Interner Test** → `DartPath.aab` hochladen. Zuerst selbst ausprobieren.

### C4. 12 Tester, 14 Tage
Neue private Konten müssen das vor der Veröffentlichung machen **(prüfen: aktuelle Zahl in der Play Console)**.
1. **Geschlossener Test** anlegen, Build hochladen, E-Mail-Liste mit mindestens **12 Testern** eintragen (Google-Konten; besser 15 bis 20).
2. Link verschicken. Jeder muss „Tester werden“ antippen und die App installieren.
3. **14 Tage am Stück** müssen mindestens 12 dabeibleiben. Fragt nach Rückmeldungen und schreibt sie auf, Google fragt danach.
4. Danach in der Play Console **Produktionszugriff beantragen**.

### C5. Angaben
**App-Inhalte** ausfüllen: Datenschutz-URL `…/datenschutz.html`, Kontolöschung `…/konto-loeschen.html`, Werbung **Nein**, Datensicherheit und Altersfreigabe aus Teil D, Zielgruppe **13–15, 16–17, 18+** (nicht unter 13). „App-Zugriff“: alles ohne Anmeldung nutzbar, Konto freiwillig.

### Neue Version
In `mobile/app.json` `version` erhöhen (zum Beispiel `1.0.1`), committen, „Store-Fassung“ starten. Die Baunummer zählt GitHub selbst hoch.

---

## D. Ausgefüllte Vorlagen
Sie passen zur App vom Dezember 2026. **Ändert sich die App, zuerst diese Tabellen und die Datenschutzerklärung ändern.**

### Datensicherheit (Google)
| Frage | Antwort |
|---|---|
| Erhebt oder teilt die App Nutzerdaten? | Ja, erhebt. **Teilt nicht.** |
| Bei der Übertragung verschlüsselt? | Ja |
| Können Nutzer die Löschung verlangen? | Ja, in der App und über `konto-loeschen.html` |
| E-Mail-Adresse | erhoben, **optional**, App-Funktionen und Kontoverwaltung |
| Name (Profilname, Namen von Mitspielern) | erhoben, optional, App-Funktionen |
| Nutzer-IDs (Benutzername, Kontonummer) | erhoben, optional, App-Funktionen und Kontoverwaltung |
| App-Aktivitäten → andere Aktionen (Spiele, Würfe, Statistik) | erhoben, optional, App-Funktionen |
| Standort, Kontakte, Fotos, Geräte-IDs, Absturzberichte, Zahlungsdaten | nein |
| Audio | nein: DartPath bekommt nur den erkannten Text. Die Aufnahme verarbeitet der Sprachdienst des Handys nach dem Antippen und einem Hinweis. Lies vor dem Absenden, ob Google das trotzdem genannt haben will **(prüfen)** |

„Optional“, weil alles nur mit Konto zum Server geht.

### App-Datenschutz (Apple)
| Datenart | Verknüpft mit Person | Tracking | Zweck |
|---|---|---|---|
| Name | ja | nein | App-Funktion |
| E-Mail-Adresse | ja | nein | App-Funktion |
| Benutzer-ID | ja | nein | App-Funktion |
| Gameplay-Inhalte | ja | nein | App-Funktion |
| Andere Daten (Einstellungen, Ziele) | ja | nein | App-Funktion |

Dieselben Angaben stehen in `mobile/ios/App/App/PrivacyInfo.xcprivacy`. Verschlüsselung: nur die übliche des Systems, die Frage ist in der App schon mit „nein“ beantwortet.

### Altersfreigabe
Beide Fragebögen ehrlich ausfüllen. Für die jetzige Fassung: Gewalt, Sexuelles, Drogen, Schimpfwörter, Glücksspiel **nein**. Freier Internetzugang **nein**. Chat **nein**. Nutzer sehen gegenseitig **Benutzernamen** und Match-Ergebnisse, aber nur mit einem Freund, dem sie einen Code geben: bei der Frage nach Kontakt zwischen Nutzern angeben. Werbung **nein**, Käufe **nein**. **Nicht** die Kategorie „Kinder“ wählen.

---

## E. Texte für die Stores
Ohne fremde Marken, ohne Preis, ohne Versprechen. Kategorie: **Sport**.

**Deutsch**
- Name (30): `DartPath – Dart-Training`
- Untertitel Apple (30): `Zählen, üben, besser zielen`
- Kurzbeschreibung Google (80): `Punkte zählen, gezielt trainieren und Fortschritt sehen. Auch ohne Internet.`
- Suchbegriffe Apple (100): `darts,dart,zähler,501,cricket,checkout,training,scorer,doppel,average,statistik,steeldart`
- Langbeschreibung:
```
DartPath zählt deine Punkte und zeigt dir, was du als Nächstes üben kannst.

SPIELEN
• 301, 501 und 701, Cricket, Killer, Shanghai und mehr: 15 Spiele
• allein, mit bis zu acht Leuten an einem Handy oder gegen Bots in mehreren Stärken
• Vorschläge für den Weg zum Checkout
• Eingabe als Summe, Dart für Dart oder per Sprache
• Ansager mit der Stimme deines Handys oder mit eigenen Aufnahmen

TRAINIEREN
• Pfad mit 300 Leveln, vom ersten Wurf bis zum hohen Finish
• Tagesplan für 10, 20 oder 40 Minuten
• Übungen für Scoring, Doppel und Checkout
• Technik-Schule mit 12 Lektionen und Zeichnungen, dazu eine Fehlersuche

FORTSCHRITT
• Average, Doppelquote, Checkouts und Verlauf
• mehrere Profile auf einem Gerät
• Export und Import deiner Daten

DEINE DATEN
Alles läuft ohne Anmeldung und ohne Internet. Mit einem freiwilligen Konto (ab 16) ist dein Stand auf mehreren Geräten gleich, und du kannst Matches mit Freunden in beide Statistiken übernehmen. Für das Konto brauchst du Internet, für die Spracheingabe je nach Handy auch.
```

**English**
- Name (30): `DartPath – Darts Training`
- Subtitle Apple (30): `Score, practise, aim better`
- Short description Google (80): `Score your darts, practise with a plan and see your progress. Works offline.`
- Keywords Apple (100): `darts,scorer,scoreboard,501,cricket,checkout,practice,training,doubles,average,stats,steel tip`
- Full description:
```
DartPath keeps score and shows you what to practise next.

PLAY
• 301, 501 and 701, cricket, killer, shanghai and more: 15 games
• solo, with up to eight people on one phone, or against bots of different strength
• checkout suggestions
• enter totals, dart by dart or by voice
• a caller using your phone's voice or your own recordings

PRACTISE
• a path of 300 levels, from your first throw to big finishes
• a daily plan for 10, 20 or 40 minutes
• drills for scoring, doubles and checkouts
• a technique school with 12 illustrated lessons, plus a fault finder

PROGRESS
• average, doubles rate, checkouts and trends
• several profiles on one device
• export and import your data

YOUR DATA
Everything works without signing in and without internet. With an optional account (16+) your progress stays the same on several devices, and matches with friends can count for both of you. The account needs internet; voice input may too, depending on your phone.
```

---

## F. Bilder
Fertig erzeugen: `cd mobile && npm run bereit`, dann `node mobile/tools/store_bilder.js`. Sie liegen danach in `dev/qa/out/store/` (Deutsch und Englisch).

| Store | Größe | Anzahl |
|---|---|---|
| Apple iPhone 6,9 Zoll | 1320 × 2868 | 1 bis 10 |
| Apple iPad 13 Zoll (nötig, weil die App auch auf dem iPad läuft) | 2064 × 2752 | 1 bis 10 |
| Google Handy | 1080 × 2160 | 2 bis 8 |
| Google Symbol | 512 × 512 | `mobile/store/google-icon-512.png` |
| Google Banner | 1024 × 500 | `mobile/store/google-banner-1024x500.png` |

---

## G. Adresse, Händlerstatus, Domain
- **Google:** Bis **1. Februar 2027** muss jedes Konto erklären, ob es Händler ist. Ab **1. März 2027** zeigt Google bei Händlern Adresse und Telefonnummer weltweit an **(prüfen: nur aus Presseberichten, [heise](https://www.heise.de/news/Play-Store-Google-zwingt-App-Entwickler-weltweit-zur-Angabe-ihrer-Adresse-11540239.html), [9to5Google](https://9to5google.com/2026/11/27/android-app-developers-will-have-to-publicly-post-address-phone-number-in-2027/); lies die Hinweise in der Play Console)**. Ein Postfach nimmt Google laut Berichten nicht **(prüfen)**.
- **Apple:** fragt ebenfalls nach dem Händlerstatus. Einzelpersonen dürfen ein **Postfach** mit Nachweis angeben ([Apple](https://developer.apple.com/help/app-store-connect/manage-compliance-information/manage-european-union-digital-services-act-trader-requirements/)).
- **Bin ich Händler?** Mit Werbung oder Abo: ja, damit planen. Vorher ist es eine Grauzone, weil du Geld verdienen willst. Nichts Falsches ankreuzen, lieber fachlich fragen. Dasselbe gilt für die **Gewerbeanmeldung**: vor dem Store-Start klären.
- **Eigene Domain?** Für die App selbst nicht nötig, für die Tests reicht die jetzige Adresse. Vor dem öffentlichen Start mit Konten praktisch doch: Der Mail-Dienst Resend verlangt eine ([Quelle](https://resend.com/docs/dashboard/domains/introduction)), und für Werbung muss `app-ads.txt` im Hauptverzeichnis deiner Website liegen **(prüfen)**. Die Spielstände der App hängen nicht an der Domain. Neue Adresse eintragen in `mobile/app.json` (`web`) und in beiden Stores.
- `web` ist auch die Adresse hinter dem QR-Bild für Freunde. Die alte Seite nicht abschalten, solange alte App-Versionen sie benutzen.

## H. Später: Werbung und Abo
**Jetzt ist nichts davon eingebaut**, kein Werbe-Baustein, keine Käufe.

**Platz für Werbung:** nach dem Ergebnisbildschirm, wenn man ihn **verlässt**. Nie im Spiel, nie beim Start, nie nach abgebrochenen Spielen. Sie darf nie blockieren: Lädt sie nicht oder fehlt das Internet, geht es sofort weiter. Der Code dafür gehört in `dev/src/native.js`. Der Ergebnisbildschirm kommt aus `ui2.js`.

**Vor dem Einschalten der Werbung** stimmt „keine Werbung, kein Tracking“ nicht mehr. Dann **alles** davon in Deutsch und Englisch ändern:
- [ ] Datenschutzerklärung (Kurzfassung, Punkt 9, neuer Abschnitt Werbung) und Nutzungsbedingungen (Kurzfassung, Punkt 2)
- [ ] Texte in der App: „Über DartPath“, Hinweise zum Konto (`git grep -niE "werbung|tracking|\bads\b" dev/src dev/pwa README.md`)
- [ ] Beschreibung der Startseite, README
- [ ] Datensicherheit, App-Datenschutz, „Enthält Werbung“, Altersfreigabe, `PrivacyInfo.xcprivacy`
- [ ] Einwilligung vor der ersten Anzeige, auch für Jugendliche geklärt; Weg zum Widerruf; Weg, unpassende Anzeigen zu melden (verlangt [Apple, 2.5.18](https://developer.apple.com/app-store/review/guidelines/))
- [ ] Händlerstatus, Gewerbe, Impressum, Rechtsprüfung

## I. Am echten Gerät prüfen
Diese Punkte kann kein Test am Computer beweisen. Vor dem Store abhaken:

| Schritt | Erwartung | iPhone | Android |
|---|---|---|---|
| App starten, hell und dunkel | kein weißes Aufblitzen, nichts unter der Kerbe | ☐ | ☐ |
| Flugmodus an, 501 spielen, App ganz schließen, neu öffnen | Stand ist da | ☐ | ☐ |
| Zurück | iPhone: vom linken Rand wischen. Android: Geste oder Taste. Immer ein Schritt, im Spiel mit Nachfrage | ☐ | ☐ |
| Ansager an, iPhone **stumm** geschaltet | Töne und Stimme? Bitte notieren, was passiert | ☐ | – |
| Während der Ansage anrufen lassen | danach geht der Ton wieder | ☐ | ☐ |
| Mikrofon antippen, „sechzig“ sagen | Hinweis, dann Systemfrage, dann 60 | ☐ | ☐ |
| Mikrofon verbieten | klarer Hinweis, Punkte gehen von Hand | ☐ | ☐ |
| Eigene Ansage aufnehmen, neu starten | Aufnahme ist noch da | ☐ | ☐ |
| Export, Import, Bild teilen | Teilen-Menü öffnet sich, Datei lässt sich einlesen | ☐ | ☐ |
| Anmelden, für den Code in die Mail-App wechseln | Eingabefeld ist noch da, Tastatur verdeckt nichts | ☐ | ☐ |
| Freund scannt QR-Bild mit der Kamera | Seite geht auf, „In der App öffnen“ öffnet die App | ☐ | ☐ |
| Schrift im System groß stellen, Handy quer halten | alles lesbar | ☐ | ☐ |
| 20 Minuten spielen | Bildschirm bleibt an | ☐ | ☐ |

## Woher die Regeln stammen
Google verlangt für neue Apps mindestens Android 16 als Ziel ([Google](https://support.google.com/googleplay/android-developer/answer/11926878)); DartPath zielt auf Android 17. Apple verlangt Xcode 26 oder neuer ([Apple](https://developer.apple.com/news/upcoming-requirements/)); gebaut wird auf dem GitHub-Rechner `macos-26`, die Xcode-Version steht im Protokoll des Laufs. DartPath läuft ab Android 8 und iOS 16.
