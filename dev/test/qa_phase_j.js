// QA Phase J (unabhängige Prüfung): Zurück mit echten Berührungen und Zufallsfolgen, Zurück-Knopf des echten Chrome-Fensters (überspringt Einträge ohne
// Antippen), „Nochmal“ über alle Knöpfe der Setups, Reihenfolge der Spieler, falsch gehende Uhr, manipulierte Stände, lange abgelaufene Freigabe,
// Doppel-Tipp auf „Nochmal“, Darstellung, verbotene Teile im Artifact.
const { chromium } = require('playwright');
const { spawnSync, spawn, execFileSync } = require('child_process');
const fs = require('fs'), path = require('path');
const { DEV, out } = require('./env');
const { testHtml } = require('../qa/harness');
const { mock } = require('./mock_supabase');
const DEMO = require('../qa/demo');
const R = []; const ok = (n, c, x = '') => { R.push((c ? 'PASS ' : 'FAIL ') + n + (x !== '' && x != null ? ' – ' + x : '')); if (process.env.V) console.log(R[R.length - 1]); };
const SHOT = out('qa_phase_j'), wait = (p, ms = 150) => p.waitForTimeout(ms), js = JSON.stringify;
const EXTRA = ['BK', 'bkDepth', 'GM_LIST', 'PROF', 'cleanLastGame', 'cleanLastMatch', 'lastPlay', 'lastInfo', 'lastTs', 'merge3', 'canon', 'startMatchFromSetup', 'openPartySetup', 'openMatchSetup', 'playLast', 'startLadder', 'createProfile',
  'finishGame', 'dispatch', 'go', 'closeLayer', 'openSheet', 'mkBotPlayer', 'uniqueBotNames', 'frLoad', 'frUpd', 'frLive', 'FR', 'AC', 'acOn', 'toast'];
let seed = 20261; const rnd = n => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor(seed / 2147483648 * n); };

