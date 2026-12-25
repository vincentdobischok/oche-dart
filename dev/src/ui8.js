/* =========================================================
   PHASE D – SPIELMODI (Oberfläche)
   Cricket, Around the Clock (Varianten), Halve-It, Shanghai, Killer, Konter-Check, Doppel-Route, Bot-Leiter.
   Auswahl und Setup im Screen „Spielen“ (zwei Schritte, Phase I), Solo-Varianten auch unter „Training“.
   Spiel-Screen, Bots, Ergebnis, Statistik je Modus/Variante, Hilfe & Regeln.
   ========================================================= */
Object.assign(I18N.de, {
  'ck.r.a': 'Einzel', 'ck.r.s': 'nur Single', 'ck.r.d': 'Doppel', 'ck.r.t': 'Triple', 'ck.r.b': 'mit Bull', 'ck.r.n': 'ohne Bull', 'ck.r.bs': 'mit Bull + Überspringen', 'ck.r.ns': 'ohne Bull + Überspringen',
  'rec.clk': 'Around the Clock {v}', 'rec.clk.old': 'Around the Clock {v} (früher, Regeln gemischt)', 'st.ck.old': 'Frühere Spiele ohne Regel-Trennung: Ø {avg}, Bestwert {best}.',
  'pm.cricket': 'Cricket', 'pm.clock': 'Around the Clock', 'pm.halveit': 'Halve-It', 'pm.shanghai': 'Shanghai', 'pm.killer': 'Killer',
  'pm.konter': 'Konter-Check', 'pm.droute': 'Doppel-Route', 'pm.x01': 'X01', 'pm.botlad': 'Bot-Leiter', 'pm.party': 'Party & Spiele',
  'pm.cricket.sub': '15–20 + Bull schließen', 'pm.clock.sub': '1 bis 20 der Reihe nach', 'pm.party.sub': 'Halve-It, Shanghai, Killer …',
  'pm.halveit.sub': 'Ohne Treffer wird halbiert', 'pm.shanghai.sub': 'S + D + T = Sofortsieg', 'pm.konter.sub': 'Scoren, dann kontern',
  'pm.droute.sub': 'Doppel-Ketten, 1 Dart je Doppel', 'pm.killer.sub': 'Leben nehmen über Doppel', 'pm.botlad.sub': '6 Gegner, Best of 5',
  'pm.mode': 'Spielmodus', 'pm.opts': 'Regeln', 'pm.need': '{name}: {min}–{max} Spieler', 'pm.needMin': '{name}: mindestens {min} Spieler',
  'pm.start': 'Spiel starten', 'pm.solo': 'Allein spielen',
  'cr.v': 'Variante', 'cr.std': 'Standard', 'cr.ct': 'Cut-Throat', 'cr.rounds': 'Rundenlimit', 'cr.noLimit': 'Ohne',
  'ck.v': 'Felder', 'ck.any': 'Einzel', 'ck.single': 'Nur Single', 'ck.double': 'Doppel', 'ck.triple': 'Triple',
  'ck.order': 'Reihenfolge', 'ck.up': '1 → 20', 'ck.down': '20 → 1', 'ck.rnd': 'Zufällig', 'ck.bull': 'Bull am Ende', 'ck.skip': 'Treffer überspringen',
  'ck.skip.hint': 'D zählt 2, T zählt 3 Felder weiter (nur bei „Einzel“).',
  'sh.rounds': 'Runden', 'kl.lives': 'Leben', 'kl.nums': 'Die Zahlen werden beim Start zufällig verteilt.',
  'ko.fmt': 'Spiel über', 'ko.rounds': 'Runden', 'ko.ft': 'First to', 'ko.n': 'Anzahl', 'ko.maxD': 'Darts pro Checkout (max.)',
  'rt.tpl': 'Route', 'rt.std': 'A/B wechselnd', 'rt.own': 'Eigene', 'rt.rounds': 'Runden', 'rt.ownHint': 'Tippe Doppel in der Reihenfolge der Route (max. 6).',
  'rt.clear': 'Leeren', 'rt.ownEmpty': 'Eigene Route: erst Doppel antippen', 'hv.targets': 'Ziele',
  'on': 'An', 'off': 'Aus', 'st.start': 'Anwurf',
  'p.round': 'Runde {r}', 'p.roundOf': 'Runde {r}/{n}', 'p.restMiss': 'Rest daneben', 'p.restMiss.aria': 'Übrige Darts dieser Aufnahme als daneben eintragen',
  'p.miss': 'Daneben', 'p.other': 'Daneben / andere', 'p.target': 'Ziel', 'p.score': 'Punkte', 'p.done': 'durch',
  'p.botAim': 'zielt auf {t}', 'p.botReady': 'macht sich bereit …', 'p.turn': 'Jetzt wirft', 'p.last': '{name}: {darts}',
  'p.mpr': 'MPR', 'p.closed': '{n}/7 zu', 'p.lives': '{n} Leben', 'p.lives.one': '1 Leben', 'p.lives.other': '{n} Leben', 'p.killer': 'Killer', 'p.out': 'raus',
  'p.own': 'Deine Zahl', 'p.becomeKiller': 'Triff D{n}, um Killer zu werden', 'p.hunt': 'Triff die Doppel der Gegner',
  'p.ko.score': 'Scoring-Aufnahme', 'p.ko.scoreSub': 'So viele Punkte wie möglich – damit muss {name} kontern', 'p.ko.scoreSub.me': 'So viele Punkte wie möglich – damit musst du kontern', 'p.ko.from.me': 'Dein Score',
  'p.ko.check': 'Checke {n}', 'p.ko.from': 'Score von {name}', 'p.ko.dartsLeft': 'noch {n} Darts', 'p.ko.dartsLeft.one': 'noch 1 Dart', 'p.ko.dartsLeft.other': 'noch {n} Darts', 'p.ko.checked': '{n} Darts ✓', 'p.ko.checked.one': '1 Dart ✓', 'p.ko.checked.other': '{n} Darts ✓',
  'p.ko.capped': '{s} gekappt auf {n}', 'p.sum': 'Summe', 'p.dart': 'Dart für Dart',
  'p.sh.hint': 'Single + Double + Triple = Shanghai', 'p.hv.half': 'halbiert', 'p.dbl': 'Doppel', 'p.single': 'Single',
  'p.ck.any': 'Jedes Feld der Zahl zählt', 'p.ck.single': 'Nur das Single-Feld zählt', 'p.ck.double': 'Nur das Doppel zählt', 'p.ck.triple': 'Nur das Triple zählt',
  'p.route': 'Route {r}', 'p.mark1': '1 Mark', 'p.mark2': '2 Marks', 'p.mark3': 'geschlossen',
  'news.modes': 'Neue Spielmodi', 'news.modes.sub': ' – Cricket, Around the Clock, Halve-It, Shanghai und Killer, mit Gästen, Profilen und Bots.',
  'news.train': 'Konter-Check & Doppel-Route', 'news.train.sub': ' – Checkouts unter Druck und Doppel-Routen; Trainingswerte bleiben getrennt von deiner Match-Statistik.',
  'news.lad': 'Bot-Leiter', 'news.lad.sub': ' – sechs Bots, Stufe für Stufe stärker.',
  'pr.won': 'Gewonnen!', 'pr.wins': '{name} gewinnt', 'pr.draw': 'Unentschieden', 'pr.share': '{name} gewinnen gemeinsam', 'pr.done': 'Fertig!', 'pr.ab': 'Beendet',
  'pr.table': 'Endstand', 'pr.again': 'Nochmal', 'pr.rematch': 'Revanche', 'pr.new': 'Neues Spiel', 'pr.home': 'Zur Startseite',
  'pr.note': 'Diese Werte zählen nur für diesen Modus – 3-Dart-Ø und Doppelquote aus X01 bleiben unberührt.',
  'pl.win': 'Sieg', 'pl.lose': 'Niederlage · {name} gewinnt', 'pl.draw': 'Unentschieden', 'pl.loseN': 'Niederlage · {name} gewinnen', 'pl.ab': 'abgebrochen',
  'lad.title': 'Bot-Leiter', 'lad.intro': 'Sechs Gegner, jeder ein Stück stärker. Schlag sie nacheinander – jeweils Best of 5 Legs, 501 Double-Out.',
  'lad.go': 'Herausfordern', 'lad.again': 'Nochmal', 'lad.beaten': 'geschlagen', 'lad.next': 'nächster Gegner', 'lad.locked': 'gesperrt',
  'lad.done': 'Alle sechs geschlagen – du bist oben angekommen.', 'lad.up': 'Stufe {n} geschafft!', 'lad.upNext': 'Nächster Gegner: {name}',
  'lad.toLadder': 'Zur Bot-Leiter', 'lad.stage': 'Bot-Leiter · Stufe {n}', 'lad.progress': '{n}/6 geschlagen', 'lad.step': 'Stufe {n}',
  'lad.s1': 'Wirft locker, Doppel wackeln', 'lad.s2': 'Solide 20er, nervös auf Doppel', 'lad.s3': 'Konstanter Scorer',
  'lad.s4': 'Stark auf den Doppeln', 'lad.s5': 'Viele 100er, kühl im Finish', 'lad.s6': 'Fast fehlerfrei',
  'st.heat.match': 'Spiel', 'st.heat.train': 'Training', 'st.heat.trainNote': 'Doppel-Route (Trainingswert, getrennt von der Match-Doppelquote): {v}',
  'st.var': 'Variante', 'st.games': 'Spiele', 'st.wins': 'Siege', 'st.winRate': 'Siegquote', 'st.perNum': 'Trefferquote pro Zahl',
  'st.perDbl': 'Trefferquote pro Doppel', 'st.coRange': 'Checkout-Quote nach Bereich', 'st.hvTargets': 'Treffer-Runden je Ziel',
  'help.cricket': 'Regeln Cricket', 'help.clock': 'Regeln Around the Clock', 'help.halveit': 'Regeln Halve-It', 'help.shanghai': 'Regeln Shanghai',
  'help.killer': 'Regeln Killer', 'help.konter': 'Regeln Konter-Check', 'help.droute': 'Regeln Doppel-Route', 'help.botlad': 'Bot-Leiter', 'help.nav': 'So findest du dich zurecht',
  'help.cricket.p': 'Gespielt wird auf 15, 16, 17, 18, 19, 20 und Bull. Single = 1 Mark, Double = 2, Triple = 3; Single-Bull 1, Bull 2.\nMit 3 Marks ist eine Zahl geschlossen. Weitere Treffer darauf bringen Punkte (Wert der Zahl, Bull 25), solange mindestens ein Gegner sie noch offen hat.\nStandard: Die Punkte bekommst du selbst. Es gewinnt, wer alle Zahlen geschlossen hat und mindestens so viele Punkte hat wie jeder Gegner.\nCut-Throat: Die Punkte bekommen die Gegner, die die Zahl noch offen haben. Es gewinnt, wer alles geschlossen hat und höchstens so viele Punkte hat wie jeder Gegner.\nRundenlimit: Danach entscheiden die Punkte (Cut-Throat: die wenigsten), bei Gleichstand die Marks, sonst unentschieden.\nMPR = Marks pro Runde (3 Darts). Gezählt werden Marks, die schließen oder punkten.',
  'help.clock.p': 'Die Zahlen 1 bis 20 der Reihe nach treffen (oder 20 → 1 oder zufällig), optional am Ende das Bull. Pro Aufnahme 3 Darts.\nEinzel: Jedes Feld der Zahl zählt (Single, Double, Triple). Nur Single: nur die Single-Felder. Doppel: nur das Doppel der Zahl, am Ende das Bull (50). Triple: nur das Triple, am Ende das Bull (50).\nTreffer überspringen (nur Einzel): Double bringt 2, Triple 3 Felder weiter – über das Bull hinaus springt man nie.\nMit mehreren Spielern gewinnt, wer zuerst durch ist. Allein zählt die Anzahl Darts. Bestwerte gibt es getrennt je Regel: mit oder ohne Bull, mit oder ohne Überspringen.',
  'help.halveit.p': 'Neun Runden mit festen Zielen: 15, 16, beliebiges Doppel, 17, 18, beliebiges Triple, 19, 20, Bull.\nJeder Treffer aufs Ziel zählt seinen Wert (Double doppelt, Triple dreifach; Single-Bull 25, Bull 50). Alle starten bei 0.\nTriffst du in einer Aufnahme das Ziel kein einziges Mal, wird dein Stand halbiert (ungerade Zahlen aufgerundet).\nNach der Bull-Runde gewinnt der höchste Stand; Gleichstand = unentschieden.',
  'help.shanghai.p': 'In Runde 1 zählt nur die 1, in Runde 2 nur die 2 und so weiter (7, 10 oder 20 Runden).\nSingle zählt den Wert, Double doppelt, Triple dreifach.\nShanghai: Single, Double und Triple der Rundenzahl in einer Aufnahme – das gewinnt sofort.\nSonst gewinnt nach der letzten Runde der höchste Stand; Gleichstand = unentschieden.',
  'help.killer.p': 'Jeder bekommt zufällig eine eigene Zahl (1–20) und 3 oder 5 Leben. Es zählen nur Doppel.\nTriffst du das Doppel deiner Zahl, wirst du Killer.\nAls Killer nimmt jedes Doppel einer gegnerischen Zahl diesem Spieler ein Leben. Triffst du als Killer dein eigenes Doppel, verlierst du selbst ein Leben.\nWer keine Leben mehr hat, ist raus. Wer als Letzter übrig ist, gewinnt.\nKiller wird mit vielen Hausregeln gespielt; Oche nutzt diese gängige Grundform.',
  'help.konter.p': 'Jede Runde hat zwei Teile. Zuerst wirft jeder eine Aufnahme auf Punkte – so hoch wie möglich.\nDann checkt jeder den Score seines Nachfolgers mit Double-Out: Spieler 1 den von Spieler 2, Spieler 2 den von Spieler 3 … der Letzte den von Spieler 1 (zu zweit über Kreuz).\nIst der Score über 170 oder nicht checkbar (z. B. 169, 168, 166, 165, 163, 162, 159), gilt der nächste checkbare Wert darunter. Unter 2 gilt 2.\nGeworfen wird Aufnahme um Aufnahme, Dart für Dart. Bust: Der Rest bleibt wie vor der Aufnahme, und die Aufnahme zählt als volle 3 Darts – auch wenn du schon mit dem ersten Dart überwirfst. Nach jedem Durchgang bekommt, wer gecheckt hat, 1 Punkt – bei mehreren der mit den wenigsten Darts, bei Gleichstand alle. Nach der Höchstzahl Darts ohne Check gibt es keinen Punkt.\nGespielt wird über N Runden (meiste Punkte gewinnt) oder First to N Punkte. Die Checkout-Hilfe zeigt den Profi-Weg und eine Alternative.',
  'help.droute.p': 'Pro Aufnahme ein Dart auf jedes Doppel der Route – zum Beispiel D20, D10, D5. Standard: Runde A D20 → D10 → D5, Runde B D16 → D8 → D4, abwechselnd.\nJeder Treffer bringt 1 Punkt. Eingabe je Dart: Doppel, Single oder daneben (Single zählt nur für die Statistik).\nNach den Runden gewinnt, wer die meisten Punkte hat. Eigene Routen: beliebige Doppel inkl. Bull, 1 bis 6 Darts.\nDie Trefferquote pro Doppel erscheint als Trainingswert in der Doppel-Heatmap (Umschalter „Training“) – getrennt von deiner Match-Doppelquote.',
  // Phase G: Trainingsspiele gegen Freunde oder Bot
  'setup.vs.solo': 'Allein', 'setup.vs.mp': 'Freunde', 'setup.vs.hint': 'Weiter zur Spielerauswahl',
  'vs.lad': 'Ziel {a} · {b} ✓', 'vs.coDarts': '{a}/{b} in {n} Darts', 'vs.coDarts.one': '{a}/{b} in 1 Dart', 'vs.coDarts.other': '{a}/{b} in {n} Darts',
  'vs.bobs.sub': 'Treffer je +{n}, keiner −{n}', 'vs.fail': 'nicht geschafft',
  'vs.ladInfo': '10 Runden, 9 Darts je Ziel, Start bei 121. Jeder klettert auf seiner eigenen Leiter.', 'vs.rndInfo': '10 Zahlen, 6 Darts je Zahl. Alle bekommen dieselben Zahlen.',
  'vs.bobsInfo': 'D1 bis Bull, je 3 Darts, Start mit 27 Punkten.', 'vs.atcInfo': 'D1 bis D20 und Bull. Wer zuerst durch ist, gewinnt.',
  'vs.rec': '{a}:{b}', 'vs.recD': '{a}:{b} ({n} Remis)', 'vs.title': 'Bilanz gegen Gäste und Bots', 'vs.opp': 'Gegner', 'vs.draws': 'Remis',
  'help.bobs': 'Regeln Bob\'s 27', 'help.drill': 'Regeln Doppel-Drill', 'help.atc': 'Regeln Doppel-Runde', 'help.ladder': 'Regeln 121-Leiter', 'help.random': 'Regeln Zufalls-Checkouts', 'help.score100': 'Regeln Scoring-Drill',
  'help.bobs.p': 'Start mit 27 Punkten. Pro Runde 3 Darts auf ein Doppel, von D1 bis D20, zum Schluss das Bull.\nJeder Treffer zählt den Wert des Doppels, kein Treffer zieht ihn einmal ab. Bei 0 oder weniger ist Schluss.\nGegeneinander: Alle werfen rundenweise auf dasselbe Doppel. Wer auf 0 fällt, ist raus. Ist nur noch einer drin, gewinnt er am Ende der Runde. Fallen die Letzten in derselben Runde raus, ist es unentschieden. Sonst gewinnt die höchste Punktzahl nach dem Bull.',
  'help.drill.p': 'Ein Doppel, 15, 30 oder 60 Darts. Gezählt werden die Treffer.\nGegeneinander: Alle werfen auf dasselbe Doppel, immer 3 Darts im Wechsel. Die meisten Treffer gewinnen, bei Gleichstand ist es unentschieden.',
  'help.atc.p': 'D1 bis D20 der Reihe nach, zum Schluss das Bull. Erst nach einem Treffer geht es zum nächsten Doppel.\nGegeneinander: Wer zuerst durch ist, gewinnt. Die Runde wird zu Ende gespielt; schaffen es mehrere, zählen die wenigsten Darts, sonst ist es unentschieden.',
  'help.ladder.p': 'Start bei 121, 9 Darts pro Ziel, Double-Out. Gecheckt: Ziel +1. Nicht gecheckt: Ziel −1, aber nie unter 121. 10 Runden.\nBust setzt auf den Stand vor der Aufnahme zurück und kostet die ganze Aufnahme.\nGegeneinander: Jeder klettert auf seiner eigenen Leiter, geworfen wird Aufnahme um Aufnahme. Es gewinnt der höchste geschaffte Checkout, dann die Zahl der Checkouts.',
  'help.random.p': '10 zufällige Reste aus dem Bereich, je 6 Darts, Double-Out. Bust setzt auf den Stand vor der Aufnahme zurück und kostet die ganze Aufnahme.\nGegeneinander: Alle bekommen dieselben Zahlen in derselben Reihenfolge. Die meisten Checkouts gewinnen, dann die wenigsten Darts in den geschafften.',
  'help.score100.p': '33 oder 10 Aufnahmen auf die 20 oder die 19. Alles zählt, auch was daneben landet. Ergebnis ist der 3-Dart-Schnitt.\nGegeneinander: Gleiches Ziel und gleich viele Aufnahmen für alle. Die meisten Punkte gewinnen.',
  'help.nav.p': 'Start: dein Tagesplan, dein nächstes Level und Abkürzungen zu den Spielen.\nPfad: 300 Level vom Anfänger bis kurz vor Profi. Jedes Level sagt dir, was du üben sollst und wann du es geschafft hast.\nSpielen: erst das Spiel auswählen, dann Mitspieler oder Bot und die Regeln. „Nochmal wie zuletzt“ startet dein letztes Spiel mit denselben Regeln und Mitspielern.\nTraining: Übungen, sortiert nach dem, was du verbessern willst – Scoring, Doppel, Checkout, Treffsicherheit und Matchpraxis. Mit Aufwärmen und Einstufungstest geht es los.\nStatistik: dein Verlauf, deine Rekorde und alle gespielten Partien.',
  'help.botlad.p': 'Sechs erfundene Gegner mit steigender Stärke. Jedes Duell ist ein Match über Best of 5 Legs, 501 Double-Out.\nGewinnst du, ist der nächste Gegner frei. Geschlagene Gegner kannst du jederzeit erneut fordern.\nDie Bots werfen jeden Dart auf echter Board-Geometrie, kalibriert auf Schnitt und Doppelquote.'
});

