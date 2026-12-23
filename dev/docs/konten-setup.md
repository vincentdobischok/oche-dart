# Konten einrichten – Schritt für Schritt

Solange `dev/src/config.json` leer ist, ist die Konto-Funktion in der App unsichtbar. Du kannst also in Ruhe alles vorbereiten.
Die Namen im Supabase-Dashboard können sich leicht ändern; gemeint ist immer der Menüpunkt mit dem ähnlichsten Namen.

## 1. Datenbank anlegen
1. Supabase-Dashboard öffnen und dein Projekt wählen.
2. Links **SQL Editor** → **New query**.
3. Den ganzen Inhalt von `dev/supabase/konten.sql` einfügen → **Run**.
4. Supabase warnt vielleicht vor „destructive operations“. Das kommt von den Zeilen mit `drop policy`/`drop constraint`; sie ersetzen nur Regeln, keine Daten. Bestätigen.
5. Am Ende steht „Success“. Das Skript darf jederzeit noch einmal laufen.

### 1b. Matches mit Freunden (Phase H3)
Damit ein Freund mit eigenem Konto auf deinem Handy mitspielen kann:
1. **SQL Editor** → **New query**, den ganzen Inhalt von `dev/supabase/konten_h3.sql` einfügen → **Run**. Am Ende steht „Success“.
2. Das Skript ändert keine vorhandenen Daten und darf jederzeit noch einmal laufen.
3. **Reihenfolge merken:** Führst du `konten.sql` später noch einmal aus, danach auch `konten_h3.sql` noch einmal. `konten.sql` nimmt allen Funktionen die Rechte weg und gibt sie nur den eigenen zurück.

Ohne diesen Schritt läuft alles andere normal. „Freund mit Konto“ meldet dann nur, dass es noch nicht eingerichtet ist.

### 1c. Schutz für viele Nutzer (Phase H4)
1. **SQL Editor** → **New query**, den ganzen Inhalt von `dev/supabase/konten_h4.sql` einfügen → **Run**.
2. Das bremst Missbrauch (sehr viele Schreibvorgänge, Ausprobieren von Namen), sperrt Namen wie „Admin“ oder „Support“, gibt auf Wunsch alle Daten eines Kontos aus und löscht beim Löschen auch das Anmelde-Protokoll. Vorhandene Daten und Namen bleiben.
3. **Reihenfolge:** immer `konten.sql`, dann `konten_h3.sql`, dann `konten_h4.sql`. Führst du eines davon noch einmal aus, danach auch die folgenden.

Ohne diesen Schritt läuft die App wie bisher.

## 2. Anmeldung einstellen
1. **Authentication → URL Configuration**: Site URL = `https://vincentdobischok.github.io/oche-dart/`
2. **Authentication → Sign In / Providers → Email**: eingeschaltet lassen, „Confirm email“ an. Neue Anmeldungen („Allow new users to sign up“) müssen erlaubt sein. Code-Länge: 6 Ziffern.

