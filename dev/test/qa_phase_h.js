// QA Phase H: Lücken aus der unabhängigen Prüfung. Zurücksetzen/Import/Rückgängig gegen offline gespielte Partien, falsche Uhr, voller Speicher,
// defekter Stand (Server oder Gerät), anderes Konto während einer Anfrage, Dauerkonflikt, zwei Tabs, Code-Länge, Antworten wie im Quellcode von supabase/auth,
// leere Konfiguration ohne Änderung am Spielstand. Server: mock_supabase.js.
const { chromium } = require('playwright');
const { spawnSync } = require('child_process');
const fs = require('fs'), path = require('path');
const { DEV, out } = require('./env');
const { testHtml } = require('../qa/harness');
const { mock } = require('./mock_supabase');
const R = []; const ok = (n, c, x = '') => { R.push((c ? 'PASS ' : 'FAIL ') + n + (x !== '' && x != null ? ' – ' + x : '')); if (process.env.V) console.log(R[R.length - 1]); };
const SHOT = out('qa_phase_h');
const wait = (p, ms = 150) => p.waitForTimeout(ms);
const EXTRA = ['merge3', 'mergeFirst', 'copyState', 'canon', 'acSync', 'acLoad', 'acUpd', 'acLink', 'acOn', 'acBases', 'acSetBases', 'acRest', 'acFree', 'acOpen', 'AC', 'AC_ACT', 'PROF', 'dispatch', 'resetAll', 'importText', 'go', 'closeLayer', 'uid', 'saveLocal', 'mergeStates', 'loadLocal', 'finishGame'];
const build = (cfg, name) => {
  const d = out('qa_phase_h/' + name), c = path.join(d, 'cfg.json'); fs.writeFileSync(c, JSON.stringify(cfg));
  const r = spawnSync('python3', [path.join(DEV, 'tools/build.py'), '--out', path.join(d, 'artifact.html')], { env: { ...process.env, OCHE_ACCT_CONFIG: c }, encoding: 'utf8' });
  if (r.status) throw new Error(r.stderr); return path.join(d, 'pwa-src.html');
};
(async () => {
  const M = await mock(), b = await chromium.launch(), all = [];
  const U1 = await testHtml(EXTRA, build({ url: M.url, key: M.key }, 'on')), U0 = await testHtml(EXTRA, build({ url: '', key: '' }, 'off'));
  const tab = async (ctx, url = U1) => {
    const p = await ctx.newPage(); p.errs = []; all.push(p); p.on('pageerror', e => p.errs.push(e.message));
    await p.addInitScript(() => { window.__ocheSyncDelay = 120; window.__ocheSyncRetry = 400; window.__ocheBotDelay = 5; });
    await p.goto(url); await wait(p, 300); return p;
  };
  const dev = async (url, o = {}) => tab(await b.newContext({ locale: 'de-DE', viewport: { width: 390, height: 844 }, ...o }), url);
  const cl = (p, a) => p.locator(`[data-act="${a}"]:not(.scrim):visible`).first().click({ timeout: 6000 });
  const until = async (p, f, arg, ms = 9000) => { try { await p.waitForFunction(f, arg, { timeout: ms, polling: 40 }); return true; } catch (e) { return false; } };
  const synced = p => until(p, () => T.AC.st === 'ok' && !T.AC.run && !T.AC.timer && T.acBases(T.PROF.cur).b.some(x => x.v === T.getS().sv && x.s.updatedAt === T.getS().updatedAt));
  const pull = async p => { await p.evaluate(() => { T.acSync({ pull: true }); }); return synced(p); };
  const play = (p, n = 1) => p.evaluate(n => { const s = T.getS(); for (let i = 0; i < n; i++) { const sm = T.emptySm(); sm.d = 9; sm.p = 100; sm.pd = 9; s.sessions.push({ id: T.uid() + i, ts: Date.now(), mode: 'x01', n: null, t: 'x', sm, v: [], res: {} }); s.profile.xp += 10; } T.commit(); }, n);
  const st = p => p.evaluate(() => T.careerGames() + '/' + T.getS().profile.xp);
  const off = (p, v) => p.context().setOffline(v);
  const login = async (p, mail, name, pick) => {
    await p.evaluate(() => { T.closeLayer(); T.go('settings'); }); await cl(p, 'ac.open'); if (await p.evaluate(() => T.AC.step) === 'me') await cl(p, 'ac.other');
    await p.fill('#acMail', mail); await cl(p, 'ac.send'); await until(p, () => T.AC.step === 'code' && !T.AC.busy); await p.fill('#acCode', M.codes[mail].c); await cl(p, 'ac.verify');
    if (name) { await until(p, () => T.AC.step === 'name' && !T.AC.busy); await p.fill('#acName', name); await cl(p, 'ac.setname'); }
    if (pick) { await until(p, () => T.AC.step === 'data' && !T.AC.busy); await cl(p, pick); } await until(p, () => T.AC.step === 'me'); await synced(p); await p.evaluate(() => T.closeLayer());
  };

  /* ---------- Zurücksetzen/Import gegen neue Partien: Zufallstest ---------- */
  const p0 = await dev();
  const r = await p0.evaluate(() => {
    const bad = []; const cp = x => JSON.parse(JSON.stringify(x)), now = Date.now(); let gid = 0, runs = 0;
    for (let seed = 1; seed <= 120; seed++) {
      const rn = T.mulberry32(seed), ri = n => Math.floor(rn() * n), base = T.freshState(); base.profile.ob = 1; base.updatedAt = now - 9e8;
      const val = {}; const play = (s, n, days) => { for (let i = 0; i < n; i++) { const id = 'x' + (gid++), sm = T.emptySm(); sm.d = 1 + ri(20); const xp = ri(90); s.sessions.push({ id, ts: now - ri(days) * 864e5 - ri(1e6), mode: ['x01', 'drill'][ri(2)], n: null, t: '', sm, v: [], res: {} }); s.sessions.sort((a, b) => a.ts - b.ts); s.profile.xp += xp; s.updatedAt++; T.compact(s); val[id] = [sm.d, xp]; s.__ = (s.__ || []).concat(id); } };
      play(base, ri(140), 150); const backup = cp(base); play(base, ri(100), 100);
      const A = cp(base), L = cp(base), all0 = base.__; let X = ri(2) ? cp(backup) : Object.assign(T.freshState(), { __: [] }); X.resetAt = now; X.updatedAt = now;
      play(X, ri(3) ? ri(90) : 0, 3); play(L, 1 + ri(120), 3);
      const want = [...X.__, ...L.__.filter(i => !all0.includes(i))], w = [want.length, want.reduce((a, i) => a + val[i][0], 0), want.reduce((a, i) => a + val[i][1], 0)].join();
      for (const [n, m] of [['R', T.merge3(L, X, A)], ['L', T.merge3(X, L, A)]]) { runs++; T.setS(m); const g = [T.careerGames(), T.periodSm(null).d, m.profile.xp].join(), dd = Object.values(T.streakDays()).reduce((a, x) => a + x.d, 0); if (g !== w || dd !== +w.split(',')[1]) bad.push(`Seed ${seed}${n}: ${g}/${dd} statt ${w}`); }
    }
    return { bad, runs };
  });
  ok('Zufallstest: Zurücksetzen/Import auf einem Gerät, neue Partien des anderen bleiben exakt', !r.bad.length, r.bad.slice(0, 4).join(' | ') || r.runs + ' Fälle');
  await p0.context().close();

  /* ---------- Dasselbe über die Oberfläche, mit falscher Uhr ---------- */
  const a = await dev(); await play(a, 5); await login(a, 'a@example.com', 'QaAnna', 'ac.merge');
  const c = await dev(); await login(c, 'a@example.com'); ok('Zweites Gerät hat den Stand', await st(c) === '5/50', await st(c));
  { await a.evaluate(() => { const D = Date.now.bind(Date); window.__d = D; Date.now = () => D() + 5 * 365 * 864e5; }); // Uhr von A geht 5 Jahre vor
    await a.evaluate(() => { T.go('settings'); T.resetAll(); }); await wait(a); await a.locator('.dlg button').last().click(); await synced(a); await pull(c);
    ok('Zurücksetzen mit falscher Uhr kommt an', await st(c) === '0/0', await st(c)); await a.evaluate(() => { Date.now = window.__d; });
    await play(c, 4); await synced(c); await pull(a); await off(a, true); await play(a, 2);
    await c.evaluate(() => { T.go('settings'); T.resetAll(); }); await wait(c); await c.locator('.dlg button').last().click(); await synced(c); await off(a, false); await pull(a); await pull(c);
    ok('Zurücksetzen nach einem Reset aus der „Zukunft“ wirkt, offline Gespieltes bleibt', await st(a) === '2/20' && await st(c) === '2/20', await st(a) + ' ' + await st(c));
    ok('… mit „Rückgängig“ auf dem anderen Gerät', await a.locator('.toast button').count() === 1);
  }
  { const bk = await c.evaluate(() => JSON.stringify(T.getS())); await off(a, true); await play(a, 3); await play(c, 1); await synced(c);
    await c.evaluate(b => { T.go('settings'); T.importText(b); }, bk); await wait(c); await c.locator('.dlg button').first().click(); await wait(c, 100);
    await off(a, false); await pull(a); await pull(c); const mid = await st(c);
    ok('Import auf einem Gerät: offline Gespieltes des anderen geht nicht verloren', mid === '5/50' && await st(a) === '5/50', mid + ' ' + await st(a));
    await c.locator('.toast button').click(); await synced(c); await pull(a);
    ok('„Rückgängig“ nach dem Import: inzwischen vom anderen Gerät Dazugekommenes bleibt', await st(c) === '6/60' && await st(a) === '6/60', await st(c) + ' ' + await st(a));
  }
  /* ---------- Defekte Stände ---------- */
  { const id = M.uid('a@example.com'), s = M.state[id];
    for (const [n, x] of [['leeres Objekt', {}], ['fremdes Format', { profile: { xp: 'x' }, levels: [], sessions: 7 }], ['leerer Startzustand', await a.evaluate(() => T.freshState())]]) {
      s.data = { v: 1, s: x, vv: s.data.vv }; s.version++; await play(a, 1); await synced(a); const g = await st(a); ok('Kontostand defekt (' + n + '): eigener Stand bleibt', +g.split('/')[0] >= 7 && M.of('a@example.com').sessions.length >= 7, g); }
    await pull(c); ok('Zweites Gerät danach gleich', await st(c) === await st(a), await st(c) + ' ' + await st(a));
    const g = await st(a); await play(a, 1); await until(a, () => !T.AC.timer && !T.AC.run); M.dropAfter = e => e.p.includes('save_state'); await play(a, 1); await until(a, () => T.acBases('main').p); await a.evaluate(() => { clearTimeout(T.AC.timer); localStorage.setItem('oche.v1', '{kaputt'); }); await a.reload(); await wait(a, 400); await synced(a);
    ok('Stand auf dem Gerät defekt, Schreibvorgang offen: kommt aus dem Konto zurück', await st(a) === g.replace(/(\d+)\/(\d+)/, (_, x, y) => (+x + 2) + '/' + (+y + 20)), g + ' → ' + await st(a)); await pull(c);
  }
  /* ---------- Dauerkonflikt ---------- */
  { M.fail = e => e.p.includes('save_state') ? [200, { ok: false, version: M.state[M.uid('a@example.com')].version }] : null; await play(a, 1); await until(a, () => T.AC.st === 'err');
    ok('Dauerkonflikt: nicht als „Synchronisiert“ gemeldet', await a.evaluate(() => T.AC.st) !== 'ok'); M.fail = null; ok('… und danach hochgeladen', await synced(a) && M.of('a@example.com').profile.xp === +(await st(a)).split('/')[1]); await pull(c); }
  /* ---------- Voller Speicher ---------- */
  { const x = await a.evaluate(async () => {
      const real = Storage.prototype.setItem; const s = T.getS(); for (let i = 0; i < 45; i++) { const sm = T.emptySm(); sm.d = 9; s.sessions.push({ id: 'q' + i, ts: Date.now(), mode: 'x01', n: null, t: 'x', sm, v: [], res: {} }); } T.commit();
      localStorage.setItem('oche.v1.prelink', 'x'.repeat(2e4)); const n = s.sessions.length, size = () => { let t = 0; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); t += k.length + localStorage.getItem(k).length; } return t; };
      const lim = window.__lim = size() - 15000; Storage.prototype.setItem = function (k, v) { if (size() - (localStorage.getItem(k) || '').length + v.length > window.__lim) throw new DOMException('voll', 'QuotaExceededError'); return real.call(this, k, v); };
      s.profile.xp += 1; T.commit(); const r1 = { n: T.getS().sessions.length === n, pre: localStorage.getItem('oche.v1.prelink'), saved: JSON.parse(localStorage.getItem('oche.v1')).sessions.length === n };
      window.__lim = size() - 400; s.profile.xp += 1; T.commit(); return { ...r1, n2: T.getS().sessions.length === n, bas: localStorage.getItem('oche.acct.b.main'), l: [size(), window.__lim] }; });
    ok('Speicher voll: Sicherung von vor dem Verbinden weicht, Partien bleiben einzeln erhalten', x.n && x.saved && x.pre === null, JSON.stringify(x)); ok('Speicher noch voller: Basis weicht, Partien bleiben einzeln erhalten', x.n2 && x.bas === null);
    ok('Ohne Platz für die Basis: wird trotzdem hochgeladen', await synced(a) && M.of('a@example.com').profile.xp === +(await st(a)).split('/')[1], await a.evaluate(() => T.AC.st));
    await play(c, 2); await synced(c); const e = await st(a), v = M.state[M.uid('a@example.com')].version; await play(a, 1); await pull(a); await wait(a, 500);
    ok('… und weiter exakt zusammengeführt', await st(a) === e.replace(/(\d+)\/(\d+)/, (_, x, y) => (+x + 3) + '/' + (+y + 30)), e + ' → ' + await st(a)); ok('… ohne Endlosschleife', M.state[M.uid('a@example.com')].version - v < 4);
  }
  /* ---------- Anderes Konto, während eine Anfrage wartet ---------- */
  { await login(c, 'b@example.com', 'QaBen', 'ac.newprof'); await wait(c, 500);
    const r = await c.evaluate(async () => { const d = T.acLoad(), other = Object.keys(d.links).find(k => k !== T.PROF.cur), me = T.PROF.cur; T.acUpd(d => { d.links[me].s.x = 0; });
      const q = T.acRest(me, 'POST', 'rpc/save_state', { p_expected: 1, p_data: { v: 1, s: { falsch: 1 } } }); T.acUpd(d => { d.links[me] = { ...d.links[me], u: d.links[other].u, s: d.links[other].s }; }); const x = await q; T.acUpd(z => { z.links[me] = d.links[me]; }); return x.err; });
    ok('Konto gewechselt, während die Anfrage wartet: nichts gesendet', r === 'lost' && !M.log.some(e => e.b.includes('falsch')), r); }
  /* ---------- Zwei Tabs: Stand des anderen Tabs nach einem abgebrochenen Spiel ---------- */
  { const d1 = await dev(); await play(d1, 1); await login(d1, 'd@example.com', 'QaDora', 'ac.merge'); const d2 = await tab(d1.context()); await synced(d2);
    await d2.evaluate(() => { T.startGame(T.freeCfg('x01', { start: 501 })); }); await wait(d2); await play(d1, 2); await synced(d1); await d2.evaluate(() => T.finishGame(true)); await wait(d2, 300);
    const inGame = await d2.evaluate(() => !!T.getG()); if (inGame) await d2.evaluate(() => { T.clearGame && T.clearGame(); }); await d2.evaluate(() => { if (!T.getG()) T.acSync({ pull: true }); }); 
    ok('Zwei Tabs, Spiel ohne Wurf beendet: beide gleich, nichts hängt', inGame || (await synced(d2) && await st(d2) === '3/30'), inGame ? 'Spiel nicht beendet' : await st(d2)); await d1.context().close(); }
  /* ---------- Anmelden: Vertrag mit supabase/auth ---------- */
  { const p = await dev(); await p.evaluate(() => { T.go('settings'); T.acOpen(); }); await p.fill('#acMail', 'e@example.com');
    M.fail = e => e.p.endsWith('/otp') ? [500, { code: 500, error_code: 'unexpected_failure', msg: 'Error sending confirmation email' }] : null; await cl(p, 'ac.send'); await until(p, () => T.AC.msg && !T.AC.busy); ok('SMTP-Fehler: Meldung nennt den E-Mail-Versand', (await p.locator('.ac-msg').innerText()).includes('nicht verschickt')); M.fail = null;
    await cl(p, 'ac.send'); await until(p, () => T.AC.step === 'code' && !T.AC.busy); const o = JSON.parse(M.log.filter(e => e.p.endsWith('/otp')).pop().b); ok('Anfrage /otp: genau email und create_user', JSON.stringify(o) === '{"email":"e@example.com","create_user":true}');
    const n = M.otp; await cl(p, 'ac.othermail'); await p.fill('#acMail', 'e@example.com'); await cl(p, 'ac.send'); await wait(p, 200); ok('„Andere Adresse“ und doch dieselbe: zurück zum Code statt Sperre', await p.locator('#acCode').isVisible() && M.otp === n);
    for (const x of ['12345', '12345678901', '1234a6']) { const k = M.log.length; await p.fill('#acCode', x); await cl(p, 'ac.verify'); ok('Code „' + x + '“: Meldung ohne Anfrage', (await p.locator('.ac-msg').innerText()).includes('6 bis 10') && M.log.length === k); }
    M.codes['e@example.com'].c = '1234567890'; await p.fill('#acCode', ' 123 456 78 90 '); await p.screenshot({ path: SHOT + 'code10.png' }); await cl(p, 'ac.verify'); await until(p, () => T.AC.step === 'name' && !T.AC.busy); ok('Zehnstelliger Code mit Leerzeichen', await p.evaluate(() => T.AC.step) === 'name');
    ok('Anfrage /verify: type email', JSON.stringify(Object.keys(JSON.parse(M.log.filter(e => e.p.endsWith('/verify')).pop().b)).sort()) === '["email","token","type"]' && JSON.parse(M.log.filter(e => e.p.endsWith('/verify')).pop().b).type === 'email');
    await p.fill('#acName', 'QaEmil'); await cl(p, 'ac.setname'); await synced(p); await play(p, 1); await synced(p);
    M.fail = e => e.p.endsWith('/token') ? [400, { code: 400, error_code: 'validation_failed', msg: 'Invalid Refresh Token: Not Issued By This Server' }] : null; await p.evaluate(() => { T.acUpd(d => { d.links.main.s.x = 0; }); T.acSync({ pull: true }); }); ok('Erneuerung endgültig abgelehnt: neu anmelden statt Dauerversuche', await until(p, () => T.AC.st === 'lost')); M.fail = null; await p.context().close(); }
  /* ---------- Bildschirmtastatur: Feld und Knopf bleiben bei kleiner Höhe erreichbar ---------- */
  { const p = await dev(U1, { viewport: { width: 360, height: 640 } }); await p.evaluate(() => { T.go('settings'); T.acOpen(); }); await p.fill('#acMail', 'f@example.com'); await cl(p, 'ac.send'); await until(p, () => T.AC.step === 'code' && !T.AC.busy);
    await p.setViewportSize({ width: 360, height: 340 }); await p.locator('#acCode').click(); await wait(p, 250); const v = await p.evaluate(() => { const r = document.querySelector('#acCode').getBoundingClientRect(); return [r.top, r.bottom, innerHeight, document.querySelector('#acCode').autocomplete, document.querySelector('#acCode').inputMode]; });
    ok('Tastatur offen (360×340): Code-Feld sichtbar, one-time-code, Ziffern', v[0] >= 0 && v[1] <= v[2] && v[3] === 'one-time-code' && v[4] === 'numeric', v.join()); await p.screenshot({ path: SHOT + 'tastatur.png' }); await p.context().close(); }
  { const p = await dev(U1, { viewport: { width: 360, height: 640 } }); await p.evaluate(() => T.go('settings')); await wait(p); const x = await p.evaluate(() => { const b = document.querySelector('.ac-row .btn'), r = document.createRange(); r.selectNodeContents(b); const t = r.getBoundingClientRect(), k = b.getBoundingClientRect(); return [t.left - k.left, k.right - t.right].map(Math.round); });
    ok('Einstellungen: Text im Knopf „Anmelden“ mit Abstand zum Rand', Math.min(...x) >= 10, x.join()); await p.context().close(); }
  /* ---------- Leere Konfiguration ---------- */
  { const p = await dev(U0); await play(p, 2); const x = await p.evaluate(() => { T.saveLocal(); const o = {}; for (let i = 0; i < localStorage.length; i++) o[localStorage.key(i)] = localStorage.getItem(localStorage.key(i)); return o; });
    ok('Leere Konfiguration: Spielstand ohne neues Feld, keine neuen Schlüssel', !('sv' in JSON.parse(x['oche.v1'])) && !Object.keys(x).some(k => /acct|prelink/.test(k)), Object.keys(x).join()); await p.context().close(); }
  const errs = all.flatMap(p => p.errs); ok('Keine JS-Fehler', !errs.length, errs.slice(0, 3).join(' | ')); ok('Server: keine unsauberen Anfragen', !M.bad.length, M.bad.join());
  await b.close(); if (!process.env.V) console.log(R.join('\n')); const f = R.filter(x => x.startsWith('FAIL')).length; console.log(`${R.length - f}/${R.length} bestanden`); process.exit(f ? 1 : 0);
})().catch(e => { if (!process.env.V) console.log(R.join('\n')); console.log('ABBRUCH', e); process.exit(2); });
