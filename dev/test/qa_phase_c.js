// Unabhängige QA Phase C: Regressionstests zu den QA-Funden und Prüfungen mit unabhängig nachgerechneten Werten.
//  A  Bestandsnutzer mit echtem Stand aus dem Phase-B-Build (fixtures/phaseb_state.json, erzeugt mit qa/gen_phaseb_fixture.js):
//     ohne Test-Hook (Intro an) → kein Onboarding, einmal „Was ist neu“, Kennzahlen = aus den Rohdaten nachgerechnet,
//     oche.v1 bleibt beim Anlegen/Wechseln/Löschen von Profilen und über Reloads byte-gleich; alter laufender Spielstand läuft weiter.
//  B  Match mit Profil-Mitspieler: genau ein Eintrag je Profil (Reload in der Abschluss-Pause, Undo/Redo, Abbruch),
//     unlesbarer Profil-Stand wird vor dem Überschreiben gesichert, Spielstand ohne Profil-Kennung bleibt beim Hauptprofil.
//  C  Cloud: Profilwechsel während der Cloud-Verbindung mischt den Cloud-Stand nie in ein anderes Profil (QA-Fund).
//  D  Statistik unabhängig nachgerechnet (Ø, Doppelquote mit bewusstem S20 bei Rest 40, 180er, höchstes Finish, Wochenreport,
//     Ziel-Prognose, Ränge, Profil-Mitspieler-Werte).
//  E  Bot wirft über einen Reload genau eine Aufnahme weiter (Klärung fuzz_reload „mehr Ereignisse nach Reload“).
//  F  Artifact-Build: keine verbotenen APIs, nur deklarierte claude.use-Capabilities.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const { out, APP_HTML } = require('./env');
const { testHtml } = require('../qa/harness');
const R = []; const ok = (n, c, x = '') => R.push((c ? 'PASS ' : 'FAIL ') + n + (x !== '' ? ' – ' + x : ''));
const SHOT = out('qa_phase_c');
const wait = (p, ms = 160) => p.waitForTimeout(ms);
const FIX = require('./fixtures/phaseb_state.json');
const EXTRA = ['dispatch', 'finishGame', 'switchProfile', 'rankInfo', 'tgtForecast', 'periodSm', 'avgOf', 'dblPct', 'undo', 'redo', 'addDays', 'weekStart'];

/* ---- unabhängige Nachrechnung aus den Rohdaten (Node) ---- */
function totals(st) {
  const t = { d: 0, p: 0, pd: 0, h180: 0, hf: 0, da: 0, dh: 0, coL: 0, coD: 0 };
  const add = sm => {
    if (!sm) return;
    t.d += sm.d || 0; t.p += sm.p || 0; t.pd += sm.pd || 0; t.h180 += sm.h180 || 0; t.hf = Math.max(t.hf, sm.hf || 0);
    t.coL += sm.coL || 0; t.coD += sm.coD || 0; t.da += sm.xa || 0; t.dh += sm.xh || 0;
    for (const k in sm.dbl || {}) { t.da += sm.dbl[k][0]; t.dh += sm.dbl[k][1]; }
  };
  for (const s of st.sessions) add(s.sm);
  for (const k in st.agg || {}) add(st.agg[k]);
  return t;
}
const num1 = s => { const m = /(-?\d+(?:,\d+)?)/.exec(s || ''); return m ? +m[1].replace(',', '.') : null; };
const deq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/* Level semantisch vergleichen (Schlüsselreihenfolge und skipped:false spielen keine Rolle) */
const normLv = L => Object.keys(L).sort((a, b) => a - b).map(k => { const x = L[k]; return [k, x.stars || 0, x.best ?? null, x.attempts || 0, x.fs || 0, !!x.passed, x.passedAt || 0, !!x.skipped]; });