const isParty = () => !!G && G.cfg.type === 'party';
const pmName = m => isVs(m) ? FREE_META[m].name : t('pm.' + m);
/* Titel einer Party-Konfiguration (Modus + Variante) */
function partyTitle(mode, P) {
  if (isVs(mode)) return freeCfgOf(mode, P).title;
  const n = pmName(mode);
  switch (mode) {
    case 'cricket': return `${n} · ${t(P.v === 'ct' ? 'cr.ct' : 'cr.std')}${P.team ? ' · ' + t('st.team2') : ''}`;
    case 'clock': return `${n} · ${t('ck.' + P.v)}`;
    case 'shanghai': return `${n} · ${t('u.roundsSurvived', { n: P.rounds })}`;
    case 'konter': return `${n} · ${P.fmt === 'ft' ? t('ko.ftN', { n: P.n }) : t('u.roundsSurvived', { n: P.n })}`;
    case 'droute': return `${n} · ${P.routes.map(r => r.map(tokLabel).join('→')).join(' / ')}`.slice(0, 80);
  }
  return n;
}
function partyVariant(c) {
  const P = c.params;
  switch (c.mode) {
    case 'cricket': return t(P.v === 'ct' ? 'cr.ct' : 'cr.std') + (P.rounds ? ` · ${t('u.roundsSurvived', { n: P.rounds })}` : '');
    case 'clock': return [t('ck.' + P.v), t('ck.' + P.order), P.bull ? 'Bull' : '', P.skip ? t('ck.skip') : ''].filter(Boolean).join(' · ');
    case 'shanghai': return t('u.roundsSurvived', { n: P.rounds });
    case 'killer': return t('p.lives', { n: P.lives });
    case 'konter': return t('ko.sum', { a: P.fmt === 'ft' ? t('ko.ftN', { n: P.n }) : t('u.roundsSurvived', { n: P.n }), maxD: P.maxD });
    case 'droute': return P.routes.map(r => r.map(tokLabel).join('→')).join(' / ');
    case 'drill': return `${tokLabel(P.target)} · ${t('u.darts', { n: P.darts })}`;
    case 'random': return P.range.join('–');
    case 'score100': return `${P.target} · ${t('u.darts', { n: P.visits * 3 })}`;
  }
  return '';
}
const pmCls = m => modeCls(m);

