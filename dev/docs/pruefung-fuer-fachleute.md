# DartPath – kurze Übersicht für die rechtliche Prüfung

Stand: 25. Dezember 2026. Für eine juristisch erfahrene Person, ohne technisches Vorwissen. Die Texte sind Entwürfe und wurden noch nicht rechtlich geprüft.

## Was ist DartPath?
Eine kostenlose App zum Zählen und Trainieren beim Dart. Sie soll über **Google Play und den Apple App Store** erscheinen, auf Deutsch und Englisch. Eine Fassung im Browser gibt es nur zum Testen; öffentlich im Web bleiben die Rechtsseiten und eine kleine Seite, über die Freunde einem Spiel beitreten. Der Betreiber ist eine einzelne Person in Deutschland, bisher ohne Gewerbe und ohne Einnahmen.

**Zwei Stufen, bitte getrennt beurteilen:**
1. **Jetzt:** keine Werbung, keine Käufe, keine Auswertung des Nutzerverhaltens. Dafür sind die drei Entwürfe geschrieben.
2. **Später geplant:** kurze Vollbild-Werbung nach einem Spiel (Google AdMob) und ein freiwilliges Abo über die Stores. Beides ist noch nicht eingebaut. Die Gewinnabsicht besteht aber schon.

- **Ohne Konto** bleiben alle Spielstände auf dem Gerät.
- **Mit Konto** (freiwillig, ab 16 Jahren) liegen sie zusätzlich auf einem Server. Angemeldet wird man mit einem Code per E-Mail. Das Alter wird nur als Hinweis genannt, nicht abgefragt.
- **Mit Freunden:** Zwei Nutzer mit Konto können ein Spiel in beide Statistiken übernehmen.

## Welche Daten, wo, wie lange?
| Daten | Wo | Wie lange | Wer erhält sie |
|---|---|---|---|
| Spielstände, Profile, Einstellungen, eigene Tonaufnahmen | Gerät des Nutzers | bis der Nutzer löscht | niemand; mit eingeschalteter Handy-Sicherung liegt eine Kopie des Spielstands bei Google oder Apple (ohne Anmelde-Schlüssel und Tonaufnahmen) |
| Download der App | Google Play, Apple App Store | legt der Store fest | Google bzw. Apple |
| IP-Adresse beim Öffnen der Webseiten | GitHub (Hosting) | legt GitHub fest, keine Frist genannt | GitHub, USA/Niederlande |
| E-Mail-Adresse, Benutzername, Spielstand mit Namen von Mitspielern | Datenbank bei Supabase, Region „Europa“ (Land noch offen) | bis der Nutzer das Konto löscht | Supabase, Singapur, mit weiteren Dienstleistern |
| Anmeldungen: Zeit, IP-Adresse, Gerät oder Browser; Zähler gegen Missbrauch | wie oben | bis zur Löschung des Kontos | wie oben |
| Technische Protokolle | Supabase | 1 oder 7 Tage abrufbar, je nach Tarif; intern länger möglich | wie oben |
| E-Mail mit dem Anmeldecode | Mail-Dienst, zurzeit Gmail (nur für den Test) | noch festzulegen | Google; später ein anderer Dienst |
| Ergebnisse gemeinsamer Spiele | Supabase | offen 30 Tage, beantwortet 14 Tage | der jeweilige Freund |
| Spracheingabe | Sprachdienst des Handys (iPhone: Apple, Android: meist Google) | legt der Anbieter fest | Google oder Apple |

## Die drei Entwürfe
- [Impressum](../../impressum.html)
- [Datenschutzerklärung](../../datenschutz.html)
- [Nutzungsbedingungen](../../nutzungsbedingungen.html)

Name, Anschrift und E-Mail sind absichtlich noch leer. Alle Belege stehen in [recht-quellen.md](recht-quellen.md).

## Fragen
**Impressum und Anschrift**
1. Gilt § 5 DDG für diese kostenlose App einer Privatperson, oder nur § 18 Abs. 1 MStV? Zählt die geplante Werbung schon jetzt?
2. Welche Anschrift genügt, wenn die Wohnadresse nicht im Internet stehen soll? Was muss ein Anbieter für Geschäftsadressen zusichern (Zustellungsvollmacht, Annahme von Post)?
3. Ist neben der E-Mail ein zweiter Kontaktweg nötig?

**Gewerbe und Verträge**

4. Einnahmen sind geplant, es gibt aber noch keine. Ab wann ist das Gewerbe anzumelden: beim Store-Start oder erst mit Werbung oder Abo? Ab wann ist man in den Stores „Händler“?
5. Supabase verlangt die Zusicherung, den Dienst beruflich und nicht als Verbraucher zu nutzen. Ist das für eine Privatperson ein Problem?

**Datenschutz**

6. Trägt der Vertrag (Art. 6 Abs. 1 Buchst. b DSGVO) das Konto auch bei 16- und 17-Jährigen? Ist das ergänzend genannte berechtigte Interesse vertretbar?
7. Genügt der Hinweis auf das Mindestalter ohne Abfrage?
8. Ist GitHub beim reinen Hosting selbst verantwortlich, wie im Entwurf angenommen?
9. Spracheingabe: Ist der Hinweis mit Bestätigung eine wirksame Einwilligung? Wer ist für die Übertragung an Google oder Apple verantwortlich?
10. Reicht die Information in Punkt 6 der Datenschutzerklärung für Mitspieler, deren Namen andere eintragen (Art. 14 DSGVO)?
11. Ist alles, was auf dem Gerät gespeichert wird, „unbedingt erforderlich“ (§ 25 Abs. 2 TDDDG), auch Sicherungen und der Fehlerbericht?

**Nutzungsbedingungen**

12. Halten Haftung (Punkt 8), Kündigung (9) und Änderungen (10) einer Prüfung nach §§ 305 ff. BGB stand?
13. Reicht der Satz „Für das Konto gelten die Nutzungsbedingungen“ mit Link vor dem Absenden? Was gilt für Konten, die es schon vorher gab?

**Später: Werbung und Abo**

14. Geht Werbung ohne Einwilligung in Deutschland überhaupt, auch „eingeschränkte“ Anzeigen? Wie ist es bei Nutzern unter 16, die ohne Konto spielen?
15. Entsteht durch die Einwilligung ein Vertrag „gegen Daten“ (§§ 312 Abs. 1a, 327 ff. BGB)? Was folgt daraus?
16. Abo über die Stores: Reicht deren Weg für Widerruf und Kündigung, oder braucht die App eigene Knöpfe (§§ 312k, 356a BGB)? Ist ein Jahresabo mit Verlängerung möglich?

**Name**

17. Spricht etwas gegen den Namen „DartPath“? Eine Markenprüfung steht noch aus.

## Was ist schon geprüft?
**Am Original gelesen:** DSGVO; die EU-Richtlinien hinter Impressum, Gerätespeicher und AGB-Kontrolle; die Verträge und Datenschutzseiten von GitHub, Supabase und Resend.

**Am Programm geprüft:** Speicherorte, Fristen, Löschung des Kontos, keine Verbindungen zu anderen als den genannten Anbietern.

**Nicht im Original gelesen:** alle deutschen Gesetze (DDG, TDDDG, MStV, BGB, BDSG, GewO), Urteile deutscher Gerichte, die Bedingungen von Google und Apple zu Spracherkennung, Gmail und Handy-Sicherung, die Regeln von Google Play und AdMob, die Anschrift der Aufsichtsbehörde.
