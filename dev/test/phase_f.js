// Phase F (Englisch): Schlüssel/Platzhalter, keine deutschen Resttexte, Umschalten im Spiel, Standard nach Gerätesprache,
// gespeicherte Daten sprachunabhängig, englischer Zahlwort-Parser, Ansage, Layout-Matrix auf Englisch, Mikrofon-Timeout.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const { DEV, APP_HTML, out } = require('./env');
const { testHtml } = require('../qa/harness');
const { TOUR, TOUR_INIT, TOUR_NAMES } = require('./tour');
const DEMO = require('../qa/demo');
const SHOT = out('phase_f');
const R = []; const ok = (n, c, x = '') => R.push((c ? 'PASS ' : 'FAIL ') + n + (x !== '' ? ' – ' + String(x).slice(0, 600) : ''));
const EXTRA = TOUR_NAMES.concat(['I18N', 't', 'tS', 'loc', 'pn', 'stored', 'LANGS', 'parseNum', 'parseDarts', 'parseNumDE', 'parseNumEN', 'parseDartsDE', 'parseDartsEN', 'onSpeech', 'callLang', 'pickVoice', 'speak', 'callVisit',
  'applyLang', 'saveNow', 'saveLocal', 'fmt', 'fmtI', 'fmtDate', 'fmtDayShort', 'gameSnap', 'IS_ARTIFACT', 'initDictation', 'profKey', 'locOf', 'icsText', 'importText', 'resetAll']);
const PWA_FILE = path.join(DEV, 'dist', 'pwa-src.html');
const wait = (p, ms = 150) => p.waitForTimeout(ms);
const FAIL_DE = /[äöüßÄÖÜ„]|\b(der|die|das|den|dem|und|oder|mit|auf|für|von|vom|ist|sind|nicht|kein|keine|ein|eine|einen|dein|deine|deinen|noch|bis|zum|zur|Aufnahme|Aufnahmen|Doppel|Punkte|Pkt|Runde|Runden|Spiel|Spiele|Spieler|Treffer|Weiter|Abbrechen|Ziel|Sterne|Woche|Tage|Heute|Schnitt|Gegner|Leben|Fertig|Anwurf|Sieg|Niederlage|Stufe|Stand|Einstellungen|Statistik|Schwelle|Kneipe|Verein|Liga)\b|Ø/;