/* ---------- Setup („Spielen“) ---------- */
const GM_LIST = ['x01', 'cricket', 'clock', 'halveit', 'shanghai', 'killer', 'konter', 'droute', ...VS_MODES, 'botlad'];
function poDefaults() {
  return { cricket: { v: 'std', rounds: 20 }, clock: { v: 'any', order: 'up', bull: 'on', skip: 'off' }, halveit: {}, shanghai: { rounds: 7 }, killer: { lives: 3 },
    konter: { fmt: 'rounds', n: 10, maxD: 9 }, droute: { tpl: 'std', rounds: 10, own: [] },
    bobs: {}, drill: { target: weakestDouble(), darts: 30 }, atc: {}, ladder: {}, random: { range: '61-100' }, score100: { target: 20, visits: 33 } };
}
const gmIcon = m => ({ x01: 'target', botlad: 'ladder' })[m] || PARTY_META[m].icon;
const gmSub = m => t((m === 'x01' || isVs(m) ? 'gm.' : 'pm.') + m + '.sub');
/* Schritt 1 (Phase I): alle Spiele auf einen Blick. Große Karte für X01, Kacheln für Klassiker und Party, Liste für die Trainingsduelle */
const GM_GROUPS = [['classic', ['x01', 'cricket', 'botlad']], ['party', ['killer', 'halveit', 'shanghai', 'konter']], ['duel', ['clock', 'atc', 'drill', 'bobs', 'droute', 'ladder', 'random', 'score100']]];
function lastMatchBtn() {
  const g = lastInfo();
  if (!g) return '';
  return `<button class="last-btn ${g.cls}" data-act="play.last">${icon('refresh')}<span><b>${esc(t('play.last'))}</b><small>${esc([g.name, g.rules].filter(Boolean).join(' · '))}</small><small>${esc(g.who)}</small></span>${icon('play')}</button>`;
}
function viewPlayPick() {
  const lad = S.profile.lad || 0;
  const hero = m => `<button class="gm-hero ${pmCls(m)}" data-act="mp.gm" data-arg="${m}"><span class="mt-ic">${icon(gmIcon(m))}</span><span class="gh-tx"><b>${esc(pmName(m))}</b><small>${esc(gmSub(m))}</small></span>${chalkBoard()}</button>`;
  const tileOf = m => `<button class="mode-tile ${pmCls(m)}" data-act="mp.gm" data-arg="${m}"><span class="mt-ic">${icon(gmIcon(m))}</span><b>${esc(pmName(m))}</b><small>${esc(m === 'botlad' && lad ? t('lad.progress', { n: lad }) : gmSub(m))}</small></button>`;
  const row = m => `<button class="gm-line ${pmCls(m)}" data-act="mp.gm" data-arg="${m}"><span class="mt-ic">${icon(gmIcon(m))}</span><span class="gh-tx"><b>${esc(pmName(m))}</b><small>${esc(gmSub(m))}</small></span>${icon('chev')}</button>`;
  return `
  <header class="topbar"><div class="title"><span class="eyebrow">${esc(t('gm.eyebrow'))}</span><h1>${esc(t('play.title'))}</h1></div></header>
  <div class="page play-pick">
    ${lastMatchBtn()}
    ${GM_GROUPS.map(([g, ms]) => `<section class="gm-g" id="gm-${g}" aria-labelledby="gmh-${g}"><div class="section-h"><h2 id="gmh-${g}">${esc(t('gm.g.' + g))}</h2><small>${esc(t('gm.g.' + g + '.sub'))}</small></div>
      ${g === 'classic' ? hero(ms[0]) : ''}
      ${g === 'duel' ? `<div class="gm-lines">${ms.map(row).join('')}</div>` : `<div class="gm-tiles">${ms.filter(m => m !== 'x01').map(tileOf).join('')}</div>`}</section>`).join('')}
    ${/*<pwa>*/frPick() + /*</pwa>*/''}
  </div>`;
}
/* Spielauswahl öffnen; at = Abschnitt („party“) oder Spiel, zu dem gescrollt wird */
function openPick(at) {
  go('play', { pick: true });
  const el = at && ($('#gm-' + at) || $(`.play-pick [data-act="mp.gm"][data-arg="${at}"]`));
  if (!el) return;
  const v = $('#view'), r = el.getBoundingClientRect(), vr = v.getBoundingClientRect(), top = v.querySelector('.topbar').offsetHeight;
  if (el.tagName !== 'BUTTON') v.scrollTop = r.top - vr.top - top;
  else { if (r.bottom > vr.bottom || r.top < vr.top + top) v.scrollTop = r.top - vr.top - (vr.height - r.height) / 2; el.focus({ preventScroll: true }); }
}
/* Schritt 2: das gewählte Spiel, antippen führt zurück zur Auswahl */
function gmBar() {
  const m = MPS.gm;
  return `<button class="gm-bar ${pmCls(m)}" data-act="play.pick" data-gm="${m}" aria-label="${esc(t('gm.changeAria', { name: pmName(m) }))}"><span class="mt-ic">${icon(gmIcon(m))}</span><span class="gh-tx"><b>${esc(pmName(m))}</b><small>${esc(gmSub(m))}</small></span><span class="gm-chg">${icon('swap')}<span>${esc(t('gm.change'))}</span></span></button>`;
}
function poSeg(key, options, cls = '') {
  const cur = MPS.po[MPS.gm][key];
  return `<div class="seg ${options.length === 3 ? 'three' : options.length === 4 ? 'four' : ''} ${cls} big" role="group">${options.map(([v, l]) => `<button aria-pressed="${String(cur) === String(v)}" data-act="pm.opt" data-arg="${key}=${v}">${esc(l)}</button>`).join('')}</div>`;
}
function partyOptsCard() {
  const gm = MPS.gm, o = MPS.po[gm];
  let f = '';
  switch (gm) {
    case 'cricket':
      f = `<div class="field"><span class="eyebrow">${esc(t('cr.v'))}</span>${poSeg('v', [['std', t('cr.std')], ['ct', t('cr.ct')]])}</div>
        <div class="field"><span class="eyebrow">${esc(t('cr.rounds'))}</span>${poSeg('rounds', [[15, '15'], [20, '20'], [25, '25'], [0, t('cr.noLimit')]])}</div>`;
      break;
    case 'clock':
      f = `<div class="field"><span class="eyebrow">${esc(t('ck.v'))}</span>${poSeg('v', [['any', t('ck.any')], ['single', t('ck.single')], ['double', t('ck.double')], ['triple', t('ck.triple')]])}</div>
        <div class="field"><span class="eyebrow">${esc(t('ck.order'))}</span>${poSeg('order', [['up', t('ck.up')], ['down', t('ck.down')], ['rnd', t('ck.rnd')]])}</div>
        <div class="field two"><div><span class="eyebrow">${esc(t('ck.bull'))}</span>${poSeg('bull', [['on', t('on')], ['off', t('off')]])}</div>
        <div><span class="eyebrow">${esc(t('ck.skip'))}</span>${o.v === 'any' ? poSeg('skip', [['off', t('off')], ['on', t('on')]]) : `<p class="faint po-note">${esc(t('ck.skip.hint'))}</p>`}</div></div>`;
      break;
    case 'halveit':
      f = `<div class="field"><span class="eyebrow">${esc(t('hv.targets'))}</span><div class="tg-chips">${HALVE_T.map(x => `<span>${esc(halveLabel(x))}</span>`).join('')}</div></div>`;
      break;
    case 'shanghai':
      f = `<div class="field"><span class="eyebrow">${esc(t('sh.rounds'))}</span>${poSeg('rounds', [[7, '1–7'], [10, '1–10'], [20, '1–20']])}</div>`;
      break;
    case 'killer':
      f = `<div class="field"><span class="eyebrow">${esc(t('kl.lives'))}</span>${poSeg('lives', [[3, '3'], [5, '5']])}</div><p class="faint po-note">${esc(t('kl.nums'))}</p>`;
      break;
    case 'konter':
      f = `<div class="field"><span class="eyebrow">${esc(t('ko.fmt'))}</span>${poSeg('fmt', [['rounds', t('ko.rounds')], ['ft', t('ko.ft')]])}${poSeg('n', o.fmt === 'ft' ? [[3, '3'], [5, '5'], [7, '7']] : [[5, '5'], [10, '10'], [15, '15']])}</div>
        <div class="field"><span class="eyebrow">${esc(t('ko.maxD'))}</span>${poSeg('maxD', [[6, '6'], [9, '9'], [12, '12']])}</div>`;
      break;
    case 'droute': {
      const own = o.own || [];
      f = `<div class="field"><span class="eyebrow">${esc(t('rt.tpl'))}</span>${poSeg('tpl', [['std', t('rt.std')], ['d18', 'D18→D9'], ['d12', 'D12→D6→D3'], ['own', t('rt.own')]], 'wide')}</div>
        ${o.tpl === 'own' ? `<div class="field"><p class="faint po-note">${esc(t('rt.ownHint'))}</p>
          <div class="rt-own" aria-live="polite">${own.length ? own.map(tokLabel).map(esc).join(' → ') : '–'}${own.length ? ` <button class="link-btn" data-act="pm.rtClear">${icon('close')}${esc(t('rt.clear'))}</button>` : ''}</div>
          <div class="dbl-grid">${ALL_DOUBLES.map(d => `<button data-act="pm.rtAdd" data-arg="${d}" ${own.length >= ROUTE_MAX ? 'disabled' : ''}>${d === 'BULL' ? 'Bull' : d.slice(1)}</button>`).join('')}</div></div>` : ''}
        <div class="field"><span class="eyebrow">${esc(t('rt.rounds'))}</span>${poSeg('rounds', [[5, '5'], [10, '10'], [20, '20']])}</div>`;
      break;
    }
    case 'drill':
      f = `<div class="field"><span class="eyebrow">${esc(t('w.dbl'))}</span><div class="dbl-grid">${ALL_DOUBLES.map(d => `<button aria-pressed="${o.target === d}" data-act="pm.opt" data-arg="target=${d}">${d === 'BULL' ? 'Bull' : d.slice(1)}</button>`).join('')}</div></div>
        <div class="field"><span class="eyebrow">${esc(t('w.darts'))}</span>${poSeg('darts', [[15, '15'], [30, '30'], [60, '60']])}</div>`;
      break;
    case 'random':
      f = `<div class="field"><span class="eyebrow">${esc(t('w.range'))}</span>${poSeg('range', CO_RANGES.map(r => [r.join('-'), r.join('–')]))}</div><p class="faint po-note">${esc(t('vs.rndInfo'))}</p>`;
      break;
    case 'score100':
      f = `<div class="field"><span class="eyebrow">${esc(t('w.target'))}</span>${poSeg('target', [[20, t('setup.t20')], [19, t('setup.t19')]])}</div>
        <div class="field"><span class="eyebrow">${esc(t('setup.len'))}</span>${poSeg('visits', [[10, t('setup.v10')], [33, t('setup.v33')]])}</div>`;
      break;
    case 'bobs': case 'atc': case 'ladder':
      f = `<p class="faint po-note">${esc(t({ bobs: 'vs.bobsInfo', atc: 'vs.atcInfo', ladder: 'vs.ladInfo' }[gm]))}</p>`;
      break;
  }
  const n = MPS.players.length;
  const st = n > 1 ? `<div class="field"><span class="eyebrow">${esc(t('st.start'))}</span>${mpSeg('startMode', [['rnd', t('mp.st.rndShort')], ['fix', t('mp.st.fixShort')], ['bull', t('mp.st.bullShort')]])}</div>` : '';
  return `<section class="card ${pmCls(gm)} po-card"><div class="card-h"><span class="eyebrow">${icon(PARTY_META[gm].icon)}${esc(t('pm.opts'))}</span><button class="link-btn" data-act="help" data-arg="${gm}">${icon('info')}${esc(t('help.eyebrow'))}</button></div>${f}${st}</section>`;
}
const halveLabel = x => x === 'D' ? t('ck.double') : x === 'T' ? t('ck.triple') : x === 'B' ? 'Bull' : x;
function partyWhy() {
  const gm = MPS.gm, n = MPS.players.length, mn = isVs(gm) ? 1 : PM_MIN[gm], mx = pmMax(gm);
  if (n < mn || n > mx) return mx >= 8 ? t('pm.needMin', { name: pmName(gm), min: mn }) : t('pm.need', { name: pmName(gm), min: mn, max: mx });
  if (teamWhy()) return teamWhy();
  if (gm === 'droute' && MPS.po.droute.tpl === 'own' && !(MPS.po.droute.own || []).length) return t('rt.ownEmpty');
  return '';
}
function partyFoot() {
  const why = partyWhy(), n = MPS.players.length, solo = n === 1 && (isVs(MPS.gm) || PM_MIN[MPS.gm] === 1);
  return `<div class="play-foot">
    <p class="pf-sum">${esc([pmName(MPS.gm), partyVariant({ mode: MPS.gm, params: partyParams(MPS.gm, poToParams(), Math.max(1, n)) })].filter(Boolean).join(' · '))}<br><span class="faint">${solo ? esc(t('pm.solo')) : n === 1 ? '' : esc(teamOn() ? t('st.team2') : t('st.nplayers', { n }))}</span></p>
    <button class="btn primary ${pmCls(MPS.gm)}" data-act="mp.start" ${why ? 'disabled aria-describedby="pfWhy"' : ''}>${icon('play')}${esc(solo ? t('pm.solo') : t('pm.start'))}</button>
    ${why ? `<p class="pf-why" id="pfWhy">${esc(why)}</p>` : ''}
  </div>`;
}
/* Entwurf → Parameter (partyParams prüft alles) */
function poToParams(gm = MPS.gm, o = MPS.po[gm] || {}) {
  switch (gm) {
    case 'clock': return { v: o.v, order: o.order, bull: o.bull !== 'off', skip: o.skip === 'on' };
    case 'droute': return { tpl: o.tpl, rounds: o.rounds, routes: o.tpl === 'own' ? [o.own || []] : null };
    case 'random': return { range: String(o.range).split('-').map(Number) };
    default: return { ...o };
  }
}
function startPartyFromSetup(first) {
  const s = MPS, gm = s.gm, n = s.players.length;
  const why = partyWhy();
  if (why) { toast(esc(why)); return; }
  // Phase G: allein immer das unveränderte Solo-Spiel
  if (isVs(gm) && n === 1) { noteLast(gm, s.po[gm], s.players, s.vs, s.startMode); commit(); startGame(freeCfg(gm, partyParams(gm, poToParams(), 1))); return; }
  if (s.startMode === 'bull' && first == null && n > 1) { openBullSheet(); return; }
  const players = s.players.map(p => {
    if (p.k === 'bot') { const cb = calibrateBot(p.avg, p.dq); return { nm: p.nm, k: 'bot', avg: p.avg, dq: p.dq, my: p.my, sig: cb.sig, sigD: cb.sigD }; }
    return p.k === 'prof' ? { nm: p.nm, k: 'prof', pid: p.pid } : { nm: p.nm, k: p.k/*<pwa>*/, ...(teamOn() ? {} : frKeep(p))/*</pwa>*/ };
  });
  const now = Date.now();
  for (const p of s.players) if (p.k === 'guest' && S.vs.guests[p.nm]) S.vs.guests[p.nm].ts = now;
  if (isVs(gm)) for (const p of s.players) if (p.k === 'guest' && S.vsg.guests[p.nm]) S.vsg.guests[p.nm].ts = now;
  noteLast(gm, s.po[gm], s.players, s.vs, s.startMode, teamOn() ? 1 : 0); commit();
  const P = poToParams();
  if (teamOn()) P.team = 1;
  P.first = first != null ? clamp(+first, 0, n - 1) : s.startMode === 'rnd' ? Math.floor(Math.random() * n) : 0;
  startGame(partyCfg(gm, players, P));
}
/* Aus dem Trainings-Setup: gleiche Optionen, Gegner auf dem Spielen-Screen wählen (Phase G) */
function openVsSetup(gm, vs, opts) {
  openMatchSetup(vs === 'bot' ? 'bot' : 'mp', true);
  poGuard();
  MPS.gm = gm;
  if (opts) Object.assign(MPS.po[gm], opts);
  closeLayer(); go('play');
}
/* Aus Start-Kacheln/Training: Spielen-Screen mit Modus öffnen (solo = nur du) */
function openPartySetup(gm, solo) {
  if (!MPS) openMatchSetup('mp', true);
  if (!GM_LIST.includes(gm)) gm = 'x01';
  MPS.gm = gm;
  if (!MPS.po) MPS.po = poDefaults();
  if (solo) { MPS.vs = 'mp'; MPS.players = [{ nm: meName(), k: 'me' }]; }
  closeLayer(); go('play');
}
function poGuard() {
  if (!MPS.po) MPS.po = poDefaults();
  if (!MPS.gm) MPS.gm = 'x01';
  // Der Entwurf bleibt beim Wechsel des Spiels stehen: inzwischen gelöschte Profile raus, eigener Name aktuell
  MPS.players = MPS.players.filter(p => p.k !== 'prof' || (p.pid !== PROF.cur && profById(p.pid)));
  const me = MPS.players.find(p => p.k === 'me'); if (me) me.nm = meName();
}

/* ---------- Bot-Leiter (D3) ---------- */
const BOT_LADDER = [
  { nm: 'Kalle Kreide', avg: 32, dq: 12 }, { nm: 'Mira Messing', avg: 42, dq: 17 }, { nm: 'Udo Umlauf', avg: 52, dq: 22 },
  { nm: 'Fenja Flight', avg: 62, dq: 30 }, { nm: 'Bruno Bogey', avg: 75, dq: 35 }, { nm: 'Lotte Lichtwurf', avg: 90, dq: 42 }
];
function ladderCard() {
  const lad = S.profile.lad || 0;
  const rows = BOT_LADDER.map((b, i) => {
    const beaten = i < lad, next = i === lad, locked = i > lad;
    return `<li class="lad-row ${beaten ? 'beaten' : next ? 'next' : 'locked'}">
      <span class="lad-n num">${i + 1}</span>
      <span class="lad-b"><b>${esc(b.nm)}</b><small>${esc(t('lad.info', { avg: b.avg, dq: b.dq, a: t('lad.s' + (i + 1)) }))}</small></span>
      ${locked ? `<span class="lad-st">${icon('lock')}<span class="sr">${esc(t('lad.locked'))}</span></span>`
        : `<button class="btn ${next ? 'primary' : 'secondary'} small" data-act="lad.go" data-arg="${i}" aria-label="${esc((next ? t('lad.go') : t('lad.again')) + ': ' + b.nm)}">${beaten ? icon('check') : icon('play')}${esc(next ? t('lad.go') : t('lad.again'))}</button>`}
    </li>`;
  }).join('');
  return `<section class="card m-x01 lad-card"><div class="card-h"><span class="eyebrow">${icon('ladder')}${esc(t('lad.title'))}</span><span class="pill brass">${esc(t('lad.progress', { n: lad }))}</span></div>
    <p class="muted lad-intro">${esc(lad >= 6 ? t('lad.done') : t('lad.intro'))}</p><ol class="lad-list">${rows}</ol>
    <button class="link-btn" data-act="help" data-arg="botlad">${icon('info')}${esc(t('help.botlad'))}</button></section>`;
}
function startLadder(i) {
  const b = BOT_LADDER[i];
  if (!b || i > (S.profile.lad || 0)) return;
  noteLast('botlad', { i }); commit();
  const cb = calibrateBot(b.avg, b.dq);
  const players = [{ nm: meName(), k: 'me' }, { nm: b.nm, k: 'bot', avg: b.avg, dq: b.dq, my: false, sig: cb.sig, sigD: cb.sigD }];
  startGame({ src: 'free', mode: 'bot', type: 'match', free: true, lad: i, title: tS('lad.stage', { n: i + 1 }), players,
    params: { start: 501, dOut: true, dIn: false, fmt: 'bo', legs: 5, sets: 0, first: Math.floor(Math.random() * 2), input: 'visit' } });
}
function ladResultHtml(R) {
  const c = R.cfg;
  if (c.lad == null || R.aborted) return '';
  const lad = S.profile.lad || 0, nx = BOT_LADDER[lad];
  return `<section class="card m-x01 lad-res">${icon('ladder')}<div><b>${esc(R.ladUp ? t('lad.up', { n: c.lad + 1 }) : t('lad.progress', { n: lad }))}</b>
    <p class="muted">${esc(lad >= 6 ? t('lad.done') : t('lad.upNext', { name: nx.nm }))}</p>
    <button class="link-btn" data-act="lad.open">${icon('chev')}${esc(t('lad.toLadder'))}</button></div></section>`;
}