(async () => {
  const M = await mock(), b = await chromium.launch();
  const cfg = path.join(SHOT, 'cfg.json'); fs.writeFileSync(cfg, js({ url: M.url, key: M.key }));
  const r0 = spawnSync('python3', [path.join(DEV, 'tools/build.py'), '--out', path.join(SHOT, 'artifact.html')], { env: { ...process.env, OCHE_ACCT_CONFIG: cfg }, encoding: 'utf8' });
  ok('Build', r0.status === 0, r0.stderr.trim().slice(0, 200));
  const PWA = path.join(SHOT, 'pwa-src.html'), URL_P = await testHtml(EXTRA, PWA), URL_A = await testHtml(EXTRA);
  const INIT = () => { window.__ocheSyncDelay = 120; window.__ocheSyncRetry = 400; window.__ocheBotDelay = 100000; window.__ocheFriendPoll = 150; };
  const dev = async (o = {}) => {
    const c = await b.newContext({ locale: o.locale || 'de-DE', viewport: o.vp || { width: 390, height: 844 }, colorScheme: o.scheme || 'dark', reducedMotion: 'reduce', hasTouch: true });
    const p = await c.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); p.on('dialog', d => { p.errs.push('Dialog'); d.dismiss(); });
    await p.addInitScript(INIT); await p.goto(o.url || URL_P); await wait(p, 250);
    if (o.seed !== null) { await p.evaluate(DEMO, {}); await p.reload(); await wait(p, 350); }
    return p;
  };
  const tap = async (p, a, arg) => { await p.locator(`[data-act="${a}"]${arg != null ? `[data-arg="${arg}"]` : ''}:not(.scrim):visible`).first().click({ timeout: 6000 }); await wait(p, 330); };
  const back = async (p, ms = 200) => { await p.evaluate(() => history.back()); await wait(p, ms); };
  const st = p => p.evaluate(() => { const G = T.getG(); return { r: T.getRoute(), pick: !!document.querySelector('.play-pick'), layer: document.querySelectorAll('#layer > .sheet, #layer > .dlg').length, i: history.state && history.state.oche, d: T.bkDepth(), to: T.BK.to, bi: T.BK.i, top: T.BK.top, hand: T.BK.hand, g: G ? G.events.length : -1, fin: !!(G && G.finishing), mr: T.getRoute() === 'result' && !!T.getRES() && (/^(match|party)$/.test(T.getRES().cfg.type) || T.getRES().cfg.mode === 'placement'), n: T.careerGames() }; });
  // Ruhezustand: Verlauf = Tiefe; weniger nur, solange nach einem Zurück niemand getippt hat und kein Eintrag zum Vorblättern da ist
  const calm = s => s.to === null && s.i === s.bi && (s.i === s.d || (s.i < s.d && !s.hand && s.i === s.top && s.i > 0));
  const until = async (p, f, arg, ms = 8000) => { try { await p.waitForFunction(f, arg, { timeout: ms, polling: 40 }); return true; } catch (e) { return false; } };
  const quit = async p => { await p.evaluate(() => { if (T.getG()) T.finishGame(true); T.closeLayer(); T.go('home'); }); await wait(p, 120); };

  /* ================= 1. Zurück ================= */
  {
    const p = await dev(); let s;
    // Blatt auf vier Arten schließen: kein toter Zurück-Schritt
    for (const how of ['Knopf', 'Escape', 'Hintergrund', 'Wischen']) {
      await tap(p, 'nav', 'train'); await tap(p, 'setup', 'bobs'); s = await st(p); const open = s.i === 2 && s.layer === 1;
      if (how === 'Knopf') await tap(p, 'closeSheet');
      else if (how === 'Escape') await p.keyboard.press('Escape');
      else if (how === 'Hintergrund') await p.mouse.click(195, 20);
      else { const g = await p.locator('.grip-zone').boundingBox(); await p.mouse.move(g.x + g.width / 2, g.y + 5); await p.mouse.down(); await p.mouse.move(g.x + g.width / 2, g.y + 150, { steps: 5 }); await p.mouse.up(); }
      await wait(p, 300); s = await st(p); const shut = s.layer === 0 && s.r === 'train' && s.i === 1; await back(p); const e = await st(p);
      ok(`Blatt zu per ${how}: das nächste Zurück geht zu Start`, open && shut && e.r === 'home' && e.i === 0, js([s, e]));
    }
    // Zurück, während die App selbst noch blättert
    await tap(p, 'nav', 'play'); await tap(p, 'mp.gm', 'killer'); await tap(p, 'mp.botSheet');
    await p.evaluate(() => { T.closeLayer(); return new Promise(r => queueMicrotask(() => { history.back(); r(); })); }); await wait(p, 400); s = await st(p); ok('Zurück mitten im eigenen Blättern: genau ein Schritt', s.r === 'play' && s.pick && s.i === 1 && calm(s), js(s));
    // Zurück direkt nach dem Tipp (Schutz gegen Doppel-Tippen) und sofort weiter
    await p.locator('[data-act="mp.gm"][data-arg="cricket"]').click(); await back(p, 40); s = await st(p); await wait(p, 320); ok('Zurück gleich nach dem Tipp: Auswahl', s.pick && calm(await st(p)), js(s));
    await tap(p, 'mp.gm', 'cricket'); s = await st(p); ok('… danach lässt sich das Spiel wieder wählen', !s.pick && s.i === 2 && calm(s), js(s)); await quit(p);

    // Spiel: Nachfrage per Zurück, danach alle Wege
    await p.evaluate(() => { T.startGame(T.freeCfg('x01', { start: 501 })); T.dispatch({ k: 'visit', s: 60 }); }); await wait(p, 200); await tap(p, 'g.digit', '4');
    await back(p); s = await st(p); ok('Nachfrage nach Zurück legt keinen Eintrag ohne Berührung an', s.layer === 1 && s.i === 2 && s.d === 3 && calm(s), js(s));
    await p.locator('.dlg h2').click(); await wait(p, 200); s = await st(p); ok('… der erste Tipp holt ihn nach', s.layer === 1 && s.i === 3 && calm(s), js(s));
    for (let k = 0; k < 9; k++) await back(p, 120); s = await st(p); ok('Neunmal Zurück ohne Berührung: Spiel läuft', s.r === 'game' && s.g === 1 && calm(s) && s.i >= 2, js(s));
    if (s.layer) await p.locator('.dlg .btn.primary').click(); await wait(p, 250); s = await st(p); ok('„Weiterspielen“ danach: Tiefe 2, Eingabe bleibt', s.layer === 0 && s.i === 2 && calm(s) && await p.evaluate(() => T.getG().ui.entry) === '4', js(s));
    await back(p); await p.reload(); await wait(p, 400); s = await st(p); ok('Neu geladen mit offener Nachfrage: Spiel ohne Nachfrage', s.r === 'game' && s.layer === 0 && s.g === 1 && s.i === 2 && calm(s), js(s));
    await back(p); await p.locator('.dlg .btn.danger').click(); await wait(p, 300); s = await st(p); ok('Beenden nach Zurück: Ergebnis, Tiefe 2', s.r === 'result' && s.i === 2 && calm(s), js(s));
    await p.evaluate(() => { history.forward(); }); await wait(p, 300); s = await st(p); ok('Vorwärts vom Ergebnis: ohne Wirkung', s.r === 'result' && s.i === 2 && calm(s), js(s));
    await back(p); await back(p); s = await st(p); ok('Zurück, Zurück: Start', s.r === 'home' && s.i === 0, js(s));
    // Browser nimmt das Vorblättern nicht an: App hängt nicht
    await p.evaluate(() => T.startGame(T.freeCfg('bobs'))); await wait(p, 150); await p.evaluate(() => { window.__go = History.prototype.go; History.prototype.go = () => {}; history.back(); }); await wait(p, 1400); await p.evaluate(() => { History.prototype.go = window.__go; }); s = await st(p);
    ok('Vorblättern ohne Antwort: Nachfrage steht, nichts hängt', s.r === 'game' && s.layer === 1 && calm(s), js(s)); await p.locator('.dlg .btn.primary').click(); await wait(p, 300); s = await st(p); ok('… und weiter normal', s.i === 2 && s.layer === 0 && calm(s), js(s)); await quit(p);

    // Letzter Dart, dann sofort Zurück: keine Nachfrage, Ergebnis kommt, Spiel gespeichert
    await p.evaluate(() => { T.startGame(T.freeCfg('x01', { start: 301, dOut: false })); T.dispatch({ k: 'visit', s: 180 }); T.dispatch({ k: 'visit', s: 121, d: 3 }); }); const f0 = await st(p); await back(p, 40); const f1 = await st(p); await until(p, () => T.getRoute() === 'result'); await wait(p, 200); s = await st(p);
    ok('Letzter Dart und sofort Zurück: Ergebnis, Spiel gespeichert', f0.fin && f1.r === 'game' && !f1.layer && s.r === 'result' && s.n === f0.n + 1 && calm(s), js([f0, f1, s])); await back(p); await quit(p);
    // Neues Spiel, während das alte gerade fertig wird: altes gespeichert, neues läuft weiter, keine Fehlerkarte
    await p.evaluate(() => { T.startGame(T.freeCfg('x01', { start: 301, dOut: false })); }); await wait(p, 60);
    const g0 = await st(p), g1 = await p.evaluate(() => {
      T.dispatch({ k: 'visit', s: 180 }); T.dispatch({ k: 'visit', s: 121, d: 3 }); const done = !!T.getG().finishing, v = [{ nm: 'Du', k: 'me' }, { nm: 'Robin', k: 'guest' }];
      T.startGame(T.cleanMatchCfg({ mode: 'mp', players: v, params: { start: 501, dOut: true, dIn: false, sets: 0, first: 0, legs: 2, fmt: 'ft' } })); return done; });
    await wait(p, 1000); const g2 = await st(p), g3 = await p.evaluate(() => [T.getG() && T.getG().cfg.type, !!document.querySelector('.err-card')]);
    ok('Neues Spiel direkt nach dem letzten Dart: altes gespeichert, neues läuft', g1 && g2.r === 'game' && g2.n === g0.n + 1 && g3[0] === 'match' && !g3[1], js([g0, g1, g2, g3])); await quit(p);
    // Zufallsfolgen aus Tippen, Zurück, Vorwärts, Escape, Neuladen: nie ein Spiel weg, nie zwei Schritte, Verlauf stimmt immer
    const bad = []; let steps = 0, games = 0; const lenMax = [];
    for (let k = 0; k < 260 && !bad.length; k++) {
      const a = await st(p), w = rnd(10); let what;
      if (w < 4 && !(a.r === 'home' && !a.layer)) { what = 'zurück'; await back(p, 130); }
      else if (w === 4) { what = 'vor'; await p.evaluate(() => history.forward()); await wait(p, 130); }
      else if (w === 5) { what = 'esc'; await p.keyboard.press('Escape'); await wait(p, 130); }
      else if (w === 6 && !rnd(4)) { what = 'neu'; await p.reload(); await wait(p, 300); }
      else {
        const L = await p.evaluate(() => { const box = document.querySelector('#layer .sheet, #layer .dlg'), root = box || document; return [...root.querySelectorAll('[data-act], .dlg [data-i]')].filter(e => !e.disabled && e.offsetParent && !/^(set\.|data|backup|reset|share|ics|g\.mic|ac\.|fr\.|import|prof\.del|prof\.create|res\.fix|g\.undo|ob\.)/.test(e.dataset.act || '')).map(e => e.dataset.act ? [e.dataset.act, e.dataset.arg == null ? null : e.dataset.arg] : ['', e.dataset.i]); });
        if (!L.length) continue; const [act, arg] = L[rnd(L.length)]; what = act + '=' + arg;
        await p.evaluate(() => document.querySelectorAll('.toast').forEach(t => t.remove()));
        const q = act ? p.locator(`[data-act="${act}"]${arg != null ? `[data-arg="${arg.replace(/"/g, '\\"')}"]` : ''}:not(.scrim):visible`).first() : p.locator(`.dlg [data-i="${arg}"]`).first();
        await q.click({ timeout: 1500 }).catch(() => {}); await wait(p, 140);
      }
      if (await p.evaluate(() => T.BK.to != null)) await wait(p, 200);
      const z = await st(p); steps++; if (z.r === 'game') games++; lenMax.push(await p.evaluate(() => history.length));
      if (!calm(z)) bad.push(`${k} ${what}: ${js(a)} → ${js(z)}`);
      if (what === 'zurück') {
        // Spiel eben fertig (0,7 s bis zum Ergebnis): Das Ergebnis erscheint von selbst, das Spiel muss dann gespeichert sein
        if (a.r === 'game' && a.g >= 0 && z.r !== 'game' && !(a.fin && z.r === 'result' && z.n === a.n + 1)) bad.push(`Spiel verlassen ${k}: ${js(a)} → ${js(z)}`);
        else if (a.mr && !a.layer) { if (z.r !== 'home' || z.layer) bad.push(`Match-Ergebnis: nicht zu Start ${k}: ${js(z)}`); }      // ein Schritt, so gewollt (bkStep)
        else if (a.r !== 'game' && z.d !== a.d - 1 && !(z.r === 'home' && z.layer)) bad.push(`kein einzelner Schritt ${k}: ${js(a)} → ${js(z)}`);
      } else if ((what === 'vor' || what === 'neu') && a.g >= 0 && z.g !== a.g && z.r !== 'result') bad.push(`${what}: Spiel verändert ${k}`);
    }
    ok(`Zufallsfolge: ${steps} Schritte (${games} im Spiel), Verlauf stimmt immer`, !bad.length && steps > 200, bad.join(' | ')); ok('Verlauf bleibt klein', Math.max(...lenMax) <= 7, Math.max(...lenMax)); ok('1 keine Fehler', !p.errs.length, p.errs.join(' | ')); await p.context().close();
  }

  /* Echter Zurück-Knopf: Chrome überspringt Einträge, die ohne Berührung angelegt wurden. Das sieht nur das Fenster, nicht history.back(). */
  {
    const XC = `import ctypes,sys,time
X=ctypes.CDLL('libX11.so.6');T=ctypes.CDLL('libXtst.so.6');X.XOpenDisplay.restype=ctypes.c_void_p
d=ctypes.c_void_p(X.XOpenDisplay(None))
T.XTestFakeMotionEvent(d,-1,22,62,0);X.XSync(d,0);time.sleep(.1);T.XTestFakeButtonEvent(d,1,1,0);X.XSync(d,0);time.sleep(.05);T.XTestFakeButtonEvent(d,1,0,0);X.XSync(d,0)`;
    const have = spawnSync('sh', ['-c', 'command -v Xvfb && python3 -c "import ctypes;ctypes.CDLL(\'libXtst.so.6\')"']).status === 0; let w = null, xv = null;
    const DISP = ':' + (200 + process.pid % 700);
    if (have) { xv = spawn('Xvfb', [DISP, '-screen', '0', '900x900x24'], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 1200)); try { w = await chromium.launch({ headless: false, env: { ...process.env, DISPLAY: DISP }, args: ['--window-position=0,0', '--window-size=900,900'] }); } catch (e) { w = null; } }
    if (!w) console.log('ÜBERSPRUNGEN: Zurück-Knopf im echten Chrome-Fenster (kein Xvfb/Chrome mit Oberfläche)');
    else {
      const p = await w.newPage({ viewport: null, locale: 'de-DE' }); await p.addInitScript(INIT); await p.goto(URL_A); await p.goto(URL_P); await wait(p, 600);
      const c = await p.context().newCDPSession(p), ev = x => c.send('Runtime.evaluate', { expression: x, returnByValue: true, userGesture: false }).then(r => r.result.value).catch(() => 'weg');   // evaluate() von Playwright zählt als Berührung
      const press = async () => { execFileSync('python3', ['-c', XC], { env: { ...process.env, DISPLAY: DISP } }); await wait(p, 700); };
      const S = () => ev("JSON.stringify([T.getRoute(), document.querySelectorAll('#layer > .sheet, #layer > .dlg').length, T.getG() ? T.getG().events.length : -1])"), L = [], same = () => p.url() === URL_P;
      await tap(p, 'nav', 'play'); await tap(p, 'mp.gm', 'x01'); await tap(p, 'mp.botSheet'); for (let k = 0; k < 3; k++) { await press(); L.push(await S()); }
      ok('Chrome-Knopf: Blatt → Setup → Auswahl → Start', same() && L.join() === '["play",0,-1],["play",0,-1],["home",0,-1]', L.join(' '));
      await tap(p, 'nav', 'train'); await tap(p, 'setup', 'bobs'); await tap(p, 'setupGo'); await p.locator('[data-act^="g."]:visible').nth(3).click(); await wait(p, 300); const g0 = await S(), G = [];
      for (let k = 0; k < 6; k++) { await press(); G.push(same() ? await S() : 'verlassen'); } ok('Chrome-Knopf: sechsmal ohne Berührung – Spiel bleibt offen', G.every((x, k) => x === g0.replace(',0,', k % 2 ? ',0,' : ',1,')), g0 + ' ' + G.join(' ')); await p.screenshot({ path: SHOT + 'chrome.png' });
      await w.close();
    }
    if (xv) xv.kill();
  }

  /* ================= 2. „Nochmal“ ================= */
  const snap = p => p.evaluate(() => { const G = T.getG(); if (!G) return 'kein Spiel'; const c = G.cfg, P = { ...c.params }; for (const k of ['first', 'seq', 'nums', 'starts', 'sequence', 'orders', 'targets', 'order']) if (Array.isArray(P[k]) || k === 'first') delete P[k]; return JSON.stringify([c.type, c.mode, c.lad, (c.players || []).map(x => [x.k, x.nm, x.pid, x.avg, x.dq, x.my]), P]); });
  for (const [nm, url] of [['PWA', URL_P], ['Artifact', URL_A]]) {
    const p = await dev({ url }), bad = []; let n = 0;
    const again = async what => {
      n++; const a = await snap(p); await p.evaluate(() => T.finishGame(true)); await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('oche.v1')); T.setS(T.migrate(s)); T.closeLayer(); T.go('home'); T.playLast(); }); const z = await snap(p); if (a !== z || a === 'kein Spiel') bad.push(`${what}: ${a} ≠ ${z}`); await p.evaluate(() => { if (T.getG()) T.finishGame(true); T.closeLayer(); });
    };
    // jeder Regel-Knopf in „Spielen“, allein und zu zweit
    for (const m of await p.evaluate(() => T.GM_LIST)) {
      if (m === 'x01' || m === 'botlad') continue;
      const args = await p.evaluate(m => { const res = new Set(); T.openPartySetup(m, true); T.getMPS().players.push({ nm: 'Robin', k: 'guest' }); T.go('play'); const all = () => [...document.querySelectorAll('[data-act="pm.opt"]')].map(e => e.dataset.arg); for (const a of all()) { T.getMPS().po = undefined; T.openPartySetup(m); T.ACT['pm.opt'](a); for (const x of all()) res.add(a + '|' + x); } return [...res]; }, m);
      for (const pair of args.length ? args : ['']) {
        const okk = await p.evaluate(({ m, pair }) => { T.getMPS().po = undefined; T.openPartySetup(m, true); T.getMPS().players.push({ nm: 'Robin', k: 'guest' }); if (pair) for (const a of pair.split('|')) T.ACT['pm.opt'](a); if (m === 'droute' && /own/.test(pair)) { T.ACT['pm.rtAdd']('BULL'); T.ACT['pm.rtAdd']('D1'); } T.startMatchFromSetup(); return !!T.getG(); }, { m, pair });
        if (!okk) { bad.push(m + ' startet nicht ' + pair); continue; } await again(m + ' ' + pair);
      }
    }
    ok(`${nm}: jeder Regel-Knopf in „Spielen“ kommt wieder (${n})`, !bad.length && n > 60, bad.slice(0, 4).join(' || ').slice(0, 900)); bad.length = 0; n = 0;
    // jede Trainings-Einstellung
    for (const [id, sets] of [['x01', ['start=501', 'start=301']], ['doubles', ['mode=atc', ...['D1', 'D20', 'BULL'].flatMap(d => [15, 30, 60].map(x => `mode=drill|target=${d}|darts=${x}`))]], ['bobs', ['']], ['checkout', ['mode=ladder', ...['2-40', '41-80', '61-100', '101-170'].map(r => 'mode=random|range=' + r)]], ['score100', ['target=20|visits=10', 'target=19|visits=33', 'target=20|visits=33']]])
      for (const s of sets) { await p.evaluate(({ id, s }) => { T.go('train'); T.ACT.setup(id); for (const a of s.split('|').filter(Boolean)) T.ACT.setOpt(a); T.ACT.setupGo(); }, { id, s }); await again(id + ' ' + s); }
    ok(`${nm}: jede Trainings-Einstellung kommt wieder (${n})`, !bad.length && n === 21, bad.slice(0, 4).join(' || ').slice(0, 900)); bad.length = 0;
    // Reihenfolge: ich nicht vorn, Bots mit eigenem Niveau und doppelte Bots, acht Spieler; Bot-Leiter alle Stufen
    const pid = await p.evaluate(() => T.createProfile('Kim'));
    for (const m of ['x01', 'cricket', 'killer', 'score100']) { await p.evaluate(({ m, pid }) => { T.openMatchSetup('mp'); const s = T.getMPS(); s.gm = m; const B = (a, my) => T.mkBotPlayer(a, my ? 21.5 : null, my); s.players = [{ nm: 'Robin', k: 'guest' }, B(60), { nm: 'Kim', k: 'prof', pid }, { nm: 'Alex', k: 'me' }, B(60), B(47.3, true), { nm: '<b>x</b>'.replace(/[<>]/g, ''), k: 'guest' }, { nm: 'Zoë', k: 'guest' }]; T.uniqueBotNames(s.players); s.startMode = 'fix'; T.go('play'); T.startMatchFromSetup(); }, { m, pid }); const x = await p.evaluate(() => T.getG().cfg.players.map(q => q.nm.replace(/ \d$/, '')).join()); await again('Reihenfolge ' + m + ' ' + x); }
    for (let i = 0; i < 6; i++) { await p.evaluate(i => { T.getS().profile.lad = 6; T.startLadder(i); }, i); await again('Leiter ' + i); }
    ok(`${nm}: Reihenfolge der Spieler, Bots, alle Leiter-Stufen`, !bad.length, bad.slice(0, 3).join(' || ').slice(0, 900));
    // Doppel-Tipp auf „Nochmal“ trägt im Spiel nichts ein
    for (const m of ['killer', 'cricket', 'bobs', 'atc']) { await p.evaluate(m => { T.openPartySetup(m, true); T.getMPS().players = [{ nm: 'Alex', k: 'me' }, { nm: 'Robin', k: 'guest' }]; T.getMPS().startMode = 'fix'; T.startMatchFromSetup(); T.finishGame(true); T.closeLayer(); T.go('home'); }, m); await wait(p, 350);
      const q = p.locator('.quick-play [data-act="play.last"]'); let hit = 0; for (const y of [560, 680, 730]) { await p.evaluate(() => { if (T.getG()) T.finishGame(true); T.closeLayer(); T.go('home'); }); await wait(p, 350); await p.evaluate(y => { const r = document.querySelector('.quick-play [data-act="play.last"]').getBoundingClientRect(); document.querySelector('#view').scrollTop += r.top + r.height / 2 - y; }, y);   // Knopf dort, wo im Spiel die Tasten liegen
        const r = await q.boundingBox(); await p.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2); await p.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2); await wait(p, 60); hit += await p.evaluate(() => T.getG() ? T.getG().events.length + (T.getG().ui.cur || []).length + (T.getG().ui.entry || '').length + document.querySelectorAll('#layer .dlg').length : 99); }
      ok(`${nm}: Doppel-Tipp auf „Nochmal“ (${m}) wirft keinen Dart`, hit === 0, hit); await quit(p); }
    ok(`${nm}: 2 keine Fehler`, !p.errs.length, p.errs.join(' | ')); await p.context().close();
  }

  /* ================= 3. Daten ================= */
  {
    const p = await dev();
    const r = await p.evaluate(() => {
      const bad = [], eq = (n, a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) bad.push(`${n}: ${JSON.stringify(a)} statt ${JSON.stringify(b)}`); }, me = { k: 'me', nm: 'A' }, S = T.getS(), P = S.profile;
      const start = m => { T.openPartySetup(m, true); T.startMatchFromSetup(); T.finishGame(true); T.closeLayer(); };
      // Uhr des anderen Geräts geht vor: das neue Spiel gilt hier und nach dem Abgleich
      const fut = Date.now() + 3 * 864e5; P.lastGame = T.cleanLastGame({ m: 'bobs', players: [me], o: {}, ts: fut }); const A = T.migrate(JSON.parse(JSON.stringify(S))); start('atc'); eq('Uhr: hier', T.lastPlay().m, 'atc');
      const R = T.migrate(JSON.parse(JSON.stringify(A))); R.profile.xp += 5; eq('Uhr: Abgleich', T.merge3(S, R, A).profile.lastGame.m, 'atc'); eq('Uhr: Artifact', T.mergeStates(S, A).profile.lastGame.m, 'atc');
      // Riesige und falsche Zeitpunkte dürfen „zuletzt“ nicht für immer festhalten
      const two = [me, { k: 'guest', nm: 'R' }], lm = ts => ({ vs: 'mp', players: two, start: 501, legs: 3, ts });
      for (const ts of [1e300, 9e15, -5, NaN, Infinity, '7', null, {}]) { eq('ts ' + ts, T.cleanLastGame({ m: 'bobs', players: [me], o: {}, ts }), null); P.lastMatch = T.cleanLastMatch(lm(ts)); P.lastGame = null; if (!P.lastMatch || P.lastMatch.ts !== 0) bad.push('lastMatch ts ' + ts); start('atc'); eq('nach ts ' + ts, T.lastPlay().m, 'atc'); }
      // Unsinn aller Art: migrate() wirft nie, der Rest des Stands bleibt
      const long = 'x'.repeat(1e5), junk = [1, 'x', true, [], {}, [[]], { m: ['bobs'] }, { m: 'bobs' }, { m: 'bobs', players: 'x', ts: 5 }, { m: 'bobs', players: { length: 1, 0: me }, ts: 5 }, { m: 'toString', players: [me], ts: 5 }, { m: 'drill', players: [me], o: { target: ['D8'], darts: 15 }, ts: 5 }, { m: 'drill', players: [me], o: { target: '<img src=x>', darts: 15 }, ts: 5 }, { m: 'droute', players: [me], o: { tpl: 'own', rounds: 5, own: Array(1e4).fill('D1') }, ts: 5 }, { m: 'droute', players: [me], o: { tpl: 'own', rounds: 5, own: 'D1' }, ts: 5 }, { m: 'killer', players: Array(1e4).fill(me), o: { lives: 3 }, ts: 5 }, { m: 'botlad', players: [me], o: { i: -1 }, ts: 5 }, { m: 'botlad', players: [me], o: { i: 1.5 }, ts: 5 }, { m: 'cricket', players: two, o: Object.create({ v: 'std', rounds: 20 }), ts: 5 }, { m: long, players: [me], ts: 5 }];
      const base = JSON.parse(JSON.stringify(A)), want = T.migrate(JSON.parse(JSON.stringify(base))); want.profile.lastGame = null;
      junk.forEach((x, i) => { const d = JSON.parse(JSON.stringify(base)); d.profile.lastGame = x; let z; try { z = T.migrate(d); } catch (e) { bad.push('wirft ' + i); return; } const got = z.profile.lastGame; z.profile.lastGame = null; if (T.canon(z) !== T.canon(want)) bad.push('Rest verändert ' + i); if (i !== 18 && got) bad.push(`angenommen ${i}: ${JSON.stringify(got).slice(0, 80)}`); });
      const f = T.cleanLastGame({ m: 'killer', players: [{ ...me, mail: 'a@b.c', id: 1 }, { k: 'guest', nm: '<img src=x onerror=alert(1)>' + long, fr: 'x', pid: 'main' }], o: { lives: 3, fr: 'x' }, ts: 5, u: 'x' });
      eq('nur bekannte Felder', [Object.keys(f).sort(), Object.keys(f.players[1]).sort(), Object.keys(f.o)], [['m', 'o', 'players', 'startMode', 'ts', 'vs'], ['k', 'nm'], ['lives']]); if (f.players[1].nm.length > 20) bad.push('Name zu lang');
      P.lastMatch = null; P.lastGame = f; T.go('home'); T.go('play', { pick: true }); if (document.querySelector('.last-btn img, .quick-play img')) bad.push('HTML im Namen'); eq('Rundlauf', T.cleanLastGame(JSON.parse(JSON.stringify(f))), f);
      eq('Schlüssel', Object.keys(localStorage).filter(k => k === 'oche.v1').length, 1); return bad;
    });
    ok('Zeitpunkte, Unsinn, HTML, Uhr des anderen Geräts', !r.length, r.join(' | ').slice(0, 1200));
    // Sicherung mit Unsinn im Speicher: App startet
    await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('oche.v1')); s.profile.lastGame = { m: 'killer', players: [null, 5], o: 3, ts: 1e999 }; s.profile.lastMatch = 'x'; localStorage.setItem('oche.v1', JSON.stringify(s)); }); await p.reload(); await wait(p, 400);
    ok('Kaputter Eintrag im Speicher: Start ohne „Nochmal“, Partien da', await p.locator('[data-act="play.last"]').count() === 0 && await p.evaluate(() => T.careerGames() > 0 && T.lastPlay() === null) && !p.errs.length, p.errs.join(' | ')); await p.context().close();
  }

  /* ================= 4. Freund: Freigabe seit Wochen abgelaufen ================= */
  {
    const login = async (p, mail, name) => {
      await p.evaluate(() => { T.closeLayer(); T.go('settings'); }); await wait(p, 330); await tap(p, 'ac.open'); await p.fill('#acMail', mail); await tap(p, 'ac.send'); await until(p, () => T.AC.step === 'code' && !T.AC.busy); await p.fill('#acCode', M.codes[mail].c); await tap(p, 'ac.verify');
      await until(p, () => T.AC.step === 'name' && !T.AC.busy); await p.fill('#acName', name); await tap(p, 'ac.setname'); await until(p, () => T.acOn() && T.AC.step === 'me');
    };
    const p = await dev({ seed: null }); await login(p, 'qa-wirt@example.com', 'QA_Wirt'); let s = await st(p); ok('Konto-Blatt: eigene Ebene', s.layer === 1 && s.i === 2 && calm(s), js(s)); await back(p); s = await st(p); ok('Konto-Blatt: Zurück schließt es', s.layer === 0 && s.r === 'settings' && s.i === 1, js(s));
    const day = 864e5, set = (ts, t) => p.evaluate(({ ts, t }) => { const now = Date.now(); T.closeLayer(); T.go('home'); document.querySelectorAll('.toast').forEach(e => e.remove()); T.frUpd(d => { d.g = { '11111111-1111-4111-8111-111111111111': { n: 'Fritz', t: now + t, o: 0 } }; }); const g = { m: 'killer', vs: 'mp', players: [{ k: 'guest', nm: 'Fritz' }, { k: 'me', nm: 'A' }, { k: 'guest', nm: 'Robin' }], o: { lives: 5 }, startMode: 'fix', ts: now + ts }; T.getS().profile.lastMatch = null; T.getS().profile.lastGame = T.cleanLastGame(g); T.playLast(); const G = T.getG(), tx = (document.querySelector('.toast') || {}).textContent || ''; const res = { g: !!G, fr: G ? G.cfg.players.some(x => x.fr) : T.getMPS().players.some(x => x.fr), ask: /abgelaufen: Fritz/.test(tx), n: Object.keys(T.frLoad().g).length, id: JSON.stringify(T.getS()).includes('11111111-1111') }; if (G) T.finishGame(true); return res; }, { ts, t });
    for (const d of [1, 9, 30, 80]) { const x = await set(-d * day - 36e5, -d * day); ok(`Freigabe seit ${d} Tagen abgelaufen: Hinweis, nicht als berechtigt`, !x.g && !x.fr && x.ask && !x.id, js(x)); }
    let x = await set(-100 * day, -95 * day); ok('Nach 90 Tagen vergessen: normaler Gast', x.g && !x.fr && x.n === 0, js(x)); x = await set(-20 * day, -30 * day); ok('Letztes Spiel schon ohne Freigabe: keine Frage', x.g && !x.fr && !x.ask, js(x)); x = await set(-5000, 36e5); ok('Freigabe gilt: verbunden, keine Kennung im Spielstand', x.g && x.fr && !x.ask && !x.id, js(x));
    const lim = await p.evaluate(() => { const now = Date.now(), u = i => `11111111-1111-4111-8111-${String(i).padStart(12, '0')}`; T.frUpd(d => { d.g = {}; for (let i = 0; i < 100; i++) d.g[u(i)] = { n: 'Freund' + i, t: now - i * 1000 - 1, o: 0 }; for (let i = 100; i < 145; i++) d.g[u(i)] = { n: 'Freund' + i, t: now + 1e6, o: 0 }; }); const g = T.frLoad().g; return [Object.keys(g).length, T.frLive().length]; }); ok('Alte Freigaben begrenzt, gültige bleiben alle', lim[1] === 45 && lim[0] === 45, js(lim));
    ok('4 keine Fehler', !p.errs.length, p.errs.join(' | ')); await p.context().close();
  }

  /* ================= 5. Darstellung ================= */
  for (const [w, h, scheme, loc] of [[320, 568, 'dark', 'de-DE'], [360, 740, 'light', 'de-DE'], [360, 740, 'dark', 'en-GB'], [390, 844, 'light', 'en-GB'], [667, 375, 'light', 'en-GB'], [1180, 820, 'dark', 'de-DE']]) {
    const p = await dev({ vp: { width: w, height: h }, scheme, locale: loc }), bad = [];
    for (const n of [2, 8]) for (const m of ['x01', 'cricket', 'droute']) {
      await p.evaluate(({ m, n }) => { const P = T.getS().profile, pl = [{ k: 'guest', nm: 'WWWWWWWWWWWWWWWWWWWW' }, { k: 'me', nm: 'A' }, ...Array.from({ length: 6 }, (_, i) => ({ k: 'guest', nm: 'Bartholomäus-Maxi ' + i }))].slice(0, n), ts = Date.now(); P.name = 'MMMMMMMMMMMMMMMMMMMM'; P.lastMatch = P.lastGame = null; if (m === 'x01') P.lastMatch = T.cleanLastMatch({ players: pl, start: 701, dOut: 'off', dIn: 'on', fmt: 'bo', legs: 7, sets: 5, ts }); else P.lastGame = T.cleanLastGame({ m, players: pl.slice(0, 4), o: m === 'droute' ? { tpl: 'own', rounds: 20, own: ['D16', 'D18', 'D14', 'D12', 'D10', 'BULL'] } : { v: 'ct', rounds: 25 }, ts }); }, { m, n });
      for (const r of ['home', 'play']) {
        await p.evaluate(r => T.go(r, { pick: true }), r); await wait(p, 60);
        const x = await p.evaluate(() => { const o = [], v = document.querySelector('#view'), b = document.querySelector('.last-btn') || document.querySelector('.quick-play'); if (!b) return ['fehlt']; b.scrollIntoView({ block: 'center' }); if (document.documentElement.scrollWidth > innerWidth + 1 || v.scrollWidth > v.clientWidth + 1) o.push('breit'); for (const e of [b, ...b.querySelectorAll('button')]) if (e.matches('button')) { if (e.scrollWidth > e.clientWidth + 1) o.push('Text ragt raus: ' + e.textContent.slice(0, 20)); const q = e.getBoundingClientRect(); if (q.height < 44) o.push('klein'); } return o; }); if (x.length) bad.push(`${m}/${n}/${r}: ${x.join()}`);
        if (m === 'x01' && n === 8) await p.screenshot({ path: SHOT + `karte-${w}-${scheme}-${r}.png` });
      }
    }
    ok(`Karte ${w}×${h} ${scheme} ${loc}, lange Namen`, !bad.length && !p.errs.length, bad.concat(p.errs).join(' | ')); await p.context().close();
  }

  /* ================= 6. Artifact ================= */
  { const h = fs.readFileSync(path.join(DEV, 'dist/artifact.html'), 'utf8'), no = [/\b(?:window\.)?(?:alert|confirm|prompt)\(/, /<a [^>]*download/, /getUserMedia|SpeechRecognition/, /supabase/i, /\bfr(?:Load|Host|Hash|LastOff)\b/, /\bac(?:Sync|Open|Rest)\b/, /qrSvg|QR-Code/, /\bBK\b|\bbk(?:Sync|Pop|Now|Go|Start)\b/, /history\.(?:back|go|pushState)/, /Zurück-Taste|back button/i, /<\/?pwa>/].filter(x => x.test(h)); ok('Artifact: nichts Verbotenes, keine Reste der Zurück-Taste', !no.length, no.join(' ')); }

  await b.close(); M.close && M.close();
  console.log(R.join('\n')); const bad = R.filter(x => x.startsWith('FAIL')).length; console.log(`${R.length - bad} von ${R.length} Prüfungen bestanden`); process.exit(bad ? 1 : 0);
})().catch(e => { console.log(R.join('\n')); console.log('ABBRUCH ' + e.stack); process.exit(1); });
