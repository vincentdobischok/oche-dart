# Quellen zu Impressum und Datenschutzerklärung

Stand der Prüfung: 23. Dezember 2026. Alle Rechtsgrundlagen in den Texten sind Entwürfe. Geprüft heißt: Der Text wurde an der genannten Originalseite nachgelesen. Das ersetzt keine Rechtsberatung.
Die Seiten selbst stehen in `dev/pwa/recht/`, die Angaben des Betreibers in `dev/pwa/betreiber.json`.

## Noch nicht am Original geprüft
`www.gesetze-im-internet.de` war beim Schreiben nicht erreichbar. Kein deutsches Gesetz wurde deshalb im Original gelesen (DDG, TDDDG, BGB, BDSG, MStV). Diese Aussagen bitte beim Prüfen der Texte nachsehen lassen:

| Aussage | Wo sie steht | Was belegt ist |
|---|---|---|
| § 5 DDG ist die richtige Vorschrift fürs Impressum und verlangt Name, Anschrift und E-Mail | Impressum | Nur die EU-Grundlage: Art. 5 der Richtlinie 2000/31/EG verlangt Name, geografische Anschrift und Kontaktangaben einschließlich E-Mail |
| Ob § 5 DDG für eine kostenlose, private App überhaupt gilt | – | Umstritten. Die Texte gehen vorsichtshalber davon aus. |
| § 18 Abs. 1 MStV verlangt Name und Anschrift auch bei nicht geschäftlichen Angeboten für alle | Impressum | Nur aus Suchauszügen (Leitfäden der Medienanstalten) |
| Ob neben der E-Mail ein zweiter schneller Kontaktweg nötig ist | Impressum (freiwillige Felder `telefon`, `zweiter_kontakt`) | [EuGH C-298/07](https://eur-lex.europa.eu/legal-content/DE/TXT/HTML/?uri=CELEX:62007CJ0298): zweiter Weg ja, Telefon nicht zwingend. Gilt für geschäftliche Anbieter; ob auch hier, ist offen. |
| Postfach reicht nicht; reine Weiterleitungsadresse ist riskant (OLG München, 29 U 8/17) | `veroeffentlichung.md` | Aus der Recherche übernommen, Urteil nicht im Original gelesen |
| Haftung, Kündigung, Änderung, Rechtswahl nach §§ 305 ff. BGB | Nutzungsbedingungen, Punkte 8 bis 11 | Nur die EU-Grundlage: [Richtlinie 93/13/EWG](https://eur-lex.europa.eu/legal-content/DE/TXT/HTML/?uri=CELEX:31993L0013), Anhang (keine Zustimmung nach Belieben, Kündigung ohne Frist nur aus schwerwiegendem Grund). Haftungstext folgt dem üblichen Muster. |
| Ob 16- und 17-Jährige den Konto-Vertrag allein schließen können (§ 107 BGB) | Datenschutz, Punkt 4; Nutzungsbedingungen, Punkt 3 | Umstritten. Deshalb nennt der Text ergänzend das berechtigte Interesse. |
| Ob GitHub selbst verantwortlich oder Auftragsverarbeiter ist | Datenschutz, Punkt 3 („nach unserem Verständnis“) | Umstritten. Für ein kostenloses Konto wurde kein Vertrag zur Auftragsverarbeitung gefunden. |
| Hinweise zu DSA, Barrierefreiheit, Verbraucherschlichtung, Widerruf | bewusst nicht in den Texten | Nach der Recherche nicht nötig, solange DartPath kostenlos, klein und ohne Werbung ist |
| § 25 Abs. 2 Nr. 2 TDDDG: keine Einwilligung für unbedingt erforderliches Speichern auf dem Gerät | Datenschutz, Punkt 2 | Nur die EU-Grundlage: Art. 5 Abs. 3 der Richtlinie 2002/58/EG |
| Ob das gemerkte Farbschema, der Fehlerbericht und die Sicherungen „unbedingt erforderlich“ sind | Datenschutz, Punkt 2 | Einschätzung, von einer fachkundigen Person prüfen lassen |
| Kein Datenschutzbeauftragter nötig (§ 38 BDSG) | Datenschutz, Punkt 1 sagt nur „nicht benannt“ | Offen |
| Spracherkennung schickt Aufnahmen je nach Browser an Google oder Apple | Datenschutz, Punkt 7 | Nicht an deren Originalseiten geprüft. Im Code belegt: DartPath nutzt nur die Schnittstelle des Browsers und nur nach Antippen. |
| Manche Vorlese-Stimmen arbeiten online | Datenschutz, Punkt 7 | Nicht am Original geprüft. Im Code belegt: Der Ansager übergibt Punkte und Namen an die Stimme des Browsers. |
| Gmail: Verarbeitung in den USA, Kopien unter „Gesendet“, ob ein Vertrag zur Auftragsverarbeitung für ein privates Gmail-Konto möglich ist | Datenschutz, Punkt 4 | Nicht geprüft. Für eine öffentliche App spricht das für einen eigenen Mail-Dienst mit Vertrag. |
| Einwilligung über den Hinweis vor der ersten Spracheingabe und durch Einschalten des Ansagers | Datenschutz, Punkt 7 | Einschätzung. Bei unter 16-Jährigen wäre die Zustimmung der Eltern nötig; der Hinweis rät ihnen deshalb zur Eingabe per Hand. |
| Vertrag als Rechtsgrundlage bei Jugendlichen ab 16 | Datenschutz, Punkt 4 | Art. 8 DSGVO regelt nur die Einwilligung; Absatz 3 lässt das Vertragsrecht der Länder unberührt. Fachlich prüfen lassen. |

| Aufsichtsbehörde: Landesbeauftragte für den Datenschutz Sachsen-Anhalt, Otto-von-Guericke-Straße 34a, 39104 Magdeburg | Datenschutz, Punkt 10 | Aus Suchauszügen von Dokumenten der Behörde (2025/2026), Seite selbst nicht geöffnet. Vor dem Start auf [datenschutz.sachsen-anhalt.de](https://datenschutz.sachsen-anhalt.de) prüfen. |
| Markenlage zu „Oche“ und „DartPath“ | `veroeffentlichung.md` | „Oche“: nur Suchauszüge. „DartPath“: nicht geprüft. |

## Offene Tatsachen (kann nur der Betreiber sagen)
- Genaues Land der Supabase-Region (bisher nur „Europa“, das kann auch Großbritannien oder die Schweiz sein) und Tarif, eingesetzter Mail-Dienst, Löschfrist für Kopien der Code-Mails.
- Ob „Write audit logs to the database“ im Supabase-Projekt eingeschaltet ist. `konten_h4.sql` löscht die Einträge beim Löschen eines Kontos mit, soweit die Rechte reichen.

## Am Original geprüft

### DSGVO – [Verordnung (EU) 2016/679, EUR-Lex](https://eur-lex.europa.eu/eli/reg/2016/679/oj/deu)
| Aussage | Stelle |
|---|---|
| Vertrag, Einwilligung und berechtigtes Interesse als Rechtsgrundlagen | Art. 6 Abs. 1 Buchst. a, b, f |
| 16 Jahre als Grenze für die eigene Einwilligung; Länder dürfen bis 13 senken | Art. 8 Abs. 1 |
| Klare, einfache Sprache; Antwort innerhalb eines Monats | Art. 12 Abs. 1 und 3 |
| Pflichtangaben, auch Empfänger, Drittland, Dauer, Rechte, Freiwilligkeit, automatisierte Entscheidungen | Art. 13, 14 |
| Auskunft, Datenübertragbarkeit, Widerspruch (deutlich getrennt vom Rest) | Art. 15, 20, 21 Abs. 1 und 4 |
| Vertrag mit Auftragsverarbeitern | Art. 28 Abs. 3 |
| Übermittlung in Drittländer: Angemessenheitsbeschluss oder Garantien wie Standarddatenschutzklauseln | Art. 45, 46 Abs. 2 Buchst. c |
| Beschwerde bei einer Aufsichtsbehörde, auch am eigenen Aufenthaltsort | Art. 77 Abs. 1 |

### GitHub
| Aussage | Quelle |
|---|---|
| IP-Adressen von Besuchern werden bei GitHub Pages aus Sicherheitsgründen gespeichert | [What is GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages) |
| GitHub, Inc. und GitHub B.V. sind verantwortlich; Standardvertragsklauseln 2021/914; Teilnahme am EU-US-Datenschutzrahmen; keine feste Frist | [GitHub Privacy Statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement), gültig ab 27. April 2026 |
| Nicht gedacht für Online-Geschäfte, Shops oder kommerzielle Software-Dienste; Richtwert 100 GB Datenverkehr im Monat | [GitHub Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) |

### Supabase
| Aussage | Quelle |
|---|---|
| Supabase ist Auftragsverarbeiter; der Vertrag (DPA) gehört zu den Nutzungsbedingungen; Zustimmung zu ihnen gilt als Unterschrift unter die Standardvertragsklauseln | [DPA](https://supabase.com/legal/dpa), Punkte 2, 12.2 |
| Datenbank und Sicherungen liegen in der gewählten Region; Protokolle und Betriebsdaten dürfen anderswo verarbeitet werden | DPA, Punkt 6.1 |
| Nach dem Löschen eines Projekts: Daten weg innerhalb von 30 Tagen, Systemprotokolle spätestens nach 365 Tagen | DPA, Punkt 11.2 |
| Region lässt sich später nicht ändern; „Europe“ kann auch London oder Zürich sein | [Regions](https://supabase.com/docs/guides/platform/regions) |
| Protokolle abrufbar: Free 1 Tag, Pro 7 Tage | [Pricing](https://supabase.com/pricing) |
| Sicherungen: Free keine, Pro täglich mit 7 Tagen | Pricing, [Backups](https://supabase.com/docs/guides/platform/backups) |
| Free-Projekte werden nach etwa 7 Tagen mit wenig Aktivität pausiert, 1 Jahr lang wiederherstellbar; bezahlte nicht | [Free project pausing](https://supabase.com/docs/guides/platform/free-project-pausing) |
| Anmelde-Protokoll in der Datenbank ist abschaltbar | [Auth audit logs](https://supabase.com/docs/guides/auth/audit-logs) |

| Vertragspartner ist Supabase Pte. Ltd., Singapur; Übermittlung nach Singapur und in die USA mit Standardvertragsklauseln (keine Aussage zum EU-US-Datenschutzrahmen, deshalb steht davon nichts im Text) | [Terms](https://supabase.com/terms), Punkt 1; [Fragen zu Übermittlungen](https://supabase.com/legal/privacy-resources/data-residency-and-transfers-faq) |
| Kunden sichern zu, Supabase beruflich und nicht als Verbraucher zu nutzen | Terms, Punkt 3 e |
| Supabase sichert Projekte laut DPA täglich; im Tarif Free sind Sicherungen nur nicht abrufbar | DPA, Anhang „Availability and backup“ |

### Resend (nur falls später genutzt)
| Aussage | Quelle |
|---|---|
| Verarbeitung vor allem in den USA, Standardvertragsklauseln; die Region bestimmt nur den Versand, nicht den Speicherort | [DPA](https://resend.com/legal/dpa) Punkt 6, [Regions](https://resend.com/docs/dashboard/domains/regions) |
| Free: 3.000 Mails im Monat, 100 am Tag, Daten 30 Tage | [Pricing](https://resend.com/pricing) |

## Am Code belegt
| Aussage | Beleg |
|---|---|
| Keine Anfragen an Dritte, keine Cookies, kein Referrer | Netzwerkmitschnitt in `dev/test/phase_h4.js`; die Content-Security-Policy in `index.html` lässt nur die eigene Seite und den Konto-Server zu |
| Code 10 Minuten, Freigabe 12 Stunden (gelöscht 8 Tage nach Ende), Ergebnisse 30 bzw. 14 Tage | `dev/supabase/konten_h3.sql`; gelöscht wird, wenn das nächste Mal jemand die Funktion nutzt |
| Nie bestätigte Adressen: frühestens 7 Tage nach der letzten Anforderung, wenn das nächste Mal jemand einen Benutzernamen speichert | `dev/supabase/konten_h4.sql` |
| Konto löschen entfernt alle Zeilen in der Datenbank | `dev/test/sql_konten_h4.sh` durchsucht danach alle Tabellen nach Nutzer-ID und E-Mail |

**Was nach dem Löschen eines Kontos bleiben kann:** der Benutzername in Spielen, die andere gespeichert haben, und bis zu 30 Tage in deren offenen Ergebnissen; Protokolle und Sicherungen von Supabase bis zum Ende ihrer Frist; Kopien der Code-Mails beim Mail-Dienst. Der Zugriffsschlüssel eines noch offenen Fensters kann bis zu einer Stunde gültig sein, findet aber keine Daten mehr und kann keine neuen anlegen.