/* Gespeicherte Party-Konfiguration prüfen (Spieler wie im Match, Parameter über partyParams) */
function cleanPartyCfg(c) {
  if (!isObj(c) || !(PARTY_MODES.includes(c.mode) || isVs(c.mode)) || !Array.isArray(c.players) || !isObj(c.params)) return null;
  const n = c.players.length;
  if (n < PM_MIN[c.mode] || n > pmMax(c.mode)) return null;
  const players = c.players.map(p => {
    if (!isObj(p)) return null;
    let k = ['me', 'guest', 'bot', 'prof'].includes(p.k) ? p.k : 'guest';
    if (k === 'prof' && (typeof p.pid !== 'string' || !PROF_ID_RE.test(p.pid))) k = 'guest';
    const o = { nm: cleanName(p.nm) || 'Spieler', k };
    /*<pwa>*/if (k === 'guest') Object.assign(o, frKeep(p));/*</pwa>*/
    if (k === 'prof') o.pid = p.pid;
    if (k === 'bot') {
      o.avg = clamp(num(p.avg, 60), BOT_MIN_AVG, BOT_MAX_AVG); o.dq = clamp(num(p.dq, botDqFor(o.avg)), 3, 60); o.my = !!p.my;
      o.sig = clamp(num(p.sig, 20), 1, 400); o.sigD = clamp(num(p.sigD, 15), 1, 200);
    }
    return o;
  });
  if (players.some(p => !p) || players.filter(p => p.k === 'me').length !== 1) return null;
  return partyCfg(c.mode, players, c.params);
}