(async () => {
  const URL = await testHtml(EXTRA);
  const URL_I = await testHtml(EXTRA, APP_HTML, { intro: true });
  const b = await chromium.launch();
  const newPage = async (url, init, botDelay = 5) => {
    const ctx = await b.newContext({ locale: 'de-DE', viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
    const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') p.errs.push(m.text()); });
    await p.addInitScript(d => { window.__ocheBotDelay = d; }, botDelay);
    if (init) await p.addInitScript(init);
    await p.goto(url); await wait(p, 350);
    return { ctx, p };
  };
  const sel = (a, arg) => (arg != null ? `[data-act="${a}"][data-arg="${arg}"]` : `[data-act="${a}"]`) + ':not(.scrim):visible';
  const act = async (p, a, arg) => { await p.locator(sel(a, arg)).first().click({ timeout: 8000 }); await wait(p, 160); };
  const has = async (p, a, arg) => (await p.locator(sel(a, arg)).count()) > 0;
  const route = p => p.evaluate(() => T.getRoute());
  const ls = (p, k) => p.evaluate(k => localStorage.getItem(k), k);
  const lsj = async (p, k) => JSON.parse(await ls(p, k));
  const tile = async (p, cls) => num1(await p.locator('.kpis.main .' + cls + ' .v').first().evaluate(e => [...e.childNodes].filter(n => !(n.classList && n.classList.contains('pill'))).map(n => n.textContent).join('')));

  /* =================== A: Bestandsnutzer aus dem Phase-B-Build =================== */
  {
    const { ctx, p } = await newPage(URL_I);
    const raw0 = JSON.stringify(FIX.state);
    await p.evaluate(r => { localStorage.clear(); localStorage.setItem('oche.v1', r); }, raw0);
    await p.reload(); await wait(p, 600);
    ok('A Bestand (Phase B): kein Onboarding', await route(p) === 'home', await route(p));
    ok('A Bestand: „Was ist neu“ erscheint', (await p.locator('.sheet .news-list').count()) === 1);
    await p.screenshot({ path: SHOT + 'a_news.png' });
    await act(p, 'closeSheet'); await wait(p, 300);
    const st1 = await lsj(p, 'oche.v1');
    const T0 = totals(FIX.state), T1 = totals(st1);
    ok('A Kennzahlen-Summen unverändert (Darts, Punkte, 180er, HF, Doppel, Checkout)', deq(T0, T1), JSON.stringify({ T0, T1 }));
    ok('A Level, Rekorde, XP, Gäste/Bots, Einstellungen, Einstufung unverändert',
      deq(normLv(st1.levels), normLv(FIX.state.levels)) && deq(st1.records, FIX.state.records) && st1.profile.xp === FIX.state.profile.xp && deq(st1.vs, FIX.state.vs)
      && Object.keys(FIX.state.profile.settings).every(k => deq(st1.profile.settings[k], k === 'callerLang' && FIX.state.profile.settings[k] === 'de' ? 'auto' : FIX.state.profile.settings[k]))   // Phase F: alte Voreinstellung der Ansage = wie App
      && deq(st1.profile.placement, FIX.state.profile.placement)
      && deq(st1.lastTrain, FIX.state.lastTrain) && st1.profile.name === FIX.state.profile.name,
      ['records', 'vs', 'lastTrain'].filter(k => !deq(st1[k], FIX.state[k])).map(k => k + ': ' + Object.keys(FIX.state[k]).filter(x => !deq(FIX.state[k][x], st1[k][x])).map(x => x + ' ' + JSON.stringify(FIX.state[k][x]) + '→' + JSON.stringify(st1[k][x])).join('; ')).join(' | '));
    // Rohdaten-Kontrolle: Punkte/Darts/180er jeder X01-Session = Summe ihrer Aufnahmen
    const bad = FIX.state.sessions.filter(s => s.mode === 'x01' && s.v && s.v.length).filter(s => {
      const P = s.v.reduce((a, v) => a + (v.b ? 0 : v.s), 0), D = s.v.reduce((a, v) => a + v.d, 0), H = s.v.filter(v => !v.b && v.s === 180).length;
      return P !== s.sm.p || D !== s.sm.pd || H !== (s.sm.h180 || 0);
    });
    ok('A Rohdaten: Punkte/Darts/180er je Session = Summe der Aufnahmen', bad.length === 0, bad.length + ' Abweichungen');
    // Statistik „Alles“ zeigt die nachgerechneten Werte
    await act(p, 'nav', 'stats'); await act(p, 'statsPeriod', 'all'); await wait(p, 300);
    const eAvg = Math.round(T0.p / T0.pd * 3 * 10) / 10, eDq = Math.round(T0.dh / T0.da * 100);
    const vAvg = await tile(p, 'k-avg'), vDq = await tile(p, 'k-dq'), v180 = await tile(p, 'k-180'), vHf = await tile(p, 'k-hf');
    ok('A Statistik „Alles“: Ø, Doppelquote, 180er, höchstes Finish = Rohdaten', vAvg === eAvg && vDq === eDq && v180 === T0.h180 && vHf === T0.hf,
      JSON.stringify({ vAvg, eAvg, vDq, eDq, v180, h180: T0.h180, vHf, hf: T0.hf }));
    await p.screenshot({ path: SHOT + 'a_stats.png', fullPage: true });
    // Profil anlegen (ohne Test-Hook: Onboarding für das neue Profil), wechseln, Reload, zurück, löschen → oche.v1 byte-gleich
    await act(p, 'nav', 'home'); await wait(p, 300);
    const extraSheet = await p.locator('#layer .sheet').count() ? (await p.locator('#layer .sheet').textContent()).replace(/\s+/g, ' ').slice(0, 80) : '';
    await p.screenshot({ path: SHOT + 'a_home2.png' });
    console.log('Sheet nach Rückkehr:', extraSheet);
    if (extraSheet) { await act(p, 'closeSheet'); await wait(p, 300); }
    const mainRaw = await ls(p, 'oche.v1');
    await act(p, 'prof.open'); await act(p, 'prof.new'); await p.fill('#profName', 'Kim'); await act(p, 'prof.create'); await wait(p, 400);
    ok('A neues Profil startet im Onboarding', await route(p) === 'welcome', await route(p));
    await act(p, 'ob.skip'); await wait(p, 300);
    ok('A Onboarding übersprungen → Start, ohne „Was ist neu“', await route(p) === 'home' && (await p.locator('.sheet .news-list').count()) === 0);
    ok('A oche.v1 nach Anlegen/Wechsel byte-gleich', (await ls(p, 'oche.v1')) === mainRaw);
    await p.reload(); await wait(p, 500);
    const reg = await lsj(p, 'oche.profiles'), kid = reg.list[1].id;
    ok('A Reload: Profil Kim aktiv, kein Onboarding mehr, oche.v1 gleich', reg.cur === kid && await route(p) === 'home' && (await ls(p, 'oche.v1')) === mainRaw);
    await act(p, 'prof.open'); await act(p, 'prof.switch', 'main'); await wait(p, 500);
    ok('A zurück zum Hauptprofil: keine Neuigkeiten erneut, Stand gleich', (await p.locator('.sheet .news-list').count()) === 0 && deq(totals(await p.evaluate(() => T.getS())), T0));
    await act(p, 'prof.open'); await act(p, 'prof.del', kid); await p.locator('.dlg .btn.danger').click(); await wait(p, 300);
    const stD = await lsj(p, 'oche.v1');
    ok('A Profil gelöscht, Hauptstand gleich', (await ls(p, 'oche.v1.p.' + kid)) === null && deq(totals(stD), T0) && deq(normLv(stD.levels), normLv(FIX.state.levels)),
      JSON.stringify({ k: await ls(p, 'oche.v1.p.' + kid) !== null, t: totals(stD), lv: deq(normLv(stD.levels), normLv(FIX.state.levels)) }));
    ok('A keine Fehler', !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }
  /* A: laufendes Spiel aus dem Phase-B-Build läuft weiter (Hauptprofil), Bot wirft genau eine Aufnahme */
  {
    const { ctx, p } = await newPage(URL_I);
    await p.evaluate(([r, g]) => { localStorage.clear(); localStorage.setItem('oche.v1', r); localStorage.setItem('oche.v1.game', g); }, [JSON.stringify(FIX.state), JSON.stringify(FIX.game)]);
    await p.reload(); await wait(p, 900);
    const g = await p.evaluate(() => { const G = T.getG(); return G && { ev: G.events, cur: G.st.cur }; });
    ok('A alter Spielstand fortgesetzt', await route(p) === 'game' && g && deq(g.ev.slice(0, FIX.game.events.length), FIX.game.events), await route(p));
    ok('A Bot setzt fort: genau 3 Bot-Darts, dann wieder du', g && g.cur === 0 && g.ev.length === FIX.game.events.length + 3 && g.ev.slice(FIX.game.events.length).every(e => e.bot), g && g.ev.length + ' Ereignisse');
    ok('A kein Profil-Register durch das Fortsetzen', (await ls(p, 'oche.profiles')) === null);
    ok('A keine Fehler (Fortsetzen)', !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }

  /* =================== B: Match mit Profil-Mitspieler – genau einmal =================== */
  const KID = 'kimx1234';
  const REG = JSON.stringify({ cur: 'main', list: [{ id: 'main', nm: 'Alex', c: 0 }, { id: KID, nm: 'Kim', c: 2 }] });
  const startProfMatch = (p) => p.evaluate(kid => {
    T.startGame(T.cleanMatchCfg({ mode: 'mp', players: [{ nm: 'Alex', k: 'me' }, { nm: 'Kim', k: 'prof', pid: kid }], params: { start: 301, dOut: true, fmt: 'bo', legs: 1, sets: 0, first: 0 } }));
  }, KID);
  // Alex: 180, 81, 20 (S20 bei Rest 40, kein Doppelversuch), Check 20 mit 1 Dart · Kim: 100, 140, 0
  const SCRIPT = [{ k: 'visit', s: 180, dd: 0 }, { k: 'visit', s: 100, dd: 0 }, { k: 'visit', s: 81, dd: 0 }, { k: 'visit', s: 140, dd: 0 },
    { k: 'visit', s: 20, dd: 0 }, { k: 'visit', s: 0, dd: 0 }, { k: 'visit', s: 20, cd: 1, dd: 1 }];
  const play = (p, evs) => p.evaluate(evs => { for (const e of evs) T.dispatch(e); }, evs);
  {
    const { ctx, p } = await newPage(URL);
    await p.evaluate(r => { localStorage.clear(); localStorage.setItem('oche.profiles', r); }, REG);
    await p.reload(); await wait(p, 400);
    await p.evaluate(() => { T.getS().profile.name = 'Alex'; T.commit(); });
    const n0 = (await p.evaluate(() => T.getS().sessions.length));
    await startProfMatch(p); await play(p, SCRIPT);
    await p.reload(); await wait(p, 900);   // Reload in der Abschluss-Pause (700 ms): Abschluss genau einmal nach dem Start
    let k = await lsj(p, 'oche.v1.p.' + KID), m = await lsj(p, 'oche.v1');
    ok('B Reload in der Abschluss-Pause: genau 1 Eintrag bei Kim und Alex', await route(p) === 'result' && k && k.sessions.length === 1 && m.sessions.length === n0 + 1, (k && k.sessions.length) + '/' + m.sessions.length);
    await p.reload(); await wait(p, 600);
    k = await lsj(p, 'oche.v1.p.' + KID); m = await lsj(p, 'oche.v1');
    ok('B nochmal Reload: kein zweiter Eintrag', k.sessions.length === 1 && m.sessions.length === n0 + 1 && (await ls(p, 'oche.v1.game')) === null);
    // Werte unabhängig: Kim 240 Punkte in 9 Darts → Ø 80,0, keine Doppelversuche; Alex 301 in 10 Darts → Ø 90,3, Doppel 1/1
    const ks = k.sessions[0], ms = m.sessions[m.sessions.length - 1];
    ok('B Kims Stand: Ø 80,0, 9 Darts, keine Doppelversuche, Niederlage', ks.sm.p === 240 && ks.sm.pd === 9 && ks.sm.coD === 0 && !Object.keys(ks.sm.dbl || {}).length && ks.res.passed === false && ks.res.value === 80,
      JSON.stringify({ p: ks.sm.p, pd: ks.sm.pd, coD: ks.sm.coD, v: ks.res.value }));
    ok('B Kims Rekord: höchste Aufnahme 140', k.records.highVisit && k.records.highVisit.v === 140 && !k.records.highFinish);
    ok('B Alex: Ø 90,3, S20 bei Rest 40 zählt nicht als Doppelversuch (1/1)', ms.sm.p === 301 && ms.sm.pd === 10 && ms.sm.coD === 1 && ms.sm.coL === 1 && Math.abs(ms.res.value - 90.3) < 0.01,
      JSON.stringify({ p: ms.sm.p, pd: ms.sm.pd, coD: ms.sm.coD, v: ms.res.value }));
    // Undo in der Abschluss-Pause, dann Wiederherstellen → wieder genau ein weiterer Eintrag
    await act(p, 'nav', 'home');
    await startProfMatch(p); await play(p, SCRIPT);
    await p.evaluate(() => T.undo()); await wait(p, 900);
    k = await lsj(p, 'oche.v1.p.' + KID);
    ok('B Undo in der Abschluss-Pause: kein Eintrag', await route(p) === 'game' && k.sessions.length === 1);
    await p.evaluate(() => T.redo()); await wait(p, 1000);
    k = await lsj(p, 'oche.v1.p.' + KID); m = await lsj(p, 'oche.v1');
    ok('B Wiederherstellen → genau ein weiterer Eintrag', await route(p) === 'result' && k.sessions.length === 2 && m.sessions.length === n0 + 2, k.sessions.length + '/' + m.sessions.length);
    // Abbruch: Profil-Mitspieler bekommt nichts, Hauptprofil die abgebrochene Session (wie bisher)
    await act(p, 'nav', 'home');
    await startProfMatch(p); await play(p, SCRIPT.slice(0, 3));
    await p.evaluate(() => T.finishGame(true)); await wait(p, 400);
    k = await lsj(p, 'oche.v1.p.' + KID); m = await lsj(p, 'oche.v1');
    ok('B Abbruch: Kim unverändert, Alex +1 (abgebrochen)', k.sessions.length === 2 && m.sessions.length === n0 + 3 && m.sessions[m.sessions.length - 1].res.ab === 1);
    // Unlesbarer Profil-Stand wird vor dem Überschreiben aufgehoben
    await act(p, 'nav', 'home');
    await p.evaluate(kid => localStorage.setItem('oche.v1.p.' + kid, '{kaputt'), KID);
    await startProfMatch(p); await play(p, SCRIPT); await wait(p, 1000);
    ok('B kaputter Profil-Stand → Rohdaten in .corrupt gesichert', (await ls(p, 'oche.v1.p.' + KID + '.corrupt')) === '{kaputt' && (await lsj(p, 'oche.v1.p.' + KID)).sessions.length === 1);
    ok('B keine Fehler', !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }
  /* B: Spielstand ohne Profil-Kennung gehört dem Hauptprofil, auch wenn ein anderer Tab inzwischen Kim gewählt hat */
  {
    const { ctx, p } = await newPage(URL);
    await p.evaluate(r => { localStorage.clear(); localStorage.setItem('oche.profiles', r); }, REG);
    await p.reload(); await wait(p, 400);
    await startProfMatch(p); await play(p, SCRIPT.slice(0, 2));
    await p.evaluate(kid => { const r = JSON.parse(localStorage.getItem('oche.profiles')); r.cur = kid; localStorage.setItem('oche.profiles', JSON.stringify(r)); }, KID);
    await p.reload(); await wait(p, 600);
    ok('B Spiel des Hauptprofils bleibt beim Hauptprofil', await route(p) === 'game' && JSON.parse(await ls(p, 'oche.profiles')).cur === 'main');
    await play(p, SCRIPT.slice(2)); await wait(p, 1100);
    const n = (await lsj(p, 'oche.v1')).sessions.length, kk = await lsj(p, 'oche.v1.p.' + KID);
    ok('B … Alex’ Session im Hauptstand, Kim nur als Mitspieler', n === 1 && kk && kk.sessions.length === 1 && kk.sessions[0].sm.p === 240 && (await lsj(p, 'oche.v1')).sessions[0].sm.p === 301);
    // Spielstand eines gelöschten Profils wird nicht ins Hauptprofil übernommen
    await p.evaluate(g => localStorage.setItem('oche.v1.game', g), JSON.stringify({ ...FIX.game, pid: 'gone9999' }));
    await p.reload(); await wait(p, 600);
    ok('B Spiel eines gelöschten Profils: nicht fortgesetzt, Hauptstand unverändert', await route(p) !== 'game' && (await lsj(p, 'oche.v1')).sessions.length === n && (await ls(p, 'oche.v1.game')) === null);
    ok('B keine Fehler (Tabs)', !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }

  /* =================== C: Cloud – Profilwechsel während des Verbindens =================== */
  {
    const fake = () => {
      window.__sets = [];
      const remote = { v: 1, updatedAt: Date.now() + 1e5, profile: { name: 'Cloud', xp: 777, settings: {} }, levels: { 1: { passed: true, stars: 3, attempts: 1, fs: 0 }, 2: { passed: true, stars: 2, attempts: 1, fs: 0 } }, sessions: [], agg: {}, records: {}, tipsShown: {}, lastTrain: {} };
      window.claude = { use: async n => {
        if (n === 'user') return { id: async () => 'u1' };
        if (n === 'db') return { doc: () => ({ get: async () => { await new Promise(r => setTimeout(r, 1500)); return { exists: true, data: () => ({ v: 1, updatedAt: remote.updatedAt, data: JSON.stringify(remote) }) }; }, set: async o => { window.__sets.push(o); } }) };
        return null; } };
    };
    const { ctx, p } = await newPage(URL, fake);
    await p.evaluate(r => { localStorage.clear(); localStorage.setItem('oche.profiles', r); localStorage.setItem('oche.v1', JSON.stringify({ v: 1, updatedAt: 1, profile: { name: 'Alex', xp: 10, settings: {} }, levels: {}, sessions: [], agg: {}, records: {}, tipsShown: {}, lastTrain: {} })); }, REG);
    await p.reload(); await wait(p, 200);
    await p.evaluate(kid => T.switchProfile(kid), KID); await wait(p, 2200);   // Cloud antwortet erst nach dem Wechsel
    const k = await lsj(p, 'oche.v1.p.' + KID);
    ok('C Profilwechsel während Cloud-Verbindung: Kims Stand ohne Cloud-Daten', !k || (k.profile.name !== 'Cloud' && !Object.keys(k.levels).length && k.profile.xp !== 777), k && JSON.stringify({ nm: k.profile.name, xp: k.profile.xp, lv: Object.keys(k.levels) }));
    ok('C … und kein Upload aus Kims Profil', (await p.evaluate(() => window.__sets.length)) === 0);
    await p.evaluate(() => T.switchProfile('main')); await wait(p, 2500);
    const m = await lsj(p, 'oche.v1');
    ok('C zurück zum Hauptprofil: Cloud-Stand zusammengeführt', m.levels[1] && m.levels[1].stars === 3 && m.profile.xp === 777, JSON.stringify({ lv: Object.keys(m.levels), xp: m.profile.xp }));
    ok('C Kims Stand weiterhin ohne Cloud-Daten', !(await ls(p, 'oche.v1.p.' + KID)) || !Object.keys((await lsj(p, 'oche.v1.p.' + KID)).levels).length);
    ok('C keine Fehler', !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }

  /* =================== D: Statistik unabhängig nachgerechnet =================== */
  {
    const { ctx, p } = await newPage(URL);
    await p.evaluate(() => { localStorage.clear(); }); await p.reload(); await wait(p, 400);
    await p.evaluate(() => { T.startGame(T.freeCfg('x01', { start: 501 })); T.dispatch({ k: 'visit', s: 180, dd: 0 }); T.dispatch({ k: 'visit', s: 180, dd: 0 }); T.dispatch({ k: 'visit', s: 101, dd: 0 }); T.render(); });
    await wait(p, 200);
    // Rest 40 (Finish-Bereich → Dart für Dart): bewusst S20, dann 2× daneben auf D10, dann D10 → Doppel 1/3, S20 kein Doppelversuch
    const asks = [];
    const dart = async (m, n) => { if (m) await act(p, 'g.mult', m); await act(p, n === 'MISS' ? 'g.tok' : 'g.num', String(n)); await wait(p, 150);
      const q = await p.locator('.dbl-row:visible').count() ? (await p.locator('.dbl-row').getAttribute('aria-label')) : ''; if (q) asks.push(n + ':' + q); return q; };
    const mode = await p.evaluate(() => T.getG().ui.mode);
    if (mode !== 'dart') await act(p, 'g.mode', 'dart');
    const q1 = await dart('S', 20);
    if (q1) await act(p, 'g.dd', '0');
    await dart(null, 'MISS'); const q3 = await dart(null, 'MISS');
    if (q3) await act(p, 'g.dd', '2');
    await dart('D', 10); await wait(p, 300);
    if (await has(p, 'g.cd', '1')) await act(p, 'g.cd', '1'); if (await has(p, 'g.dd', '1')) await act(p, 'g.dd', '1');
    await wait(p, 1100);
    const s = await p.evaluate(() => T.getS().sessions.slice(-1)[0]);
    ok('D Leg über die Oberfläche: 13 Darts, 501 Punkte, Doppel 1/3 (S20 bei Rest 40 kein Versuch)', s && s.sm.pd === 13 && s.sm.p === 501 && s.sm.coD === 3 && s.sm.coL === 1,
      s && JSON.stringify({ pd: s.sm.pd, p: s.sm.p, coD: s.sm.coD, coL: s.sm.coL, asks }));
    await p.evaluate(() => T.ACT.nav('stats')); await wait(p, 200); await act(p, 'statsPeriod', '7'); await wait(p, 250);
    const v = { avg: await tile(p, 'k-avg'), dq: await tile(p, 'k-dq'), h180: await tile(p, 'k-180'), hf: await tile(p, 'k-hf') };
    ok('D KPIs: Ø 115,6 (501/13·3), Doppelquote 33 %, 2× 180, höchstes Finish 20', v.avg === 115.6 && v.dq === 33 && v.h180 === 2 && v.hf === 20, JSON.stringify(v));
    ok('D ohne Vorzeitraum: Ø/Doppelquote ohne Delta, 180er +2 gegenüber 0', (await p.locator('.kpis.main .k-avg .pill, .kpis.main .k-dq .pill').count()) === 0 && num1(await p.locator('.kpis.main .k-180 .pill').textContent()) === 2);
    await act(p, 'wk.open'); await p.locator('.sheet [data-act="wk.week"]').nth(1).click(); await wait(p, 200);
    const wk = (await p.locator('.sheet .wk-list').textContent()).replace(/\s+/g, ' ');
    ok('D Wochenreport (diese Woche): 13 Darts, Ø 115,6, Doppelquote 33 %', /Darts\s*13/.test(wk) && /115,6/.test(wk) && /33 %/.test(wk), wk.slice(0, 200));
    await p.screenshot({ path: SHOT + 'd_week.png' });
    await act(p, 'closeSheet');
    // Ränge: Schwellen unabhängig
    const rk = await p.evaluate(() => [0, 149, 150, 25999, 26000, 99999].map(x => { const r = T.rankInfo(x); return r.name + '|' + r.no + '|' + Math.round(r.p * 100); }));
    ok('D Ränge: Schwellen 150 / 26000, Fortschritt', deq(rk, ['Kneipe I|1|0', 'Kneipe I|1|99', 'Kneipe II|2|0', 'Bühne II|14|100', 'Bühne III|15|100', 'Bühne III|15|100']), rk.join(', '));
    // Ziel-Prognose: Wochen-Ø steigt um 2 pro Woche (40 → 50), 30-Tage-Ø 46 → Ziel 50 in 2 Wochen
    const fc = await p.evaluate(() => {
      const S = T.getS(); S.sessions = []; S.agg = {};
      for (let w = 0; w < 6; w++) {
        const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - 7 * w - 1);
        const sm = T.emptySm(); sm.pd = 60; sm.d = 60; sm.p = (50 - 2 * w) * 20;
        S.sessions.push({ id: 'g' + w, ts: d.getTime(), mode: 'x01', t: 'x', sm, v: [], res: { value: null, passed: null, label: '', ab: 0 } });
      }
      S.sessions.sort((a, b) => a.ts - b.ts); S.updatedAt = Date.now();
      const r = T.tgtForecast({ k: 'avg', v: 50, by: '' });
      const exp = new Date(Date.now() + 14 * 864e5).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });
      return { cur: r.cur, txt: r.txt, exp };
    });
    ok('D Ziel-Prognose: aktuell 46,0 → Ø 50 in ≈ 2 Wochen', Math.abs(fc.cur - 46) < 1e-9 && fc.txt.includes(fc.exp), JSON.stringify(fc));
    ok('D keine Fehler', !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }

  /* =================== E: Bot wirft über einen Reload genau eine Aufnahme =================== */
  {
    const { ctx, p } = await newPage(URL, null, 300);
    await p.evaluate(() => { localStorage.clear(); }); await p.reload(); await wait(p, 300);
    await p.evaluate(() => { const c = T.calibrateBot(60, null); T.startGame(T.cleanMatchCfg({ mode: 'bot', players: [{ nm: 'Du', k: 'me' }, { nm: 'Bot', k: 'bot', avg: 60, dq: c.dq || 25, sig: c.sig, sigD: c.sigD }], params: { start: 501, dOut: true, fmt: 'bo', legs: 1, sets: 0, first: 1 } })); });
    await p.waitForFunction(() => T.getG() && T.getG().events.length === 1, null, { timeout: 5000 });
    const first = await p.evaluate(() => JSON.stringify(T.getG().events[0]));
    await p.reload();
    await p.waitForFunction(() => T.getG() && T.getG().st.cur === 0, null, { timeout: 8000 }); await wait(p, 400);
    const ev = await p.evaluate(() => T.getG().events);
    ok('E Reload mitten in der Bot-Aufnahme: erster Dart erhalten, genau 3 Bot-Darts, dann du', JSON.stringify(ev[0]) === first && ev.length === 3 && ev.every(e => e.bot), ev.length + ' Ereignisse');
    ok('E keine Fehler', !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }

  /* =================== F: Artifact-Build =================== */
  {
    const h = fs.readFileSync(APP_HTML, 'utf8');
    const js = h.replace(/<style[\s\S]*?<\/style>/g, '');
    ok('F Artifact: kein <a download>, kein Blob-Download, keine Browser-Dialoge, kein Mikrofon', !/download=|\.download\s*=|[^.\w](alert|confirm|prompt)\(|getUserMedia|SpeechRecognition|navigator\.share\(/.test(js));
    const caps = [...new Set([...js.matchAll(/claude\??\.use\??\.?\(\s*'([a-z]+)'/g)].map(m => m[1]).concat([...js.matchAll(/\bc\.use\(\s*'([a-z]+)'/g)].map(m => m[1])))].sort();
    ok('F Artifact: nur deklarierte Capabilities (db, user, dictation, ui, downloads)', caps.every(c => ['db', 'user', 'dictation', 'ui', 'downloads'].includes(c)) && caps.length >= 3, caps.join(','));
    ok('F Artifact: keine ICS-Datei-Erzeugung', !/BEGIN:VCALENDAR/.test(js));
  }

  await b.close();
  console.log(R.join('\n'));
  const f = R.filter(x => x.startsWith('FAIL')).length;
  console.log(f ? `FAIL ${f} von ${R.length}` : `ALLE PASS (${R.length})`);
  process.exit(f ? 1 : 0);
})().catch(e => { console.log('ABBRUCH ' + (e && e.stack || e)); process.exit(1); });