## 3. E-Mail-Versand (SMTP) einrichten – nötig!
Der eingebaute Versand von Supabase reicht nicht: Er schickt nur an Mitglieder deines Supabase-Teams ([Quelle](https://supabase.com/changelog/29370-supabase-auth-changes-to-default-email-provider)), nur 2 Mails pro Stunde ([Quelle](https://supabase.com/docs/guides/deployment/going-into-prod)), und neue Gratis-Projekte (ab 3. Juni 2026) können damit die E-Mail-Texte nicht ändern ([Quelle](https://supabase.com/changelog/46599-changes-to-email-template-customisation-on-free-tier)). Ohne geänderten Text käme ein Link statt des Codes.

| Anbieter | Gratis | Ohne eigene Domain? |
|---|---|---|
| **Gmail** (eigenes, neues Google-Konto nur für DartPath) | nicht genau zugesichert; laut Google-Community grob 100 Mails pro Tag über SMTP, bei neuen Konten eher weniger ([Quelle](https://support.google.com/mail/community-guide/479162850/gmail-sending-limits-bounce-codes-emails-going-to-spam-the-full-guide-personal-workspace?hl=en)) | **Ja.** Braucht die Bestätigung in zwei Schritten und ein App-Passwort ([Quelle](https://support.google.com/accounts/answer/185833?hl=en)) |
| **Brevo** | 300 Mails pro Tag ([Quelle](https://help.brevo.com/hc/en-us/articles/208580669)) | Nur als Notlösung: Gratis-Adressen wie gmail.com lassen sich nicht bestätigen, Brevo ersetzt den Absender durch eine Adresse auf `brevosend.com`; solche Mails landen leichter im Spam ([Quelle](https://help.brevo.com/hc/en-us/articles/14925263522578-Comply-with-Gmail-Yahoo-and-Microsoft-s-requirements-for-email-senders)) |
| **Resend** | 3000 Mails pro Monat, höchstens 100 pro Tag ([Quelle](https://resend.com/docs/knowledge-base/account-quotas-and-limits)) | Nein, eigene Domain mit DNS-Einträgen nötig |
| **SMTP2GO** | 1000 Mails pro Monat, 200 pro Tag ([Quelle](https://smtp2go.com/pricing)) | Nein, Gmail-Absender sind ausgeschlossen ([Quelle](https://support.smtp2go.com/hc/en-gb/articles/9150216032537-Verified-Senders-Sender-Domain-vs-Single-Sender-Emails)) |

**Empfehlung:** Zum Testen mit Freunden ein eigenes Gmail-Konto. Sobald DartPath richtig veröffentlicht wird, eine eigene Domain kaufen und **Resend** nehmen: Der Absender passt dann zur App und das Tageslimit ist klar. Der Wechsel ist nur eine Änderung im Dashboard, die App bleibt gleich.

**So geht es mit Gmail**
1. Neues Google-Konto anlegen (nicht dein privates: Der Absender ist für alle Empfänger sichtbar).
2. Bestätigung in zwei Schritten einschalten, dann unter `myaccount.google.com/apppasswords` ein App-Passwort erzeugen.
3. Supabase: **Authentication → Emails → SMTP Settings** → Custom SMTP einschalten:
   - Sender email: die neue Gmail-Adresse, Sender name: `DartPath`
   - Host: `smtp.gmail.com`, Port: `465`
   - Username: die Gmail-Adresse, Password: das App-Passwort
4. Speichern. Das App-Passwort gehört nur in dieses Feld, nie in die App oder ins Repo.

Mit eigenem SMTP erlaubt Supabase anfangs 30 Mails pro Stunde ([Quelle](https://supabase.com/pricing)). Das lässt sich unter **Authentication → Rate Limits** ändern.

## 4. E-Mail-Texte ändern
**Authentication → Emails → Templates**. Diese beiden Vorlagen ändern: **Confirm sign up** (erste Anmeldung) und **Magic Link** (jede weitere). In beiden:

- Betreff: `Dein DartPath-Code`
- Text:

```html
<h2>Dein Code für DartPath</h2>
<p style="font-size:28px;letter-spacing:4px"><b>{{ .Token }}</b></p>
<p>Gib ihn in der App ein. Er gilt eine Stunde. Wenn du dich nicht anmelden wolltest, ignoriere diese Mail.</p>
```

Wichtig: Kein `{{ .ConfirmationURL }}` stehen lassen. Links öffnen auf dem iPhone außerhalb der installierten App, und manche Mail-Programme rufen sie vorab auf, dann ist der Code verbraucht.

Bekommt die App noch einmal einen anderen Namen (`dev/app-name.json`)? Dann zeigt `python3 dev/tools/appname.py --mail` beide Vorlagen und den Absendernamen passend dazu.

## 5. Zugang in die App eintragen
Im Dashboard unter **Project Settings → API Keys** den **Publishable Key** kopieren (beginnt mit `sb_publishable_`), die Projekt-Adresse steht unter **Data API** bzw. **Connect**. Beides kommt in `dev/src/config.json`:

```json
{
  "url": "https://DEINPROJEKT.supabase.co",
  "key": "sb_publishable_…"
}
```

- Der Publishable Key ist öffentlich und darf ins Repo. Den Schutz machen die Regeln aus Schritt 1.
- Der **Secret Key** (`sb_secret_…`) und der alte `service_role`-Schlüssel dürfen **nie** in die App, ins Repo oder in einen Chat. Steht einer davon in der Datei, bricht der Build ab.
- Danach `dev/tools/build_all.sh` ausführen, committen und veröffentlichen.

## 6. Kurz testen
1. Anmelden mit einer Adresse, die nicht zum Supabase-Team gehört. Kommt ein Code (kein Link)?
2. Benutzername setzen, ein Spiel machen, auf einem zweiten Gerät anmelden: gleicher Stand?
3. Mit einem Testkonto „Konto löschen“ ausprobieren. Im Dashboard unter **Authentication → Users** muss der Nutzer weg sein.

4. Zwei Konten auf zwei Handys: **Spielen → X01 → Freund mit Konto**, auf dem anderen Handy **Spielen → Bei einem Freund mitspielen** (ganz unten) und den Code eingeben. Nach dem Match muss es dort auf „Start“ als offenes Match stehen.

**Meldet die App „Die E-Mail konnte nicht verschickt werden“?** Dann stimmt fast immer etwas an den SMTP-Daten nicht. Der genaue Grund steht im Dashboard unter **Logs → Auth**.

## Gut zu wissen
- Supabase kann Gratis-Projekte nach etwa 7 Tagen mit wenig Aktivität pausieren ([Quelle](https://supabase.com/docs/guides/platform/free-project-pausing)). Die App läuft dann normal weiter und gleicht später ab. Aufwecken: im Dashboard auf **Resume**.
- Verlass dich nicht auf Backups beim Anbieter: Der Stand liegt zusätzlich auf jedem Gerät, und jeder kann ihn in der App exportieren.
- Bevor du DartPath öffentlich bewirbst: `dev/docs/veroeffentlichung.md` abarbeiten. Impressum und Datenschutzerklärung sind bisher Entwürfe mit Lücken.