/* ---------- Spiel-Screen ---------- */
function pEyebrow(c, st) {
  const P = c.params;
  switch (c.mode) {
    case 'cricket': return P.rounds ? t('p.roundOf', { r: Math.min(st.rnd, P.rounds), n: P.rounds }) : t('p.round', { r: st.rnd });
    case 'halveit': return t('p.roundOf', { r: Math.min(st.rnd, 9), n: 9 });
    case 'shanghai': return t('p.roundOf', { r: Math.min(st.rnd, P.rounds), n: P.rounds });
    case 'konter': return P.fmt === 'ft' ? `${t('p.round', { r: st.rnd })} · ${t('ko.ftN', { n: P.n })}` : t('p.roundOf', { r: Math.min(st.rnd, P.n), n: P.n });
    case 'droute': return t('p.roundOf', { r: Math.min(st.rnd, P.rounds), n: P.rounds });
    case 'atc': return t('p.round', { r: st.rnd });
  }
  if (isVs(c.mode)) { const n = vsRounds(st, c); return t('p.roundOf', { r: Math.min(st.rnd, n), n }); }
  return partyVariant(c);
}
const vsRounds = (st, c) => { const P = st.sc.params; return { bobs: () => P.doubles.length, drill: () => Math.ceil(P.darts / 3), ladder: () => P.rounds, random: () => P.starts.length, score100: () => P.visits }[c.mode](); };
const ckLabel = (v, n) => n === 25 ? 'Bull' : ({ any: '', single: 'S', double: 'D', triple: 'T' }[v] || '') + n;
function pCard(c, st, i) {
  const P = c.params;
  switch (c.mode) {
    case 'cricket': return { main: st.pts[i], sub: `${t('p.closed', { n: CR_T.filter(x => st.mk[i][x] >= 3).length })} · ${t('p.mpr')} ${fmt(isTeam(c) ? (st.nv[i] + st.nv[(i + 2) % 4] ? (st.eff[i] + st.eff[(i + 2) % 4]) / (st.nv[i] + st.nv[(i + 2) % 4]) : null) : PR.cricket.value(st, c, i), 2)}` };
    case 'clock': { const t0 = P.seq[Math.min(st.prog[i], P.seq.length - 1)]; return { main: st.prog[i] >= P.seq.length ? icon('check') : esc(ckLabel(P.v, t0)), sub: t('ck.prog', { a: st.prog[i], length: P.seq.length, b: st.pd[i] }) }; }
    case 'halveit': case 'shanghai': case 'droute': return { main: st.sc[i], sub: t('u.darts', { n: st.pd[i] }) };
    case 'killer': return { main: P.nums[i], sub: st.out[i] ? t('p.out') : `${st.kil[i] ? t('p.killer') + ' · ' : ''}${t('p.lives', { n: st.lv[i] })}` };
    case 'konter': {
      const sub = st.ph === 'check' ? (st.ok[i] != null ? t('p.ko.checked', { n: st.ok[i] }) : `${t('p.ko.check', { n: st.rem[i] })}`) : (st.hist.some(h => h.pi === i && h.rnd === st.rnd && h.ph === 'score') ? `${st.ss[i]}` : '–');
      return { main: st.pts[i], sub };
    }
  }
  if (st.subs) {
    const s = st.subs[i], sp = st.sc.params;
    switch (c.mode) {
      case 'bobs': return { main: fmtI(s.score), sub: st.out[i] ? t('p.out') : t('u.hits', { n: sum(s.hist) }) };
      case 'drill': return { main: drillHits(s), sub: t('u.darts', { n: s.throws.length }) };
      case 'atc': return { main: vsDone(st, i) ? icon('check') : esc(tokLabel(PR.atc.tgt(st, i))), sub: t('ck.prog', { a: s.prog, length: sp.sequence.length, b: s.n }) };
      case 'ladder': return { main: ladderTop(s) || '–', sub: t('vs.lad', { a: s.starts[Math.min(s.i, s.starts.length - 1)], b: vsOks(s).length }) };
      case 'random': { const r = s.i >= st.rnd ? s.res[st.rnd - 1] : null; return { main: `${vsOks(s).length}`, sub: r ? (r.ok ? t('p.ko.checked', { n: r.darts }) : t('vs.fail')) : t('g.rest', { n: s.rem }) }; }
      case 'score100': return { main: fmtI(visSum(s)), sub: s.visits.length ? avgT(fmt(visSum(s) / s.visits.length)) : '–' };
    }
  }
  return { main: '', sub: '' };
}
function pSlots(n, vis, marks) {
  let h = `<div class="darts p-slots" style="--n:${n}" aria-label="${t('g.darts.aria')}">`;
  for (let i = 0; i < n; i++) {
    const tk = vis[i];
    if (tk) h += segHtml(tk, 'dart-slot' + (marks && marks[i] ? ' ' + marks[i] : ''));
    else h += `<div class="dart-slot empty ${i === vis.length ? 'active' : ''}">${marks && marks.lbl ? esc(marks.lbl[i] || '–') : '–'}</div>`;
  }
  return h + '</div>';
}
function crMarkSvg(m) {
  if (!m) return '';
  const p = m >= 1 ? '<path d="M5 15L15 5"/>' : '';
  const x = m >= 2 ? '<path d="M5 5L15 15"/>' : '';
  const o = m >= 3 ? '<circle cx="10" cy="10" r="8.2"/>' : '';
  return `<svg class="mk" viewBox="0 0 20 20" aria-hidden="true">${p}${x}${o}</svg>`;
}
function pPanel(c, st, cur) {
  if (st.subs) return vsPanel(c, st, cur);
  const P = c.params, pcs = sideColors(c);
  switch (c.mode) {
    case 'cricket': {
      const cols = isTeam(c) ? c.players.slice(0, 2) : c.players;
      const head = cols.map((p, i) => `<th scope="col" class="pc${pcs[i]} ${sameSide(c, i, cur) ? 'on' : ''}"><i class="pdot-s" aria-hidden="true"></i><span>${esc(sideName(c, i, pn))}</span></th>`).join('');
      const rows = CR_T.map(tg => {
        const dead = c.players.every((p, i) => st.mk[i][tg] >= 3);
        return `<tr class="${dead ? 'dead' : ''}"><th scope="row" class="num">${tg === 25 ? 'Bull' : tg}</th>${cols.map((p, i) => { const m = st.mk[i][tg]; return `<td class="m${m} ${sameSide(c, i, cur) ? 'on' : ''}" aria-label="${esc(sideName(c, i, pn))} ${tg === 25 ? 'Bull' : tg}: ${esc(m ? t('p.mark' + m) : '0')}">${crMarkSvg(m)}</td>`; }).join('')}</tr>`;
      }).join('');
      return `<div class="cr-wrap"><table class="cr-tbl ${cols.length > 3 ? 'many' : ''}"><thead><tr><th></th>${head}</tr></thead><tbody>${rows}</tbody></table></div>`;
    }
    case 'clock': {
      const i0 = Math.min(st.prog[cur], P.seq.length - 1), tg = P.seq[i0];
      const track = P.seq.map((x, k) => `<i class="${k < st.prog[cur] ? 'ok' : k === st.prog[cur] ? 'now' : ''}">${x === 25 ? 'B' : x}</i>`).join('');
      return `<div class="p-target"><span class="eyebrow">${esc(t('p.target'))}</span><b class="num">${esc(ckLabel(P.v, tg))}</b><small>${esc(t('p.ck.' + P.v))}</small></div><div class="ck-track" aria-hidden="true">${track}</div>`;
    }
    case 'halveit': {
      const tg = PR.halveit.tgt(st, c);
      return `<div class="p-target"><span class="eyebrow">${esc(t('p.target'))}</span><b class="num">${esc(halveLabel(tg))}</b><small>${esc(t('pm.halveit.sub'))}</small></div>
        <div class="tg-chips">${HALVE_T.map((x, k) => `<span class="${k + 1 < st.rnd ? 'done' : k + 1 === st.rnd ? 'now' : ''}">${esc(halveLabel(x))}</span>`).join('')}</div>`;
    }
    case 'shanghai': return `<div class="p-target"><span class="eyebrow">${esc(t('p.target'))}</span><b class="num">${Math.min(st.rnd, P.rounds)}</b><small>${esc(t('p.sh.hint'))}</small></div>`;
    case 'killer': {
      const own = P.nums[cur];
      return `<div class="p-target"><span class="eyebrow">${esc(t('p.own'))}</span><b class="num">${own}</b><small>${esc(st.kil[cur] ? t('p.hunt') : t('p.becomeKiller', { n: own }))}</small></div>`;
    }
    case 'konter': {
      if (st.ph === 'score') {
        const prev = c.players[(cur - 1 + c.players.length) % c.players.length];
        return `<div class="p-target ko"><span class="eyebrow">${esc(t('p.ko.score'))}</span><small>${esc(t(isDu(prev) ? 'p.ko.scoreSub.me' : 'p.ko.scoreSub', { name: pn(prev) }))}</small></div>`;
      }
      const from = c.players[(cur + 1) % c.players.length], rem = st.rem[cur];
      const left = Math.min(3 - st.vis.length, P.maxD - st.cd[cur]);
      const sug = S.profile.settings.checkoutHint ? suggestion(rem, Math.max(1, left)) : null;
      const capped = st.ss[(cur + 1) % c.players.length] !== st.tg[cur] ? ` · ${t('p.ko.capped', { s: st.ss[(cur + 1) % c.players.length], n: st.tg[cur] })}` : '';
      return `<div class="p-target ko"><span class="eyebrow">${esc(t('p.ko.check', { n: st.tg[cur] }))} · ${esc(t(isDu(from) ? 'p.ko.from.me' : 'p.ko.from', { name: pn(from) }))}${esc(capped)}</span><b class="num rest-n">${rem}</b><small>${esc(t('p.ko.dartsLeft', { n: P.maxD - st.cd[cur] }))}</small></div>${coHtml(sug)}`;
    }
    case 'droute': {
      const r = PR.droute.route(st, c), ri = (st.rnd - 1) % P.routes.length;
      const chips = r.map((d, k) => { const g = st.vis[k]; const cls = g ? (g === d ? 'ok' : 'bad') : k === st.vis.length ? 'now' : ''; return `<span class="${cls}">${esc(tokLabel(d))}${g ? (g === d ? icon('check') : icon('close')) : ''}</span>`; }).join(`<i aria-hidden="true">→</i>`);
      return `<div class="p-target"><span class="eyebrow">${esc(P.routes.length > 1 ? t('p.route', { r: 'AB'[ri] }) : t('rt.tpl'))}</span><div class="rt-chips">${chips}</div></div>`;
    }
  }
  return '';
}
/* Phase G: Ziel bzw. Rest des Spielers am Zug, dazu sein bisheriger Verlauf als Balken (wie die Aufgaben-Karte solo) */
function vsPanel(c, st, cur) {
  const s = st.subs[cur], sc = st.sc, sp = sc.params;
  const target = (d, sub) => `<div class="p-target"><span class="eyebrow">${esc(t('p.target'))}</span><b class="num">${esc(tokLabel(d))}</b><small>${sub}</small></div>`;
  const bar = (n, f, now) => turnsHtml(Array.from({ length: n }, (_, i) => i < now ? (f(i) ? 'ok' : 'bad') : i === now ? 'now' : ''));
  switch (c.mode) {
    case 'bobs': { const d = PR.bobs.tgt(st, cur); return target(d, esc(t('vs.bobs.sub', { n: dblValue(d) }))) + bar(sp.doubles.length, i => s.hist[i] > 0, s.hist.length); }
    case 'drill': return target(sp.target, t('task.dartOf', { a: Math.min(s.throws.length + 1, sp.darts), darts: sp.darts })) + turnsHtml(perVisitCells(s.throws, sp.darts, ch => ch.some(Boolean)));
    case 'atc': return target(PR.atc.tgt(st, cur), t('task.darts', { n: s.n })) + bar(sp.sequence.length, () => true, s.prog);
    case 'ladder': case 'random': {
      const tg = s.starts[Math.min(s.i, s.starts.length - 1)], n = vsRounds(st, c);
      return `<div class="p-target ko"><span class="eyebrow">${esc(t('p.ko.check', { n: tg }))} · <i>${t('task.dartsUsed', { used: s.used, dartsEach: sp.dartsEach })}</i></span><b class="num rest-n">${s.rem}</b></div>${coHtml(suggestion(s.rem, 3 - s.vd))}${bar(n, i => s.res[i].ok, s.res.length)}`;
    }
    case 'score100': {
      const kind = inputOf(sc, s);
      return `<div class="p-target vs-sc"><span class="eyebrow">${esc(t('p.target'))} ${esc(sp.target)} · <i>${t('task.visitOf', { a: Math.min(s.visits.length + 1, sp.visits), visits: sp.visits })}</i></span></div>
        ${kind === 'visit' ? entryHtml(true) : ''}${G.ui.err ? `<div class="hint bad">${esc(G.ui.err)}</div>` : ''}`;
    }
  }
  return '';
}
/* Eingabe-Deck je Modus */
function pDeckKind(c, st, cur) {
  if (st.subs) return inputOf(st.sc, st.subs[cur]);   // Phase G: genau die Eingabe des Solo-Spiels
  switch (c.mode) {
    case 'cricket': return 'cricket';
    case 'clock': return 'sdt';
    case 'shanghai': return 'sdt';
    case 'halveit': { const tg = PR.halveit.tgt(st, c); return tg === 'D' || tg === 'T' ? 'full' : 'sdt'; }
    case 'killer': return 'killer';
    case 'konter': return st.ph === 'score' && st.vis.length === 0 && G.ui.pv === 'visit' ? 'visit' : 'full';
    case 'droute': return 'route';
  }
  return 'full';
}
function pTargetNum(c, st, cur) {
  switch (c.mode) {
    case 'clock': return c.params.seq[Math.min(st.prog[cur], c.params.seq.length - 1)];
    case 'shanghai': return Math.min(st.rnd, 20);
    case 'halveit': { const tg = PR.halveit.tgt(st, c); return tg === 'B' ? 25 : +tg; }
    case 'droute': { const d = PR.droute.route(st, c)[st.vis.length] || 'D20'; return d === 'BULL' ? 25 : +d.slice(1); }
  }
  return 20;
}
function pDeck(c, st, cur) {
  const kind = pDeckKind(c, st, cur), dpv = PR[c.mode].dpv(st, c, cur), left = dpv - st.vis.length;
  if (st.subs) return deckHtml(kind, st.sc, st.subs[cur]);
  const undo = `<button class="key ghost" data-act="g.undo" aria-label="${t('w.undo')}" aria-keyshortcuts="Backspace">${icon('undo')} ${t('w.undo.key')}</button>`;
  const restMiss = `<button class="key ghost" data-act="p.miss" aria-label="${esc(t('p.restMiss.aria'))}" ${left > 0 && left < dpv ? '' : 'disabled'}>${esc(t('p.restMiss'))}</button>`;
  const row2 = `<div class="p-row2">${undo}${restMiss}</div>`;
  const big = (cols, btns) => `<div class="deck p-deck ${pmCls(c.mode)}"><div class="big-keys" style="--cols:${cols}">${btns}</div>${row2}</div>`;
  const sk = (tok, cls, main, sub) => `<button class="key ${cls}" data-act="p.seg" data-arg="${tok}">${main}<small>${esc(sub)}</small></button>`;
  const inpSeg = c.mode === 'konter' && st.ph === 'score' && st.vis.length === 0
    ? `<div class="seg" role="group" aria-label="${t('g.mode.aria')}"><button aria-pressed="${G.ui.pv === 'visit'}" data-act="p.inp" data-arg="visit">${esc(t('p.sum'))}</button><button aria-pressed="${G.ui.pv !== 'visit'}" data-act="p.inp" data-arg="dart">${esc(t('p.dart'))}</button></div>` : '';
  if (kind === 'sdt' || kind === 'route') {
    const n = pTargetNum(c, st, cur);
    if (n === 25) return big(3, sk('MISS', 'k-miss', '0', t('p.miss')) + sk('25', '', '25', t('w.outer2')) + sk('BULL', 'k-hit', 'Bull', '50'));
    if (kind === 'route') return big(3, sk('MISS', 'k-miss', icon('close'), t('p.miss')) + sk('S' + n, '', n, t('p.single')) + sk('D' + n, 'k-hit', 'D' + n, t('p.dbl')));
    return big(4, sk('MISS', 'k-miss', '0', t('p.miss')) + sk('S' + n, '', 'S' + n, t('w.single')) + sk('D' + n, 'k-d', 'D' + n, t('w.double')) + sk('T' + n, 'k-t', 'T' + n, t('w.triple')));
  }
  if (kind === 'killer') {
    const P = c.params, pcs = playerColors(c.players);
    const keys = c.players.map((p, i) => `<button class="key kl-key pc${pcs[i]} ${st.out[i] ? 'out' : ''}" data-act="p.seg" data-arg="D${P.nums[i]}" ${st.out[i] ? 'disabled' : ''} aria-label="D${P.nums[i]} – ${esc(pn(p))}">D${P.nums[i]}<small>${esc(pn(p))}</small></button>`).join('');
    return `<div class="deck p-deck ${pmCls(c.mode)}"><div class="big-keys kl-keys" style="--cols:${c.players.length > 4 ? 3 : 2}">${keys}<button class="key k-miss" data-act="p.seg" data-arg="MISS">0<small>${esc(t('p.other'))}</small></button></div>${row2}</div>`;
  }
  if (kind === 'cricket') {
    const m = G.ui.mult, lt = G.ui.lpT && G.ui.lpT.until > performance.now() ? G.ui.lpT.n : 0;
    const nums = [20, 19, 18, 17, 16, 15].map(n => `<button class="key n${n === lt ? ' lp-t" data-lp="T' + n : ''}" data-act="g.num" data-arg="${n}">${n}</button>`).join('');
    return `<div class="deck p-deck ${pmCls(c.mode)}"><div class="mult-row" role="group" aria-label="${t('g.mult')}">
        <button class="s" aria-pressed="${m === 'S'}" data-act="g.mult" data-arg="S" aria-keyshortcuts="S">${t('w.single')}</button>
        <button class="d" aria-pressed="${m === 'D'}" data-act="g.mult" data-arg="D" aria-keyshortcuts="D">${t('w.double')}</button>
        <button class="t" aria-pressed="${m === 'T'}" data-act="g.mult" data-arg="T" aria-keyshortcuts="T">${t('w.triple')}</button></div>
      <div class="keys cr-keys" data-mult="${m}">${nums}<button class="key" data-act="g.tok" data-arg="25">25</button><button class="key" data-act="g.tok" data-arg="BULL">Bull</button><button class="key ghost miss wide" data-act="g.tok" data-arg="MISS">${esc(t('p.other'))}</button></div>${row2}</div>`;
  }
  if (kind === 'visit') {
    const e = G.ui.entry;
    const del = e ? `<button class="key ghost del" data-act="g.del" aria-label="${t('g.del')}" aria-keyshortcuts="Backspace">${icon('backspace')}</button>` : `<button class="key ghost del" data-act="g.undo" aria-label="${t('w.undo')}" aria-keyshortcuts="Backspace">${icon('undo')}</button>`;
    return `<div class="deck p-deck ${pmCls(c.mode)}">${inpSeg}<div class="p-entry ${G.ui.err ? 'shake' : ''}" aria-live="polite"><span class="eyebrow">${esc(t('p.ko.score'))}</span><span class="num ${e ? '' : 'ph'}">${e || '0'}</span>${G.ui.err ? `<span class="hint bad">${esc(G.ui.err)}</span>` : ''}</div>
      <div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => `<button class="key n" data-act="g.digit" data-arg="${d}" aria-keyshortcuts="${d}">${d}</button>`).join('')}${del}
      <button class="key n" data-act="g.digit" data-arg="0" aria-keyshortcuts="0">0</button><button class="key ok" data-act="g.ok" aria-label="${t('g.ok')}" aria-keyshortcuts="Enter">${icon('check')}</button></div></div>`;
  }
  // Volle Tastatur (S/D/T + 1–20 + 25/Bull/Miss), lang drücken = Triple
  const m = G.ui.mult, lt = G.ui.lpT && G.ui.lpT.until > performance.now() ? G.ui.lpT.n : 0;
  const fav = c.mode === 'konter' && st.ph === 'check' ? (() => { const s = suggestion(st.rem[cur], Math.max(1, Math.min(3 - st.vis.length, c.params.maxD - st.cd[cur]))); return s.route ? s.route.slice(0, s.now).map(segNum).filter(Boolean) : []; })() : [];
  const keys = Array.from({ length: 20 }, (_, i) => i + 1).map(n => `<button class="key n ${fav.includes(n) ? 'fav' : ''}${n === lt ? ' lp-t" data-lp="T' + n : ''}" data-act="g.num" data-arg="${n}">${n}</button>`).join('');
  return `<div class="deck p-deck ${pmCls(c.mode)}">${inpSeg}<div class="mult-row" role="group" aria-label="${t('g.mult')}">
      <button class="s" aria-pressed="${m === 'S'}" data-act="g.mult" data-arg="S" aria-keyshortcuts="S">${t('w.single')}</button>
      <button class="d" aria-pressed="${m === 'D'}" data-act="g.mult" data-arg="D" aria-keyshortcuts="D">${t('w.double')}</button>
      <button class="t" aria-pressed="${m === 'T'}" data-act="g.mult" data-arg="T" aria-keyshortcuts="T">${t('w.triple')}</button></div>
    <div class="keys" data-mult="${m}">${keys}<button class="key" data-act="g.tok" data-arg="25">25</button><button class="key" data-act="g.tok" data-arg="BULL">Bull</button><button class="key ghost miss" data-act="g.tok" data-arg="MISS">${t('w.miss')}</button>${undo.replace('class="key ghost"', 'class="key ghost wide"')}</div></div>`;
}
function pLastLine(c, st) {
  const h = st.lastV;
  if (!h) return '<div class="last-visit"></div>';
  const p = c.players[h.pi];
  let extra = '';
  if (c.mode === 'halveit') extra = h.half ? ` · ${t('p.hv.half')} → ${h.sc}` : h.pts ? ` · +${h.pts}` : '';
  if (c.mode === 'konter' && h.ph === 'score' && h.g.length) extra = ` · ${h.s}`;
  if (c.mode === 'konter' && h.ph === 'check') extra = h.ok ? ` · ${t('tf.check')}` : ` · ${h.rem}`;
  let darts = h.g.length ? h.g.map(tokLabel).join(' ') : String(h.s);
  if (c.mode === 'bobs') { if (!h.g.length) darts = t('u.hits', { n: h.h }); extra = ` · ${h.dl > 0 ? '+' : '−'}${Math.abs(h.dl)} → ${h.sc}`; }
  if (c.mode === 'score100' && h.g.length) extra = ` · ${h.s}`;
  if (c.mode === 'ladder' || c.mode === 'random') extra = h.ok ? ` · ${t('tf.check')}` : h.end ? ` · ${t('vs.fail')}` : ` · ${h.b ? t('tf.bust') + ' · ' : ''}${h.rem}`;
  return `<div class="last-visit">${esc(pn(p))}: <b>${esc(darts)}</b>${esc(extra)}</div>`;
}
function viewParty() {
  const c = G.cfg, st = G.st, hold = G.ui.hold;
  if (!G.ui.pv) G.ui.pv = S.profile.settings.defaultInput === 'dart' ? 'dart' : 'visit';
  const cur = hold ? hold.pi : st.cur, pl = c.players[cur];
  if (st.subs && !hold) { const k = pDeckKind(c, st, cur); if (k === 'visit' || k === 'dart') G.ui.mode = k; }
  const botTurn = !st.done && (!!hold || pl.k === 'bot');
  const pcs = sideColors(c), n = c.players.length, tm = isTeam(c);
  const cards = (tm ? c.players.slice(0, 2) : c.players).map((p, i) => {
    let nmH = esc(pn(p));
    if (tm) { i = cur % 2 === i ? cur : (cur + 1) % 4; p = c.players[i]; nmH = `<b>${esc(pn(p))}</b> & ${esc(pn(c.players[(i + 2) % 4]))}`; }      // vorn steht, wer wirft bzw. als Nächstes dran ist
    const k = pCard(c, st, i), on = i === cur && !st.done;
    return `<div class="pcard pc${pcs[i]} ${on ? 'on' : ''} ${tm ? 'team' : p.k} ${st.out[i] ? 'out' : ''} ${st.win && st.win.some(w => sameSide(c, w, i)) ? 'win' : ''}" ${on ? 'aria-current="true"' : ''}>
      <span class="pn">${p.k === 'bot' && !tm ? icon('cpu') : ''}<span class="pn-t">${nmH}</span></span>
      <span class="pr num">${k.main}</span><span class="pm">${esc(k.sub)}</span></div>`;
  }).join('');
  const turnKey = cur + '|' + st.rnd + '|' + (hold ? 'h' : '');
  const turnIn = G.ui.turnKey !== turnKey && !hold;
  G.ui.turnKey = turnKey;
  const dpv = PR[c.mode].dpv(st, c, cur);
  let zone;
  if (botTurn) {
    const g = hold ? hold.g : st.vis;
    const marks = matchMarks(hold ? hold.g.length : st.vis.length);
    const status = hold ? (hold.g.length ? hold.g.map(tokLabel).join(' · ') : String(hold.s)) : (G.ui.aim ? t('p.botAim', { t: tokLabel(G.ui.aim) }) : t('p.botReady'));
    zone = `<div class="pzone bot ${turnIn ? 'turn-in' : ''}">
      <div class="now-throw pc${pcs[cur]}"><span class="eyebrow">${esc(t('p.turn'))}</span><b>${esc(pn(pl))}</b></div>
      <div class="botzone"><svg class="mini-board" id="mini-board" data-marks='${JSON.stringify(marks)}' aria-label="${t('g.botHits')}"></svg>
        <div class="bz-info">${pSlots(Math.max(dpv, g.length), g)}<span class="hint" aria-live="polite">${esc(status)}</span></div></div>
      ${pLastLine(c, st)}</div>`;
  } else {
    zone = `<div class="pzone ${turnIn ? 'turn-in' : ''} ${pmCls(c.mode)} pz-${c.mode}${st.subs ? ' pz-vs' + (G.ui.ask ? ' asking' : '') : ''}">
      ${n > 1 ? `<div class="now-throw pc${pcs[cur]}"><span class="eyebrow">${esc(t('p.turn'))}</span><b>${esc(pn(pl))}</b></div>` : ''}
      ${pPanel(c, st, cur)}
      ${['visit', 'hpr'].includes(pDeckKind(c, st, cur)) ? '' : pSlots(dpv, st.vis)}
      ${pLastLine(c, st)}</div>`;
  }
  const deck = botTurn
    ? `<div class="deck"><div class="bot-deck"><button class="key ghost" data-act="g.undo" aria-label="${t('w.undo')}">${icon('undo')} ${t('w.undo.key')}</button><button class="key ok" data-act="mp.fast">${icon('fast')}${hold ? t('w.next') : t('g.fast')}</button></div></div>`
    : (st.done ? '<div class="deck"></div>' : pDeck(c, st, cur));
  G.ui.flash = null;
  return `
  <header class="topbar ${pmCls(c.mode)}">
    <button class="icon-btn" data-act="g.close" aria-label="${t('g.quit')}">${icon('close')}</button>
    <div class="title"><span class="eyebrow">${esc(pEyebrow(c, st))}</span><h1>${esc(pmName(c.mode))}</h1></div>
    <button class="icon-btn" data-act="help" data-arg="${c.mode}" aria-label="${esc(t('help.' + c.mode))}">${icon('info')}</button>
  </header>
  <div class="pstrip ${n > 2 && !tm ? 'many' : n === 1 ? 'solo' : 'duo'} p-strip" aria-label="${t('g.score.aria')}">${cards}</div>
  ${zone}
  ${deck}`;
}
function pAfter() {
  const mb = $('#mini-board');
  if (mb) {
    drawBoard(mb, { numbers: false, highlight: G.ui.aim && !G.ui.hold ? [G.ui.aim === '25' ? 'OB' : G.ui.aim] : [] });
    let marks = [];
    try { marks = JSON.parse(mb.dataset.marks || '[]'); } catch (e) { marks = []; }
    marks.forEach(([x, y], i) => {
      const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      c.setAttribute('cx', x); c.setAttribute('cy', y); c.setAttribute('r', 13);
      c.setAttribute('class', 'mark' + (i === marks.length - 1 ? ' new' : ''));
      mb.appendChild(c);
    });
  }
  const on = $('.pstrip.many .pcard.on');
  if (on) { const s = on.parentElement; s.scrollLeft = on.offsetLeft - (s.clientWidth - on.offsetWidth) / 2; }
  if ($('.pzone.turn-in')) vib(15);
  pScheduleBot();
}
/* Eingabe */
function pDispatch(ev) {
  if (!G || G.finishing) return;
  const st = G.st, c = G.cfg;
  if (!ev.bot && (G.ui.ask || G.ui.hold || c.players[st.cur].k === 'bot')) return;
  if (!partyAccepts(st, ev, c)) return;
  const nh = st.hist.length;
  G.events.push(ev);
  applyEv(st, ev, c);
  G.ui.err = ''; G.redo = null; G.ui.entry = '';
  vib(st.hist.length > nh ? [12] : 10);
  if (st.hist.length > nh) {
    srAnnounceParty();
    const h = st.lastV;
    if (c.mode === 'score100') { if (!ev.bot) moment({ s: h.s }, false, pn(c.players[h.pi])); callVisit({ s: h.s }, h.pi, false); }   // Ansage wie solo
  }
  saveGame();
  if (isDone(st, c)) { clearBotTimers(); G.ui.hold = null; render(); G.finishing = setTimeout(() => finishGame(false), 900); return; }
  render();
}
function srAnnounceParty() {
  const el = $('#srlive'); if (!el || !G) return;
  const c = G.cfg, st = G.st, h = st.lastV;
  if (!h) return;
  el.textContent = `${pn(c.players[h.pi])}: ${h.g.length ? h.g.map(tokLabel).join(' ') : h.h != null ? t('u.hits', { n: h.h }) : h.s}. ${st.done ? '' : srTurn(c.players[st.cur])}`;
}
function pUndo() {
  clearBotTimers();
  G.ui.hold = null; G.ui.fast = false; G.ui.aim = null;
  if (G.finishing) { clearTimeout(G.finishing); G.finishing = null; }
  if (G.ui.entry) { G.ui.entry = G.ui.entry.slice(0, -1); render(); return; }
  const popped = [];
  while (G.events.length && G.events[G.events.length - 1].bot) popped.unshift(G.events.pop());
  if (G.events.length) popped.unshift(G.events.pop());
  else if (!popped.length) { toast(t('g.nothing')); return; }
  replay(); saveGame(); vib(10);
  render();
  redoToast(popped);
}
/* Rest der Aufnahme als daneben (MISS) */
function pRestMiss() {
  if (!isParty() || G.finishing) return;
  const st = G.st, pi = st.cur, nh = st.hist.length;
  if (!st.vis.length) return;
  for (let k = 0; k < 6 && G && G.st === st && st.cur === pi && st.hist.length === nh && !st.done; k++) pDispatch({ k: 'dart', seg: 'MISS' });
}
/* Bots */
function pScheduleBot() {
  if (!isParty() || G.finishing || G.st.done || G.ui.hold || G.botT) return;
  if (G.cfg.players[G.st.cur].k !== 'bot') return;
  const d = G.ui.fast ? 60 : (G.st.vis.length === 0 ? BOT_DELAY() * 1.3 : BOT_DELAY());
  G.botT = setTimeout(pBotTick, d);
}
function pBotTick() {
  if (!G) return;
  G.botT = null;
  if (!isParty() || G.finishing || G.st.done || G.ui.hold || route !== 'game') return;
  if ($('#layer .dlg')) { G.botT = setTimeout(pBotTick, 250); return; }
  const st = G.st, c = G.cfg, pi = st.cur, p = c.players[pi];
  if (p.k !== 'bot') return;
  const aim = PR[c.mode].aim(st, c, pi, p) || 'T20';
  const tr = botThrow(aim, p, Math.random);
  G.ui.aim = aim;
  const nh = st.hist.length;
  pDispatch({ k: 'dart', seg: tr.seg, bot: 1, x: tr.x, y: tr.y });
  if (!G || G.st !== st || G.finishing) return;
  if (G.st.hist.length === nh) { render(); return; }
  const h = G.st.lastV;
  G.ui.hold = { pi, g: h.g, s: h.s };
  const fast = G.ui.fast;
  G.ui.fast = false;
  G.holdT = setTimeout(endHold, fast ? 250 : Math.max(300, BOT_DELAY() * 2.4));
  render();
}
/* Tastatur (Desktop) */
function pKey(e) {
  const c = G.cfg, st = G.st;
  if (G.ui.hold || c.players[st.cur].k === 'bot' || st.done) { if (e.key === 'Backspace') { undo(); e.preventDefault(); } return; }
  const kind = pDeckKind(c, st, st.cur);
  if (st.subs && kind !== 'visit') { soloKey(e, kind); return; }
  if (kind === 'visit') {
    if (/^\d$/.test(e.key)) { ACT['g.digit'](e.key); e.preventDefault(); }
    else if (e.key === 'Enter') { ACT['g.ok'](); e.preventDefault(); }
    else if (e.key === 'Backspace') { undo(); e.preventDefault(); }
    return;
  }
  if ((kind === 'full' || kind === 'cricket') && /^[sdt]$/i.test(e.key)) { ACT['g.mult'](e.key.toUpperCase()); e.preventDefault(); return; }
  if (e.key === 'Backspace') { undo(); e.preventDefault(); return; }
  if ((kind === 'sdt' || kind === 'route') && /^[0-3]$/.test(e.key)) {
    const n = pTargetNum(c, st, st.cur), k = +e.key;
    const tok = n === 25 ? ['MISS', '25', 'BULL', 'BULL'][k] : kind === 'route' ? ['MISS', 'S' + n, 'D' + n, 'D' + n][k] : ['MISS', 'S' + n, 'D' + n, 'T' + n][k];
    dartToken(tok); e.preventDefault();
  }
}

