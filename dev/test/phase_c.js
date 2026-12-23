// Phase C: Onboarding + „Was ist neu“ (C1), Navigation/Start-Screen/Pfad (C2, UX-18/19), lokale Profile (C3),
// Match-Setup mit Ausbullen/Anwurf/„Wie letztes Mal“ (C4), Ränge/Statistik/Glossar/Kalender/Wochenreport (C5),
// Ergebnis mit Aufnahme-Chart, Coach-Satz und Teilen (C6), Einstellungen/Hilfe/Leer-Zustände (C7),
// Tagesplan, Ziele, Tipp-Follow-up, Streak in Gefahr, Kalender-Datei (C8) und Design-Tokens (C9).
// Zusätzlich eine UX-Matrix der neuen Screens (360×640, 390×844, 768×1024, 844×390 × dunkel/hell, Farbenblind-Modus).
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const { out, DEV } = require('./env');
const { testHtml } = require('../qa/harness');
const R = []; const ok = (n, c, x = '') => R.push((c ? 'PASS ' : 'FAIL ') + n + (x !== '' ? ' – ' + x : ''));
const SHOT = out('phase_c');
const wait = (p, ms = 160) => p.waitForTimeout(ms);
const EXTRA = ['rankInfo', 'RANKS', 'curProf', 'profById', 'profKey', 'planToday', 'tgtForecast', 'weekData', 'calInfo', 'coachLine', 'tipRefSet', 'tipFollowUp',
  'chancePct', 'coStat', 'IS_ARTIFACT', 'addDays', 'weekStart', 'periodSm', 'NEWS_VER', 'cleanLastMatch', 'placementLevel', 'obRecLevel', 'cleanMp'];
const PWA_FILE = path.join(DEV, 'dist', 'pwa-src.html');

const DEMO = require('../qa/demo');

