// Phase J: Zurück-Taste/-Geste (nur PWA), „Nochmal wie zuletzt“ für alle 15 Spiele (Prüfung, Abgleich, alte Versionen, gelöschte Profile, abgelaufene
// Freund-Freigabe, Bot-Leiter), „Was ist neu“ (Stand 9 genau einmal), Countdown bei der Anmeldung für Screenreader, Layout DE/EN hell/dunkel.
const { chromium } = require('playwright');
const { spawnSync } = require('child_process');
const fs = require('fs'), http = require('http'), path = require('path');
const { DEV, out } = require('./env');
const { testHtml } = require('../qa/harness');
const { mock } = require('./mock_supabase');
const DEMO = require('../qa/demo');
const R = []; const ok = (n, c, x = '') => { R.push((c ? 'PASS ' : 'FAIL ') + n + (x !== '' && x != null ? ' – ' + x : '')); if (process.env.V) console.log(R[R.length - 1]); };
const SHOT = out('phase_j'), wait = (p, ms = 150) => p.waitForTimeout(ms);
const EXTRA = ['BK', 'bkDepth', 'GM_LIST', 'NEWS_VER', 'PROF', 'cleanLastGame', 'cleanLastMatch', 'lastPlay', 'lastInfo', 'merge3', 'canon', 'startMatchFromSetup', 'openPartySetup', 'openMatchSetup', 'openPick', 'playLast', 'startLadder',
  'createProfile', 'deleteProfile', 'switchProfile', 'finishGame', 'dispatch', 'go', 'closeLayer', 'openSheet', 'openLevel', 'levelCfg', 'chooseLang', 'poDefaults', 'uid', 'mkBotPlayer', 'frLoad', 'frUpd', 'frLive', 'frEnd', 'FR', 'AC', 'acOn', 'acUpd', 'acLoad', 'acSync', 'acBases', 'resetAll', 'exportBackup'];