/* ---------- Ende, Ergebnis, Profile ---------- */
function partyLabelFor(c, st, i, aborted) {
  if (aborted) return t('pl.ab');
  const n = c.players.length, R = PR[c.mode], v = R.value(st, c, i);
  if (n === 1) {
    if (c.mode === 'clock') return v != null ? t('u.darts', { n: v }) : '–';
    if (c.mode === 'cricket') return t('u.mpr', { n: fmt(v, 2) });
    return t('u.pts', { n: fmtI(v || 0) });
  }
  if (!st.win || !st.win.length) return t('pl.draw');
  if (st.win.length > 1) return st.win.includes(i) ? t('pl.draw') : t('pl.loseN', { name: st.win.map(j => c.players[j].nm).join(' & ') });
  if (isTeam(c)) return sameSide(c, st.win[0], i) ? t('pl.win') : t('pl.loseN', { name: sideName(c, st.win[0]) });
  return st.win[0] === i ? t('st.r.winN', { n }) : t('pl.lose', { name: c.players[st.win[0]].nm });
}
const P_PREFIX = { cricket: 'cr', clock: 'ck', halveit: 'hv', shanghai: 'sh', killer: 'kl', konter: 'ko', droute: 'rt', bobs: 'vb', drill: 'vd', atc: 'va', ladder: 'vl', random: 'vr', score100: 'vs' };
function partyQP(st, c, i, aborted) {
  const q = partyQ(st, c, i, aborted), o = {}, pf = P_PREFIX[c.mode] + '_';
  // Abgebrochene Spiele: Darts und Wurf-Kennzahlen zählen, aber nicht als Spiel/Ergebnis (Anzahl, Score, Punkte, Bestzeiten)
  const skip = k => k === 'n' || k === 'sc' || k === 'pt' || /^(n|f|fd|g|sc)_/.test(k);
  for (const k in q) { if (aborted && skip(k)) continue; o[(pf + k).slice(0, 24)] = q[k]; }
  return o;
}
function partyPg(c, st, i, aborted) {
  return { v: stored(() => partyVariant(c)).slice(0, 40), dr: !aborted && st.win && st.win.length > 1 ? 1 : 0,
    pl: c.players.map((p, j) => ({ nm: p.nm, k: j === i ? 'me' : p.k === 'me' ? 'prof' : p.k, w: !aborted && st.win && st.win.length === 1 && sameSide(c, st.win[0], j) ? 1 : 0, v: PR[c.mode].value(st, c, j), d: st.pd[j], l: stored(() => pMainLabel(c, st, j)) })) };
}
function pMainLabel(c, st, i) {
  const v = PR[c.mode].value(st, c, i);
  switch (c.mode) {
    case 'cricket': return t('st.r.mpr', { a: st.pts[i], b: fmt(v, 2) });
    case 'clock': return v != null ? t('u.darts', { n: v }) : `${st.prog[i]}/${c.params.seq.length}`;
    case 'killer': return st.out[i] ? t('p.out') : t('p.lives', { n: st.lv[i] });
    case 'konter': return t('u.pts', { n: st.pts[i] });
    case 'droute': return `${st.sc[i]}/${st.pd[i]}`;
  }
  if (st.subs) {
    const s = st.subs[i], n = st.subs[i].res ? vsOks(s).length : 0;
    switch (c.mode) {
      case 'bobs': return st.out[i] ? `${t('p.out')} · ${t('p.round', { r: st.or[i] })}` : t('u.pts', { n: fmtI(s.score) });
      case 'drill': return `${drillHits(s)}/${st.sc.params.darts}`;
      case 'atc': return v != null ? t('u.darts', { n: v }) : `${s.prog}/${st.sc.params.sequence.length}`;
      case 'ladder': return n ? `${t('u.upto', { n: ladderTop(s) })} · ${t('u.checkouts', { n })}` : '–';
      case 'random': return n ? t('vs.coDarts', { a: n, b: st.sc.params.starts.length, n: okDarts(s) }) : `0/${st.sc.params.starts.length}`;
      case 'score100': return t('u.pts', { n: fmtI(visSum(s)) });
    }
  }
  return t('u.pts', { n: fmtI(v || 0) });
}
/* Aufruf aus finishGame: Sieger, Profile, Rekorde */
function finishParty(R, aborted) {
  const c = R.cfg, st = R.st, meI = c.players.findIndex(p => p.k === 'me');
  const solo = c.players.length === 1;
  R.passedMatch = aborted || solo || !st.win || !st.win.length ? null : st.win.length === 1 ? sameSide(c, st.win[0], meI) : (st.win.includes(meI) ? null : false);
  R.partyQ = meI >= 0 ? partyQP(st, c, meI, aborted) : {};
  if (aborted) return;
  c.players.forEach((p, i) => { if (p.k === 'prof') recordProfileParty(R, i); });
  if (meI < 0) return;
  if (isVs(c.mode)) vsRecord(st, c, meI);   // Rekorde: finishGame, gleiche Schlüssel wie solo (value nur bei zu Ende gespieltem Spiel)
  const v = PR[c.mode].value(st, c, meI);
  if (c.mode === 'clock' && v != null) setRecord(R, 'clk_' + clockRule(c.params), v);   // Bestwert je Regel-Satz
  if (c.mode === 'cricket' && st.nv[meI] >= 5) setRecord(R, 'crMpr', v);
  if (c.mode === 'halveit') setRecord(R, 'halveit', v);
}
/* Siegerbilanz je Spiel gegen Gäste und Bots: [Siege, Niederlagen, Unentschieden]. Gleiche Zählweise wie im X01-Match,
   aber getrennt davon. Gewinnt ein anderer, zählt die Niederlage nur gegen ihn. */