(async () => {
  const URL = await testHtml(EXTRA);                                   // Intro aus (Standard der Suiten)
  const URL_I = await testHtml(EXTRA, undefined, { intro: true });     // Intro an: Onboarding, Neuigkeiten, Wochenreport, Coach
  const PWA = await testHtml(EXTRA.concat(['icsText', 'shareText']), PWA_FILE);
  const PWA_I = await testHtml(EXTRA, PWA_FILE, { intro: true });
  const b = await chromium.launch();
  const newPage = async (url = URL, opts = {}, init) => {
    const ctx = await b.newContext({ locale: 'de-DE', viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, ...opts });
    const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') p.errs.push(m.text()); });
    await p.addInitScript(() => { window.__ocheBotDelay = 5; });
    if (init) await p.addInitScript(init.fn || init, init.arg);
    await p.goto(url); await wait(p, 350);
    return { ctx, p };
  };
  const sel = (a, arg) => (arg != null ? `[data-act="${a}"][data-arg="${arg}"]` : `[data-act="${a}"]`) + ':not(.scrim):visible';
  const act = async (p, a, arg) => { if (a === 'nav' && (arg === 'settings' || arg === 'path') && !(await p.locator(sel(a, arg)).count())) { await p.evaluate(() => T.ACT.nav('home')); await wait(p, 160); } try { await p.locator(sel(a, arg)).first().click({ timeout: 8000 }); } catch (e) { await p.screenshot({ path: SHOT + 'FEHLER.png' }); throw e; } await wait(p, 160); };
  const digits = async (p, v) => { for (const d of String(v)) await act(p, 'g.digit', d); await act(p, 'g.ok'); await wait(p, 150); };
  const answerDq = async p => { const q = p.locator('.dbl-row .dq:visible'); if (await q.count()) { await q.first().click(); await wait(p, 150); } };
  const route = p => p.evaluate(() => T.getRoute());
  const S = p => p.evaluate(() => T.getS());
  const ls = (p, k) => p.evaluate(k => localStorage.getItem(k), k);
  const view = p => p.evaluate(() => document.querySelector('#view').textContent.replace(/\s+/g, ' '));
  const demo = (p, o) => p.evaluate(DEMO, o).then(async n => { await p.reload(); await wait(p, 450); return n; });

  /* ---------- C1: Onboarding (neue Nutzer) ---------- */
  {
    const { ctx, p } = await newPage(URL_I);
    ok('C1 neuer Nutzer startet im Onboarding', await route(p) === 'welcome' && (await p.locator('.ob-opt').count()) === 3);
    ok('C1 Onboarding: keine Navigation sichtbar', !(await p.locator('#nav').isVisible()) || await p.evaluate(() => document.querySelector('#app').classList.contains('focus') || getComputedStyle(document.querySelector('#nav')).display === 'none'));
    await p.screenshot({ path: SHOT + 'ob-1.png' });
    await act(p, 'ob.goal', 'bot');
    ok('C1 Schritt 2: Spielstärke', (await p.locator('[data-act="ob.lvl"]').count()) === 4 && await p.locator(sel('ob.next')).isDisabled());
    await act(p, 'ob.lvl', 'liga');
    const rec = await p.evaluate(() => T.obRecLevel('liga'));
    ok('C1 Liga: Startlevel-Empfehlung + Bot-Vorgabe', rec > 1 && (await view(p)).includes('Ab Level ' + rec) && (await view(p)).includes('Ø 60'), 'rec ' + rec);
    await act(p, 'ob.set', 'dbl=co');
    ok('C1 Doppel-Modus wählbar (Standard Genau)', (await p.locator('[data-act="ob.set"][data-arg="dbl=co"]').getAttribute('aria-pressed')) === 'true');
    await p.screenshot({ path: SHOT + 'ob-2.png' });
    await act(p, 'ob.next');
    await p.fill('#obName', 'Robin');
    await act(p, 'ob.set', 'input=dart');
    ok('C1 Name bleibt beim Umschalten der Eingabe-Art', (await p.inputValue('#obName')) === 'Robin');
    await p.screenshot({ path: SHOT + 'ob-3.png' });
    await act(p, 'ob.finish'); await wait(p, 300);
    let s = await S(p);
    ok('C1 Abschluss speichert Profil-Wahl', s.profile.ob === 1 && s.profile.name === 'Robin' && s.profile.goal === 'bot' && s.profile.lvl === 'liga' && s.profile.botAvg === 60
      && s.profile.settings.dblMode === 'co' && s.profile.settings.defaultInput === 'dart', JSON.stringify({ ob: s.profile.ob, g: s.profile.goal, d: s.profile.settings.dblMode }));
    ok('C1 Startlevel übernommen (Level davor übersprungen)', s.levels[rec - 1] && s.levels[rec - 1].skipped && !s.levels[rec]);
    ok('C1 Ziel „Bot“ öffnet das Match-Setup mit Bot Ø 60', await route(p) === 'play' && (await view(p)).includes('Ø 60'));
    // Coach-Hinweise im ersten Spiel, nicht modal
    await p.evaluate(() => T.startGame(T.freeCfg('x01', { start: 501 }))); await wait(p, 350);
    ok('C1 Coach-Hinweis im ersten Spiel', (await p.locator('.coach-tour').count()) === 1);
    await act(p, 'g.mode', 'visit');
    ok('C1 Coach-Hinweis blockiert die Eingabe nicht', (await p.evaluate(() => T.getG().ui.mode)) === 'visit');
    await p.locator('.coach-tour [data-ct="next"]').click(); await p.locator('.coach-tour [data-ct="next"]').click(); await p.locator('.coach-tour [data-ct="end"]').last().click(); await wait(p);
    ok('C1 Coach-Hinweise nur einmal', (await S(p)).profile.coachTips === 2 && (await p.locator('.coach-tour').count()) === 0);
    await p.reload(); await wait(p, 400);
    ok('C1 nach Reload kein Onboarding mehr', await route(p) !== 'welcome');
    ok('C1 keine Fehler', !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }
  {
    const { ctx, p } = await newPage(URL_I);
    await act(p, 'ob.skip'); await wait(p, 250);
    const s = await S(p);
    ok('C1 Überspringen → Start, Standardwerte bleiben', await route(p) === 'home' && s.profile.ob === 1 && s.profile.settings.dblMode === 'exact' && !s.levels[1]);
    ok('C1 Überspringen zeigt keine Neuigkeiten', (await p.locator('.sheet .news-list').count()) === 0);
    await ctx.close();
  }
  {
    const { ctx, p } = await newPage(URL_I);
    await act(p, 'ob.goal', 'train'); await act(p, 'ob.lvl', 'hob'); await act(p, 'ob.set', 'start=test'); await act(p, 'ob.next'); await act(p, 'ob.finish'); await wait(p, 300);
    ok('C1 „Test“ startet den Einstufungstest', await route(p) === 'game' && (await p.evaluate(() => T.getG().cfg.mode)) === 'placement');
    await ctx.close();
  }

  /* ---------- C1: bestehende Nutzer – kein Onboarding, einmal „Was ist neu“, Daten verlustfrei ---------- */
  {
    const { ctx, p } = await newPage(URL_I);
    const n = await p.evaluate(DEMO, { strip: ['ob', 'news', 'goal', 'lvl', 'botAvg', 'coachTips', 'plan', 'target', 'wk', 'lastMatch'] });
    const before = JSON.parse(await ls(p, 'oche.v1'));   // Stand wie vor Phase C (ohne die neuen Felder)
    await p.reload(); await wait(p, 450);
    ok('C1 Bestandsnutzer: kein Onboarding', await route(p) === 'home');
    ok('C1 Bestandsnutzer: „Was ist neu“ einmal', (await p.locator('.sheet .news-list li').count()) === 20);   // Neuer Name: 1, Phase K: 1, Phase J: 1, Phase I: 3, Phase G: 1, Phase F: 1, Phase E: 3 neue, Phase D: 3, Phase C: 6
    await p.screenshot({ path: SHOT + 'news.png' });
    await act(p, 'closeSheet'); await p.reload(); await wait(p, 450);
    const s = await S(p);
    const nv = await p.evaluate(() => T.NEWS_VER);
    ok('C1 „Was ist neu“ nur einmal', (await p.locator('.sheet .news-list').count()) === 0 && s.profile.news === nv && before.profile.news == null, 'news ' + s.profile.news);
    const after = JSON.parse(await ls(p, 'oche.v1'));
    ok('C1 Daten verlustfrei: Sessions, Level, XP, Rekorde', after.sessions.length + (after.sq || []).length === n
      && after.sessions.concat(Object.values(after.agg || {})).reduce((a, x) => a + ((x.sm || x).d || 0), 0) === before.sessions.reduce((a, x) => a + x.sm.d, 0) && JSON.stringify(after.levels) === JSON.stringify(before.levels) && after.profile.xp === before.profile.xp
      && JSON.stringify(after.records) === JSON.stringify(before.records), after.sessions.length + '+' + (after.sq || []).length + '/' + n);
    ok('C1 Hauptstand bleibt unter oche.v1, kein Profil-Register nötig', (await ls(p, 'oche.profiles')) === null);
    ok('C1 migrate: fehlendes ob → bestehender Nutzer', await p.evaluate(() => T.migrate({ v: 1, profile: { name: 'X' }, levels: {} }).profile.ob === 1 && T.migrate({ v: 1, profile: { ob: 0 }, levels: {} }).profile.ob === 0));
    ok('C1 migrate: kaputte Phase-C-Felder werden verworfen', await p.evaluate(() => {
      const m = T.migrate({ v: 1, profile: { plan: { day: 'x', b: 5 }, target: { k: 'evil', v: 1e9 }, lastMatch: { players: [{ k: 'prof', pid: '../x' }, { k: 'me' }] }, goal: 12, botAvg: 'a' }, levels: {} });
      return m.profile.plan === null && m.profile.target === null && m.profile.lastMatch === null && m.profile.goal === '' && m.profile.botAvg === 0;
    }));
    ok('C1 keine Fehler (Bestand)', !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }

  /* ---------- C2/C7: Navigation, Start-Screen, Pfad, Training, Einstellungen ---------- */
  {
    const { ctx, p } = await newPage(URL);
    await demo(p, {});
    const tabs = await p.$$eval('#nav button', bs => bs.map(x => x.dataset.arg + ':' + x.textContent.trim()).join(','));
    ok('C2 Tabs: Start · Pfad · Spielen · Training · Statistik', tabs === 'home:Start,path:Pfad,play:Spielen,train:Training,stats:Statistik', tabs);
    const home = await view(p);
    ok('C2 Start: Heute-Karte mit Plan und großem Start', (await p.locator('.today-card .plan-row').count()) >= 2 && (await p.locator('.today-card .big-go').count()) === 1);
    ok('C2 Start: „Nächstes Level“ + „Ganzer Pfad“', (await p.locator('.hero-card [data-act="openLevel"]').count()) === 1 && (await p.locator('.hero-card [data-act="nav"][data-arg="path"]').count()) === 1);
    ok('C9 Start: Modus-Kacheln farbig mit Icon', (await p.locator('.quick .mode-tile').count()) === 10 && (await p.locator('.quick .mode-tile.m-x01 .mt-ic svg').count()) === 4 && (await p.locator('.quick .mode-tile.m-atc').count()) === 3 && (await p.locator('.quick .mode-tile.m-train').count()) === 1
      && (await p.locator('.quick .mode-tile.m-cricket').count()) === 1 && (await p.locator('.quick .mode-tile.m-party').count()) === 1);   // Phase D: +Cricket, Around the Clock, Party-Spiele, Bot-Leiter
    ok('C5 Chips erklären sich (Streak/Sterne/Heute)', (await p.locator('.chip-row button.stat-chip').count()) === 3);
    await act(p, 'info', 'streak');
    ok('C5 Streak-Erklärung mit aktuell/Rekord/Joker', (await p.locator('.sheet .info3 > div').count()) === 3 && (await p.textContent('.sheet')).includes('Joker'));
    await act(p, 'closeSheet');
    // Pfad: aktuelles Kapitel offen, andere eingeklappt, Vorschau für gesperrte Level, Zu meinem Level
    await act(p, 'nav', 'path'); await wait(p, 300);
    const cur = await p.evaluate(() => { const S = T.getS(); for (let n = 1; n <= 300; n++) if (!(S.levels[n] && S.levels[n].passed)) return n; return 300; });
    const ch = Math.floor((cur - 1) / 50);
    ok('C2 Pfad: eigener Tab markiert', (await p.getAttribute('#nav [data-arg="path"]', 'aria-current')) === 'page' && (await p.locator('#nav [aria-current]').count()) === 1);
    ok('C7 Pfad: nur aktuelles Kapitel offen', (await p.locator('button.chapter[aria-expanded="true"]').count()) === 1 && (await p.locator(`#node-${cur}`).count()) === 1 && (await p.locator('.chap-wrap.closed').count()) === 6);   // Phase E: dazu der gesperrte Meister-Modus
    ok('C7 Pfad: Kapitel zeigt Empfehlung „ab Ø“', (await p.textContent('.chapter')).includes('empfohlen ab Ø'));
    await act(p, 'path.chap', String(ch + 1));
    ok('C7 Pfad: weiteres Kapitel aufklappbar', (await p.locator('button.chapter[aria-expanded="true"]').count()) === 2 && (await p.locator(`#node-${(ch + 1) * 50 + 1}`).count()) === 1);
    await p.locator(`#node-${cur + 2} button.hit`).click(); await wait(p, 300);
    ok('C7 Pfad: gesperrtes Level zeigt Vorschau ohne Start', (await p.locator('.sheet .lock-note').count()) === 1 && (await p.locator('.sheet [data-act="startLevel"]').count()) === 0);
    await act(p, 'closeSheet');
    await p.evaluate(() => document.querySelector('#view').scrollTop = 0); await wait(p, 100);
    await act(p, 'path.mine'); await wait(p, 600);
    const vis = await p.evaluate(n => { const r = document.querySelector('#node-' + n).getBoundingClientRect(); return r.top > 0 && r.bottom < innerHeight; }, cur);
    ok('C7 „Zu meinem Level“ scrollt zum aktuellen Level', vis);
    await p.screenshot({ path: SHOT + 'path.png' });
    // Training nach Trainingsziel gruppiert (Phase I)
    await act(p, 'nav', 'train');
    const secs = await p.$$eval('#view .section-h h2', h => h.map(x => x.textContent.trim()).join('|'));
    ok('C2 Training: Abschnitte', secs === 'Technik|Vorbereiten|Scoring|Doppel|Checkout|Treffsicherheit|Matchpraxis' && (await p.locator('.train-item').count()) === 14, secs);
    // Einstellungen gruppiert mit Hilfe & Regeln
    await act(p, 'nav', 'home'); await act(p, 'nav', 'settings');
    const groups = await p.$$eval('.set-group-h h2', h => h.map(x => x.textContent.trim()).join('|'));
    ok('C7 Einstellungen gruppiert', groups === 'Profil & Daten|Spiel|Ton & Gerät|Darstellung|Hilfe & Regeln', groups);
    for (const k of ['x01', 'dq', 'match', 'ranks', 'gloss']) {
      await act(p, 'help', k);
      const t = await p.textContent('.sheet');
      ok(`C7 Hilfe „${k}“ öffnet Text`, t.length > 120 && !/help\.|gl\./.test(t), t.slice(0, 60));
      await act(p, 'closeSheet');
    }
    ok('C5 Rang mit Fortschrittsbalken in den Einstellungen', (await p.locator('.set-rank .bar[role="progressbar"]').count()) === 1);
    ok('C2 keine Fehler', !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }

  /* ---------- C3: Profile ---------- */
  {
    const { ctx, p } = await newPage(URL);
    await demo(p, {});
    const mainRaw = await ls(p, 'oche.v1');
    await act(p, 'prof.open');
    await act(p, 'prof.new'); await p.fill('#profName', 'Kim'); await act(p, 'prof.color', '2');
    await p.screenshot({ path: SHOT + 'prof-sheet.png' });
    await act(p, 'prof.create'); await wait(p, 400);
    const reg = JSON.parse(await ls(p, 'oche.profiles'));
    const kid = reg.list[1] && reg.list[1].id;
    ok('C3 Profil angelegt: eigener Schlüssel, Register', reg.cur === kid && reg.list.length === 2 && reg.list[1].nm === 'Kim' && reg.list[1].c === 2 && !!(await ls(p, 'oche.v1.p.' + kid)));
    ok('C3 neues Profil ist leer', (await S(p)).sessions.length === 0 && (await S(p)).profile.name === 'Kim');
    ok('C3 Hauptstand unverändert', (await ls(p, 'oche.v1')) === mainRaw);
    ok('C3 Avatar zeigt aktives Profil', (await p.textContent('.avatar-btn .avatar')).trim() === 'K');
    await p.evaluate(() => { T.getS().profile.settings.dailyGoal = 250; T.commit(); }); await wait(p, 100);
    ok('C3 Änderungen landen im Profil-Schlüssel', JSON.parse(await ls(p, 'oche.v1.p.' + kid)).profile.settings.dailyGoal === 250 && (await ls(p, 'oche.v1')) === mainRaw);
    await p.reload(); await wait(p, 400);
    ok('C3 aktives Profil übersteht Reload', (await S(p)).profile.name === 'Kim');
    await act(p, 'prof.open'); await act(p, 'prof.switch', 'main'); await wait(p, 400);
    ok('C3 zurück zum Hauptprofil: Daten wieder da', (await S(p)).sessions.length > 10 && (await S(p)).profile.name === 'Alex');
    // Match Alex gegen Profil Kim: Kims Würfe in Kims Stand, Alex' Würfe nur bei Alex
    await act(p, 'nav', 'play'); await act(p, 'mp.gm', 'x01');
    ok('C4 Profil als Mitspieler vorgeschlagen', (await p.locator(`[data-act="mp.addProf"][data-arg="${kid}"]`).count()) === 1);
    await act(p, 'mp.addProf', kid);
    await act(p, 'mp.opt', 'legs=1'); await act(p, 'mp.opt', 'startMode=fix');
    await act(p, 'mp.start'); await wait(p, 300);
    ok('C4 Profil-Spieler im Match (Spielerfarben)', (await p.locator('.pcard.pc1').count()) === 1 && (await p.locator('.pcard.pc3').count()) === 1);
    const sessBefore = (await S(p)).sessions.length;
    for (const v of [180, 100, 180, 100]) { await digits(p, v); await answerDq(p); }
    await digits(p, 141); await answerDq(p); await wait(p, 1500);
    ok('C3 Match beendet', await route(p) === 'result', await route(p));
    const kimS = JSON.parse(await ls(p, 'oche.v1.p.' + kid));
    const ks = kimS.sessions[kimS.sessions.length - 1];
    ok('C3 Kims Würfe in Kims Stand', kimS.sessions.length === 1 && ks.sm.p === 200 && ks.sm.d === 6 && ks.res.passed === false && /Niederlage 0:1/.test(ks.res.label), JSON.stringify(ks && { p: ks.sm.p, d: ks.sm.d, l: ks.res.label }));
    ok('C3 Kims Sicht: Gegner als Profil, sie selbst als „me“', ks.mp.find(m => m.k === 'me').nm === 'Kim' && ks.mp.find(m => m.k === 'prof').nm === 'Alex');
    const me = (await S(p)).sessions.slice(-1)[0]; void sessBefore;
    ok('C3 Alex’ Statistik nur mit eigenen Würfen (Ø unverfälscht)', me && me.sm.p === 501 && me.sm.d === 9 && me.res.passed === true, me && JSON.stringify({ p: me.sm.p, d: me.sm.d }));
    // Wie letztes Mal
    const lm = (await S(p)).profile.lastMatch;
    ok('C4 letztes Match gemerkt', lm && lm.players.length === 2 && lm.players[1].k === 'prof' && lm.players[1].pid === kid && lm.fmt === 'ft' && lm.legs === 1);
    await act(p, 'nav', 'home');
    ok('C4 Start: „Wie letztes Mal“', (await p.locator('.quick-play [data-act="play.last"]').count()) === 1);
    await act(p, 'play.last'); await wait(p, 300);
    ok('C4 „Wie letztes Mal“ startet dasselbe Match', await route(p) === 'game' && (await p.evaluate(() => T.getG().cfg.players.map(x => x.k + ':' + x.nm).join(','))) === 'me:Alex,prof:Kim');
    await p.evaluate(() => { T.ACT['g.close'](); }); await wait(p, 200); const dlg = p.locator('.dlg .btn.danger'); if (await dlg.count()) { await dlg.click(); await wait(p, 300); }
    // Profil löschen
    await act(p, 'nav', 'home'); await act(p, 'prof.open'); await act(p, 'prof.del', kid); await wait(p, 200);
    await p.locator('.dlg .btn.danger').click(); await wait(p, 300);
    ok('C3 Profil löschen entfernt Schlüssel und Eintrag', (await ls(p, 'oche.v1.p.' + kid)) === null && JSON.parse(await ls(p, 'oche.profiles')).list.length === 1);
    ok('C3 keine Fehler', !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }
  /* C3: Cloud-Sync nur für das Hauptprofil */
  {
    const fake = () => {
      window.__sets = []; window.__gets = 0;
      window.claude = { use: async n => {
        if (n === 'user') return { id: async () => 'u1' };
        if (n === 'db') return { doc: () => ({ get: async () => { window.__gets++; return { exists: false, data: () => null }; }, set: async o => { window.__sets.push(o); } }) };
        return null; } };
    };
    const { ctx, p } = await newPage(URL, {}, fake);
    await p.evaluate(() => { localStorage.setItem('oche.profiles', JSON.stringify({ cur: 'abcd1234', list: [{ id: 'main', nm: 'Alex', c: 0 }, { id: 'abcd1234', nm: 'Kim', c: 1 }] })); });
    await p.reload(); await wait(p, 600);
    await p.evaluate(() => { T.getS().profile.settings.dailyGoal = 250; T.commit(); }); await wait(p, 2800);
    ok('C3 Zweitprofil: kein Cloud-Upload, kein Download', (await p.evaluate(() => window.__sets.length)) === 0 && (await p.evaluate(() => window.__gets)) === 0);
    ok('C3 Zweitprofil: Speicherstatus „Nur lokal“', await p.evaluate(() => { T.ACT.nav('settings'); return document.querySelector('[data-sync]').textContent; }).then(t => /lokal/i.test(t)));
    await act(p, 'nav', 'home'); await act(p, 'prof.open'); await act(p, 'prof.switch', 'main'); await wait(p, 600);
    await p.evaluate(() => { T.getS().profile.settings.dailyGoal = 100; T.commit(); }); await wait(p, 2800);
    ok('C3 Hauptprofil synchronisiert weiter', (await p.evaluate(() => window.__sets.length)) >= 1);
    await ctx.close();
  }

  /* ---------- C4: Match-Setup, Ausbullen, Anwurf ---------- */
  {
    const { ctx, p } = await newPage(URL);
    await act(p, 'nav', 'play'); await act(p, 'mp.gm', 'x01');
    ok('C4 Standard: First to 3 Legs', (await p.locator('[data-act="mp.opt"][data-arg="fmt=ft"]').getAttribute('aria-pressed')) === 'true' && (await p.locator('[data-act="mp.opt"][data-arg="legs=3"]').getAttribute('aria-pressed')) === 'true');
    ok('C4 Start-Knopf ohne 2. Spieler gesperrt + Grund', await p.locator('.play-foot [data-act="mp.start"]').isDisabled() && (await p.textContent('.pf-why')).includes('Mindestens 2'));
    const foot = await p.evaluate(() => { const r = document.querySelector('.play-foot [data-act="mp.start"]').getBoundingClientRect(); return r.bottom <= innerHeight - 50; });
    ok('C4 Start-Knopf ohne Scrollen sichtbar (sticky)', foot);
    ok('C4 Double-In/Sets unter „Mehr Optionen“', (await p.locator('details.more [data-arg="dIn=on"]').count()) === 1 && !(await p.locator('details.more').getAttribute('open')));
    await p.fill('#mpName', 'Sam'); await act(p, 'mp.add');
    await act(p, 'mp.botSheet', '-1'); await act(p, 'mp.botOk');
    await act(p, 'mp.opt', 'startMode=bull');
    await act(p, 'mp.start'); await wait(p, 200);
    ok('C4 Ausbullen-Sheet mit allen Spielern, Bot simuliert', (await p.locator('.sheet .bull-row').count()) === 3 && /Bot/.test(await p.textContent('.sheet .bull-row:nth-child(3) small')));
    await p.screenshot({ path: SHOT + 'bull.png' });
    await act(p, 'mp.bull', '1'); await wait(p, 300);
    const g = await p.evaluate(() => ({ cur: T.getG().st.cur, ls: T.getG().st.legStarter, f: T.getG().cfg.params.fmt, l: T.getG().cfg.params.legs }));
    ok('C4 Ausbullen-Sieger hat den Anwurf', g.cur === 1 && g.ls === 1 && g.f === 'ft' && g.l === 3, JSON.stringify(g));
    ok('C4 Anwurf sichtbar (Kopf + Karte)', (await p.textContent('.topbar .eyebrow')).includes('Anwurf Sam') && (await p.locator('.pcard .st-mark').count()) === 1);
    ok('C9 aktiver Spieler in seiner Farbe', (await p.locator('.pcard.on.pc2').count()) === 1);
    await p.screenshot({ path: SHOT + 'match.png' });
    ok('C4 keine Fehler', !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }

  /* ---------- C5: Ränge, Statistik, Glossar, Kalender, Wochenreport ---------- */
  {
    const { ctx, p } = await newPage(URL);
    ok('C5 Ränge: Schwellen und Namen', await p.evaluate(() => { const a = T.rankInfo(0), b = T.rankInfo(150), c = T.rankInfo(26000), d = T.rankInfo(1399);
      return a.name === 'Kneipe I' && a.next === 'Kneipe II' && b.name === 'Kneipe II' && c.next == null && c.p === 1 && d.name === 'Verein I' && d.p > 0.99; }));
    await demo(p, {});
    await act(p, 'nav', 'stats'); await wait(p, 300);
    const order = await p.evaluate(() => { const v = document.querySelector('#view .page'); const a = v.querySelector('.chart-card'), k = v.querySelector('.kpis.main'); return !!a && !!k && (a.compareDocumentPosition(k) & 4) > 0; });
    ok('C5 Verlauf steht über den KPIs', order);
    const st = await p.evaluate(() => { const sm = T.periodSm(T.addDays(T.dayKey(), -29)); const d = T.dblPct(sm); return { avg: T.avgOf(sm), dq: d ? d.p : null, h180: sm.h180, hf: sm.hf }; });
    const kp = await p.$$eval('.kpis.main .tile .v', v => v.map(x => x.childNodes[0].textContent.trim()));
    const f1 = v => v.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 }), f0 = v => Math.round(v).toLocaleString('de-DE');
    ok('C5 KPI 3-Dart-Ø = avgOf (unverfälscht)', kp[0] === f1(st.avg), kp[0] + ' vs ' + f1(st.avg));
    ok('C5 KPI Doppelquote = dblPct (unverfälscht)', kp[1] === (st.dq != null ? f0(st.dq) : '–'), kp[1] + ' vs ' + st.dq);
    ok('C5 KPI 180er und höchstes Finish', kp[2] === f0(st.h180) && kp[3] === (st.hf ? String(st.hf) : '–'), kp.join(','));
    ok('C5 KPIs mit Erklärung (i)', (await p.locator('.kpis.main .gl-btn').count()) === 4);
    await p.locator('.kpis.main .k-dq .gl-btn').click(); await wait(p, 250);
    ok('F17 Glossar: Doppelquote erklärt', (await p.textContent('.sheet')).includes('Doppel-Abfrage'));
    await act(p, 'closeSheet');
    ok('C5 Karriere einklappbar', (await p.locator('details.career').count()) === 1 && (await p.textContent('.career')).includes('3-Dart-Ø gesamt'));
    ok('F20 Kalender: 12 Wochen', (await p.locator('#cal i').count()) === 84);
    const k = await p.evaluate(() => T.dayKey());
    await p.locator(`#cal i[data-k="${k}"]`).click({ force: true }); await wait(p, 100);
    ok('F20 Kalender: Tag antippen zeigt Darts', /Darts/.test(await p.textContent('#calInfo')) && (await p.textContent('#calInfo')) !== 'Tippe auf einen Tag');
    await act(p, 'wk.open'); await wait(p, 200);
    ok('F06 Wochenreport mit Vergleich', (await p.locator('.sheet .wk-list li').count()) === 6);
    await p.screenshot({ path: SHOT + 'weekly.png' });
    await act(p, 'wk.week', await p.evaluate(() => T.weekStart(T.dayKey())));
    ok('F06 Wochenreport: diese Woche umschaltbar', (await p.locator('.sheet [data-act="wk.week"][aria-pressed="true"]').textContent()).includes('Diese'));
    await act(p, 'closeSheet');
    // Leer-Zustand
    await p.evaluate(() => { localStorage.clear(); }); await p.reload(); await wait(p, 400);
    await act(p, 'nav', 'stats');
    ok('C7 Leer-Zustand Statistik mit Kreide-Board + Start', (await p.locator('.empty-card .chalk-board').count()) === 1 && (await p.locator('.empty-card [data-act="setup"][data-arg="x01"]').count()) === 1);
    await act(p, 'nav', 'home');
    ok('C7 Leer-Zustand Trend auf Start', (await p.locator('.trend-card .chalk-board').count()) === 1);
    ok('C5 keine Fehler', !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }
  /* F06: Wochenreport öffnet sich einmal zu Wochenbeginn (Intro an) */
  {
    const { ctx, p } = await newPage(URL_I);
    await demo(p, { strip: ['wk'] });
    await wait(p, 300);
    ok('F06 Wochenreport automatisch zum Wochenstart', (await p.locator('.sheet .wk-list').count()) === 1);
    await act(p, 'closeSheet'); await p.reload(); await wait(p, 450);
    ok('F06 Wochenreport nur einmal pro Woche', (await p.locator('.sheet .wk-list').count()) === 0);
    await ctx.close();
  }

  /* ---------- C6: Ergebnis mit Aufnahme-Chart, Coach-Satz, Teilen ---------- */
  {
    const { ctx, p } = await newPage(URL);
    await demo(p, {});
    await p.evaluate(() => T.startGame(T.freeCfg('x01', { start: 501 }))); await wait(p, 300);
    await act(p, 'g.mode', 'visit');
    for (const v of [60, 45, 100, 26, 140, 41]) { await digits(p, v); await answerDq(p); }
    await digits(p, 89); await answerDq(p); await wait(p, 1500);
    ok('C6 Ergebnis: Aufnahme-Chart', await route(p) === 'result' && (await p.locator('.result .visits-card svg.vbars rect').count()) === 7);
    ok('C6 Ergebnis: Coach-Satz', (await p.locator('.result .cl-card p').count()) === 1);
    ok('C9 Ergebnis in Modusfarbe', (await p.locator('.result.m-x01').count()) === 1);
    ok('C5 Rang-Pill mit Namen erklärt', /Kneipe|Verein|Liga|Profi|Bühne/.test(await p.textContent('.res-head .pill')));
    ok('C6 Artifact: Kopieren statt Teilen', (await p.locator('[data-act="share.copy"]').count()) === 1 && (await p.locator('[data-act="share.go"]').count()) === 0);
    await p.screenshot({ path: SHOT + 'result.png', fullPage: false });
    ok('C6 keine Fehler', !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }
  {
    const shareMock = () => { window.__shared = []; navigator.canShare = o => !!(o && o.files); navigator.share = async o => { window.__shared.push({ files: (o.files || []).map(f => ({ n: f.name, t: f.type, s: f.size })), text: o.text || '' }); }; };
    const { ctx, p } = await newPage(PWA, {}, shareMock);
    await demo(p, {});
    await p.evaluate(() => T.startGame(T.freeCfg('x01', { start: 501 }))); await wait(p, 300);
    await act(p, 'g.mode', 'visit');
    for (const v of [180, 180]) { await digits(p, v); await answerDq(p); }
    await digits(p, 141); await answerDq(p); await wait(p, 1800);
    await act(p, 'share.go'); await p.waitForFunction(() => window.__shared.length > 0, null, { timeout: 8000 }).catch(() => {});
    const sh = await p.evaluate(() => window.__shared);
    ok('F07 PWA: Teilen als Bild (PNG)', sh.length === 1 && sh[0].files.length === 1 && sh[0].files[0].t === 'image/png' && sh[0].files[0].s > 5000, JSON.stringify(sh));
    // Kalender-Datei (.ics) teilen
    await act(p, 'nav', 'settings'); await act(p, 'ics.open'); await act(p, 'ics.day', 'SA'); await act(p, 'ics.save'); await wait(p, 500);
    const sh2 = await p.evaluate(() => window.__shared);
    ok('F18 PWA: Kalender-Datei mit Wochenregel', sh2.length === 2 && sh2[1].files[0].t === 'text/calendar' && /\.ics$/.test(sh2[1].files[0].n), JSON.stringify(sh2[1]));
    const ics = await p.evaluate(() => T.icsText());
    ok('F18 ICS: RRULE + Erinnerung', /RRULE:FREQ=WEEKLY;BYDAY=MO,WE,FR,SA/.test(ics) && /BEGIN:VALARM/.test(ics) && ics.includes('\r\n'), ics.slice(0, 80));
    ok('F07/F18 PWA keine Fehler', !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }
  {
    const art = fs.readFileSync(path.join(DEV, 'dist', 'artifact.html'), 'utf8');
    ok('Artifact: kein Teilen-/ICS-/Download-Code', !/navigator\.share|BEGIN:VCALENDAR|toBlob|\.download\s*=|<a[^>]*download/.test(art) && !/alert\(|confirm\(|prompt\(/.test(art.replace(/\/\/[^\n]*/g, '')));
  }

  /* ---------- C8: Tagesplan, Ziele, Tipp-Follow-up, Streak in Gefahr ---------- */
  {
    const { ctx, p } = await newPage(URL);
    await demo(p, { skipToday: true });
    const p1 = await p.evaluate(() => T.planToday());
    ok('F05 Plan: 20 Minuten Standard mit 3 Blöcken', p1.len === 20 && p1.b.length === 3);
    await act(p, 'plan.len', '10'); await wait(p, 100);
    ok('F05 Länge 10/40 umschaltbar und gespeichert', (await S(p)).profile.plan.len === 10 && (await p.locator('.today-card .plan-row').count()) === 2);
    await act(p, 'plan.len', '40');
    ok('F05 40 Minuten: 4 Blöcke', (await p.locator('.today-card .plan-row').count()) === 4);
    const first = await p.evaluate(() => T.getS().profile.plan.b[0].m);
    await act(p, 'plan.go', '0'); await wait(p, 300);
    ok('F05 „Jetzt üben“ startet den ersten Block', await route(p) === 'game' && (await p.evaluate(() => T.getG().cfg.mode)) === first, first);
    await p.evaluate(() => { T.ACT['g.close'](); }); await wait(p, 200); const d1 = p.locator('.dlg .btn.danger'); if (await d1.count()) { await d1.click(); await wait(p, 300); }
    await act(p, 'nav', 'home');
    // Ziel mit Prognose
    await act(p, 'goal.open'); await act(p, 'goal.k', 'avg'); await act(p, 'goal.step', '1'); await act(p, 'goal.step', '1');
    await p.screenshot({ path: SHOT + 'goal.png' });
    await act(p, 'goal.save'); await wait(p, 200);
    const tg = (await S(p)).profile.target;
    ok('F14 Ziel gespeichert', tg && tg.k === 'avg' && tg.v > 0 && (await p.locator('.goal-card .goal-bar').count()) === 1);
    const fc = await p.evaluate(() => T.tgtForecast(T.getS().profile.target));
    ok('F14 Prognose-Text', typeof fc.txt === 'string' && fc.txt.length > 10, fc.txt);
    ok('F14 Prognose: Ziel erreicht', await p.evaluate(() => T.tgtForecast({ k: 'avg', v: 1, by: '' }).reached === true));
    // Tipp-Follow-up nach 14–21 Tagen
    await p.evaluate(() => { const S = T.getS(); S.tipRef = { t_scoring_weak: [Date.now() - 15 * 864e5, 20, 0] }; T.commit(); T.render(); }); await wait(p, 200);
    ok('F13 Follow-up „Hat es geholfen?“', (await p.locator('.tip-card.fu').count()) === 1 && /Vor 15 Tagen/.test(await p.textContent('.tip-card.fu')));
    await act(p, 'tip.ok', 't_scoring_weak');
    ok('F13 Follow-up quittiert', (await S(p)).tipRef.t_scoring_weak[2] === 1 && (await p.locator('.tip-card.fu').count()) === 0);
    ok('F13 Tipp mit „Jetzt üben“', (await p.locator('.tip-card [data-act="tip.go"]').count()) + (await p.locator('.tip-card').count()) >= 1);
    ok('C8 keine Fehler', !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }
  {
    const { ctx, p } = await newPage(URL);
    await p.clock.install({ time: new Date(new Date().setHours(20, 0, 0, 0)) });
    await demo(p, { skipToday: true });
    // Die Demo-Daten hängen seit der Kalibrierung (Phase E) von anderen Level-Längen ab: gestern sicher über das Tagesziel heben
    await p.evaluate(() => { const s = T.getS(); s.sessions[s.sessions.length - 1].sm.d += s.profile.settings.dailyGoal; T.commit(); T.render(); }); await wait(p, 200);
    ok('F18 „Streak in Gefahr“ am Abend', (await p.locator('.danger-card').count()) === 1, await view(p).then(v => v.slice(0, 120)));
    await ctx.close();
  }

  /* ---------- UX-18: Level-HUD ---------- */
  {
    const { ctx, p } = await newPage(URL);
    const n = await p.evaluate(() => { for (let n = 1; n <= 300; n++) if (T.LEVELS[n - 1].type === 'score_total') return n; return 0; });
    await p.evaluate(n => T.startGame(T.levelCfg(n)), n); await wait(p, 300);
    ok('UX-18 Punkte-Balken mit 3 Stern-Marken', (await p.locator('.task .pts-bar .mark').count()) === 3, 'Level ' + n);
    ok('UX-18 aktuelle Zelle markiert', (await p.locator('.turns i.now').count()) === 1);
    await ctx.close();
  }

  /* ---------- C9: Kontrast der neuen Tokens (beide Themes) ---------- */
  {
    const { ctx, p } = await newPage(URL);
    const res = await p.evaluate(() => {
      const lum = c => { const m = c.match(/\d+(\.\d+)?/g).map(Number); const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(m[0]) + .7152 * f(m[1]) + .0722 * f(m[2]); };
      const cr = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
      const col = (v, prop = 'color') => { const e = document.createElement('div'); e.style[prop] = `var(${v})`; document.body.appendChild(e); const c = getComputedStyle(e)[prop]; e.remove(); return c; };
      const out = [];
      for (const th of ['dark', 'light']) {
        document.documentElement.setAttribute('data-theme', th);
        const s1 = col('--surface-1', 'backgroundColor');
        for (const m of ['x01', 'train', 'cricket', 'atc']) { out.push([th + ' m-' + m + ' auf Fläche', cr(col('--m-' + m), col('--m-' + m + '-soft', 'backgroundColor'))]); out.push([th + ' m-' + m + ' auf Karte', cr(col('--m-' + m), s1)]); }
        for (let i = 1; i <= 8; i++) out.push([th + ' pc' + i + ' Avatar-Text', cr(col('--on-pc'), col('--pc-' + i, 'backgroundColor'))]);
        out.push([th + ' Gold-Button-Text', cr(col('--on-brass'), col('--gold', 'backgroundColor'))]);
        out.push([th + ' Messing-Text', cr(col('--brass'), s1)]);
        out.push([th + ' chalk-3', cr(col('--chalk-3'), s1)]);
      }
      return out.map(([n, v]) => [n, Math.round(v * 100) / 100]);
    });
    const bad = res.filter(([, v]) => v < 4.5);
    ok('C9 Kontrast ≥ 4,5:1 (Modus-, Spieler-, Gold-Farben, beide Themes)', !bad.length, bad.map(x => x.join(' ')).join(', '));
    await ctx.close();
  }

  /* ---------- UX-Matrix der neuen Screens ---------- */
  const SIZES = [[360, 640], [390, 844], [768, 1024], [844, 390]];
  for (const [w, h] of SIZES) for (const theme of ['dark', 'light']) for (const cb of (w === 390 ? [false, true] : [false])) {
    const tag = `${w}x${h}-${theme}${cb ? '-cb' : ''}`;
    const mobile = Math.min(w, h) < 500;
    const ctx = await b.newContext({ locale: 'de-DE', viewport: { width: w, height: h }, deviceScaleFactor: 1, colorScheme: theme, hasTouch: mobile, isMobile: mobile });
    const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') p.errs.push(m.text()); });
    await p.addInitScript(() => { window.__ocheBotDelay = 5; });
    await p.goto(URL_I); await wait(p, 300);
    const check = async (n, shot) => {
      await wait(p, 150);
      if (shot) await p.screenshot({ path: SHOT + 'ux-' + tag + '-' + n + '.png' });
      const r = await p.evaluate(() => {
        const v = document.querySelector('#view'), W = innerWidth;
        const over = Math.max(document.documentElement.scrollWidth - W, v.scrollWidth - v.clientWidth);
        const vis = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
        const small = Array.from(document.querySelectorAll('#view button, #layer button, #view summary')).filter(e => vis(e))
          .filter(e => { const r = e.getBoundingClientRect(); return r.height < 43.5 || r.width < 43.5; })
          .map(e => (e.dataset.act || e.className || e.textContent.trim()).slice(0, 20) + ':' + Math.round(e.getBoundingClientRect().width) + 'x' + Math.round(e.getBoundingClientRect().height));
        const inp = Array.from(document.querySelectorAll('#view input, #layer input')).filter(vis).filter(e => parseFloat(getComputedStyle(e).fontSize) < 16).map(e => e.id);
        const clip = [];
        document.querySelectorAll('.mode-tile, .plan-row, .ob-opt, .prof-pick, .bull-row, .last-btn, .gm-bar, .gm-line, .train-item, .tile, .chapter, .help-row, .wk-list li, .goal-row').forEach(c => {
          if (!vis(c)) return;
          const cr = c.getBoundingClientRect();
          c.querySelectorAll('*').forEach(e => { const r = e.getBoundingClientRect(); if (!r.width || !r.height) return; if (r.left < cr.left - 1 || r.right > cr.right + 1) clip.push((c.className + ' > ' + e.tagName + ' "' + e.textContent.trim().slice(0, 14) + '"').slice(0, 80)); });
        });
        return { over, small: [...new Set(small)], inp, clip: [...new Set(clip)].slice(0, 5) };
      });
      ok(`[${tag}] ${n}: kein Overflow`, r.over <= 0, String(r.over));
      ok(`[${tag}] ${n}: Touch ≥ 44 px`, !r.small.length, r.small.join(', '));
      ok(`[${tag}] ${n}: Eingaben 16 px`, !r.inp.length, r.inp.join(','));
      ok(`[${tag}] ${n}: nichts abgeschnitten`, !r.clip.length, r.clip.join(' | '));
    };
    const shot = w === 390 || w === 360;
    await check('welcome-1', shot);
    await act(p, 'ob.goal', 'train'); await act(p, 'ob.lvl', 'liga'); await check('welcome-2', shot);
    await act(p, 'ob.next'); await check('welcome-3', shot);
    await p.evaluate(({ theme, cb }) => { localStorage.clear(); }, { theme, cb }); await p.evaluate(DEMO, { theme, cb, name: 'WWWWWWWWWWWWWWWWWWWW' }); await p.reload(); await wait(p, 450);
    if (await p.locator('.sheet').count()) await act(p, 'closeSheet');
    await check('home', true);
    await act(p, 'prof.open'); await act(p, 'prof.new'); await check('prof-sheet', shot); await p.keyboard.press('Escape'); await wait(p, 250);
    await act(p, 'goal.open'); await check('goal-sheet', shot); await p.keyboard.press('Escape'); await wait(p, 250);
    await act(p, 'nav', 'play'); await check('auswahl', shot); await act(p, 'mp.gm', 'x01'); await p.fill('#mpName', 'WWWWWWWWWWWWWWWWWWWW'); await act(p, 'mp.add'); await act(p, 'mp.botSheet', '-1'); await act(p, 'mp.botOk');
    await p.locator('details.more summary').click(); await wait(p, 150);
    await check('play', true);
    await act(p, 'mp.opt', 'startMode=bull'); await act(p, 'mp.start'); await check('bull-sheet', shot);
    await act(p, 'mp.bull', '0'); await wait(p, 300); await check('match', shot);
    await p.evaluate(() => { T.ACT['g.close'](); }); await wait(p, 200); const dl = p.locator('.dlg .btn.danger'); if (await dl.count()) { await dl.click(); await wait(p, 400); }
    await act(p, 'nav', 'train'); await check('train', shot);
    await act(p, 'nav', 'stats'); await check('stats', true);
    await act(p, 'wk.open'); await check('weekly', shot); await act(p, 'closeSheet');
    await act(p, 'nav', 'home'); await p.locator('.hero-card [data-act="nav"][data-arg="path"]').click(); await wait(p, 400); await check('path', shot);
    await act(p, 'nav', 'settings'); await check('settings', shot);
    await act(p, 'help', 'gloss'); await check('gloss', shot); await act(p, 'closeSheet');
    ok(`[${tag}] keine Fehler`, !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }

  await b.close();
  const fails = R.filter(r => r.startsWith('FAIL'));
  console.log(R.join('\n'));
  console.log(`\n${R.length - fails.length}/${R.length} bestanden`);
  process.exit(fails.length ? 1 : 0);
})().catch(e => { console.log('ABBRUCH ' + (e && e.stack || e)); process.exit(1); });