(async () => {
  const M = await mock(), b = await chromium.launch(), all = [];
  const cfg = path.join(SHOT, 'cfg.json'); fs.writeFileSync(cfg, JSON.stringify({ url: M.url, key: M.key }));
  const r0 = spawnSync('python3', [path.join(DEV, 'tools/build.py'), '--out', path.join(SHOT, 'artifact.html')], { env: { ...process.env, OCHE_ACCT_CONFIG: cfg }, encoding: 'utf8' });
  ok('Build', r0.status === 0, r0.stderr.trim().slice(0, 200));
  const PWA = path.join(SHOT, 'pwa-src.html'), URL_P = await testHtml(EXTRA, PWA), URL_PI = await testHtml(EXTRA, PWA, { intro: true }), URL_A = await testHtml(EXTRA), URL_AI = await testHtml(EXTRA, undefined, { intro: true });
  const tab = async (ctx, o = {}) => {
    const p = await ctx.newPage(); p.errs = []; all.push(p); p.on('pageerror', e => p.errs.push(e.message)); p.on('dialog', d => { p.errs.push('Dialog'); d.dismiss(); });
    await p.addInitScript(() => { window.__ocheSyncDelay = 120; window.__ocheSyncRetry = 400; window.__ocheBotDelay = 100000; window.__ocheFriendPoll = 150; });
    await p.goto(o.url || URL_P); await wait(p, 250);
    if (o.seed) { await p.evaluate(DEMO, o.seed); await p.reload(); await wait(p, 350); }
    return p;
  };
  const dev = async (o = {}) => tab(await b.newContext({ locale: o.locale || 'de-DE', viewport: o.vp || { width: 390, height: 844 }, colorScheme: o.scheme || 'dark', reducedMotion: 'reduce' }), { seed: {}, ...o });
  const cl = async (p, a, arg) => { await p.locator(`[data-act="${a}"]${arg != null ? `[data-arg="${arg}"]` : ''}:not(.scrim):visible`).first().click({ timeout: 6000 }); await wait(p, 330); };
  const nav = async (p, r) => { await p.locator(`#nav [data-arg="${r}"]`).click(); await wait(p, 330); };
  const back = async p => { await p.evaluate(() => history.back()); await wait(p, 200); };
  const st = p => p.evaluate(() => ({ r: T.getRoute(), pick: !!document.querySelector('.play-pick'), layer: document.querySelectorAll('#layer > .sheet, #layer > .dlg').length, i: history.state && history.state.oche, d: T.bkDepth(), len: history.length, to: T.BK.to }));
  const is = (s, r, layer = 0) => s.r === r && s.layer === layer && s.i === s.d && s.to === null;
  const js = JSON.stringify;
  // Nachfrage im Spiel nach „Zurück“: kein neuer Eintrag ohne Berührung (Chrome überspränge ihn), der Verlauf steht wieder beim Spiel. Vom Skript statt per Tipp geöffnete Seiten brauchen vorher eine Berührung.
  const isAsk = s => s.r === 'game' && s.layer === 1 && s.i === 2 && s.d === 3 && s.to === null, touch = async p => { await p.keyboard.press('Shift'); await wait(p, 60); };
  const until = async (p, f, arg, ms = 8000) => { try { await p.waitForFunction(f, arg, { timeout: ms, polling: 40 }); return true; } catch (e) { return false; } };
  const quit = async p => { await p.evaluate(() => { if (T.getG()) T.finishGame(true); T.closeLayer(); T.go('home'); }); await wait(p, 200); };

  /* ================= 1. Zurück ================= */
  {
    const p = await dev(); let s = await st(p); const L0 = s.len;
    ok('Zurück: Start ist Tiefe 0', is(s, 'home') && s.i === 0, js(s));
    await nav(p, 'play'); await cl(p, 'mp.gm', 'x01'); await cl(p, 'mp.botSheet'); s = await st(p); ok('Spielen → X01 → Blatt: Tiefe 3', is(s, 'play', 1) && s.i === 3 && !s.pick, js(s));
    await back(p); s = await st(p); ok('Zurück 1: Blatt zu, Setup bleibt', is(s, 'play') && !s.pick, js(s));
    await back(p); s = await st(p); ok('Zurück 2: Spielauswahl', is(s, 'play') && s.pick && s.i === 1, js(s));
    await back(p); s = await st(p); ok('Zurück 3: Start', is(s, 'home') && s.i === 0, js(s));
    for (const r of ['path', 'train', 'stats']) { await nav(p, r); await back(p); s = await st(p); ok(`Zurück von ${r}: Start`, is(s, 'home') && s.i === 0, js(s)); }
    await cl(p, 'nav', 'settings'); await back(p); ok('Zurück aus den Einstellungen: Start', is(await st(p), 'home'));
    // Tabs hin und her: der Verlauf wächst nicht
    for (let k = 0; k < 4; k++) for (const r of ['path', 'play', 'train', 'stats', 'home']) await p.locator(`#nav [data-arg="${r}"]`).click();
    for (let k = 0; k < 4; k++) { await cl(p, 'prof.open'); await cl(p, 'closeSheet'); }
    s = await st(p); ok('Verlauf wächst nicht mit (höchstens 3 Einträge mehr)', is(s, 'home') && s.len <= L0 + 3, `${L0} → ${s.len}`);
    // Vorwärts
    await nav(p, 'train'); await back(p); await p.evaluate(() => history.forward()); await wait(p, 300); s = await st(p); ok('Vorwärts: ohne Wirkung', is(s, 'home') && s.i === 0, js(s));
    await p.evaluate(() => history.forward()); await wait(p, 300); await nav(p, 'stats'); await back(p); ok('… danach geht Zurück weiter richtig', is(await st(p), 'home'));

    /* Laufendes Spiel */
    await p.evaluate(() => T.startGame(T.freeCfg('x01', { start: 501 }))); await p.evaluate(() => { T.dispatch({ k: 'visit', s: 60 }); T.dispatch({ k: 'visit', s: 45 }); }); await touch(p); await wait(p, 200);
    const g = () => p.evaluate(() => { const G = T.getG(); return G ? G.events.length + ':' + JSON.parse(localStorage.getItem('oche.v1.game')).events.length : 'weg'; }), n0 = await p.evaluate(() => T.careerGames());
    s = await st(p); ok('Spiel: Tiefe 2', is(s, 'game') && s.i === 2, js(s));
    await back(p); s = await st(p); ok('Zurück im Spiel: Nachfrage, Spiel unverändert', isAsk(s) && await g() === '2:2' && await p.locator('.dlg .btn.danger').count() === 1, js(s)); await p.screenshot({ path: SHOT + 'nachfrage.png' });
    await back(p); s = await st(p); ok('Zweites Zurück: nur die Nachfrage zu', is(s, 'game') && await g() === '2:2', js(s));
    for (let k = 0; k < 7; k++) await back(p); s = await st(p); ok('Siebenmal weiter: Spiel läuft noch, nichts verloren', isAsk(s) && await g() === '2:2', js(s));
    await p.locator('.dlg .btn.primary').click(); await wait(p, 200); ok('„Weiterspielen“', is(await st(p), 'game') && await g() === '2:2');
    await p.evaluate(() => { history.back(); history.back(); }); await wait(p, 400); s = await st(p); ok('Zwei Zurück ohne Pause: Spiel bleibt', s.r === 'game' && s.i === s.d && await g() === '2:2', js(s)); await p.evaluate(() => T.closeLayer()); await wait(p, 200);
    // zwei Einträge auf einmal (langer Druck auf „Zurück“): genau ein Schritt
    await p.evaluate(() => history.go(-2)); await wait(p, 300); s = await st(p); ok('Sprung über zwei Einträge: genau ein Schritt', isAsk(s) && await g() === '2:2', js(s)); await back(p);
    await p.evaluate(() => T.ACT['g.big']()); await touch(p); await wait(p, 200); s = await st(p); ok('Große Anzeige: eigene Tiefe', s.i === 3 && is(s, 'game'), js(s)); await back(p); ok('Zurück: große Anzeige zu, keine Nachfrage', is(await st(p), 'game') && !await p.evaluate(() => T.getG().ui.big));
    await p.reload(); await wait(p, 400); s = await st(p); ok('Neu geladen: Spiel da, Tiefe passt', is(s, 'game') && s.i === 2 && await g() === '2:2', js(s));
    await back(p); await p.locator('.dlg .btn.danger').click(); await wait(p, 300); s = await st(p); ok('Beenden über die Nachfrage: gespeichert, Ergebnis', is(s, 'result') && await p.evaluate(() => T.careerGames()) === n0 + 1, js(s));
    await back(p); s = await st(p); ok('Zurück vom Ergebnis: Training', is(s, 'train') && s.i === 1, js(s)); await back(p); ok('… dann Start', is(await st(p), 'home'));
    // Doppel-Abfrage in der Eingabe
    await p.evaluate(() => { T.getS().profile.settings.dblMode = 'exact'; T.startGame(T.freeCfg('x01', { start: 501 })); for (const s of [180, 180, 60]) T.dispatch({ k: 'visit', s }); }); await wait(p, 150);
    for (const d of '41') await cl(p, 'g.digit', d); await cl(p, 'g.ok'); const asked = await p.evaluate(() => !!T.getG().ui.ask);
    if (asked) { s = await st(p); await back(p); const s2 = await st(p); ok('Doppel-Abfrage: Zurück schließt nur sie', s.i === 3 && is(s2, 'game') && await p.evaluate(() => !T.getG().ui.ask && T.getG().events.length === 3), js([s, s2])); } else ok('Doppel-Abfrage: Zurück schließt nur sie', false, 'keine Abfrage');
    await quit(p);
    /* Level und Match-Ergebnis */
    await p.evaluate(() => { T.startGame(T.levelCfg(1)); T.finishGame(true); }); await wait(p, 200); await p.evaluate(() => { T.startGame(T.levelCfg(1)); T.dispatch({ k: T.getG().cfg.params.input === 'visit' ? 'visit' : 'hit', s: 60, v: 'MISS' }); T.finishGame(true); }); await wait(p, 250);
    await back(p); ok('Level-Ergebnis: Zurück zum Pfad', is(await st(p), 'path'), js(await st(p))); await back(p);
    /* Neu laden auf einer Tab-Seite, mit offenem Blatt */
    await nav(p, 'train'); await cl(p, 'setup', 'bobs'); await p.reload(); await wait(p, 500); s = await st(p); ok('Neu geladen mit offenem Blatt: Start, Tiefe 0', is(s, 'home') && s.i === 0, js(s)); await nav(p, 'path'); await back(p); ok('… Zurück danach richtig', is(await st(p), 'home'));
    /* Profilwechsel */
    const pid = await p.evaluate(() => T.createProfile('Kim')); await nav(p, 'play'); await cl(p, 'mp.gm', 'cricket'); await p.evaluate(id => T.switchProfile(id), pid); await wait(p, 500); s = await st(p); ok('Profilwechsel: Start, Tiefe 0', is(s, 'home') && s.i === 0, js(s)); await nav(p, 'stats'); await back(p); ok('… Zurück im neuen Profil', is(await st(p), 'home')); await p.evaluate(() => T.switchProfile('main')); await wait(p, 400);
    /* Schnelle Bedienung: App blättert noch, während schon der nächste Schritt kommt */
    await p.evaluate(() => { T.go('play', { pick: true }); T.openPartySetup('killer'); }); await wait(p, 200); await p.evaluate(() => { T.go('home'); T.go('train'); setTimeout(() => T.openSheet('<p>x</p>'), 0); }); await touch(p); await wait(p, 400); s = await st(p); ok('Schnelle Wechsel: Verlauf holt auf', is(s, 'train', 1) && s.i === 2, js(s)); await back(p); await back(p); ok('… und Zurück stimmt', is(await st(p), 'home'));
    /* Browser verliert Blättern: App hängt nicht */
    await p.evaluate(() => { T.go('train'); }); await wait(p, 200); await p.evaluate(() => { window.__go = History.prototype.go; History.prototype.go = () => {}; T.go('home'); }); await wait(p, 4600); s = await st(p); ok('Browser blättert nicht: Eintrag wird umgewidmet', is(s, 'home') && s.i === 0, js(s)); await p.evaluate(() => { History.prototype.go = window.__go; });
    await nav(p, 'path'); await back(p); ok('… danach geht es normal weiter', is(await st(p), 'home'));
    /* App verlassen */
    ok('1 keine Fehler', !p.errs.length, p.errs.join(' | ')); await p.context().close();
    const q = await dev({ url: URL_P }); await q.goto('about:blank'); await q.goto(URL_P); await wait(q, 300); await nav(q, 'path'); await back(q); ok('Start erreicht, App noch offen', is(await st(q), 'home')); await q.evaluate(() => { setTimeout(() => history.back(), 0); }); await wait(q, 500); ok('Zurück auf Start: verlässt die App', q.url() === 'about:blank', q.url()); await q.context().close();
  }
  /* Onboarding, QR-Link, Shortcut */
  {
    const p = await dev({ seed: null, url: URL_PI }); let s = await st(p); ok('Willkommen: Tiefe 0', is(s, 'welcome') && s.i === 0, js(s)); await cl(p, 'ob.goal', 'train'); await cl(p, 'ob.lvl', 'hob'); await cl(p, 'ob.next'); await back(p); s = await st(p); ok('Willkommen: Zurück geht eine Frage zurück', s.r === 'welcome' && s.i === 1 && await p.locator('[data-act="ob.lvl"]').count() === 4, js(s)); await cl(p, 'ob.next'); await cl(p, 'ob.finish'); await wait(p, 300); await p.evaluate(() => T.closeLayer()); await wait(p, 300); s = await st(p); ok('Nach dem Willkommen: Start, Tiefe 0', is(s, 'home') && s.i === 0, js(s)); await p.context().close();
    const q = await dev(); await nav(q, 'stats'); await q.evaluate(() => { location.hash = '#m=12345678'; }); await wait(q, 900); s = await st(q); ok('QR-Link bei offener App: Code gelesen, Adresse sauber, kein Schritt zurück', s.r === 'stats' && s.layer === 1 && s.i === s.d && !(await q.evaluate(() => location.hash)) && await q.evaluate(() => /12345678/.test(localStorage.getItem('oche.acct.m') || '')), js(s) + q.url()); await back(q); ok('… Zurück schließt das Blatt', is(await st(q), 'stats')); await q.context().close();
    const h = await dev(); await h.goto('about:blank'); await h.goto(URL_P + '#m=87654321'); await wait(h, 900); s = await st(h); ok('Start über QR-Link: Code gelesen, Adresse sauber', s.layer === 1 && s.i === s.d && !h.url().includes('#'), js(s)); await h.context().close();
    const x = await dev(); await x.goto(URL_P + '?start=x01'); await wait(x, 500); s = await st(x); ok('Shortcut ?start=x01: Spiel, Adresse sauber', is(s, 'game') && s.i === 2 && !x.url().includes('start='), js(s)); await x.reload(); await wait(x, 400); ok('… neu geladen: dasselbe Spiel', is(await st(x), 'game')); await back(x); ok('… Zurück fragt nach', isAsk(await st(x))); await x.context().close();
    // Eingebettet und Artifact: nichts am Verlauf ändern
    const srv = http.createServer((rq, rs) => { rs.setHeader('content-type', 'text/html'); rs.end(`<iframe id="f" src="${URL_P}" style="width:390px;height:800px"></iframe>`); }); await new Promise(r => srv.listen(0, '127.0.0.1', r)); srv.unref();
    const e = await dev({ url: `http://127.0.0.1:${srv.address().port}/`, seed: null }); await wait(e, 400); const fr = e.frames()[1], l0 = await e.evaluate(() => history.length); await fr.evaluate(() => { T.go('train'); T.openPartySetup('killer'); }); await wait(e, 200); ok('PWA in fremder Seite: Verlauf unberührt', await e.evaluate(() => history.length) === l0 && await fr.evaluate(() => T.BK.on === false && history.state === null && T.getRoute() === 'play')); await e.context().close(); srv.close();
    const a = await dev({ url: URL_A }); const h0 = await a.evaluate(() => history.length); for (const r of ['play', 'train', 'home']) await nav(a, r); ok('Artifact: kein Code am Verlauf', await a.evaluate(() => history.length) === h0 && !/pushState|popstate/.test(fs.readFileSync(path.join(DEV, 'dist/artifact.html'), 'utf8'))); await a.context().close();
  }

  /* ================= 2. „Nochmal wie zuletzt“ ================= */
  const RULES = { cricket: { v: 'ct', rounds: 15 }, clock: { v: 'any', order: 'rnd', bull: 'off', skip: 'on' }, halveit: {}, shanghai: { rounds: 10 }, killer: { lives: 5 }, konter: { fmt: 'ft', n: 5, maxD: 12 }, droute: { tpl: 'own', rounds: 5, own: ['D16', 'D8', 'BULL'] },
    bobs: {}, drill: { target: 'D8', darts: 60 }, atc: {}, ladder: {}, random: { range: '2-40' }, score100: { target: 19, visits: 10 } };
  const snap = p => p.evaluate(() => { const c = T.getG().cfg, P = { ...c.params }; for (const k of ['first', 'seq', 'nums', 'starts', 'start', 'sequence', 'orders', 'order']) if (Array.isArray(P[k]) || k === 'first') delete P[k]; if (c.type === 'party' && c.mode === 'clock') delete P.seq; return JSON.stringify([c.type, c.mode, c.lad, (c.players || []).map(x => [x.k, x.nm, x.pid, x.avg, x.dq, x.my, x.sig]), P]); });
  for (const [nm, url] of [['PWA', URL_P], ['Artifact', URL_A]]) {
    const p = await dev({ url }); const pid = await p.evaluate(() => T.createProfile('Kim')); const bad = [], cards = [];
    for (const m of await p.evaluate(() => T.GM_LIST)) {
      if (m === 'x01' || m === 'botlad') continue;
      await p.evaluate(({ m, pid, o }) => { T.openPartySetup(m); const s = T.getMPS(); s.vs = 'mp'; s.players = [{ nm: 'Alex', k: 'me' }, { nm: 'Kim', k: 'prof', pid }, { nm: 'Robin', k: 'guest' }, T.mkBotPlayer(60, null, false)].slice(0, m === 'konter' ? 2 : 4); s.startMode = 'fix'; s.po[m] = { ...s.po[m], ...o }; T.startMatchFromSetup(); }, { m, pid, o: RULES[m] });
      const a = await snap(p), saved = await p.evaluate(() => JSON.parse(localStorage.getItem('oche.v1')).profile.lastGame); await quit(p); await p.reload(); await wait(p, 200);   // aus dem Speicher, nicht aus dem Entwurf
      const info = await p.evaluate(() => T.lastInfo()); cards.push([info.name, info.rules, info.who].join(' | ')); await p.locator('.quick-play [data-act="play.last"]').click(); await wait(p, 80); const c = await p.evaluate(() => T.getG()) && await snap(p);
      if (a !== c || saved.m !== m) bad.push(m + ' ' + a + ' ≠ ' + c); await quit(p);
      if (['bobs', 'drill', 'atc', 'ladder', 'random', 'score100'].includes(m) || ['clock', 'halveit', 'shanghai', 'droute'].includes(m)) {   // allein
        await p.evaluate(({ m, o }) => { T.openPartySetup(m, true); Object.assign(T.getMPS().po[m], o); T.startMatchFromSetup(); }, { m, o: RULES[m] }); const a1 = await snap(p); await quit(p); await p.reload(); await wait(p, 200); await p.evaluate(() => T.playLast()); const c1 = await snap(p); if (a1 !== c1) bad.push(m + ' allein ' + a1 + ' ≠ ' + c1); await quit(p);
      }
    }
    ok(`${nm}: 13 Spiele – gleiche Regeln und Mitspieler, auch allein`, !bad.length, bad.join(' || ').slice(0, 900));
    ok(`${nm}: Karte nennt Spiel, Regeln, Mitspieler`, cards.length === 13 && cards.every(c => /Alex.*Kim/.test(c)) && /^Cricket \| .*15/.test(cards[0]) && /D16→D8→Bull/.test(cards.join()), cards.join('\n'));
    // X01-Match danach, dann Bot-Leiter
    await p.evaluate(() => { T.openMatchSetup('mp'); const s = T.getMPS(); s.gm = 'x01'; s.players.push({ nm: 'Robin', k: 'guest' }); s.start = 701; s.legs = 2; s.dOut = 'off'; s.startMode = 'fix'; T.startMatchFromSetup(); }); const x = await snap(p); await quit(p); ok(`${nm}: X01 danach gilt als letztes Spiel`, await p.evaluate(() => T.lastPlay() === T.getS().profile.lastMatch && !!T.getS().profile.lastGame && /701.*Single-Out/.test(T.lastInfo().rules)));
    await p.evaluate(() => T.playLast()); ok(`${nm}: X01 wieder gleich`, await snap(p) === x); await quit(p);
    await p.evaluate(() => { T.getS().profile.lad = 2; T.startLadder(2); }); await quit(p); const lad = await p.evaluate(() => { const i = T.lastInfo(); T.playLast(); return [i.name, i.rules, i.who, T.getG().cfg.lad].join('|'); }); ok(`${nm}: Bot-Leiter: derselbe Gegner`, lad === 'Bot-Leiter|Stufe 3|Alex · Bruno Bogey|2' || /^Bot-Leiter\|Stufe 3\|Alex · .+\|2$/.test(lad), lad); await quit(p);
    await p.evaluate(() => { T.getS().profile.lad = 1; T.commit(); T.playLast(); }); await wait(p, 100); ok(`${nm}: Bot-Leiter: gesperrter Gegner → Leiter zeigen, nichts starten`, await p.evaluate(() => !T.getG() && T.getRoute() === 'play' && !!document.querySelector('.lad-card') && /gesperrt/.test(document.querySelector('.toast').textContent)));
    // Aus dem Training gestartet
    await p.evaluate(() => { T.closeLayer(); T.go('train'); }); await cl(p, 'setup', 'x01'); await cl(p, 'setOpt', 'start=301'); await cl(p, 'setupGo'); await quit(p); ok(`${nm}: Training X01 allein`, await p.evaluate(() => { const i = T.lastInfo(); T.playLast(); const c = T.getG().cfg; return i.name === 'X01' && i.rules === '301' && i.who === 'Allein' && c.type === 'leg' && c.params.start === 301; })); await quit(p);
    await nav(p, 'train'); await cl(p, 'setup', 'score100'); await cl(p, 'setOpt', 'target=19'); await cl(p, 'setOpt', 'visits=10'); await cl(p, 'setupGo'); await quit(p); ok(`${nm}: Training Scoring allein`, await p.evaluate(() => { T.playLast(); const c = T.getG().cfg; return c.type === 'score100' && c.params.target == 19 && c.params.visits === 10; })); await quit(p);
    await nav(p, 'train'); await cl(p, 'setup', 'quiz'); await cl(p, 'setupGo'); await quit(p); ok(`${nm}: Quiz zählt nicht als Spiel`, await p.evaluate(() => T.lastPlay().m === 'score100'));
    // Gelöschtes Profil, Profil-Trennung, Ausbullen
    await p.evaluate(pid => { T.openPartySetup('killer'); const s = T.getMPS(); s.players = [{ nm: 'Alex', k: 'me' }, { nm: 'Kim', k: 'prof', pid }, { nm: 'Robin', k: 'guest' }]; s.po.killer.lives = 5; s.startMode = 'bull'; T.startMatchFromSetup(1); }, pid); await quit(p);
    await nav(p, 'play'); await p.screenshot({ path: SHOT + `auswahl-${nm}.png` }); await cl(p, 'play.last'); ok(`${nm}: Ausbullen wird wieder gefragt`, await p.locator('.bull-row').count() === 3 && !await p.evaluate(() => T.getG())); await p.evaluate(() => T.closeLayer());
    await p.evaluate(id => T.switchProfile(id), pid); await wait(p, 300); ok(`${nm}: anderes Profil: nichts vom ersten`, await p.evaluate(() => T.lastPlay() === null) && await p.locator('[data-act="play.last"]').count() === 0); await p.evaluate(() => T.switchProfile('main')); await wait(p, 300);
    await p.evaluate(id => { T.deleteProfile(id); }, pid); await wait(p, 300); const c = p.locator('.dlg .btn.danger'); if (await c.count()) await c.click(); await wait(p, 300); await p.evaluate(() => { T.closeLayer(); T.go('home'); }); await p.locator('[data-act="play.last"]').click(); await wait(p, 200);
    ok(`${nm}: gelöschtes Profil → Setup mit Hinweis`, await p.evaluate(() => !T.getG() && T.getRoute() === 'play' && T.getMPS().gm === 'killer' && T.getMPS().po.killer.lives === 5 && T.getMPS().players.map(x => x.nm).join() === 'Alex,Robin' && /prüfen/.test(document.querySelector('.toast').textContent)));
    // Englisch
    await p.evaluate(() => { T.closeLayer(); T.chooseLang('en'); T.go('play', { pick: true }); }); const en = await p.locator('.last-btn').innerText(); ok(`${nm}: Karte auf Englisch`, /Same again/i.test(en) && /Killer · 5 lives/.test(en), en.replace(/\n/g, ' / '));
    ok(`${nm}: 2 keine Fehler`, !p.errs.length, p.errs.join(' | ')); await p.context().close();
  }
  /* Prüfung und Abgleich */
  {
    const p = await dev();
    const r = await p.evaluate(() => {
      const me = { k: 'me', nm: 'Alex' }, g = { k: 'guest', nm: 'Robin' }, base = { m: 'killer', vs: 'mp', players: [me, g], o: { lives: 5 }, startMode: 'fix', ts: 1000 }, out = [], C = T.cleanLastGame, no = (n, x) => { if (C(x) !== null) out.push(n); };
      if (JSON.stringify(C(base)) !== JSON.stringify(base)) out.push('gültig');
      no('null', null); no('Liste', []); no('Spiel', { ...base, m: 'nix' }); no('proto', { ...base, m: 'constructor' }); no('__proto__', JSON.parse('{"m":"__proto__","players":[],"ts":1}')); no('Regel', { ...base, o: { lives: 99 } }); no('Regel fehlt', { ...base, o: null }); no('Typ', { ...base, o: { lives: '5' } }); no('ts', { ...base, ts: 'x' }); no('ts 0', { ...base, ts: 0 });
      no('zu wenige', { ...base, players: [me] }); no('zu viele', { ...base, players: [me, ...Array(8).fill(g)] }); no('ohne mich', { ...base, players: [g, g] }); no('zweimal ich', { ...base, players: [me, me] }); no('Profil', { ...base, players: [me, { k: 'prof', nm: 'K', pid: '../x' }] }); no('Art', { ...base, players: [me, { k: 'admin', nm: 'K' }] });
      no('Leiter', { ...base, m: 'botlad', players: [me], o: { i: 6 } }); no('Leiter zu zweit', { ...base, m: 'botlad', o: { i: 1 } }); no('Route leer', { ...base, m: 'droute', o: { tpl: 'own', rounds: 5, own: [] } }); no('Route falsch', { ...base, m: 'droute', o: { tpl: 'own', rounds: 5, own: ['T20'] } }); no('Konter', { ...base, m: 'konter', o: { fmt: 'ft', n: 10, maxD: 9 } }); no('X01 zu zweit', { ...base, m: 'x01', o: { start: 501 } });
      const f = C({ ...base, evil: 1, players: [me, { ...g, fr: '00000000-0000-4000-8000-000000000000', fo: 'x', nm: '<b>R</b>' }] }); if (JSON.stringify(f).match(/fr"|fo"|evil/)) out.push('Zusatzfelder');
      const old = T.freshState(); delete old.profile.lastGame; if (T.migrate(old).profile.lastGame !== null) out.push('alter Stand');
      const bad = T.freshState(); bad.profile.lastGame = { m: 'killer' }; bad.profile.xp = 77; const mb = T.migrate(bad); if (mb.profile.lastGame !== null || mb.profile.xp !== 77) out.push('kaputtes Feld');
      return out;
    }); ok('Prüfung: Unbekanntes fällt weg, alter Stand bleibt', !r.length, r.join());
    const m = await p.evaluate(() => {
      const G = (m, ts) => ({ m, vs: 'mp', players: [{ k: 'me', nm: 'A' }], o: {}, startMode: 'rnd', ts }), mk = (lg, x = {}) => { const s = T.freshState(); s.profile.ob = 1; s.profile.lastGame = lg; s.updatedAt = 5; Object.assign(s, x.s || {}); Object.assign(s.profile, x.p || {}); return s; }, L = s => { const g = s.profile.lastGame; return g ? g.m + g.ts : null; }, bad = [], eq = (n, a, b) => { if (a !== b) bad.push(`${n}: ${a} statt ${b}`); };
      const A = mk(G('bobs', 10)), o = { p: { xp: 5 } }, X = (l, r, a) => L(T.merge3(l, r, a));
      eq('beide gleich', X(A, A, A), 'bobs10'); eq('nur lokal neu', X(mk(G('atc', 20)), A, A), 'atc20'); eq('nur Server neu', X(A, mk(G('atc', 20)), A), 'atc20'); eq('beide neu', X(mk(G('atc', 20)), mk(G('ladder', 30)), A), 'ladder30'); eq('beide neu 2', X(mk(G('atc', 40)), mk(G('ladder', 30)), A), 'atc40');
      eq('alte Version am Server', X(A, mk(null, o), A), 'bobs10'); eq('alte Version am Server, lokal neu', X(mk(G('atc', 20)), mk(null, o), A), 'atc20'); eq('alte Version als Basis', X(mk(null), A, mk(null)), 'bobs10');
      const S = { s: { resetAt: 50 } }; eq('Server zurückgesetzt', X(A, mk(null, S), A), null); eq('Server zurückgesetzt, danach hier gespielt', X(mk(G('atc', 60)), mk(null, S), A), 'atc60'); eq('lokal zurückgesetzt', X(mk(null, S), A, A), null); eq('beide zurückgesetzt', X(mk(G('atc', 60), { s: { resetAt: 70 } }), mk(G('ladder', 90), S), A), 'atc60');
      const y = T.mergeStates(mk(G('atc', 20)), mk(null, { s: { updatedAt: 9 } })); eq('Artifact: neuere alte Version', L(y), 'atc20'); eq('Artifact: später gilt', L(T.mergeStates(mk(G('atc', 20)), mk(G('ladder', 30)))), 'ladder30'); eq('Artifact: umgekehrt', L(T.mergeStates(mk(G('ladder', 30)), mk(G('atc', 20), { s: { updatedAt: 9 } }))), 'ladder30');
      // ruhig nach dem Abgleich: noch einmal zusammenführen ändert nichts
      const one = T.merge3(mk(G('atc', 20)), mk(null, o), A), two = T.merge3(one, one, one), n = s => T.canon({ ...s, updatedAt: 0, sv: 0 }); if (n(one) !== n(two)) bad.push('nicht stabil');
      return bad;
    }); ok('Abgleich: später gestartetes Spiel gilt, alte Versionen löschen nichts, Zurücksetzen schon', !m.length, m.join(' | '));
    await p.evaluate(() => { T.openMatchSetup('mp'); const s = T.getMPS(); s.gm = 'x01'; s.players.push({ nm: 'Robin', k: 'guest' }); T.startMatchFromSetup(); T.finishGame(true); T.getS().profile.lastGame = T.cleanLastGame({ m: 'bobs', players: [{ k: 'me', nm: 'Alex' }], o: {}, ts: Date.now() + 9e6 }); T.openMatchSetup('mp'); const z = T.getMPS(); z.gm = 'x01'; z.players.push({ nm: 'Pia', k: 'guest' }); T.startMatchFromSetup(); T.finishGame(true); });
    ok('Falsch gehende Uhr: das eben gestartete Spiel gilt', await p.evaluate(() => /Pia/.test(T.lastInfo().who)), await p.evaluate(() => T.lastInfo().who)); await p.context().close();
  }
  /* Freund mit Konto: Freigabe gültig, abgelaufen, beendet */
  {
    const login = async (p, mail, name) => {
      await p.evaluate(() => { T.closeLayer(); T.go('settings'); }); await cl(p, 'ac.open'); await p.fill('#acMail', mail); await cl(p, 'ac.send'); await until(p, () => T.AC.step === 'code' && !T.AC.busy); await p.fill('#acCode', M.codes[mail].c); await cl(p, 'ac.verify');
      await until(p, () => T.AC.step === 'name' && !T.AC.busy); await p.fill('#acName', name); await cl(p, 'ac.setname'); await until(p, () => T.acOn() && T.AC.step === 'me'); await p.evaluate(() => { T.closeLayer(); T.go('home'); });
    };
    const h = await dev({ seed: null }), f = await dev({ seed: null }); await login(h, 'wirt@example.com', 'Wirt_1'); await login(f, 'fritz@example.com', 'Fritz');
    await h.evaluate(() => { T.closeLayer(); T.openPartySetup('killer'); }); await cl(h, 'fr.host'); await until(h, () => T.FR.code); const c = await h.evaluate(() => T.FR.code.c);
    await f.evaluate(() => T.go('play', { pick: true })); await wait(f, 330); await cl(f, 'fr.join'); await f.fill('#frIn', c); await cl(f, 'fr.check'); await until(f, () => T.FR.view === 'confirm' && !T.FR.busy); await wait(f, 600); await cl(f, 'fr.ok'); await until(h, () => T.getMPS().players.some(x => x.fr)); await h.evaluate(() => { T.closeLayer(); T.getMPS().startMode = 'fix'; T.render(); });
    ok('Freund verbunden', await h.evaluate(() => T.getMPS().players.some(x => x.nm === 'Fritz' && x.fr)));
    await cl(h, 'mp.start'); ok('Freund: Spielstand kennt nur den Namen', await h.evaluate(() => { const s = localStorage.getItem('oche.v1'), k = Object.keys(T.frLoad().g)[0]; return !!T.getG().cfg.players[1].fr && T.getS().profile.lastGame.players[1].nm === 'Fritz' && !s.includes(k) && !/"f[ro]":/.test(s); })); await quit(h);
    await h.evaluate(() => T.playLast()); await wait(h, 100); ok('Freigabe gültig: wieder verbunden, neue Angebots-Kennung', await h.evaluate(() => !!T.getG() && !!T.getG().cfg.players[1].fr && !!T.getG().cfg.players[1].fo)); await quit(h);
    const blank = () => h.evaluate(() => !T.getG() && T.getRoute() === 'play' && T.getMPS().gm === 'killer' && T.getMPS().players.length === 2 && !T.getMPS().players[1].fr && /Freigabe abgelaufen: Fritz/.test(document.querySelector('.toast').textContent));
    const keep = await h.evaluate(() => JSON.stringify(T.frLoad().g)); await h.evaluate(() => { const real = Date.now(); T.frUpd(d => { for (const k in d.g) d.g[k].t = real - 5; }); T.getS().profile.lastGame.ts = real - 60000; T.commit(); T.go('home'); }); await cl(h, 'play.last');
    ok('Freigabe abgelaufen: Setup mit Hinweis, nicht als verbunden', await blank()); await h.screenshot({ path: SHOT + 'freigabe.png' });
    await cl(h, 'mp.start'); ok('… bewusst als Gast gestartet', await h.evaluate(() => !!T.getG() && !T.getG().cfg.players[1].fr)); await quit(h); await h.evaluate(() => T.playLast()); ok('… danach ohne erneute Frage, weiter als Gast', await h.evaluate(() => !!T.getG() && !T.getG().cfg.players[1].fr)); await quit(h);
    await h.evaluate(k => { const g = JSON.parse(k); T.frUpd(d => { d.g = g; }); T.getS().profile.lastGame.ts = Date.now() - 1000; T.commit(); }, keep); await h.evaluate(() => T.frEnd(Object.keys(T.frLoad().g)[0])); await until(h, () => !T.frLive().length); await h.evaluate(() => { T.closeLayer(); T.go('home'); }); await cl(h, 'play.last'); ok('Freigabe beendet: Setup mit Hinweis', await blank());
    ok('Freund: keine Fehler', !h.errs.length && !f.errs.length, h.errs.concat(f.errs).join(' | '));
    // Konto: Stand mit lastGame kommt auf ein zweites Gerät
    await h.evaluate(() => { T.closeLayer(); T.openPartySetup('bobs', true); T.startMatchFromSetup(); T.finishGame(true); }); const up = await until(h, () => T.AC.st === 'ok' && !T.AC.run && !T.AC.timer && T.acBases('main').b.some(x => x.v === T.getS().sv && x.s.profile.lastGame && x.s.profile.lastGame.m === 'bobs')); ok('Konto-Stand enthält das letzte Spiel, ohne Freund-Kennung', up && !/"f[ro]":/.test(await h.evaluate(() => JSON.stringify(T.acBases('main')))));
    await h.context().close(); await f.context().close();
  }

  /* ================= 3. Was ist neu ================= */
  for (const [nm, url, exp] of [['Artifact', URL_AI, 3], ['PWA', URL_PI, 4]]) for (const loc of ['de-DE', 'en-GB']) {
    const p = await dev({ url, locale: loc }); await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('oche.v1')); s.profile.news = 9; s.profile.wk = '2999-01-01'; localStorage.setItem('oche.v1', JSON.stringify(s)); }); await p.reload(); await wait(p, 450);
    const n = await p.locator('.news-list li').count(), x = n ? await p.locator('.news-list').innerText() : ''; ok(`Neu ab Stand 9 (${nm}, ${loc}): nur Phase J, K und der neue Name`, n === exp && /Nochmal wie zuletzt|Same again/.test(x) && /Zurück-Taste|back button/i.test(x) === (nm === 'PWA') && /Freund mit Konto|Friend with an account/.test(x) === (nm === 'PWA'), n + ' ' + x.slice(0, 80)); await p.screenshot({ path: SHOT + `neu-${nm}-${loc}.png` });
    await cl(p, 'closeSheet'); await p.reload(); await wait(p, 450); ok(`Neu (${nm}, ${loc}): genau einmal`, await p.locator('.news-list').count() === 0 && await p.evaluate(() => T.getS().profile.news === 12 && T.NEWS_VER === 12)); 
    await p.evaluate(() => T.ACT.help('nav')); const hp = await p.locator('.help-text').innerText(); ok(`Hilfe (${nm}, ${loc})`, !/X01/.test(hp) && /Zurück-Taste|back button/.test(hp) === (nm === 'PWA')); await p.context().close();
  }

  /* ================= 4. Countdown ================= */
  {
    const p = await dev(); await p.evaluate(() => T.go('settings')); await cl(p, 'ac.open'); await p.fill('#acMail', 'zeit@example.com'); await cl(p, 'ac.send'); await until(p, () => T.AC.step === 'code' && !T.AC.busy); await wait(p, 200);
    await p.evaluate(() => { window.__m = []; new MutationObserver(l => { for (const m of l) { const e = m.target.nodeType === 3 ? m.target.parentElement : m.target; if (e && !e.closest('[aria-hidden="true"]')) window.__m.push(m.type + ':' + (e.id || e.tagName) + ':' + e.textContent); } }).observe(document.querySelector('#layer'), { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['aria-label'] }); });
    const t1 = await p.locator('#acAgain').innerText(); await wait(p, 2300); const t2 = await p.locator('#acAgain').innerText();
    ok('Countdown läuft sichtbar', t1 !== t2 && /\d+ s/i.test(t2), t1 + ' → ' + t2); ok('Countdown: nichts zum Vorlesen, Name des Knopfs bleibt', await p.evaluate(() => !window.__m.length) && await p.locator('#acAgain').getAttribute('aria-label') === 'Code erneut senden', await p.evaluate(() => window.__m.join(' | ')));
    await p.evaluate(() => T.acUpd(d => { d.pl.t -= 61000; })); await until(p, () => !document.querySelector('#acAgain').disabled); await wait(p, 1300); const m = await p.evaluate(() => window.__m); ok('Countdown zu Ende: genau eine Meldung, Knopf frei', m.length === 1 && /acAgainSr/.test(m[0]) && /erneut senden/i.test(await p.locator('#acAgain').innerText()), m.join(' | ')); ok('4 keine Fehler', !p.errs.length, p.errs.join(' | ')); await p.context().close();
  }

  /* ================= 5. Layout ================= */
  for (const [w, h, scheme, loc] of [[320, 568, 'light', 'de-DE'], [320, 568, 'dark', 'en-GB'], [390, 844, 'light', 'en-GB'], [390, 844, 'dark', 'de-DE'], [820, 1180, 'light', 'de-DE'], [844, 390, 'dark', 'de-DE']]) {
    const p = await dev({ vp: { width: w, height: h }, scheme, locale: loc }); const bad = [];
    const set = [['clock', { v: 'double', order: 'rnd', bull: 'on', skip: 'off' }], ['droute', { tpl: 'own', rounds: 20, own: ['D16', 'D8', 'D4', 'D2', 'D1', 'BULL'] }], ['konter', { fmt: 'ft', n: 7, maxD: 12 }], ['botlad', { i: 5 }], ['bobs', {}]];
    for (const [m, o] of set) {
      await p.evaluate(({ m, o }) => { const solo = m === 'botlad' || m === 'bobs', n = m === 'konter' ? 2 : 4; T.getS().profile.lastGame = T.cleanLastGame({ m, o, players: [{ k: 'me', nm: 'Alex' }, { k: 'guest', nm: 'Maximiliane-Charlott' }, { k: 'bot', nm: 'Bot · Kneipe', avg: 45 }, { k: 'guest', nm: 'WWWWWWWWWWWWWWWWWWWW' }].slice(0, solo ? 1 : n), ts: Date.now() }); }, { m, o });
      for (const r of ['home', 'play']) {
        await p.evaluate(r => T.go(r, { pick: true }), r); await wait(p, 60);
        const x = await p.evaluate(() => { const v = document.querySelector('#view'), b = document.querySelector('.last-btn') || document.querySelector('.quick-play'), R = b.getBoundingClientRect(), o = []; if (v.scrollWidth > v.clientWidth + 1) o.push('breit'); for (const e of b.querySelectorAll('*')) { const q = e.getBoundingClientRect(); if (q.width && (q.right > R.right + 1 || q.left < R.left - 1) && !e.closest('svg')) o.push(e.tagName + e.className); } if (b.classList.contains('last-btn') && R.height < 44) o.push('klein'); return o; }); if (x.length) bad.push(m + '/' + r + ':' + x.join());
        await p.evaluate(() => { (document.querySelector('.last-btn') || document.querySelector('.quick-play')).scrollIntoView({ block: 'center' }); }); if (m === 'clock' || m === 'botlad') await p.screenshot({ path: SHOT + `karte-${w}-${scheme}-${m}-${r}.png` });
      }
    }
    ok(`Layout ${w}×${h} ${scheme} ${loc}`, !bad.length && !p.errs.length, bad.concat(p.errs).join(' | ')); await p.context().close();
  }
  await b.close(); M.close && M.close();
  console.log(R.join('\n')); const bad = R.filter(x => x.startsWith('FAIL')).length; console.log(`${R.length - bad} von ${R.length} Prüfungen bestanden`); process.exit(bad ? 1 : 0);
})().catch(e => { console.log(R.join('\n')); console.log('ABBRUCH ' + e.stack); process.exit(1); });