function vsRecord(st, c, meI) {
  if (!st.win || !st.win.length) return;
  const now = Date.now(), W = st.win, mine = W.includes(meI);
  c.players.forEach((p, i) => {
    if (p.k !== 'guest' && p.k !== 'bot') return;
    const k = !mine ? (W.includes(i) ? 1 : -1) : W.length === 1 ? 0 : W.includes(i) ? 2 : 0;
    if (k < 0) return;
    const key = p.k === 'bot' ? String(Math.round(p.avg)) : p.nm, T0 = p.k === 'bot' ? S.vsg.bots : S.vsg.guests;
    const x = T0[key] || (T0[key] = { m: {}, ts: now });
    x.ts = now;
    (x.m[c.mode] || (x.m[c.mode] = [0, 0, 0]))[k]++;
  });
  vsgTrim(S.vsg.guests);
}
const vsRecTxt = a => t(a[2] ? 'vs.recD' : 'vs.rec', { a: a[0], b: a[1], n: a[2] });
/* Zeilen [Name, Bilanz] für einen Modus; only = nur diese Mitspieler */
function vsRecs(mode, only) {
  const g = Object.keys(S.vsg.guests).filter(k => S.vsg.guests[k].m[mode] && (!only || only.some(p => p.k === 'guest' && p.nm === k))).sort((a, b) => S.vsg.guests[b].ts - S.vsg.guests[a].ts);
  const b = Object.keys(S.vsg.bots).filter(k => S.vsg.bots[k].m[mode] && (!only || only.some(p => p.k === 'bot' && String(Math.round(p.avg)) === k))).sort((x, y) => x - y);
  return g.map(k => [k, S.vsg.guests[k].m[mode]]).concat(b.map(k => [`${t('w.bot')} ${avgT(k)}`, S.vsg.bots[k].m[mode]]));
}
function vsLine(mode, players) {
  const l = vsRecs(mode, players);
  return l.length ? `<p class="faint h2h">${t('mp.h2h', { n: l.map(([n, a]) => `${esc(n)} <b>${esc(vsRecTxt(a))}</b>`).join(' · ') })}</p>` : '';
}
function vsExtra(modes) {
  return modes.map(m => { const l = vsRecs(m); return l.length ? `<section class="card"><span class="eyebrow">${esc(t('vs.title'))}${modes.length > 1 ? ' · ' + esc(pmName(m)) : ''}</span><table class="tbl vs-tbl"><thead><tr><th>${esc(t('vs.opp'))}</th><th>${t('car.wins')}</th><th>${t('car.losses')}</th><th>${esc(t('vs.draws'))}</th></tr></thead><tbody>${l.map(([n, a]) => `<tr><td>${esc(n)}</td><td>${a[0]}</td><td>${a[1]}</td><td>${a[2]}</td></tr>`).join('')}</tbody></table></section>` : ''; }).join('');
}
function recordProfileParty(R, i) {
  const c = R.cfg, st = R.st, p = c.players[i];
  if (!p || p.k !== 'prof' || !profById(p.pid) || p.pid === PROF.cur) return false;
  const key = profKey(p.pid);
  let T2 = null, raw = null;
  try { raw = localStorage.getItem(key); T2 = raw ? migrate(JSON.parse(raw)) : null; }
  catch (e) { T2 = null; if (raw) { try { localStorage.setItem(key + '.corrupt', raw); } catch (e2) { /* egal */ } } }
  (R.profUndo || (R.profUndo = [])).push([key, raw]);
  if (!T2) { T2 = freshState(); T2.profile.name = cleanName(p.nm); T2.profile.ob = 0; }
  const log = st.logs[i], now = Date.now(), won = st.win && st.win.length === 1 && sameSide(c, st.win[0], i);
  const sm = summarize(log);
  sm.q = partyQP(st, c, i, false);
  const label = stored(() => partyLabelFor(c, st, i, false));
  const vs = isVs(c.mode), value = PR[c.mode].value(st, c, i);
  T2.sessions.push({ id: uid(), ts: now, mode: c.mode, n: null, t: c.title.slice(0, 80), sm, v: vs ? sessV(log) : [], ...(c.mode === 'score100' ? { tg: c.params.target } : {}),
    res: { value, stars: null, passed: c.players.length > 1 && st.win && st.win.length === 1 ? won : null, label, ab: 0 }, pg: partyPg(c, st, i, false) });
  T2.profile.xp = (T2.profile.xp || 0) + log.darts + (won && c.players.length > 1 ? 25 : 0);
  if (vs) {   // Phase G: dieselben Rekorde wie im eigenen Solo-Spiel dieses Profils
    const rec = profRec(T2, now), key2 = freeRecKey(c, value);
    if (sm.hv) rec('highVisit', sm.hv);
    if (sm.hf) rec('highFinish', sm.hf);
    if (sm.h180) rec('most180', sm.h180);
    if (key2) rec(key2, value);
  }
  T2.lastTrain[c.mode] = label;
  T2.updatedAt = now;
  compact(T2);
  try { localStorage.setItem(key, JSON.stringify(T2)); return true; }
  catch (e) {
    try { compact(T2, { keep: 15 }); localStorage.setItem(key, JSON.stringify(T2)); return true; }
    catch (e2) { toast(esc(t('prof.recordFail', { name: pn(p) }))); return false; }
  }
}
function pResTiles(R) {
  const c = R.cfg, st = R.st, i = c.players.findIndex(p => p.k === 'me');
  if (i < 0) return '';
  if (st.subs) return resultTiles({ cfg: c, st: { ...st.subs[i], log: st.logs[i] }, sm: R.sm, value: PR[c.mode].value(st, c, i), aborted: R.aborted });   // Phase G: Kacheln wie solo
  const P = c.params, pct0 = (h, a) => a ? fmt(h / a * 100, 0) + '<small>%</small>' : '–';
  switch (c.mode) {
    case 'cricket': return tile('MPR', fmt(PR.cricket.value(st, c, i), 2)) + tile(t('w.marks'), st.eff[i]) + tile(t('w.rounds'), st.nv[i]) + tile(t('p.score'), st.pts[i]);
    case 'clock': {
      let a = 0, h = 0; for (const k in st.ta[i]) { a += st.ta[i][k][0]; h += st.ta[i][k][1]; }
      return tile(t('w.darts'), st.pd[i]) + tile(t('pr.prog'), `${st.prog[i]}<small>/${P.seq.length}</small>`) + tile(t('pl.rate'), pct0(h, a)) + tile(t('w.best'), esc(S.records['clk_' + clockRule(P)] ? t('u.darts', { n: S.records['clk_' + clockRule(P)].v }) : '–'));
    }
    case 'halveit': { const hr = st.hr[i]; let a = 0, h = 0; for (const k in hr) { a += hr[k][0]; h += hr[k][1]; } return tile(t('p.score'), st.sc[i]) + tile(t('pr.hitRounds'), `${h}<small>/${a}</small>`) + tile(t('w.darts'), st.pd[i]) + tile(t('w.best'), esc(S.records.halveit ? fmtI(S.records.halveit.v) : '–')); }
    case 'shanghai': return tile(t('p.score'), st.sc[i]) + tile(t('w.hits'), `${st.ht[i]}<small>/${st.pd[i]}</small>`) + tile(t('w.rate'), pct0(st.ht[i], st.pd[i])) + tile(t('pm.shanghai'), st.sh[i]);
    case 'killer': return tile(t('kl.lives'), st.lv[i]) + tile(t('pr.taken'), st.kills[i]) + tile(t('pr.killAfter'), st.kd[i] != null ? st.kd[i] + `<small> ${t('w.darts')}</small>` : '–') + tile(t('pr.own'), st.self[i]);
    case 'konter': {
      const sv = st.hist.filter(h => h.pi === i && h.ph === 'score'), cc = sum(st.ch[i]), ca = sum(st.ca[i]);
      return tile(t('p.score'), st.pts[i]) + tile(t('pr.first'), sv.length ? fmt(sum(sv.map(h => h.s)) / sv.length) : '–') + tile(t('pr.co'), `${cc}<small>/${ca}</small>`) + tile(t('pr.dpc'), cc ? fmt(st.cdS[i] / cc) : '–');
    }
    case 'droute': { let a = 0, h = 0; for (const k in st.ta[i]) { a += st.ta[i][k][0]; h += st.ta[i][k][1]; } return tile(t('w.hits'), `${h}<small>/${a}</small>`) + tile(t('w.rate'), pct0(h, a)) + tile(t('w.rounds'), Math.min(st.rnd, P.rounds)) + tile('Route', esc(P.routes.length > 1 ? 'A/B' : P.routes[0].map(tokLabel).join('→'))); }
  }
  return '';
}
function viewPartyResult() {
  const R = RES, c = R.cfg, st = R.st, n = c.players.length, pcs = sideColors(c);
  const meI = c.players.findIndex(p => p.k === 'me');
  const win = (st.win || []).length === 1 ? c.players.map((p, i) => i).filter(i => sameSide(c, st.win[0], i)) : st.win || [], tie = (st.win || []).length > 1;
  let h, ic = 'crown', cls = '';
  if (R.aborted) { h = t('pr.ab'); ic = 'close'; cls = 'neutral'; }
  else if (n === 1) { h = t('pr.done'); ic = 'trophy'; cls = 'neutral'; }
  else if (tie) { h = win.includes(meI) || meI < 0 ? t('pr.draw') : t('pr.share', { name: win.map(j => pn(c.players[j])).join(' & ') }); cls = 'neutral'; }
  else if (sameSide(c, win[0], meI)) h = t('pr.won');
  else { h = t(isTeam(c) ? 'g.winsN' : 'pr.wins', { name: sideName(c, win[0], pn) }); cls = 'neutral'; }
  const val = i => PR[c.mode].value(st, c, i);
  const order = c.players.map((p, i) => i).sort((a, b) => ((win.includes(b) ? 1 : 0) - (win.includes(a) ? 1 : 0)) || (PR[c.mode].cmp ? PR[c.mode].cmp(st, c, a, b) : c.mode === 'killer' ? (st.lv[b] - st.lv[a]) : c.mode === 'clock' ? (st.prog[b] - st.prog[a]) || ((val(a) ?? 1e9) - (val(b) ?? 1e9)) : c.mode === 'cricket' ? (c.params.v === 'ct' ? st.pts[a] - st.pts[b] : st.pts[b] - st.pts[a]) : ((val(b) || 0) - (val(a) || 0))));
  const rows = order.map((i, r) => `<tr class="${win.includes(i) && !R.aborted ? 'win' : ''} ${c.players[i].k} pc${pcs[i]}"><th scope="row"><span class="mt-nm"><i class="pdot-s" aria-hidden="true"></i>${win.includes(i) && !R.aborted && n > 1 ? icon('crown') : ''}<span class="nm-t">${esc(pn(c.players[i]))}</span></span></th><td>${esc(pMainLabel(c, st, i))}</td><td>${st.pd[i]}</td></tr>`).join('');
  const recs = R.newRecords.map(r => `<div>${icon('trophy')}<span>${RECORDS[r.key].label}</span><div style="border:0;padding:0;display:block;text-align:right"><b>${esc(RECORDS[r.key].f(r.v))}</b><small>${t('res.prev', { n: esc(RECORDS[r.key].f(r.prev)) })}</small></div></div>`).join('');
  return `<div class="result ${pmCls(c.mode)}">
    <div class="res-head">
      <div class="res-icon ${cls}">${icon(ic)}</div>
      <h1>${esc(h)}</h1><p>${esc([pmName(c.mode), partyVariant(c)].filter(Boolean).join(' · '))}</p>
      <button class="pill brass" data-act="info" data-arg="xp">${t('res.xp', { a: fmtI(R.xp), b: esc(rankInfo(S.profile.xp).name) })}</button>
    </div>
    ${/*<pwa>*/frLine(R) + /*</pwa>*/''}<div class="tiles">${pResTiles(R)}</div>
    ${isVs(c.mode) && !R.aborted ? vsLine(c.mode, c.players) : ''}
    ${n > 1 ? `<section class="card mtable-card"><span class="eyebrow">${esc(t('pr.table'))}</span><div class="mtable-wrap"><table class="tbl mtable p-tbl"><thead><tr><th>${esc(t('name.player'))}</th><th>${t('w.result')}</th><th>${t('w.darts')}</th></tr></thead><tbody>${rows}</tbody></table></div></section>` : ''}
    ${recs ? `<section class="card"><span class="eyebrow">${t('res.rec')}</span><div class="rec-list">${recs}</div></section>` : ''}
    ${isVs(c.mode) ? '' : `<p class="faint pr-note">${esc(t('pr.note'))}</p>`}
    <div class="res-actions"><div class="btn-row"><button class="btn secondary" data-act="p.new">${icon('users')}${esc(t('pr.new'))}</button><button class="btn primary" data-act="p.again">${icon('refresh')}${esc(n > 1 ? t('pr.rematch') : t('pr.again'))}</button></div>
    ${R.aborted ? '' : (typeof shareBtn === 'function' ? shareBtn('res') : '')}
    ${!R.aborted && R.game && R.game.events.length ? `<button class="btn ghost" data-act="res.fix">${icon('undo')}${t('res.fix')}</button>` : ''}
    <button class="btn ghost" data-act="nav" data-arg="home">${esc(t('pr.home'))}</button></div>
  </div>`;
}