(async () => {
  const URL = await testHtml(EXTRA), URL_I = await testHtml(EXTRA, undefined, { intro: true });
  const PWA = await testHtml(EXTRA, PWA_FILE);
  const b = await chromium.launch();
  const open = async (url, lang, { init, arg, ...opts } = {}) => {
    const ctx = await b.newContext({ locale: lang, viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, ...opts });
    const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') p.errs.push(m.text()); });
    await p.addInitScript(() => { window.__ocheBotDelay = 5; });
    if (init) await p.addInitScript(init, arg);
    await p.goto(url); await wait(p, 350);
    return { ctx, p };
  };
  const lang = p => p.evaluate(() => [document.documentElement.lang, document.title, document.querySelector('.bottom-nav').textContent.replace(/\s+/g, ' ').trim()].join('|'));
  const DE_NAV = 'de|DartPath – Dart lernen und trainieren|Start Pfad Spielen Training Statistik', EN_NAV = 'en|DartPath – Learn and train darts|Home Path Play Practice Stats';

  /* ---------- Schlüssel, Platzhalter, Quellcode ---------- */
  {
    const { ctx, p } = await open(URL, 'de-DE');
    const I = await p.evaluate(() => T.I18N);
    const D = I.de, E = I.en, base = k => k.replace(/\.(one|other)$/, ''), has = (L, k) => k in L || k + '.other' in L;
    const ph = s => [...new Set((s.match(/\{\w+\}/g) || []))].sort().join();
    const find = (L, k) => L[k] ?? L[k + '.other'] ?? L[base(k)] ?? L[base(k) + '.other'];
    const mE = Object.keys(D).filter(k => find(E, k) == null), mD = Object.keys(E).filter(k => find(D, k) == null);
    ok('Schlüssel: jeder deutsche Text hat einen englischen', !mE.length, mE.join(', ') || Object.keys(D).length + ' Schlüssel');
    ok('Schlüssel: kein englischer Text ohne deutschen', !mD.length, mD.join(', '));
    // Einzahl darf {n} weglassen („1 Dart“)
    const bad = Object.keys(E).filter(k => { const a = ph(E[k]), d = ph(find(D, k)); return a !== d && !(/\.one$/.test(k) && a === d.split(',').filter(x => x !== '{n}').join()); });
    ok('Platzhalter: gleich in DE und EN', !bad.length, bad.map(k => k + ': ' + find(D, k) + ' / ' + E[k]).join(' | '));
    const pl = Object.keys(D).concat(Object.keys(E)).filter(k => /\.one$/.test(k) && k !== 'setup.one' && !has(k in D ? D : E, base(k)));
    ok('Plural: zu .one gibt es immer .other', !pl.length, pl.join());
    const deRest = Object.keys(E).filter(k => FAIL_DE.test(E[k]));
    ok('Englische Texte ohne deutsche Wörter', !deRest.length, deRest.join());
    const empty = Object.keys(E).filter(k => !E[k].trim() && D[k].trim());
    ok('Englische Texte nicht leer', !empty.length, empty.join());
    const r = spawnSync(process.execPath, ['--expose-internals', path.join(__dirname, 'src_texts.js'), path.join(DEV, 'src')], { encoding: 'utf8', maxBuffer: 1e8 });
    let q = null; try { q = JSON.parse(r.stdout); } catch (e) { /* unten FAIL */ }
    ok('Quellcode: Analyse läuft', !!q && q.keys.length > 1000, (r.stderr || '').slice(0, 200));
    if (q) {
      ok('Quellcode: keine fest eingebauten Texte', !q.out.length, q.out.map(x => `${x.f}:${x.l} „${x.s}“`).join(' | '));
      const miss = q.keys.filter(([k]) => typeof k === 'string' && !has(D, k)).map(x => x.join(':'));
      ok('Quellcode: jeder benutzte Schlüssel existiert', !miss.length, miss.join(' | ') || q.keys.length + ' Aufrufe');
      const mp = q.pre.filter(([k]) => !Object.keys(D).some(x => x.startsWith(k))).map(x => x.join(':'));
      ok('Quellcode: zusammengesetzte Schlüssel haben Texte', !mp.length, mp.join(' | '));
    }
    ok('body.html/Build: feste Texte der Navigation kommen aus t()', (fs.readFileSync(path.join(DEV, 'src/body.html'), 'utf8').match(/data-t="nav\./g) || []).length === 5);
    await ctx.close();
  }

  /* ---------- Standard nach Gerätesprache ---------- */
  for (const [l, want] of [['de-DE', 'de'], ['de-AT', 'de'], ['de', 'de'], ['en-GB', 'en'], ['en-US', 'en'], ['fr-FR', 'en'], ['nl-NL', 'en']]) {
    const { ctx, p } = await open(URL, l);
    ok(`Gerätesprache ${l} → ${want}`, await lang(p) === (want === 'de' ? DE_NAV : EN_NAV) && await p.evaluate(() => T.getS().profile.settings.lang) === 'auto', await lang(p));
    await ctx.close();
  }
  {
    const OLD = () => { if (!localStorage.getItem('oche.v1')) localStorage.setItem('oche.v1', JSON.stringify({ v: 1, profile: { name: 'Alex', ob: 1, news: 5, settings: { callerLang: 'de', caller: 'rest' } }, levels: {}, sessions: [] })); };
    const { ctx, p } = await open(URL_I, 'de-DE', { init: OLD });
    ok('Bestand auf deutschem Gerät: bleibt Deutsch', (await lang(p)) === DE_NAV);
    ok('„Was ist neu“: Phase F, G, I, J, K und neuer Name für Bestand', (await p.locator('.sheet .news-list li').count()) === 8 && (await p.locator('.sheet').textContent()).includes('Englisch'));
    ok('migrate: alte Ansage „Deutsch“ (Voreinstellung) → wie App', await p.evaluate(() => T.getS().profile.settings.callerLang === 'auto' && T.callLang() === 'de'));
    await ctx.close();
    const M = await open(URL, 'de-DE');
    ok('migrate: lang/langTs/callerLang streng', await M.p.evaluate(() => {
      const m = s => T.migrate({ v: 1, profile: { settings: s }, levels: {} }).profile.settings;
      return m({ lang: 'en' }).lang === 'en' && m({ lang: 'xx' }).lang === 'auto' && m({ lang: 5, langTs: 'x' }).langTs === 0 && m({}).lang === 'auto' && m({ lang: 'en', langTs: 77 }).langTs === 77
        && m({ callerLang: 'en' }).callerLang === 'en' && m({ lang: 'auto', callerLang: 'de' }).callerLang === 'de' && m({ callerLang: 'fr' }).callerLang === 'auto';
    }));
    ok('Merge: die zuletzt gewählte Sprache gilt', await M.p.evaluate(() => {
      const s = (lang, langTs, up) => { const x = T.freshState(); x.profile.settings.lang = lang; x.profile.settings.langTs = langTs; x.updatedAt = up; x.profile.name = 'N' + up; return x; };
      const m = (a, c) => T.mergeStates(a, c).profile.settings.lang;
      return m(s('en', 50, 10), s('auto', 0, 20)) === 'en' && m(s('auto', 0, 20), s('en', 50, 10)) === 'en' && m(s('en', 50, 90), s('de', 60, 10)) === 'de' && m(s('de', 60, 10), s('en', 50, 90)) === 'de' && m(s('auto', 0, 1), s('auto', 0, 2)) === 'auto';
    }));
    await M.ctx.close();
  }

  /* ---------- Umschalten: Einstellungen, Onboarding, mitten im Spiel ---------- */
  {
    const { ctx, p } = await open(URL, 'de-DE');
    await p.evaluate(DEMO, {}); await p.reload(); await wait(p, 400);
    await p.evaluate(() => { T.ACT.nav('settings'); T.ACT.importToggle(); }); await wait(p, 200);
    await p.fill('#importTa', '{"halb');
    const y = await p.evaluate(() => { const b = document.querySelector('[data-act="set.lang"]'); b.scrollIntoView({ block: 'center' }); return document.querySelector('#view').scrollTop; });
    await p.locator('[data-act="set.lang"][data-arg="en"]').click(); await wait(p, 200);
    ok('Einstellungen: English wirkt sofort', await lang(p) === EN_NAV && (await p.locator('#view h1').textContent()) === 'Settings' && await p.locator('[data-act="set.lang"][data-arg="en"]').getAttribute('aria-pressed') === 'true');
    ok('Einstellungen: angefangene Eingabe und Scrollstand bleiben', await p.inputValue('#importTa') === '{"halb' && Math.abs(await p.evaluate(() => document.querySelector('#view').scrollTop) - y) < 200);
    await p.reload(); await wait(p, 400);
    ok('Sprachwahl bleibt nach dem Neuladen', await lang(p) === EN_NAV);
    ok('Zahlen und Datum englisch', await p.evaluate(() => T.fmt(1234.5) === '1,234.5' && T.fmtI(3019) === '3,019' && /^5 Mar$/.test(T.fmtDayShort('2026-03-05'))), await p.evaluate(() => [T.fmt(1234.5), T.fmtDayShort('2026-03-05')].join()));
    const sv = JSON.parse(await p.evaluate(() => localStorage.getItem('oche.v1')));
    ok('Speicher: Sprache im Profil, Schlüssel oche.v1', sv.profile.settings.lang === 'en' && sv.profile.settings.langTs > 0);
    // neues Profil erbt, Hauptprofil bleibt
    await p.evaluate(() => { T.ACT['prof.open'](); T.ACT['prof.new'](); }); await wait(p, 250);
    await p.fill('#profName', 'Robin'); await p.evaluate(() => T.ACT['prof.create']()); await wait(p, 500);
    ok('Neues Profil übernimmt die Sprache', await lang(p) === EN_NAV);
    await p.evaluate(() => T.ACT['set.lang']('de')); await wait(p, 200);
    ok('Zweites Profil auf Deutsch', await lang(p) === DE_NAV);
    await p.evaluate(() => { T.ACT['prof.switch']('main'); }); await wait(p, 500);
    ok('Hauptprofil weiter Englisch', await lang(p) === EN_NAV, await lang(p));
    p.evaluate(() => T.ACT.resetData()); await wait(p, 300); await p.locator('.dlg .btn.danger').click(); await wait(p, 400);
    ok('Zurücksetzen behält die Sprache', await lang(p) === EN_NAV && await p.evaluate(() => T.getS().sessions.length) === 0);
    ok('keine Fehler (Umschalten)', !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }
  {
    const { ctx, p } = await open(URL_I, 'en-US');
    ok('Onboarding startet auf Englisch', (await p.locator('#view').textContent()).includes('Welcome to DartPath') && await p.locator('.ob-lang').isVisible());
    await p.screenshot({ path: SHOT + 'ob-en.png' });
    await p.locator('.ob-lang [data-arg="de"]').click(); await wait(p, 200);
    ok('Onboarding: Sprache im ersten Schritt umschaltbar', (await p.locator('#view').textContent()).includes('Willkommen bei DartPath') && await p.evaluate(() => T.getS().profile.ob) === 0);
    await p.locator('.ob-lang [data-arg="en"]').click(); await wait(p, 200);
    const t = []; const grab = async () => t.push(await p.evaluate(() => document.querySelector('#view').innerText));
    await p.locator('[data-act="ob.goal"]').first().click(); await wait(p); await p.locator('[data-act="ob.lvl"][data-arg="liga"]').click(); await wait(p); await grab(); await p.screenshot({ path: SHOT + 'ob-en-2.png' });
    await p.locator('[data-act="ob.set"][data-arg="start=test"]').click(); await wait(p); await grab(); await p.locator('[data-act="ob.set"][data-arg="start=rec"]').click();
    await p.locator('[data-act="ob.next"]').click(); await wait(p); await grab(); await p.fill('#obName', 'Robin');
    await p.evaluate(() => T.ACT['set.lang']('de')); await wait(p); ok('Onboarding: Name bleibt beim Umschalten', await p.inputValue('#obName') === 'Robin'); await p.evaluate(() => T.ACT['set.lang']('en')); await wait(p);
    await p.locator('[data-act="ob.finish"]').click(); await wait(p, 400); await grab();
    await p.evaluate(() => T.startGame(T.levelCfg(1))); await wait(p, 300); await grab();
    const bad = t.join('\n').split('\n').filter(x => FAIL_DE.test(x));
    ok('Onboarding, Start, Coach-Hinweis ohne deutsche Texte', !bad.length, bad.join(' | '));
    const s = await p.evaluate(() => { const x = T.getS().profile; return [x.ob, x.settings.lang, x.name].join(); });
    ok('Onboarding speichert die Wahl', s === '1,en,Robin', s);
    ok('keine Fehler (Onboarding)', !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }
  {
    const { ctx, p } = await open(URL, 'de-DE', { init: () => { if (!localStorage.getItem('oche.v1')) localStorage.setItem('oche.v1', JSON.stringify({ v: 1, profile: { ob: 1, news: 99 }, levels: {}, sessions: [] })); } });
    const st = () => p.evaluate(() => JSON.stringify([T.getG().st, T.getG().events, T.getG().ui.entry, T.getG().ui.mode, T.getG().cfg]));
    const dig = async s => { for (const d of s) await p.evaluate(d => T.ACT['g.digit'](d), d); };
    const lets = [
      ['501', () => T.startGame(T.freeCfg('x01', { start: 501 }))],
      ['Match', () => T.startGame(T.cleanMatchCfg({ mode: 'mp', players: [{ nm: 'Du', k: 'me' }, { nm: 'Robin', k: 'guest' }], params: { start: 501, dOut: true, dIn: false, fmt: 'ft', legs: 2, sets: 0, first: 0 } }))],
      ['Level', () => T.startGame(T.levelCfg(T.LEVELS.findIndex(l => l.type === 'score_total' && l.params.visits >= 4 || l.type === 'score_total' && l.params.darts >= 12) + 1))]];
    for (const [n, f] of lets) {
      await p.evaluate(f); await wait(p, 250);
      await dig('60'); await p.evaluate(() => T.ACT['g.ok']()); await wait(p, 200); await dig('14');
      const a = await st(), v0 = await p.locator('#view').innerText();
      await p.evaluate(() => T.ACT['set.lang']('en')); await wait(p, 150);
      const v1 = await p.locator('#view').innerText();
      ok(`${n}: Umschalten im Spiel ändert weder Stand noch Eingabe`, a === await st() && JSON.parse(a)[2] === '14');
      ok(`${n}: Ansicht ist sofort englisch`, v0 !== v1 && !v1.split('\n').some(x => FAIL_DE.test(x)) && /Dart by dart/.test(v1), v1.split('\n').filter(x => FAIL_DE.test(x)).join('|'));
      await p.evaluate(() => T.ACT['g.ok']()); await wait(p, 200);
      await p.reload(); await wait(p, 400);
      const c = p.locator('[data-act="nav"][data-arg="game"]'); if (await c.count()) { await c.first().click(); await wait(p, 200); }
      ok(`${n}: Spiel nach Neuladen fortgesetzt, weiter englisch`, await p.evaluate(() => T.getRoute() === 'game' && T.getG().events.length === 2) && await lang(p) === EN_NAV);
      await p.evaluate(() => T.ACT['set.lang']('de')); await wait(p, 150);
      ok(`${n}: zurück auf Deutsch`, /Dart für Dart/.test(await p.locator('#view').innerText()));
      p.evaluate(() => { T.ACT['g.close'](); }); await wait(p, 250); await p.locator('.dlg .btn.danger').click(); await wait(p, 500);
    }
    // Doppel-Abfrage offen: Frage bleibt stehen
    await p.evaluate(() => T.startGame(T.freeCfg('x01', { start: 301 }))); await wait(p, 250);
    for (const v of ['180', '61']) { await dig(v); await p.evaluate(() => T.ACT['g.ok']()); await wait(p, 200); }
    await dig('20'); await p.evaluate(() => { T.ACT['g.ok'](); }); await wait(p, 250);
    const q0 = await p.locator('.deck .dbl-row button').count(); await p.evaluate(() => T.ACT['set.lang']('en')); await wait(p, 200);
    ok('Offene Doppel-Frage übersteht das Umschalten', q0 > 0 && await p.locator('.deck .dbl-row button').count() === q0 && /double/i.test(await p.locator('.deck .dbl-row').innerText()), q0 + ' ' + (await p.locator('.deck .dbl-row').innerText()).replace(/\s+/g, ' '));
    await p.locator('.deck .dbl-row .dq').first().click(); await wait(p, 250);
    ok('… und lässt sich beantworten', await p.evaluate(() => T.active(T.getG().st, T.getG().cfg).st.rem) === 40);
    ok('keine Fehler (Umschalten im Spiel)', !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }

  /* ---------- Gespeicherte Daten sprachunabhängig ---------- */
  {
    const run = async l => {
      const { ctx, p } = await open(URL, l, { init: TOUR_INIT });
      await p.evaluate(DEMO, {}); await p.reload(); await wait(p, 400);
      await p.evaluate(TOUR, { parts: ['free', 'levels'] });
      const r = await p.evaluate(() => { const S = T.getS(); return { s: S.sessions.slice(-60).map(x => [x.mode, x.t, x.res && x.res.label, x.n].join('~')), k: [Object.keys(S.records), Object.keys(S.agg || {}).map(k => k.replace(/\d/g, '#'))].flat().sort(), n: S.sessions.length }; });
      await ctx.close(); return r;
    };
    const [d, e] = await Promise.all([run('de-DE'), run('en-GB')]);
    ok('Verlauf: Titel und Ergebnisse werden in EN genauso gespeichert wie in DE', d.n === e.n && JSON.stringify(d.s) === JSON.stringify(e.s), e.s.filter((x, i) => x !== d.s[i]).slice(0, 5).join(' | ') || d.n + ' Spiele');
    ok('Rekorde und Verdichtung: gleiche Schlüssel', JSON.stringify(d.k) === JSON.stringify(e.k), e.k.filter(x => !d.k.includes(x)).join());
    const { ctx, p } = await open(URL, 'en-GB');
    const L = await p.evaluate(() => [['68 Punkte mit 9 Darts'], ['Du'], ['3x T20 in 60 Darts'], ['Sieg'], ['Match'], ['Kneipenrunde 2019'], ['-11 Pkt'], ['Ø 45,5'], ['12 Darts'], ['Cricket · Standard · 20 Runden'], ['Niederlage · Robin gewinnt'], ['Bot-Leiter · Stufe 3']].map(([x]) => T.loc(x)));
    ok('Alte deutsche Verlaufstexte erscheinen englisch, Unbekanntes unverändert', L.join('|') === '68 points with 9 darts|Du|3x T20 in 60 darts|Win|Match|Kneipenrunde 2019|-11 pts|45.5 avg|12 darts|Cricket · Standard · 20 rounds|Lost · Robin wins|Bot ladder · Step 3', L.join('|'));
    const nm = await p.evaluate(() => [{ k: 'me', nm: 'Du' }, { k: 'guest', nm: 'Du bist' }, { k: 'bot', nm: 'Bot · Kneipe' }, { k: 'bot', nm: 'Bot · Dein Level 2' }, { k: 'guest', nm: 'Robin' }].map(x => T.pn(x)));
    ok('Spielernamen: Du/Bots übersetzt, eigene Namen nie', nm[0] === 'You' && nm[1] === 'Du bist' && !FAIL_DE.test(nm[2]) && /^Bot · .* 2$/.test(nm[3]) && !/Dein/.test(nm[3]) && nm[4] === 'Robin', nm.join('|'));
    await ctx.close();
  }

  /* ---------- Spracheingabe ---------- */
  {
    const { ctx, p } = await open(URL, 'en-GB');
    const N = { 'one hundred and forty': 140, 'one hundred forty': 140, 'a hundred and forty': 140, 'a hundred': 100, 'one hundred': 100, 'hundred': 100, 'ton': 100, 'a ton': 100, 'ton forty': 140, 'ton-forty': 140, 'ton 40': 140, 'ton eighty': 180, 'ton and thirty three': 133, 'one eighty': 180, 'one-eighty': 180, 'one hundred and eighty': 180, 'one forty': 140, 'one twenty one': 121, 'one twenty-one': 121, 'one oh five': 105, 'one hundred and five': 105, 'one hundred and one': 101, 'twenty-six': 26, 'twenty six': 26, 'Twenty six.': 26, 'sixty': 60, 'forty five': 45, 'forty-one': 41, 'eighty five': 85, 'ninety nine': 99, 'seven': 7, 'thirteen': 13, 'nineteen': 19, 'no score': 0, 'zero': 0, 'nil': 0, 'nothing': 0, 'maximum': 180, '140': 140, '26': 26, '180': 180, '1 hundred and 40': 140, '100 and 40': 140, '100 40': 140, 'score sixty': 60, 'sixty points': 60, 'fourty five': 45, 'twenty to': 22, 'forty for': 44, 'eighty ate': 88, 'hello': null, 'forty sixty': null, '': null, 'one two': null, 'treble twenty': null, 'and': null };
    const nr = await p.evaluate(N => Object.keys(N).map(k => [k, T.parseNum(k)]), N);
    const nb = nr.filter(([k, v]) => v !== N[k]).map(([k, v]) => `„${k}“ → ${v} statt ${N[k]}`);
    ok('EN-Zahlen: ' + nr.length + ' Fälle', !nb.length, nb.join(' | '));
    const U = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'], Z = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
    const w99 = n => n < 20 ? U[n] : Z[Math.floor(n / 10)] + (n % 10 ? '-' + U[n % 10] : '');
    const all = []; for (let n = 1; n <= 180; n++) { if (n < 100) all.push([w99(n), n]); else { const r = n - 100; all.push(['one hundred' + (r ? ' and ' + w99(r) : ''), n], ['a hundred' + (r ? ' ' + w99(r) : ''), n], ['ton' + (r ? ' ' + w99(r) : ''), n]); if (r >= 10) all.push(['one ' + w99(r), n]); } }
    const ab = await p.evaluate(a => a.filter(([s, n]) => T.parseNum(s) !== n).map(([s, n]) => s + '→' + T.parseNum(s)), all);
    ok('EN-Zahlen: alle Aufnahmen 1–180 in ' + all.length + ' Sprechweisen', !ab.length, ab.slice(0, 8).join(' | '));
    const D = { 'treble twenty': 'T20', 'triple 20': 'T20', 'double sixteen': 'D16', 'double 16': 'D16', 'single five': 'S5', 'twenty': 'S20', 'bull': 'BULL', 'bullseye': 'BULL', "bull's eye": 'BULL', 'double bull': 'BULL', 'red bull': 'BULL', 'inner bull': 'BULL', 'outer bull': '25', 'single bull': '25', 'green bull': '25', 'twenty five': '25', 'twenty-five': '25', '25': '25', 'fifty': 'BULL', 'miss': 'MISS', 'missed': 'MISS', 'no score': 'MISS', 'outside': 'MISS', 'tops': 'D20', 'double top': 'D20', 'madhouse': 'D1', 'treble twenty treble nineteen double eighteen': 'T20,T19,D18', 'treble twenty, treble twenty, bull': 'T20,T20,BULL', 'twenty one five': 'S20,S1,S5', 'single twenty miss double ten': 'S20,MISS,D10', 'T20 S5 D16': 'T20,S5,D16', 'trouble twenty': 'T20', 'double for': 'D4', 'treble to': 'T2', 'big nineteen': 'S19', 'double twelve': 'D12', 'treble seventeen': 'T17', '20 20 20': 'S20,S20,S20', 'treble 2020': 'T20,S20', 'good morning': '', 'twenty two': 'S20,S2', '': '' };
    const dr = (await p.evaluate(D => Object.keys(D).map(k => [k, T.parseDarts(k).join()]), D)).filter(([k, v]) => v !== D[k]).map(([k, v]) => `„${k}“ → ${v} statt ${D[k]}`);
    ok('EN-Darts: ' + Object.keys(D).length + ' Fälle', !dr.length, dr.join(' | '));
    ok('EN: alle 62 Felder', await p.evaluate(U => { for (let n = 1; n <= 20; n++) for (const [w, s] of [['single', 'S'], ['double', 'D'], ['treble', 'T']]) if (T.parseDarts(w + ' ' + U[n]).join() !== s + n) return false; return true; }, U.concat(['twenty'])));
    await p.evaluate(() => { T.getS().profile.ob = 1; T.startGame(T.freeCfg('x01', { start: 501 })); }); await wait(p, 200);
    if (await p.locator('.mult-row').count()) await p.evaluate(() => T.ACT['g.mode']('visit'));
    await p.evaluate(() => T.onSpeech('ton forty')); await wait(p, 250);
    ok('Diktat im Spiel (EN): „ton forty“ = 140, Meldung englisch', await p.evaluate(() => T.active(T.getG().st, T.getG().cfg).st.rem) === 361 && !FAIL_DE.test(await p.locator('.toast').innerText()), await p.locator('.toast').innerText().catch(() => 'kein Toast'));
    await p.evaluate(() => T.ACT['set.lang']('de'));
    const de = await p.evaluate(() => ['hundertvierzig', 'einhundertachtzig', 'sechsundzwanzig', 'fünfundvierzig', 'sechzig', '140', 'ton forty'].map(x => T.parseNum(x)).join() + '|' + ['triple zwanzig doppel sechzehn', 'bull', 'daneben'].map(x => T.parseDarts(x).join('+')).join());
    ok('Deutsch: Parser unverändert', de.startsWith('140,180,26,45,60,140,') && de.endsWith('|T20+D16,BULL,MISS'), de);
    await ctx.close();
  }

  /* ---------- Ansage ---------- */
  {
    const V = () => {
      window.__said = [];
      const vs = [{ name: 'Anna', lang: 'de-DE', voiceURI: 'de' }, { name: 'Sam', lang: 'en-US', voiceURI: 'us' }, { name: 'Dan', lang: 'en-GB', voiceURI: 'gb' }];
      window.__voices = vs;
      Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { getVoices: () => window.__voices, speak: u => { window.__said.push([u.text, u.lang, u.voice && u.voice.name].join('/')); setTimeout(() => u.onend && u.onend(), 1); }, cancel() {}, resume() {}, pause() {}, addEventListener() {}, speaking: false } });
      window.SpeechSynthesisUtterance = function (t) { this.text = t; };
    };
    const { ctx, p } = await open(URL, 'en-GB', { init: V });
    const said = f => p.evaluate(async f => { window.__said = []; T.speak(f); return window.__said.join(); }, f);
    ok('Ansage folgt der App-Sprache, en-GB vor en-US', await said('x') === 'x/en-GB/Dan', await said('x'));
    await p.evaluate(() => { window.__voices = window.__voices.slice(0, 2); });
    ok('ohne en-GB: andere englische Stimme', await said('x') === 'x/en-US/Sam');
    await p.evaluate(() => { T.getS().profile.settings.callerLang = 'de'; });
    ok('Ansage fest auf Deutsch bei englischer App', await said('x') === 'x/de-DE/Anna');
    await p.evaluate(() => { const s = T.getS().profile.settings; s.callerLang = 'auto'; s.caller = 'rest'; T.getS().profile.ob = 1; T.startGame(T.freeCfg('x01', { start: 301 })); }); await wait(p, 200);
    await p.evaluate(() => { window.__said = []; T.ACT['g.chip']('180'); }); await wait(p, 500);
    const s1 = await p.evaluate(() => window.__said.join(' ; '));
    ok('Caller im Spiel englisch', /One hundred and eighty!/.test(s1) && /You require 121/.test(s1), s1);
    await p.evaluate(() => { T.ACT['set.lang']('de'); window.__said = []; T.ACT['g.chip']('60'); }); await wait(p, 500);
    const s2 = await p.evaluate(() => window.__said.join(' ; '));
    ok('Nach dem Umschalten deutsch', /Du brauchst 61/.test(s2) && /Anna/.test(s2), s2);
    await ctx.close();
  }

  /* ---------- Mikrofon-Taste (PWA): Browser meldet das Ende nie ---------- */
  {
    const SR = () => {
      const st = window.setTimeout.bind(window); window.setTimeout = (f, d, ...a) => st(f, d === 20000 ? 600 : d === 3000 ? 300 : d, ...a);   // Sicherheits-Timeouts verkürzen
      window.__sr = []; window.SpeechRecognition = function () { this.start = () => { window.__sr.push(this); }; this.stop = () => { this.stopped = 1; }; this.abort = () => { this.aborted = 1; }; };
      if (!localStorage.getItem('oche.v1')) localStorage.setItem('oche.v1', JSON.stringify({ v: 1, profile: { ob: 1, news: 99, settings: { defaultInput: 'visit' } }, levels: {}, sessions: [] }));
    };
    const { ctx, p } = await open(PWA, 'en-GB', { init: SR });
    await p.evaluate(() => T.startGame(T.freeCfg('x01', { start: 501 }))); await wait(p, 300);
    const on = () => p.locator('.mic-btn').getAttribute('aria-pressed');
    const n = () => p.evaluate(() => window.__sr.length);
    ok('PWA: Diktiersprache folgt der App', (await p.locator('.mic-btn').click(), await wait(p, 60), await p.evaluate(() => window.__sr[0].lang)) === 'en-GB');
    ok('Mikrofon an', await p.locator('.mic-btn.on').count() === 1);
    await wait(p, 800);
    ok('Ohne Ende-Meldung: Taste nach Timeout frei, Aufnahme abgebrochen', await p.locator('.mic-btn.on').count() === 0 && await on() !== 'true' && await p.evaluate(() => window.__sr[0].aborted === 1));
    await p.locator('.mic-btn').click(); await wait(p, 60);
    ok('… und sofort wieder benutzbar', await n() === 2 && await p.locator('.mic-btn.on').count() === 1);
    await p.evaluate(() => { const r = window.__sr[1], alt = [{ transcript: 'one hundred and forty' }]; r.onresult({ results: [alt] }); }); await wait(p, 100);
    ok('Ergebnis zählt', await p.evaluate(() => T.active(T.getG().st, T.getG().cfg).st.rem) === 361);
    await wait(p, 450);
    ok('Ergebnis ohne Ende: Taste wird kurz danach frei', await p.locator('.mic-btn.on').count() === 0);
    await p.evaluate(() => window.__sr[0].onresult({ results: [[{ transcript: 'sixty' }]] })); await wait(p, 150);
    ok('Späte Meldung einer abgebrochenen Aufnahme zählt nicht', await p.evaluate(() => T.active(T.getG().st, T.getG().cfg).st.rem) === 361);
    await p.locator('.mic-btn').click(); await wait(p, 60); await p.locator('.mic-btn').click(); await wait(p, 450);
    await p.locator('.mic-btn').click(); await wait(p, 60);
    ok('Stopp ohne Ende: neue Aufnahme startet', await n() === 4);
    await p.evaluate(() => { T.ACT['set.lang']('de'); }); await wait(p, 450);
    await p.locator('.mic-btn').click(); await wait(p, 60);
    ok('Deutsch: Diktiersprache de-DE', await p.evaluate(() => window.__sr[window.__sr.length - 1].lang) === 'de-DE');
    ok('keine Fehler (Mikrofon)', !p.errs.length, p.errs.join(' | '));
    await ctx.close();
    const h = fs.readFileSync(APP_HTML, 'utf8');
    ok('Artifact ohne Mikrofon-Code, Dialoge und Download-Links', !/SpeechRecognition|webDictation|getUserMedia|\b(alert|confirm|prompt)\(|<a [^>]*download/.test(h));
  }

  /* ---------- Rundgang auf Englisch: Resttexte und Layout ---------- */
  const deTexts = new Set(), N = s => s.replace(/[SDT]?\d[\d.,:]*/g, '#').trim();
  {
    const { ctx, p } = await open(URL, 'de-DE', { init: TOUR_INIT }); await p.evaluate(DEMO, {}); await p.reload(); await wait(p, 400);
    for (const x of await p.evaluate(TOUR, { parts: ['views'] })) for (const s of x.t) deTexts.add(N(s));
    await ctx.close();
  }
  const same = await (async () => { const { ctx, p } = await open(URL, 'en-GB'); const r = await p.evaluate(() => Object.keys(T.I18N.de).filter(k => T.I18N.de[k] === T.I18N.en[k]).map(k => T.I18N.de[k])); await ctx.close(); return new Set(r.map(N)); })();
  const matrix = [[360, 640, 'light'], [360, 640, 'dark'], [390, 844, 'light'], [390, 844, 'dark'], [360, 640, 'dark', 1]];   // letzte Zeile: PWA-Fassung (Ansagen aufnehmen, Kalender, Speicher)
  await Promise.all(matrix.map(async ([w, h, theme, pwa]) => {
    const tag = `EN ${w}x${h}-${theme}${pwa ? '-PWA' : ''}`;
    const { ctx, p } = await open(pwa ? PWA : URL, 'en-GB', { init: TOUR_INIT, viewport: { width: w, height: h }, colorScheme: theme, hasTouch: true, isMobile: true });
    await p.exposeFunction('__shot', async n => { await wait(p, 250); await p.screenshot({ path: SHOT + `${pwa ? 'pwa-' : ''}${w}-${theme}-${n.replace(/[^\wäöüÄÖÜ-]+/g, '_')}.png` }); });
    await p.evaluate(DEMO, { theme }); await p.reload(); await wait(p, 400);
    const r = await p.evaluate(TOUR, { layout: true, seed: w + (theme === 'dark' ? 1 : 0), parts: pwa ? ['views'] : undefined });
    ok(`${tag}: Rundgang vollständig`, r.length > (pwa ? 120 : 900), r.length + ' Ansichten');
    const bad = new Map(), eq = new Map(), lay = new Map();
    for (const x of r) {
      for (const s of x.t) { if (FAIL_DE.test(s)) bad.set(s, x.n); else if (/[A-Za-z]{4,}/.test(s) && deTexts.has(N(s)) && !same.has(N(s))) eq.set(s, x.n); }
      for (const f of x.f) if (!lay.has(f)) lay.set(f, x.n);
    }
    ok(`${tag}: keine deutschen Texte in ${r.length} Ansichten`, !bad.size, [...bad].slice(0, 8).map(x => x[1] + ': ' + x[0]).join(' | '));
    // Gleichlautend mit dem deutschen Rundgang, aber nicht als gleich in den Texten hinterlegt: Eigennamen und zusammengesetzte Texte
    const rest = [...eq.keys()].filter(s => !/^[0-9a-f]{10}$/.test(s) && !/^(Alex|Robin|Kim|Kalle Kreide|Mira Messing|Udo Umlauf|Fenja Flight|Bruno Bogey|Lotte Lichtwurf|Deutsch|English|DartPath|Start)\b/.test(s) && !s.split(/ · |[:–≈]/).every(x => same.has(N(x)) || !/[A-Za-z]{4,}/.test(x) || /^\s*(Level|Boss|Leg|Bull|Checkouts?|Darts?|Cricket)\b[\s#\d–-]*$/.test(x)));
    ok(`${tag}: nichts gleich wie in der deutschen Fassung`, !rest.length, rest.slice(0, 10).join(' | '));
    ok(`${tag}: kein Overflow, Tasten ≥ 44 px, nichts ragt heraus`, !lay.size, [...lay].slice(0, 8).map(x => x[1] + ': ' + x[0]).join(' | '));
    ok(`${tag}: keine Fehler`, !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }));

  await b.close();
  const fails = R.filter(r => r.startsWith('FAIL'));
  console.log(R.join('\n'));
  console.log(`\n${R.length - fails.length}/${R.length} bestanden`);
  process.exit(fails.length ? 1 : 0);
})().catch(e => { console.log(R.join('\n')); console.log('ABBRUCH ' + (e && e.stack || e)); process.exit(1); });
