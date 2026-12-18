/* =========================================================
   I18N-GERÜST (T14)
   t(key, vars) liefert den Text der aktiven Sprache, sonst Deutsch, sonst den Key.
   {name} in Texten wird durch vars.name ersetzt; Plural: t(key, {n}) nimmt key + '.one' bzw. '.other'.
   Neue Texte nur noch über t(). Deutsch ist vollständig; Englisch wird pro Screen ergänzt.
   Solange Englisch unvollständig ist, bleibt die Oberfläche deutsch (LANG = 'de'), damit keine Mischsprache entsteht.
   ========================================================= */
const I18N = {
  de: {
    'co.now': 'jetzt',
    'co.next': 'nächste',
    'co.or': 'oder:',
    'co.or.short': 'oder',
    'co.aria': 'Checkout-Weg {route}',
    'co.aria.split': 'Checkout-Weg {route}: jetzt {now}, nächste Aufnahme {next}',
    'co.bust': 'Überworfen',
    'co.over230': 'Scoren – Ziel: unter 171 kommen',
    'co.over170': 'Kein Checkout – auf einen checkbaren Rest stellen',
    'co.bogey': '{r} ist ein Bogey – mit der 19 auf einen checkbaren Rest stellen',
    'co.setup': 'Auf einen checkbaren Rest stellen',
    'err.title': 'Da ist was schiefgelaufen',
    'err.text': 'Dein Spiel ist gespeichert. Du kannst einfach weitermachen.',
    'err.continue': 'Weiter',
    'err.reload': 'Neu laden',
    'err.copy': 'Fehlerbericht kopieren',
    'err.copied': 'Fehlerbericht kopiert',
    'err.none': 'Keine Fehler aufgezeichnet',
    'store.broken': 'Speichern fehlgeschlagen – jetzt ein Backup sichern.',
    'store.broken.btn': 'Backup',
    'store.unavailable': 'Speicher nicht verfügbar – Fortschritt geht beim Schließen verloren. Privater Modus?',
    'store.other': 'In einem anderen Tab geändert – Stand übernommen',
    'store.other.game': 'In einem anderen Tab geändert – wird nach dem Spiel zusammengeführt',
    'game.restoreFail': 'Spiel konnte nicht fortgesetzt werden',
    'set.wake': 'Bildschirm im Spiel anlassen',
    'set.wake.sub': 'Verhindert, dass das Display zwischen den Würfen ausgeht',
    'set.wake.na': 'Von diesem Browser nicht unterstützt',
    'set.on': 'An',
    'set.off': 'Aus',
    'set.persist.yes': 'dauerhaft',
    'set.persist.no': 'nicht garantiert',
    'set.persist.used': '{size} belegt',
    'data.title': 'Daten',
    'data.export': 'Backup speichern',
    'data.import.file': 'Datei wählen',
    'data.import.paste': 'Text einfügen',
    'data.copyText': 'Als Text kopieren',
    'data.reset': 'Daten zurücksetzen',
    'data.lastBackup': 'Letztes Backup: {date}',
    'data.noBackup': 'Noch kein Backup',
    'data.saved': 'Backup gespeichert',
    'data.shared': 'Backup geteilt',
    'data.copied': 'Backup in die Zwischenablage kopiert',
    'data.copyFail': 'Text markiert – jetzt kopieren',
    'data.invalid': 'Das ist kein gültiges Oche-Backup',
    'data.importAsk.title': 'Daten ersetzen?',
    'data.importAsk.text': 'Dein aktueller Stand wird durch das Backup ersetzt. Du kannst das direkt danach rückgängig machen.',
    'data.importAsk.ok': 'Importieren',
    'data.imported': 'Import erfolgreich',
    'data.reset.title': 'Alles zurücksetzen?',
    'data.reset.text': 'Level, Sterne, Statistik und Rekorde werden gelöscht. Direkt danach kannst du es noch rückgängig machen.',
    'data.reset.text.cloud': 'Level, Sterne, Statistik und Rekorde werden gelöscht – auch in der Cloud. Direkt danach kannst du es noch rückgängig machen.',
    'data.reset.ok': 'Endgültig löschen',
    'data.resetDone': 'Daten zurückgesetzt',
    'data.undo': 'Rückgängig',
    'data.undone': 'Alter Stand wiederhergestellt',
    'data.reminder': 'Zeit für ein Backup: {n} Sessions seit dem letzten.',
    'data.reminder.btn': 'Jetzt sichern',
    'data.reminder.later': 'Später',
    'cancel': 'Abbrechen',
    'install.title': 'Zum Home-Bildschirm hinzufügen',
    'install.text': 'Im normalen Safari-Tab kann Safari deine Daten nach 7 Tagen ohne Nutzung löschen. Über „Teilen → Zum Home-Bildschirm“ bleibt Oche als App installiert.',
    'install.ok': 'Verstanden',
    'about.title': 'Über Oche',
    'about.version': 'Version',
    'about.privacy': 'Datenschutz',
    'about.privacy.pwa': 'Oche hat keine Konten, kein Tracking und keine Werbung. Alle Trainingsdaten bleiben auf diesem Gerät. Der Hoster (GitHub Pages) verarbeitet beim Laden der App technisch bedingt IP-Adressen in Server-Logs.',
    'about.privacy.artifact': 'Oche hat kein Tracking und keine Werbung. Dein Stand wird über Claude in deinem Konto gespeichert, damit er auf allen Geräten gleich ist. Die Schriften lädt diese Version von Google Fonts.',
    'about.licenses': 'Lizenzen',
    'about.licenses.text': 'Schriften Barlow und Barlow Condensed © The Barlow Project Authors, SIL Open Font License 1.1. Checkout-Tabellen und Level selbst erstellt.',
    'about.ofl': 'Lizenztext (OFL)',
    'about.storage': 'Datenhaltung',
    'about.close': 'Schließen'
  },
  en: {
    'co.now': 'now',
    'co.next': 'next',
    'co.or': 'or:',
    'co.or.short': 'or'
  }
};
const LANG = 'de';              // später: S.profile.settings.lang || navigator.language
const LOCALE = 'de-DE';         // Zahlen- und Datumsformat
const PLURAL = (typeof Intl !== 'undefined' && Intl.PluralRules) ? new Intl.PluralRules(LOCALE) : null;
function t(key, vars) {
  let k = key;
  if (vars && typeof vars.n === 'number' && PLURAL) {
    const pk = key + '.' + PLURAL.select(vars.n);
    if ((I18N[LANG] && pk in I18N[LANG]) || pk in I18N.de) k = pk;
  }
  let s = (I18N[LANG] && I18N[LANG][k]) ?? I18N.de[k] ?? key;
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, v) => (v in vars ? String(vars[v]) : m));
  return s;
}