/* ---------- Statistik je Modus/Variante ---------- */
let statsVar = { clock: 'a', clockR: 'b', shanghai: '7' };
const qv = (q, k) => (q && q[k]) || 0;
const pq = (h, a) => a ? fmt(h / a * 100, 0) + '<small>%</small>' : '–';
function pGroups() {
  return [
    { id: 'cricket', name: pmName('cricket'), modes: ['cricket'], tiles: d => { const q = d.sm.q || {};
      return [[t('stat.games'), fmtI(qv(q, 'cr_n'))], [t('car.wins'), fmtI(qv(q, 'cr_w'))], [t('pl.winRate'), pq(qv(q, 'cr_w'), qv(q, 'cr_n'))],
        [t('pr.mprStd'), qv(q, 'cr_rd_std') ? fmt(qv(q, 'cr_mk_std') / qv(q, 'cr_rd_std'), 2) : '–'], [t('pr.mprCt'), qv(q, 'cr_rd_ct') ? fmt(qv(q, 'cr_mk_ct') / qv(q, 'cr_rd_ct'), 2) : '–'],
        [t('pr.mprBest'), S.records.crMpr ? fmt(S.records.crMpr.v, 2) : '–']]; } },
    { id: 'clock', name: pmName('clock'), modes: ['clock'], tiles: d => { const q = d.sm.q || {}, r = clockStatRule(), f = qv(q, 'ck_f_' + r), rec = S.records['clk_' + r];
      return [[t('stat.games'), fmtI(qv(q, 'ck_n_' + r))], [t('pr.finished'), fmtI(f)], [t('pr.toEnd'), f ? fmt(qv(q, 'ck_fd_' + r) / f, 0) : '–'], [t('w.best'), rec ? rec.v + `<small>${t('w.darts')}</small>` : '–'],
        [t('car.wins'), fmtI(qv(q, 'ck_w'))], [t('pr.dartsTot'), fmtI(qv(q, 'ck_d'))]]; }, extra: d => clockExtra(d) },
    { id: 'halveit', name: pmName('halveit'), modes: ['halveit'], tiles: d => { const q = d.sm.q || {};
      return [[t('stat.games'), fmtI(qv(q, 'hv_n'))], [t('car.wins'), fmtI(qv(q, 'hv_w'))], [t('car.avgScore'), qv(q, 'hv_n') ? fmt(qv(q, 'hv_sc') / qv(q, 'hv_n'), 0) : '–'], [t('w.best'), S.records.halveit ? fmtI(S.records.halveit.v) : '–']]; }, extra: d => halveExtra(d) },
    { id: 'shanghai', name: pmName('shanghai'), modes: ['shanghai'], tiles: d => { const q = d.sm.q || {}, r = statsVar.shanghai;
      return [[t('stat.games'), fmtI(qv(q, 'sh_n'))], [t('car.wins'), fmtI(qv(q, 'sh_w'))], [t('pr.avgR', { n: r }), shAvg(d, r)], [t('pl.rate'), pq(qv(q, 'sh_ht_' + r), qv(q, 'sh_da_' + r))], [t('pr.shang'), fmtI(qv(q, 'sh_sh'))]]; }, extra: () => varChips('shanghai', [['7', '1–7'], ['10', '1–10'], ['20', '1–20']]) },
    { id: 'killer', name: pmName('killer'), modes: ['killer'], tiles: d => { const q = d.sm.q || {};
      return [[t('stat.games'), fmtI(qv(q, 'kl_n'))], [t('car.wins'), fmtI(qv(q, 'kl_w'))], [t('pl.winRate'), pq(qv(q, 'kl_w'), qv(q, 'kl_n'))], [t('pr.taken'), fmtI(qv(q, 'kl_kl'))],
        [t('pr.toKiller'), qv(q, 'kl_kn') ? fmt(qv(q, 'kl_kd') / qv(q, 'kl_kn'), 1) : '–'], [t('pr.own'), fmtI(qv(q, 'kl_sf'))]]; } },
    { id: 'konter', name: pmName('konter'), modes: ['konter'], tiles: d => { const q = d.sm.q || {}, h = [0, 1, 2, 3].reduce((a, b) => a + qv(q, 'ko_h' + b), 0), a = [0, 1, 2, 3].reduce((x, b) => x + qv(q, 'ko_a' + b), 0);
      return [[t('stat.games'), fmtI(qv(q, 'ko_n'))], [t('car.wins'), fmtI(qv(q, 'ko_w'))], [t('pr.first'), qv(q, 'ko_s1n') ? fmt(qv(q, 'ko_s1s') / qv(q, 'ko_s1n')) : '–'], [t('pr.dpc2'), h ? fmt(qv(q, 'ko_cds') / h) : '–'],
        [t('gl.co'), pq(h, a)], [t('pr.ptsTot'), fmtI(qv(q, 'ko_pt'))]]; }, extra: d => konterExtra(d) },
    { id: 'droute', name: pmName('droute'), modes: ['droute'], tiles: d => { const q = d.sm.q || {}; let a = 0, h = 0, s = 0; for (const k in q) { if (/^rt_.*_a$/.test(k)) a += q[k]; if (/^rt_.*_h$/.test(k)) h += q[k]; if (/^rt_.*_s$/.test(k)) s += q[k]; }
      return [[t('stat.games'), fmtI(qv(q, 'rt_n'))], [t('pl.rate'), pq(h, a)], [t('w.darts'), fmtI(a)], [t('pr.near'), pq(s, a)]]; }, extra: d => routeExtra(d) }
  ];
}
function shAvg(d, r) {
  // Ø aus allen (auch verdichteten) beendeten Spielen dieser Rundenzahl
  const q = d.sm.q || {}, n = qv(q, 'sh_g_' + r);
  return n ? fmt(qv(q, 'sh_sc_' + r) / n, 0) : '–';
}
function varChips(id, opts, cur = statsVar[id]) {
  return `<div class="mode-chips var-chips" role="group" aria-label="${esc(t('st.var'))}">${opts.map(([k, l]) => `<button aria-pressed="${cur === k}" data-act="st.var" data-arg="${id}=${k}">${esc(l)}</button>`).join('')}</div>`;
}
function rateRows(list) {
  return `<ul class="rate-list">${list.map(x => `<li><span>${esc(x.l)}</span><span class="rate-bar"><i style="width:${x.a ? Math.round(x.h / x.a * 100) : 0}%"></i></span><b class="num">${x.a ? fmtP(x.h / x.a * 100) : '–'}</b><small>${x.a}</small></li>`).join('')}</ul>`;
}
/* Gewählter Regel-Satz (ck_…_a_b usw.); Überspringen gibt es nur bei „Einzel“ */
const clockStatRule = () => { const v = statsVar.clock, r = statsVar.clockR; return v + '_' + (v === 'a' ? r : r[0]); };
/* Spiele aus Phase D wurden nur je Feld-Modus gezählt: gemischter Rest = Gesamt − Summe der Regel-Sätze */
function clockOldNote(q, v) {
  const rs = CLOCK_RULES.filter(r => r[0] === v), rest = p => qv(q, p + v) - sum(rs.map(r => qv(q, p + r)));
  const f = rest('ck_f_'), fd = rest('ck_fd_'), rec = S.records['clk_' + v];
  if (f <= 0 && !rec) return '';
  return `<p class="faint st-note">${esc(t('st.ck.old', { avg: f > 0 ? t('u.darts', { n: fmt(fd / f, 0) }) + ' (' + f + '×)' : '–', best: rec ? t('u.darts', { n: rec.v }) : '–' }))}</p>`;
}
function clockExtra(d) {
  const q = d.sm.q || {}, v = statsVar.clock;
  const nums = Array.from({ length: 20 }, (_, i) => i + 1).concat([25]).map(n => ({ l: n === 25 ? 'Bull' : String(n), a: qv(q, `ck_x_${v}_${n}_a`), h: qv(q, `ck_x_${v}_${n}_h`), n })).filter(x => x.a);
  return varChips('clock', [['a', t('ck.any')], ['s', t('ck.single')], ['d', t('ck.double')], ['t', t('ck.triple')]]) +
    varChips('clockR', v === 'a' ? ['b', 'n', 'bs', 'ns'].map(r => [r, t('ck.r.' + r)]) : ['b', 'n'].map(r => [r, t('ck.r.' + r)]), v === 'a' ? statsVar.clockR : statsVar.clockR[0]) + clockOldNote(q, v) +
    `<section class="card chart-card"><span class="eyebrow">${esc(t('st.perNum'))}</span>${nums.length ? `<svg class="heat-board p-heat" id="p-heat" data-kind="clock" role="img" aria-label="${esc(t('st.perNum'))}"></svg>${rateRows(nums)}` : `<p class="empty-note">${esc(t('empty.chart'))}</p>`}</section>`;
}
function halveExtra(d) {
  const q = d.sm.q || {};
  const list = HALVE_T.map(x => ({ l: halveLabel(x), a: qv(q, `hv_r_${qk(x)}_a`), h: qv(q, `hv_r_${qk(x)}_h`) })).filter(x => x.a);
  return list.length ? `<section class="card"><span class="eyebrow">${esc(t('st.hvTargets'))}</span>${rateRows(list)}</section>` : '';
}
function konterExtra(d) {
  const q = d.sm.q || {};
  const list = KONTER_B.map(([a, b], i) => ({ l: `${a}–${b}`, a: qv(q, 'ko_a' + i), h: qv(q, 'ko_h' + i) }));
  return list.some(x => x.a) ? `<section class="card"><span class="eyebrow">${esc(t('st.coRange'))}</span>${rateRows(list)}</section>` : '';
}
function routeExtra(d) {
  const q = d.sm.q || {};
  const list = ALL_DOUBLES.map(x => ({ l: x === 'BULL' ? 'Bull' : x, a: qv(q, `rt_${qk(x)}_a`), h: qv(q, `rt_${qk(x)}_h`) })).filter(x => x.a);
  return list.length ? `<section class="card chart-card"><span class="eyebrow">${esc(t('st.perDbl'))}</span><svg class="heat-board p-heat" id="p-heat" data-kind="droute" role="img" aria-label="${esc(t('st.perDbl'))}"></svg>${rateRows(list)}</section>` : '';
}
/* Heatmap im Modus-Tab (ATC: Felder der Variante, Doppel-Route: Doppel) */
function pHeatAfter() {
  const el = $('#p-heat');
  if (!el) return;
  const kind = el.dataset.kind, d = modeData([kind]), q = d.sm.q || {}, heat = {};
  if (kind === 'clock') {
    const v = statsVar.clock, pre = { a: ['S', 'D', 'T'], s: ['S'], d: ['D'], t: ['T'] }[v];
    for (let n = 1; n <= 20; n++) { const a = qv(q, `ck_x_${v}_${n}_a`); if (a) pre.forEach(p => { heat[p + n] = qv(q, `ck_x_${v}_${n}_h`) / a; }); }
    const a = qv(q, `ck_x_${v}_25_a`); if (a) { heat.BULL = qv(q, `ck_x_${v}_25_h`) / a; if (v === 'a' || v === 's') heat.OB = heat.BULL; }
  } else {
    for (const x of ALL_DOUBLES) { const a = qv(q, `rt_${qk(x)}_a`); if (a) heat[x] = qv(q, `rt_${qk(x)}_h`) / a; }
  }
  drawHeat(el, heat);
}
function drawHeat(el, heat) {
  const light = isLight();
  drawBoard(el, { mode: 'heatmap', geometry: 'schematic', heat, heatRamp: light ? (v => HEAT_LIGHT[Math.min(4, Math.floor(v * 5))]) : null,
    colors: light ? { noData: '#E3DDD0', noDataAlt: '#D8D1C2', rim: '#EFEAE0', numbers: '#1A1F1D', wire: '#B9B1A1', rimLine: '#D3CCBE' } : {} });
}
/* Überblick: Doppel-Heatmap Spiel / Training (Doppel-Route) */
let statsHeat = 'match';
function routeTrainSm(sm) {
  const q = sm.q || {}, dbl = {};
  for (const x of ALL_DOUBLES) { const a = qv(q, `rt_${qk(x)}_a`); if (a) dbl[x] = [a, qv(q, `rt_${qk(x)}_h`)]; }
  return dbl;
}
function heatSeg() {
  return `<div class="seg heat-seg" role="group" aria-label="${t('stat.source')}"><button aria-pressed="${statsHeat === 'match'}" data-act="st.heat" data-arg="match">${esc(t('st.heat.match'))}</button><button aria-pressed="${statsHeat === 'train'}" data-act="st.heat" data-arg="train">${esc(t('st.heat.train'))}</button></div>`;
}
function trainNote(sm) {
  const d = routeTrainSm(sm);
  let a = 0, h = 0; for (const k in d) { a += d[k][0]; h += d[k][1]; }
  return a ? `<p class="faint heat-train">${esc(t('st.heat.trainNote', { v: `${fmtP(h / a * 100)} (${h}/${a})` }))}</p>` : '';
}
function partyDetailHtml(s) {
  const pg = s.pg;
  const rows = pg.pl.map(p => `<tr class="${p.w ? 'win' : ''}"><th scope="row"><span class="mt-nm">${p.w ? icon('crown') : ''}${esc(pn(p))}</span></th><td>${esc(loc(p.l) || (p.v != null ? fmt(p.v, 0) : '–'))}</td><td>${p.d != null ? p.d : '–'}</td></tr>`).join('');
  return `<span class="eyebrow">${esc(MODE_NAMES[s.mode] || t('car.game'))} · ${fmtDate(s.ts)}</span>
    <h2>${esc(loc(s.t) || MODE_NAMES[s.mode] || t('car.game'))}</h2>
    <div class="tiles">${tile(t('w.result'), esc(loc(s.res.label) || '–'))}${tile(t('w.darts'), fmtI(s.sm.d))}</div>
    <p class="faint" style="font-size:13px">${esc(loc(pg.v))}</p>
    ${pg.pl.length > 1 ? `<div class="mtable-wrap"><table class="tbl mtable p-tbl"><thead><tr><th>${esc(t('name.player'))}</th><th>${t('w.result')}</th><th>${t('w.darts')}</th></tr></thead><tbody>${rows}</tbody></table></div>` : ''}
    ${s.v && s.v.length ? `<div class="vblock"><span class="eyebrow">${t('car.allVisits', { n: s.v.length })}</span>${visitChips(s.v)}</div>` : ''}
    <div class="stack" style="margin-top:16px"><button class="btn ghost" data-act="closeSheet">${t('close')}</button></div>`;
}

/* Training: letztes Ergebnis eines Solo-Modus */
const soloLast = m => S.lastTrain[m] ? `<span>${esc(loc(S.lastTrain[m]))}</span><em>${esc(t('home.last', { v: '' }).replace(/[:\s]+$/, ''))}</em>` : '';

const D_ACT = {
  'mp.gm': m => { if (!GM_LIST.includes(m)) return; openPartySetup(m); const b = $('#view .gm-bar'); if (b) b.focus({ preventScroll: true }); },
  'play.pick': () => openPick(MPS && MPS.gm),
  'pm.opt': kv => {
    if (!MPS || !MPS.po || !MPS.po[MPS.gm]) return;
    const [k, v] = kv.split('='), o = MPS.po[MPS.gm];
    o[k] = /^\d+$/.test(v) ? +v : v;
    if (MPS.gm === 'konter' && k === 'fmt') o.n = v === 'ft' ? 5 : 10;
    if (MPS.gm === 'clock' && k === 'v' && v !== 'any') o.skip = 'off';
    render();
  },
  'pm.rtAdd': d => { if (!MPS || !ALL_DOUBLES.includes(d)) return; const o = MPS.po.droute; o.own = (o.own || []).concat([d]).slice(0, ROUTE_MAX); render(); },
  'pm.rtClear': () => { if (MPS) { MPS.po.droute.own = []; render(); } },
  'lad.go': i => { const n = +i; if (Number.isInteger(n)) startLadder(n); },
  'lad.open': () => openPartySetup('botlad'),
  'p.seg': tok => { if (validToken(tok)) dartToken(tok); },
  'p.miss': () => pRestMiss(),
  'p.inp': m => { if (!isParty() || (m !== 'visit' && m !== 'dart')) return; G.ui.pv = m; G.ui.entry = ''; render(); },
  'p.again': () => {
    const c = RES && RES.cfg; if (!c) return;
    const P = { ...c.params }; delete P.seq; delete P.nums; delete P.starts;
    if (c.players.length > 1) P.first = (c.params.first + 1) % c.players.length;
    startGame(partyCfg(c.mode, c.players.map(p => ({ ...p })), P));
  },
  'p.new': () => { const c = RES && RES.cfg; openMatchSetup(c && c.players.some(p => p.k === 'bot') ? 'bot' : 'mp', true); poGuard(); if (c) { MPS.gm = c.mode; MPS.players = c.players.map(p => p.k === 'me' ? { nm: meName(), k: 'me' } : { ...p }); MPS.team = c.params.team ? 1 : 0; } go('play'); },
  'p.solo': m => openPartySetup(m, true),
  'st.var': kv => { const [k, v] = kv.split('='); if (k in statsVar) { statsVar[k] = v; render(); } },
  'st.heat': v => { statsHeat = v === 'train' ? 'train' : 'match'; render(); }
};
