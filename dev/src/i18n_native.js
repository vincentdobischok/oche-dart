/*<native>*/
/* Texte, die in der App für Android und iPhone anders sind oder nur dort vorkommen. nvTexts() läuft beim Start (native.js). */
function nvTexts() {
  Object.assign(I18N.de, {
    'nv.back': 'Dein Stand wurde aus der Sicherung wiederhergestellt', 'nv.bad': 'Die Sicherung auf diesem Gerät ist beschädigt. Ein Konto oder eine Backup-Datei holt deinen Stand zurück.',
    'nv.saved': 'zusätzlich gesichert um {time}', 'nv.wait': 'wird gleich gesichert', 'nv.hold': 'Sicherung gerade nicht möglich', 'nv.tts': 'Für diese Sprache fehlt eine Stimme. Du kannst sie in den Einstellungen deines Handys laden.', 'nv.oss': 'Weitere Bausteine der App:', 'nv.oss.a': 'Lizenzen',
    'store.unavailable': 'Speicher nicht verfügbar – dein Fortschritt geht beim Schließen verloren. Ist auf dem Gerät noch Platz?',
    'set.wake.na': 'Von diesem Gerät nicht unterstützt', 'set.caller.na': 'Sprachausgabe von diesem Gerät nicht unterstützt',
    'mic.denied': 'Mikrofon oder Spracherkennung nicht erlaubt. Du kannst beides in den Einstellungen deines Handys unter Oche einschalten.',
    'about.privacy.pwa': 'Oche hat keine Konten, kein Tracking und keine Werbung. Alle Trainingsdaten bleiben auf diesem Gerät und in der Gerätesicherung deines Handys, wenn du sie eingeschaltet hast. Nur wenn du die Spracheingabe antippst, verarbeitet der Sprachdienst deines Handys (Apple oder Google) die Aufnahme.',
    'help.move': 'Umzug von der Web-App', 'nv.move': 'Schon in der Web-App gespielt? So kommt dein Stand mit',
    'help.move.p': 'Die Web-App auf dem Home-Bildschirm und diese App haben getrennte Speicher. Dein Stand kommt auf einem von zwei Wegen herüber.\nMit Konto: Öffne die Web-App einmal mit Internet, damit sie alles hochlädt. Melde dich dann hier unter Einstellungen → Konto mit derselben E-Mail-Adresse an.\nOhne Konto: Tippe in der Web-App auf Einstellungen → Daten → „Alle meine Daten exportieren“ und sichere die Datei auf dem Handy, am iPhone mit „In Dateien sichern“. Tippe hier auf Einstellungen → Daten → „Datei wählen“ und nimm diese Datei. Eigene Ansagen und weitere Profile kommen mit.\nLösche die Web-App erst, wenn hier alles da ist. Spiel danach nur noch in dieser App.'
  });
  Object.assign(I18N.en, {
    'nv.back': 'Your progress was restored from the backup copy', 'nv.bad': 'The backup copy on this device is damaged. An account or a backup file brings your progress back.',
    'nv.saved': 'extra copy saved at {time}', 'nv.wait': 'will be saved shortly', 'nv.hold': 'Extra copy not possible right now', 'nv.tts': 'There is no voice for this language. You can download one in your phone’s settings.', 'nv.oss': 'Other components of the app:', 'nv.oss.a': 'Licences',
    'store.unavailable': 'Storage isn’t available – your progress is lost when you close the app. Is there any space left on the device?',
    'set.wake.na': 'Not supported by this device', 'set.caller.na': 'Speech output is not supported by this device',
    'mic.denied': 'Microphone or speech recognition not allowed. You can turn both on in your phone’s settings under Oche.',
    'about.privacy.pwa': 'Oche has no accounts, no tracking and no ads. All training data stays on this device and in your phone’s device backup if you have turned that on. Only if you tap voice input does your phone’s speech service (Apple or Google) process the recording.',
    'help.move': 'Moving from the web app', 'nv.move': 'Already played in the web app? Bring your progress along',
    'help.move.p': 'The web app on your home screen and this app have separate storage. There are two ways to bring your progress over.\nWith an account: open the web app once while online so it uploads everything. Then sign in here under Settings → Account with the same email address.\nWithout an account: in the web app tap Settings → Data → “Export all my data” and save the file on your phone; on an iPhone use “Save to Files”. Here, tap Settings → Data → “Choose file” and pick that file. Your own recordings and other profiles come along.\nOnly delete the web app once everything is here. After that, play in this app only.'
  });
  const A = (l, o) => { for (const k in o) I18N[l]['ac.' + k] = o[k]; };
  A('de', {
    'help.back': NV.ios ? 'Zurück: Wische vom linken Rand nach rechts. Das geht immer einen Schritt zurück. Im Spiel fragt die App vorher nach.' : 'Zurück: Die Zurück-Taste oder -Geste geht immer einen Schritt zurück, auf „Start“ verlässt sie die App. Im Spiel fragt sie vorher nach.',
    'mic.p': 'Deine Stimme verarbeitet der Sprachdienst deines Handys: ' + (NV.ios ? 'der von Apple' : 'meist der von Google') + '. Die Aufnahme kann dafür an den Anbieter gehen, auch in die USA. Oche bekommt nur den erkannten Text. Bist du unter 16, gib die Punkte bitte per Hand ein.',
    'mic.off': 'Zurückgenommen. Vor der nächsten Spracheingabe fragt die App wieder. Die Erlaubnis für das Mikrofon nimmst du in den Einstellungen deines Handys zurück.',
    'lg.old': 'Exportiert. Nur die Liste deiner Anmeldungen (Zeit, IP-Adresse, Gerät) fehlt: Die gibt der Server noch nicht aus.',
    'fr.host.ios': 'Das Bild öffnet eine kleine Webseite. Dort tippt dein Freund auf „In der App öffnen“ oder spielt im Browser mit. Schneller geht es mit dem Code: Spielen → „Bei einem Freund mitspielen“, ganz unten.',
    'privacy': 'Oche hat kein Tracking und keine Werbung. Ohne Konto bleiben alle Trainingsdaten auf diesem Gerät und in der Gerätesicherung deines Handys, wenn du sie eingeschaltet hast. Mit Konto speichert Oche deine E-Mail-Adresse, deinen Benutzernamen und deinen Spielstand bei Supabase, damit er auf allen Geräten gleich ist. Spielst du bei einem Freund mit, liegt das Ergebnis dort, bis du es annimmst oder ablehnst, höchstens 30 Tage; Annahmen und Absagen werden nach 14 Tagen gelöscht. Du kannst das Konto jederzeit in der App löschen. Nur wenn du die Spracheingabe antippst, verarbeitet der Sprachdienst deines Handys (Apple oder Google) die Aufnahme.'
  });
  A('en', {
    'help.back': NV.ios ? 'Back: swipe right from the left edge. It always goes one step back. During a game the app asks first.' : 'Back: the back button or gesture always goes one step back; on “Home” it leaves the app. During a game it asks first.',
    'mic.p': 'Your phone’s speech service processes your voice: ' + (NV.ios ? 'the one from Apple' : 'usually the one from Google') + '. The recording may be sent to the provider for this, also in the USA. Oche only receives the recognised text. If you are under 16, please enter your scores by hand.',
    'mic.off': 'Withdrawn. The app will ask again before the next voice input. You can take back the microphone permission in your phone’s settings.',
    'lg.old': 'Exported. Only the list of your sign-ins (time, IP address, device) is missing: the server does not provide it yet.',
    'fr.host.ios': 'The picture opens a small web page. There your friend taps “Open in the app” or joins in the browser. Entering the code is quicker: Play → “Join a friend’s match”, at the very bottom.',
    'privacy': 'Oche has no tracking and no ads. Without an account all training data stays on this device and in your phone’s device backup if you have turned that on. With an account Oche stores your email address, your username and your progress with Supabase, so it is the same on all your devices. If you join a friend’s match, the result is kept there until you accept or decline it, for 30 days at most; answered results are deleted after 14 days. You can delete the account in the app at any time. Only if you tap voice input does your phone’s speech service (Apple or Google) process the recording.'
  });
}
/*</native>*/
