// Phase H (H1/H2): Konto nur in der PWA. Build-Schutz, leere Konfiguration, Anmelden mit Fehlerfällen, Benutzername, Token-Erneuerung (Tabs),
// Drei-Wege-Abgleich (Zufallstest gegen Nachrechnung), zwei Geräte parallel, offline, Konflikt, verlorene Antwort, erster Login mit Bestand,
// anderes Konto, laufende Partie, Korrektur, Zurücksetzen, Abmelden, Löschen, Layout DE/EN.
// Server: Nachbau in mock_supabase.js. SQL und RLS prüft sql_konten.sh gegen ein echtes PostgreSQL.
const { chromium } = require('playwright');
const { spawnSync } = require('child_process');
const fs = require('fs'), path = require('path');
const { DEV, REPO, out } = require('./env');
const { testHtml } = require('../qa/harness');
const { mock, KEY } = require('./mock_supabase');
const DEMO = require('../qa/demo');
const R = []; const ok = (n, c, x = '') => { R.push((c ? 'PASS ' : 'FAIL ') + n + (x !== '' && x != null ? ' – ' + x : '')); if (process.env.V) console.log(R[R.length - 1]); };
const SHOT = out('phase_h');
const wait = (p, ms = 150) => p.waitForTimeout(ms);
const EXTRA = ['merge3', 'mergeFirst', 'independent', 'copyState', 'canon', 'acSync', 'acLoad', 'acUpd', 'acLink', 'acOn', 'acBases', 'acToken', 'acRest', 'acOpen', 'acHtml', 'acT', 'AC', 'AC_ACT', 'ACCT_ON', 'I18N', 'NEWS_VER', 'newsHtml', 'PROF', 'switchProfile', 'finishGame',
  'dispatch', 'resultFix', 'resetAll', 'importText', 'exportBackup', 'toast', 'go', 'closeLayer', 'errLog', 'applyLang', 'applyTheme', 'chooseLang', 'acClean', 'acPayload', 'takeOtherTab', 'openSheet', 'uid', 'stashBackup'];
const build = (cfg, name) => {
  const d = out('phase_h/' + name), c = path.join(d, 'cfg.json'); fs.writeFileSync(c, typeof cfg === 'string' ? cfg : JSON.stringify(cfg));
  const r = spawnSync('python3', [path.join(DEV, 'tools/build.py'), '--out', path.join(d, 'artifact.html')], { env: { ...process.env, OCHE_ACCT_CONFIG: c }, encoding: 'utf8' });
  return { rc: r.status, err: r.stderr + r.stdout, pwa: path.join(d, 'pwa-src.html'), art: path.join(d, 'artifact.html') };
};
const jwt = role => 'eyJhbGciOiJIUzI1NiJ9.' + Buffer.from(JSON.stringify({ role })).toString('base64url') + '.c2ln';

(async () => {
  const M = await mock();
  const b = await chromium.launch();
  /* ================= Build ================= */
  const good = 'https://abcdefghijklmnopqrst.supabase.co';
  for (const [n, c, w] of [['sb_secret', { url: good, key: 'sb_secret_abc' }, 'GEHEIM'], ['service_role-JWT', { url: good, key: jwt('service_role') }, 'GEHEIM'], ['geheimer Schlüssel im falschen Feld', { url: jwt('service_role'), key: '' }, 'GEHEIM'], ['fremder Schlüssel', { url: good, key: 'abc' }, 'Publishable'],
    ['nur URL', { url: good, key: '' }, 'Publishable'], ['falsche Adresse', { url: 'http://evil.example', key: KEY }, 'url'], ['kaputtes JSON', '{', 'nicht lesbar'], ['zusätzliches Feld', { url: good, key: KEY, x: '1' }, 'erlaubt']]) {
    const r = build(c, 'bad'); ok('Build bricht ab: ' + n, r.rc !== 0 && r.err.includes(w) && !r.err.includes(c.key || '~'), r.err.trim().slice(0, 110));
  }
  ok('Build: Publishable Key und alter anon-Schlüssel gehen', build({ url: good + '/', key: KEY }, 'good').rc === 0 && build({ url: good, key: jwt('anon') }, 'good').rc === 0);
  const B1 = build({ url: M.url, key: M.key }, 'on'), B0 = build({ url: '', key: '' }, 'off');
  ok('Build mit Testserver', B1.rc === 0 && B0.rc === 0, B1.err.trim().slice(0, 80));
  for (const [n, f] of [['mit', B1.art], ['ohne', B0.art]]) { const h = fs.readFileSync(f, 'utf8'); ok(`Artifact (${n} Konfiguration): kein Konto-Code`, !/supabase|sb_publishable|acSync|ACCT_|oche\.acct|merge3|'ac\.|\.ac-/i.test(h), (h.match(/supabase|sb_publishable|acSync|ACCT_|oche\.acct|merge3|'ac\.|\.ac-/i) || [])[0]); }
  { const c = JSON.parse(fs.readFileSync(path.join(DEV, 'src/config.json'), 'utf8')); ok('Repo: Konfiguration enthält nur url und key', Object.keys(c).join() === 'url,key'); 
    const s = fs.readFileSync(path.join(DEV, 'src/account.js'), 'utf8'); ok('Client: keine fremde Bibliothek, kein CDN', !/import\(|<script|https?:\/\//.test(s)); }

  const URL1 = await testHtml(EXTRA, B1.pwa), URL0 = await testHtml(EXTRA, B0.pwa), URL1I = await testHtml(EXTRA, B1.pwa, { intro: true });
  const all = [];
  const dev = async (o = {}) => {
    const ctx = await b.newContext({ locale: o.locale || 'de-DE', viewport: o.vp || { width: 390, height: 844 }, deviceScaleFactor: 1, colorScheme: o.scheme || 'dark', reducedMotion: o.vp ? 'reduce' : 'no-preference', acceptDownloads: true });
    const p = await tab(ctx, o); return p;
  };
  const tab = async (ctx, o = {}) => {
    const p = await ctx.newPage(); p.errs = []; p.net = []; all.push(p);
    p.on('pageerror', e => p.errs.push(e.message)); p.on('request', r => { if (!r.url().startsWith((o.url || URL1).slice(0, 22)) && !/^https:\/\/fonts\.(googleapis|gstatic)\.com\/|^(blob|data):/.test(r.url())) p.net.push(r.url()); });
    await p.addInitScript(o => { window.__ocheSyncDelay = o.delay || 120; window.__ocheSyncRetry = 400; window.__ocheBotDelay = 5; }, { delay: o.delay });
    await p.goto(o.url || URL1); await wait(p, 300);
    return p;
  };
  const cl = (p, a) => p.locator(`[data-act="${a}"]:not(.scrim):visible`).first().click({ timeout: 6000 });
  const S = p => p.evaluate(() => T.getS());
  const until = async (p, f, arg, ms = 8000) => { try { await p.waitForFunction(f, arg, { timeout: ms, polling: 40 }); return true; } catch (e) { return false; } };
  const synced = p => until(p, () => T.AC.st === 'ok' && !T.AC.run && !T.AC.timer && T.acBases(T.PROF.cur).b.some(x => x.v === T.getS().sv && x.s.updatedAt === T.getS().updatedAt));
  const pull = async p => { await p.evaluate(() => T.acSync({ pull: true })); return synced(p); };
  const step = p => p.evaluate(() => T.AC.step);
  const toStep = (p, s) => until(p, s => T.AC.step === s && !T.AC.busy, s);
  const seed = async (p, o = {}) => { await p.evaluate(DEMO, o); await p.reload(); await wait(p, 300); };
  /* Partien direkt in den Stand schreiben, wie finishGame es tut */
  const play = (p, n = 1, o = {}) => p.evaluate(([n, o]) => { const s = T.getS(); for (let i = 0; i < n; i++) {
    const sm = T.emptySm(); sm.d = 9; sm.p = 100; sm.pd = 9; const id = T.uid() + i;
    s.sessions.push({ id, ts: Date.now(), mode: o.mode || 'x01', n: null, t: 'x', sm, v: [], res: { value: 50, stars: null, passed: null, label: '', ab: 0 } }); s.profile.xp += 10;
    if (o.guest) { const g = s.vs.guests[o.guest] || (s.vs.guests[o.guest] = { n: 0, w: 0, p: 0, d: 0, hw: 0, hl: 0, ts: 0 }); g.n++; g.hw++; g.ts = Date.now(); const h = s.vsg.guests[o.guest] || (s.vsg.guests[o.guest] = { m: {}, ts: 0 }); (h.m.bobs || (h.m.bobs = [0, 0, 0]))[0]++; const k = s.vs.bots['60'] || (s.vs.bots['60'] = { w: 0, l: 0 }); k.l++; }
  } T.commit(); }, [n, o]);
  const games = p => p.evaluate(() => T.careerGames());
  const login = async (p, mail, o = {}) => {
    await p.evaluate(() => { T.closeLayer(); T.go('settings'); }); await cl(p, 'ac.open');
    if (await step(p) === 'me') await cl(p, 'ac.other'); if (await step(p) === 'code') await cl(p, 'ac.othermail');
    await p.fill('#acMail', mail); await cl(p, 'ac.send'); await toStep(p, 'code');
    await p.fill('#acCode', M.codes[mail].c); await cl(p, 'ac.verify');
    if (o.name) { await toStep(p, 'name'); await p.fill('#acName', o.name); await cl(p, 'ac.setname'); }
    await until(p, () => ['data', 'me', 'else'].includes(T.AC.step) && !T.AC.busy);
    if (o.pick) { await cl(p, o.pick); await until(p, () => T.acOn() && !T.acLoad().t); }
    if (o.pick !== null && await step(p) !== 'data') await synced(p);
  };
  const noTok = async (p, n) => { const x = await p.evaluate(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); o[k] = localStorage.getItem(k); } return o; });
    const t = JSON.parse(x['oche.acct'] || '{}'), sec = []; for (const l of Object.values(t.links || {}).concat(t.t || [])) if (l && l.s) sec.push(l.s.a, l.s.r);
    ok(n, sec.length > 0 && Object.entries(x).every(([k, v]) => k === 'oche.acct' || !sec.some(s => v.includes(s))) && M.log.every(e => !e.p.includes('save_state') || !/access_token|refresh_token|"at\./.test(e.b))); };

  /* ================= Leere Konfiguration ================= */
  {
    const p = await dev({ url: URL0 }); await seed(p);
    for (const r of ['home', 'settings', 'stats', 'train', 'play', 'path']) await p.evaluate(r => T.go(r), r);
    await p.evaluate(() => { T.go('settings'); T.commit(); T.acSync({ pull: true }); T.acOpen(); T.AC_ACT['ac.send'](); }); await wait(p, 500);
    const h = await p.evaluate(() => document.querySelector('#view').innerHTML + document.querySelector('#layer').innerHTML);
    await p.evaluate(() => { localStorage.setItem('oche.acct', JSON.stringify({ links: { main: { u: '00000000-0000-0000-0000-000000000001', e: 'x@y.de', n: 'x', d: 'abcdef', q: 0, s: { a: 'a', r: 'b', x: 0 } } } })); }); await p.reload(); await wait(p, 500);
    ok('Leere Konfiguration: keine Oberfläche', !/ac\.open|Konto/.test(h) && await p.evaluate(() => { T.go('home'); return !document.querySelector('[data-act^="ac."]'); }));
    ok('Leere Konfiguration: kein Netzwerkaufruf, auch mit alten Anmeldedaten', p.net.length === 0 && M.log.length === 0, p.net.join());
    ok('Leere Konfiguration: „Was ist neu“ ohne Konto', await p.evaluate(() => T.NEWS_VER) === 12 && await p.evaluate(() => !T.newsHtml(0).includes('Konto') && !T.newsHtml(7).includes('Konto')));
    await p.context().close();
  }

  /* ================= Drei-Wege-Abgleich: Zufallstest gegen Nachrechnung ================= */
  {
    const p = await dev();
    const r = await p.evaluate(() => {
      const bad = []; let ops = 0, merges = 0;
      for (let seed = 1; seed <= 60; seed++) {
        const rn = T.mulberry32(seed), ri = n => Math.floor(rn() * n), DAY = 864e5, now = Date.now(); let tick = now - 1e6, gid = 0;
        const start = T.freshState(); start.profile.ob = 1; start.updatedAt = tick++;
        const D = Array.from({ length: 2 + ri(2) }, () => ({ S: T.migrate(JSON.parse(JSON.stringify(start))), base: { v: 0, s: start }, snap: null }));
        let srv = { v: 0, s: start }; const truth = new Map();   // id → Partie (ohne zurückgenommene)
        const G = ['Tom', 'Eva'], heavy = seed % 3 === 0;
        const play = d => { const s = d.S; d.snap = JSON.stringify(s); const id = 'g' + seed + '_' + (gid++), sm = T.emptySm(); sm.d = 1 + ri(30); sm.p = ri(180); sm.pd = 3; sm.lv = ri(2); sm.dbl = { D20: [2, ri(3)] };
          const g = { id, ts: now - (heavy ? ri(200) * DAY : ri(3) * DAY) - ri(1000), mode: ['x01', 'mp', 'drill'][ri(3)], n: null, t: 'x', sm, v: [], res: { value: ri(100), stars: null, passed: null, label: '', ab: 0 } };
          s.sessions.push(g); s.sessions.sort((a, b) => a.ts - b.ts); const xp = sm.d + ri(50); s.profile.xp += xp; const who = G[ri(2)], w = ri(2), lv = 1 + ri(5);
          const e = s.vs.guests[who] || (s.vs.guests[who] = { n: 0, w: 0, p: 0, d: 0, hw: 0, hl: 0, ts: 0 }); e.n++; e.p += sm.p; e.ts = tick; w ? e.hw++ : e.hl++;
          const q = s.vsg.guests[who] || (s.vsg.guests[who] = { m: {}, ts: 0 }); (q.m.bobs || (q.m.bobs = [0, 0, 0]))[w]++; const bo = s.vs.bots['50'] || (s.vs.bots['50'] = { w: 0, l: 0 }); w ? bo.w++ : bo.l++;
          const L = s.levels[lv] || (s.levels[lv] = { stars: 0, best: null, attempts: 0, fs: 0 }); L.attempts++;
          s.updatedAt = tick++; T.compact(s); d.last = { id, at: s.updatedAt }; truth.set(id, { d: sm.d, lv: sm.lv, p: sm.p, xp, who, w, L: lv, h: sm.dbl.D20[1] }); };
        const undo = d => { if (!d.snap) return; const at = d.S.updatedAt, sv = d.S.sv; d.S = T.migrate(JSON.parse(d.snap)); d.S.sv = sv; d.S.undone = d.S.undone.concat([[d.last.id, d.last.at]], at !== d.last.at ? [[d.last.id, at]] : []).slice(-20); d.S.updatedAt = tick++; truth.delete(d.last.id); d.snap = null; };
        const sync = d => { let m = d.S; if (srv.v !== d.base.v) { m = T.merge3(d.S, srv.s, d.base.s); m.updatedAt = tick++; merges++; d.snap = null; } srv = { v: srv.v + 1, s: JSON.parse(JSON.stringify(m)) }; d.S = m; d.base = { v: srv.v, s: srv.s }; };
        const push = d => { if (srv.v === d.base.v) { srv = { v: srv.v + 1, s: JSON.parse(JSON.stringify(d.S)) }; d.base = { v: srv.v, s: srv.s }; } };   // Hochladen auf dem Ergebnis-Screen, Korrektur danach möglich
        for (let i = 0; i < (heavy ? 500 : 120); i++) { ops++; const d = D[ri(D.length)], x = rn(); if (x < .82) play(d); else if (x < .88) { push(d); undo(d); } else if (x < .92) undo(d); else if (x < (heavy ? .935 : .98)) sync(d); }
        for (const d of D) sync(d); for (const d of D) sync(d);
        const s = D[0].S, tv = [...truth.values()], sum = (f) => tv.reduce((a, x) => a + f(x), 0), all = T.periodSm(null), dm = T.streakDays;
        T.setS(s); const per = T.periodSm(null), dd = Object.values(T.streakDays()).reduce((a, x) => a + x.d, 0);
        const chk = { spiele: [T.careerGames(), tv.length], xp: [s.profile.xp, sum(x => x.xp)], darts: [per.d, sum(x => x.d)], punkte: [per.p, sum(x => x.p)], level: [per.lv, sum(x => x.lv)], doppel: [per.dbl.D20 ? per.dbl.D20[1] : 0, sum(x => x.h)], tage: [dd, sum(x => x.d)],
          bot: [s.vs.bots['50'].w + ':' + s.vs.bots['50'].l, sum(x => x.w) + ':' + sum(x => 1 - x.w)], att: [Object.values(s.levels).reduce((a, x) => a + x.attempts, 0), tv.length],
          gast: [G.map(g => (s.vs.guests[g] || { n: 0 }).n + '/' + ((s.vsg.guests[g] || { m: {} }).m.bobs || [0, 0]).slice(0, 2)).join(), G.map(g => tv.filter(x => x.who === g).length + '/' + [0, 1].map(w => tv.filter(x => x.who === g && x.w === w).length)).join()] };
        for (const k in chk) if (String(chk[k][0]) !== String(chk[k][1])) bad.push(`Seed ${seed} ${k}: ${chk[k][0]} statt ${chk[k][1]}`);
        const c = x => T.canon({ ...x, sv: 0, updatedAt: 0 }); for (const d of D) if (c(d.S) !== c(D[0].S)) { bad.push('Seed ' + seed + ': Geräte verschieden in ' + Object.keys(d.S).filter(k => k !== 'sv' && k !== 'updatedAt' && T.canon(d.S[k]) !== T.canon(D[0].S[k])).map(k => k + (k === 'agg' ? JSON.stringify(Object.keys(d.S.agg).filter(j => T.canon(d.S.agg[j]) !== T.canon(D[0].S.agg[j])).slice(0, 1).map(j => [j, d.S.agg[j], D[0].S.agg[j]])) : '')).join()); break; }
      }
      return { bad, ops, merges };
    });
    ok('Zufallstest: 2–3 Geräte, XP, Partien, Darts, Bilanzen, Versuche exakt; Zurückgenommenes bleibt weg', !r.bad.length, r.bad.slice(0, 6).join(' | ') || `${r.ops} Schritte, ${r.merges} Zusammenführungen`);

    const u = await p.evaluate(DEMO => {
      const res = [], ck = (n, c, x = '') => res.push([n, !!c, String(x)]), cp = x => JSON.parse(JSON.stringify(x));
      eval('(' + DEMO + ')')({ seed: 5 }); const A = T.migrate(JSON.parse(localStorage.getItem('oche.v1')));
      const add = (s, id, ts = Date.now()) => { const sm = T.emptySm(); sm.d = 9; s.sessions.push({ id, ts, mode: 'x01', n: null, t: '', sm, v: [], res: {} }); s.profile.xp += 100; s.updatedAt++; };
      const n = s => { T.setS(s); return T.careerGames(); };
      T.compact(A); const nA = n(A), copy = cp(A); add(copy, 'neu1');
      ck('Erster Login: gleiches Backup auf beiden Seiten → nichts doppelt', n(T.mergeFirst(A, T.migrate(copy))) === nA + 1 && T.mergeFirst(A, T.migrate(copy)).profile.xp === A.profile.xp + 100);
      const C = T.freshState(); C.profile.ob = 1; C.updatedAt = 5; for (let i = 0; i < 12; i++) add(C, 'c' + i); C.vs.bots['60'] = { w: 2, l: 1 }; const A2 = cp(A); A2.vs.bots['60'] = { w: 5, l: 5 };
      const f = T.mergeFirst(T.migrate(C), T.migrate(A2));
      ck('Erster Login: getrennt gespielt → alles addiert', n(f) === nA + 12 && f.profile.xp === A.profile.xp + 1200 && f.vs.bots['60'].w === 7 && f.vs.bots['60'].l === 6, n(f) + ' / ' + (nA + 12));
      const C2 = cp(C); C2.resetAt = Date.now() + 1e6; const f2 = T.mergeFirst(T.migrate(C2), T.migrate(A2));
      ck('Erster Login: früherer Import/Reset verwirft nichts', n(f2) === nA + 12 && f2.resetAt === 0);
      const inS = T.freshState(); inS.updatedAt = 1; const l = cp(A); l.profile.settings.dailyGoal = 250; l.updatedAt = 10; const r = cp(A); r.profile.settings.caller = 'rest'; r.updatedAt = 20; r.records.bobs27 = { v: 999, ts: 1, prev: null };
      const m = T.merge3(l, r, A); ck('Einstellungen: beide Änderungen bleiben', m.profile.settings.dailyGoal === 250 && m.profile.settings.caller === 'rest' && m.records.bobs27.v === 999);
      const l3 = cp(A); l3.resetAt = 9e12; l3.sessions = []; l3.agg = {}; l3.updatedAt = 9e12; ck('Zurücksetzen seit dem letzten Abgleich gewinnt', T.merge3(l3, r, A).sessions.length === 0 && T.merge3(r, l3, A).sessions.length === 0);
      const same = T.merge3(A, A, A); ck('Nichts geändert → nichts geändert', T.canon({ ...same, sv: 0 }) === T.canon({ ...T.copyState(A), sv: 0 }));
      ck('Halbe Emojis und Nullzeichen werden entfernt', JSON.stringify(T.acClean({ ['a\ud83d']: 'x\u0000y\ud83d', b: '😀' })) === '{"a":"xy","b":"😀"}' && T.cleanName('1234567890123456789😀') === '1234567890123456789');
      return res;
    }, DEMO.toString());
    u.forEach(([n, c, x]) => ok(n, c, x));
    const tx = await p.evaluate(src => { const D = T.I18N.de, E = T.I18N.en, ks = [...src.matchAll(/acT\((?:[^()']*\? )?'([a-z0-9.]+)'(?: : '([a-z0-9.]+)')?/gi)].flatMap(m => [m[1], m[2]]).filter(Boolean).concat([...src.matchAll(/'(e\.[a-z]+)'/g)].map(m => m[1])).filter(k => !/\.$/.test(k));
      const has = (T, k) => T['ac.' + k] != null || T['ac.' + k + '.one'] != null, own = Object.keys(D).filter(k => k.startsWith('ac.')); return { n: ks.length, miss: ks.filter(k => !has(D, k)), en: own.filter(k => !E[k]).concat(Object.keys(E).filter(k => k.startsWith('ac.') && !D[k])), vars: own.filter(k => String(D[k].match(/\{\w+\}/g)) !== String((E[k] || '').match(/\{\w+\}/g))) }; }, fs.readFileSync(path.join(DEV, 'src/account.js'), 'utf8'));
    ok('Texte: alle vorhanden, Deutsch und Englisch vollständig', tx.n > 60 && !tx.miss.length && !tx.en.length && !tx.vars.length, JSON.stringify(tx));
    await p.context().close();
  }

  /* ================= Anmelden mit Fehlerfällen ================= */
  {
    M.otpWait = 60000;
    const p = await dev();
    ok('Ohne Konto: kein Netzwerkaufruf, kein Hinweis am Anfang', p.net.length === 0 && !await p.locator('.ac-hint').count());
    await p.evaluate(() => T.go('settings')); await cl(p, 'ac.open'); await wait(p, 150);
    ok('Eintrag in den Einstellungen öffnet das Konto-Blatt', await p.locator('#acMail').isVisible());
    await p.fill('#acMail', 'quatsch'); await cl(p, 'ac.send'); ok('Ungültige E-Mail: Meldung ohne Netzwerk', (await p.locator('.ac-msg').innerText()).includes('richtig') && p.net.length === 0);
    await p.context().setOffline(true); await p.fill('#acMail', 'a@example.com'); await cl(p, 'ac.send'); await until(p, () => !T.AC.busy); ok('Offline: klare Meldung', (await p.locator('.ac-msg').innerText()).includes('offline')); await p.context().setOffline(false);
    M.down = 540; await cl(p, 'ac.send'); await until(p, () => !T.AC.busy && T.AC.msg); ok('Serverpause (540): klare Meldung', (await p.locator('.ac-msg').innerText()).includes('nicht erreichbar')); 
    M.down = 'net'; await cl(p, 'ac.send'); await wait(p, 200); await until(p, () => !T.AC.busy && T.AC.msg); ok('Server antwortet nicht: klare Meldung', (await p.locator('.ac-msg').innerText()).includes('nicht erreichbar')); M.down = 0;
    for (const [c, w] of [['email_address_not_authorized', 'noch kein Code'], ['signup_disabled', 'nicht möglich'], ['over_email_send_rate_limit', 'Zu viele']]) { M.fail = e => e.p.endsWith('/otp') ? [c.startsWith('over') ? 429 : 400, { error_code: c, msg: '<img src=x onerror=alert(1)>' }] : null; await cl(p, 'ac.send'); await wait(p, 120); await until(p, () => !T.AC.busy && T.AC.msg); ok('Serverfehler ' + c, (await p.locator('.ac-msg').innerText()).includes(w)); } M.fail = null;
    await p.fill('#acMail', '  A@Example.com '); await p.press('#acMail', 'Enter'); await toStep(p, 'code');
    ok('Code angefordert, E-Mail bereinigt', !!M.codes['a@example.com'] && (await p.locator('.ac-sheet').innerText()).includes('a@example.com'));
    ok('Erneut senden: gesperrt mit Countdown', await p.locator('#acAgain').isDisabled() && /\d+ s/i.test(await p.locator('#acAgain').innerText()));
    await p.fill('#acCode', 'abc'); await cl(p, 'ac.verify'); ok('Code mit Buchstaben: Meldung', (await p.locator('.ac-msg').innerText()).includes('Ziffern'));
    await p.fill('#acCode', '000000'); await cl(p, 'ac.verify'); await until(p, () => !T.AC.busy); ok('Falscher Code: Meldung, Eingabe bleibt', (await p.locator('.ac-msg').innerText()).includes('falsch oder abgelaufen') && await p.inputValue('#acCode') === '000000');
    M.codes['a@example.com'].x = 0; await p.fill('#acCode', M.codes['a@example.com'].c); await cl(p, 'ac.verify'); await until(p, () => !T.AC.busy); ok('Abgelaufener Code: Meldung', (await p.locator('.ac-msg').innerText()).includes('abgelaufen'));
    // iOS lädt die App neu, während man in der Mail-App ist
    await p.reload(); await wait(p, 700); ok('Neu geladen beim Code: Blatt kommt wieder', await p.locator('#acCode').isVisible());
    await p.evaluate(() => T.acUpd(d => { d.pl.t -= 61000; })); M.otpAt = {}; await until(p, () => !document.querySelector('#acAgain').disabled); const o0 = M.otp; await cl(p, 'ac.again'); await until(p, () => T.AC.note); ok('Erneut senden nach der Wartezeit', M.otp === o0 + 1 && await p.locator('#acAgain').isDisabled());
    await p.fill('#acCode', M.codes['a@example.com'].c.replace(/(...)/, '$1 ')); await p.press('#acCode', 'Enter'); await toStep(p, 'name');
    ok('Code mit Leerzeichen angenommen, danach Benutzername', await p.locator('#acName').isVisible());
    await p.reload(); await wait(p, 800); ok('Neu geladen beim Benutzernamen: weiter ohne neuen Code', await p.locator('#acName').isVisible() && M.otp === o0 + 1);
    M.prof['x'] = 'Vergeben';
    for (const [n, w] of [['ab', '3–20'], ['a b c', '3–20'], ['<b>x</b>', '3–20'], ['...', '3–20'], ['vERGEBEN', 'vergeben'], ['Admin', 'nicht erlaubt']]) { await p.fill('#acName', n); await cl(p, 'ac.setname'); await until(p, () => !T.AC.busy && T.AC.msg); ok('Benutzername „' + n + '“ abgelehnt', (await p.locator('.ac-msg').innerText()).includes(w)); await p.evaluate(() => { T.AC.msg = ''; }); }
    await p.fill('#acName', 'Alex.1'); await cl(p, 'ac.setname'); await synced(p);
    ok('Angemeldet: Blatt zeigt Name und Status', await step(p) === 'me' && /Alex\.1[\s\S]*a@example\.com[\s\S]*Synchronisiert/.test(await p.locator('.ac-sheet').innerText()));
    ok('Leerer Stand: ohne Rückfrage verknüpft', (await p.evaluate(() => T.acLink())).n === 'Alex.1');
    await noTok(p, 'Tokens nur in oche.acct, nie im Spielstand oder Upload');
    await cl(p, 'ac.editname'); await p.fill('#acName', 'Alex_2'); await cl(p, 'ac.setname'); await until(p, () => T.AC.step === 'me' && !T.AC.busy); ok('Benutzername ändern', M.prof[M.uid('a@example.com')] === 'Alex_2' && (await p.locator('.ac-sheet').innerText()).includes('Alex_2'));
    // Name vom Server ist fremde Eingabe
    M.prof[M.uid('a@example.com')] = '<img src=x onerror=window.__xss=1>'; await p.evaluate(() => { T.closeLayer(); T.acOpen(); }); await wait(p, 300); ok('Ungültiger Name vom Server wird verworfen', !await p.evaluate(() => window.__xss) && (await p.evaluate(() => T.acLink().n)) === 'Alex_2'); M.prof[M.uid('a@example.com')] = 'Alex_2';
    // Export
    await p.evaluate(() => { T.closeLayer(); window.__saved = ''; const o = URL.createObjectURL; URL.createObjectURL = b => { b.text().then(t => { window.__saved = t; }); return o.call(URL, b); }; navigator.canShare = undefined; T.exportBackup(); }); await until(p, () => window.__saved);
    ok('Backup enthält weder Token noch E-Mail noch Benutzername', await p.evaluate(() => { const s = window.__saved, l = T.acLink(); return s.length > 100 && ![l.s.a, l.s.r, l.e, l.n].some(x => s.includes(x)); }));
    ok('Anfragen: apikey-Header, Schlüssel nie als Bearer', !M.bad.length, M.bad.join());
    ok('Bestand: „Was ist neu“-Version mit Konto', await p.evaluate(() => T.NEWS_VER) === 12);
    await p.context().close(); M.otpWait = 0;
  }

  /* ================= Token-Erneuerung ================= */
  {
    const p = await dev(); await login(p, 'tok@example.com', { name: 'Token1' });
    const p2 = await tab(p.context()); await synced(p2);
    M.refreshes = 0; M.reuse = 0;   // strenger Server: jede doppelte Verwendung beendet die Sitzung
    await p.evaluate(() => T.acUpd(d => { d.links.main.s.x = 0; }));
    M.delay = 150;
    const r = await Promise.all([p, p2, p, p2].map(x => x.evaluate(() => T.acToken('main'))));
    ok('Zwei Tabs, vier gleichzeitige Anfragen: genau eine Erneuerung', M.refreshes === 1 && r.every(x => x.tok && x.tok === r[0].tok), M.refreshes + ' Erneuerungen'); M.delay = 0;
    // Server lehnt den Token ab, obwohl er lokal noch gültig scheint
    await play(p, 1); for (const s of Object.values(M.sess)) for (const k in s.at) s.at[k] = 0;
    ok('Abgelehnter Token (401): erneuert und fortgesetzt', await synced(p) && M.of('tok@example.com').sessions.length === 1 && M.refreshes >= 2);
    // Erneuerung scheitert vorübergehend → angemeldet bleiben
    await p.evaluate(() => T.acUpd(d => { d.links.main.s.x = 0; })); M.fail = e => e.p.endsWith('/token') ? [503, null] : null; await play(p, 1); await until(p, () => T.AC.st === 'err');
    ok('Erneuerung vorübergehend gestört: bleibt angemeldet', await p.evaluate(() => T.acOn())); M.fail = null; ok('… und holt von selbst nach', await synced(p) && M.of('tok@example.com').sessions.length === 2);
    M.sess = {}; await p.evaluate(() => T.acUpd(d => { d.links.main.s.x = 0; })); await play(p, 1); await until(p, () => T.AC.st === 'lost');
    ok('Sitzung beendet: Daten bleiben, Hinweis zum Anmelden', await games(p) === 3 && !await p.evaluate(() => T.acOn()) && (await p.locator('.toast').innerText()).includes('abgemeldet'));
    M.reuse = 10000; await login(p, 'tok@example.com'); ok('Neu angemeldet: ohne Rückfrage weiter, nichts doppelt', await synced(p) && await games(p) === 3 && M.of('tok@example.com').profile.xp === 30);
    ok('Protokoll ohne Tokens', await p.evaluate(() => !JSON.stringify(T.errLog()).includes('at.')));
    await p.context().close();
  }

  /* ================= Zwei Geräte ================= */
  {
    const m = 'duo@example.com', a = await dev(); await seed(a); await a.evaluate(() => { T.getS().vs.bots['60'] = { w: 1, l: 4 }; T.commit(); });
    const n0 = await games(a), x0 = (await S(a)).profile.xp, l0 = Object.keys((await S(a)).levels).length;
    await login(a, m, { name: 'Duo', pick: 'ac.merge' });
    ok('Erster Login mit Bestand: gefragt, alles im Konto', M.of(m) && M.of(m).profile.xp === x0 && await games(a) === n0);
    ok('Sicherung vor dem Verbinden', await a.evaluate(() => { const s = JSON.parse(localStorage.getItem('oche.v1.prelink')); return s && s.sessions.length > 10; }) && await a.locator('[data-act="ac.pre"]').isVisible());
    const c = await dev(); await login(c, m);
    ok('Zweites Gerät leer: Stand übernommen, kein Upload nötig', await games(c) === n0 && (await S(c)).profile.xp === x0 && Object.keys((await S(c)).levels).length === l0 && M.state[M.uid(m)].version === 1, 'Version ' + M.state[M.uid(m)].version);
    // beide offline parallel
    await a.context().setOffline(true); await c.context().setOffline(true);
    await play(a, 3, { guest: 'Tom' }); await play(c, 5, { guest: 'Tom' }); await until(a, () => T.AC.st === 'off');
    ok('Offline: Status sichtbar, Spielen geht weiter', await until(a, () => T.AC.st === 'off') && await games(a) === n0 + 3);
    await a.context().setOffline(false); await c.context().setOffline(false);
    await synced(a); await synced(c); await pull(a); await pull(c);
    const sa = await S(a), sc = await S(c);
    ok('Parallel offline gespielt: XP und Partien summiert', sa.profile.xp === x0 + 80 && sc.profile.xp === x0 + 80 && await games(a) === n0 + 8 && await games(c) === n0 + 8, `${sa.profile.xp} / ${x0 + 80}`);
    ok('Bilanzen vs/vsg summiert statt größerer Wert', sa.vs.guests.Tom.n === 8 && sa.vsg.guests.Tom.m.bobs[0] === 8 && sa.vs.bots['60'].l === 12 && sc.vs.guests.Tom.hw === 8, JSON.stringify([sa.vs.guests.Tom, sa.vs.bots['60']]));
    // über 60 neue Partien je Seite (Rohdaten werden auf beiden verdichtet)
    await a.context().setOffline(true); await play(a, 75); await play(c, 80); await synced(c); await a.context().setOffline(false); await synced(a); await pull(c);
    ok('Je > 60 Partien parallel: nichts verloren, nichts doppelt', await games(a) === n0 + 163 && await games(c) === n0 + 163 && (await S(c)).profile.xp === x0 + 1630, `${await games(a)} / ${n0 + 163}`);
    // echter Konflikt: beide schreiben gleichzeitig
    M.delay = 120; await Promise.all([play(a, 1), play(c, 1)]); await wait(a, 900); M.delay = 0; await synced(a); await synced(c); await pull(a); await pull(c);
    ok('Gleichzeitig geschrieben: Konflikt gelöst', await games(a) === n0 + 165 && await games(c) === n0 + 165);
    // Antwort des Schreibens geht verloren
    M.dropAfter = e => e.p.endsWith('save_state'); await play(a, 2); await wait(a, 700); await synced(a);
    ok('Antwort verloren, erneut gesendet: nichts doppelt', await games(a) === n0 + 167 && M.of(m).profile.xp === x0 + 1670, `${M.of(m).profile.xp} / ${x0 + 1670}`);
    await synced(c); await pull(c); M.dropAfter = e => e.p.endsWith('save_state'); await a.evaluate(() => { window.__ocheSyncRetry = 60000; }); await play(a, 1); await until(a, () => T.AC.st === 'err');
    await play(c, 1); await wait(c, 300); await synced(c); await a.reload(); await wait(a, 400); await synced(a); await pull(c);
    ok('Antwort verloren, anderes Gerät schreibt, App neu geladen: nichts doppelt', await games(a) === n0 + 169 && await games(c) === n0 + 169 && (await S(a)).profile.xp === x0 + 1690, `${await games(a)} / ${n0 + 169}`);
    // laufende Partie
    await a.evaluate(() => { T.closeLayer(); T.startGame(T.freeCfg('score100', { target: '20', visits: 4 })); T.dispatch({ k: 'visit', s: 60 }); }); await wait(a, 200);
    await play(c, 2); await synced(c); const s0 = await a.evaluate(() => { window.__S = T.getS(); return T.careerGames(); }); await a.evaluate(() => T.acSync({ pull: true })); await wait(a, 500);
    ok('Laufende Partie: Stand wird nicht ausgetauscht', await a.evaluate(() => window.__S === T.getS() && T.getRoute() === 'game' && T.getG().events.length === 1) && s0 === n0 + 169);
    const gets = M.n('game_states'); await wait(a, 900); ok('Laufende Partie: kein Dauerabfragen', M.n('game_states') - gets <= 1);
    await a.evaluate(() => { T.dispatch({ k: 'visit', s: 60 }); T.dispatch({ k: 'visit', s: 60 }); T.dispatch({ k: 'visit', s: 60 }); }); await until(a, () => T.getRoute() === 'result', null, 9000); await wait(a, 600);
    ok('Ergebnis-Screen: noch nicht getauscht', await games(a) === n0 + 170 && await a.evaluate(() => T.getRoute()) === 'result');
    await a.evaluate(() => T.go('home')); await synced(a); await pull(c);
    ok('Nach dem Spiel: beides da', await games(a) === n0 + 172 && await games(c) === n0 + 172, `${await games(a)} / ${n0 + 172}`);
    // Korrektur nach dem Hochladen, anderes Gerät hat die Partie schon und spielt weiter
    const xb = (await S(a)).profile.xp; await a.evaluate(() => { T.startGame(T.freeCfg('score100', { target: '20', visits: 1 })); T.dispatch({ k: 'visit', s: 100 }); }); await until(a, () => T.getRoute() === 'result', null, 9000); await synced(a); await pull(c); const mid = await games(c);
    await play(c, 1); await synced(c); await a.evaluate(() => T.resultFix()); await a.evaluate(() => T.closeLayer()); await wait(a, 400);
    await a.evaluate(async () => { T.ACT['g.close'](); }); await wait(a, 200); if (await a.locator('.dlg .btn.danger').count()) await a.locator('.dlg .btn.danger').click(); await wait(a, 300); await a.evaluate(() => T.go('home')); await synced(a); await pull(c); await pull(a);
    ok('Zurückgenommene Partie kommt nicht zurück', mid === n0 + 173 && await games(a) === n0 + 173 && await games(c) === n0 + 173 && (await S(c)).profile.xp === xb + 10 && (await S(a)).profile.xp === xb + 10, `${mid} → ${await games(a)}, XP ${(await S(a)).profile.xp} / ${xb + 10}`);
    // Tippen in den Einstellungen wird nicht überschrieben
    await a.evaluate(() => T.go('settings')); await a.fill('#nameIn', 'Halb geti'); await play(c, 1); await synced(c); await a.evaluate(() => T.acSync({ pull: true })); await wait(a, 300);
    ok('Während der Eingabe wird nichts neu gezeichnet', await a.inputValue('#nameIn') === 'Halb geti'); await a.evaluate(() => { document.activeElement.blur(); T.go('home'); }); await wait(a, 900); await pull(a);
    // Zurücksetzen auf einem Gerät
    await a.evaluate(() => { T.resetAll(); }); await wait(a, 150); ok('Zurücksetzen: Text nennt das Konto', (await a.locator('.dlg').innerText()).includes('Cloud')); await a.locator('.dlg .btn.danger').click(); await wait(a, 200); await synced(a); await c.evaluate(() => { T.closeLayer(); T.go('home'); }); await pull(c);
    ok('Zurücksetzen gilt überall, mit Rückgängig', await games(c) === 0 && (await c.locator('.toast').innerText()).includes('zurückgesetzt')); await c.locator('.toast button').click(); await synced(c); await pull(a);
    ok('Rückgängig stellt überall wieder her', await games(a) === n0 + 174 && await games(c) === n0 + 174, `${await games(a)} / ${n0 + 174}`);
    // neueres Format, unlesbare Daten
    const st = M.state[M.uid(m)], keep = JSON.stringify(st); st.version++; st.data = { v: 2, s: {} }; await a.evaluate(() => T.acSync({ pull: true })); await wait(a, 200);
    ok('Neueres Datenformat: nichts überschrieben, Hinweis', M.state[M.uid(m)].data.v === 2 && await a.evaluate(() => T.AC.st) === 'upd'); 
    M.state[M.uid(m)] = { version: st.version, data: { v: 1, s: 'Müll', vv: { __proto__: 1, x: 'y' } } }; await pull(a); ok('Unlesbarer Kontostand: eigener bleibt und wird neu geschrieben', await games(a) === n0 + 174 && M.of(m).sessions.length > 0);
    const evil = JSON.parse(keep); evil.data.s.profile.name = '<img src=x onerror=window.__xss=1>'; evil.data.s.sessions.push({ id: '"><script>', ts: Date.now(), mode: '"><b>', t: '<img src=x onerror=window.__xss=1>', sm: {}, res: { label: '<img src=x onerror=window.__xss=1>' } }); evil.data.s.vs.guests = { '<img src=x onerror=window.__xss=1>': { n: 1, w: 1 } };
    M.state[M.uid(m)] = { version: M.state[M.uid(m)].version + 1, data: evil.data }; await a.evaluate(() => T.acSync({ pull: true })); await wait(a, 300); for (const r of ['home', 'stats', 'settings', 'play']) { await a.evaluate(r => T.go(r), r); await wait(a, 80); }
    ok('Manipulierter Kontostand: kein Code ausgeführt', !await a.evaluate(() => window.__xss));
    // Server auf älteren Stand zurückgesetzt
    await synced(a); const g1 = await games(a); M.state[M.uid(m)] = { version: 1, data: { v: 1, s: JSON.parse(keep).data.s, vv: {} } }; await play(a, 1); await wait(a, 500); ok('Server mit älterer Version: Abgleich erholt sich ohne Verlust', await synced(a) && await games(a) >= g1 + 1);
    await a.context().close(); await c.context().close();
  }

  /* ================= Zwei Tabs, ein Gerät ================= */
  {
    const p = await dev(); await login(p, 'tabs@example.com', { name: 'Tabs' }); const p2 = await tab(p.context()); await synced(p2);
    await play(p, 2); await wait(p, 200); await play(p2, 1); await wait(p, 500); await synced(p); await synced(p2); ok('Zwei Tabs: nichts doppelt', await games(p) === 3 && await games(p2) === 3 && M.of('tabs@example.com').profile.xp === 30, M.of('tabs@example.com').profile.xp);
    await p.evaluate(() => { T.closeLayer(); T.startGame(T.freeCfg('score100', { target: '20', visits: 1 })); }); await play(p2, 1); await wait(p, 600); await p.evaluate(() => T.dispatch({ k: 'visit', s: 60 })); await until(p, () => T.getRoute() === 'result', null, 9000); await wait(p, 600); await p.evaluate(() => T.go('home')); await wait(p, 700); await pull(p); await pull(p2);
    ok('Tab im Spiel, anderer Tab speichert: beide Partien da', await games(p) === 5 && await games(p2) === 5 && M.of('tabs@example.com').sessions.length === 5, [await games(p), await games(p2)].join());
    await p.context().close();
  }

  /* ================= Anderes Konto, fremdes Handy, Profile ================= */
  {
    const p = await dev(); await seed(p, { name: 'Alex' }); const n0 = await games(p); await login(p, 'besitz@example.com', { name: 'Besitzer', pick: 'ac.merge' });
    const f = await dev(); await login(f, 'freund@example.com', { name: 'Freund' }); await play(f, 7); await synced(f); await f.context().close();
    // Abmelden, Daten behalten
    await cl(p, 'ac.out'); await cl(p, 'ac.outkeep'); await until(p, () => !T.acOn()); ok('Abmelden: Daten bleiben, Sitzung am Server beendet', await games(p) === n0 && !Object.values(M.sess).some(s => s.uid === M.uid('besitz@example.com')) && await p.evaluate(() => T.acLoad().links.main.s) === null);
    const c0 = M.log.length; await play(p, 1); await wait(p, 500); ok('Abgemeldet: kein Netzwerkaufruf', M.log.length === c0);
    const own0 = JSON.stringify(M.state[M.uid('besitz@example.com')]);
    await login(p, 'freund@example.com', { pick: null }); const tx = await p.locator('.ac-sheet').innerText();
    ok('Anderes Konto auf fremdem Handy: Frage, eigenes Profil zuerst', await step(p) === 'data' && tx.includes('Besitzer') && await p.evaluate(() => document.querySelector('.ac-sheet .btn.primary').dataset.act) === 'ac.newprof');
    await p.screenshot({ path: SHOT + 'fremdes_konto.png' });
    ok('Vor der Antwort: nichts übertragen', M.of('freund@example.com').sessions.length === 7 && await games(p) === n0 + 1);
    await cl(p, 'ac.newprof'); await until(p, () => T.PROF.cur !== 'main'); await synced(p);
    ok('Eigenes Profil: Kontodaten dort, Hauptprofil unberührt', await games(p) === 7 && await p.evaluate(() => JSON.parse(localStorage.getItem('oche.v1')).profile.name) === 'Alex' && JSON.stringify(M.state[M.uid('besitz@example.com')]) === own0 && await p.evaluate(() => T.PROF.list[1].nm) === 'Freund', await games(p));
    ok('Ein Konto gehört zu genau einem Profil', await p.evaluate(() => { const l = T.acLoad().links; return Object.keys(l).length === 2 && l.main.u !== l[T.PROF.cur].u; }));
    await p.evaluate(() => T.switchProfile('main')); await wait(p, 300); ok('Hauptprofil hat weiter seine Daten', await games(p) === n0 + 1);
    await login(p, 'freund@example.com', { pick: null }); ok('Konto schon bei anderem Profil: Wechsel angeboten', await step(p) === 'else'); await cl(p, 'ac.toprof'); await until(p, () => T.PROF.cur !== 'main'); await synced(p); ok('… und gewechselt, ohne Vermischung', await games(p) === 7);
    await p.evaluate(() => T.ACT['prof.open']()); await wait(p, 200); ok('Profil-Liste nennt die Konten', /Konto: Freund/.test(await p.locator('.sheet').innerText()) && /Konto: Besitzer/.test(await p.locator('.sheet').innerText()));
    await p.evaluate(() => T.closeLayer()); await login(p, 'neu3@example.com', { name: 'Dritter', pick: null }); await cl(p, 'ac.cancel'); await wait(p, 200); ok('Abbrechen bei der Frage: nichts verändert, Sitzung beendet', await p.evaluate(() => !T.acLoad().t && T.acLink().n === 'Freund') && !Object.values(M.sess).some(s => s.uid === M.uid('neu3@example.com')) && !M.state[M.uid('neu3@example.com')]);
    // Abmelden und löschen: Nebenprofil verschwindet, Konto bleibt
    await p.evaluate(() => T.acOpen()); await wait(p, 100); await cl(p, 'ac.out'); await cl(p, 'ac.outwipe'); await until(p, () => T.PROF.cur === 'main' && T.PROF.list.length === 1); await wait(p, 200);
    ok('Abmelden mit Löschen (Nebenprofil): Profil weg, Konto und Hauptprofil bleiben', M.of('freund@example.com').sessions.length === 7 && await games(p) === n0 + 1 && await p.evaluate(() => Object.keys(localStorage).filter(k => k.includes('.p.') || k.startsWith('oche.acct.b.') && !k.endsWith('main')).length) === 0);
    // Hauptprofil: ungespeicherte Änderungen → Warnung
    await login(p, 'besitz@example.com'); ok('Wieder angemeldet: abgemeldet gespielte Partie kommt dazu', await games(p) === n0 + 1 && M.of('besitz@example.com').profile.xp === (await S(p)).profile.xp);
    M.down = 503; await play(p, 1); await cl(p, 'ac.out'); await cl(p, 'ac.outwipe'); await until(p, () => T.AC.warn && !T.AC.busy); ok('Löschen mit Offenem: erst warnen', (await p.locator('.ac-sheet').innerText()).includes('noch nicht im Konto') && await games(p) === n0 + 2); M.down = 0; await cl(p, 'ac.outwipe'); await until(p, () => T.careerGames() === 0);
    ok('Abmelden mit Löschen (Hauptprofil): Gerät leer', await p.evaluate(() => !T.acLink() && !localStorage.getItem('oche.v1.prelink') && !localStorage.getItem('oche.acct.b.main'))); await p.reload(); await wait(p, 300); ok('… auch nach dem Neuladen, Konto behält alles', await games(p) === 0 && M.of('besitz@example.com').sessions.length > 0);
    await login(p, 'besitz@example.com'); ok('Neu anmelden holt alles zurück', await games(p) >= n0 + 1, `${await games(p)} / ${n0 + 1}`);
    // Import
    await p.evaluate(() => { const o = JSON.stringify(T.getS()); T.closeLayer(); const s = JSON.parse(o); s.sv = 999; s.profile.xp = 5; T.importText(JSON.stringify(s)); }); await wait(p, 150); await p.locator('.dlg .btn.primary').click(); await synced(p); ok('Import wird übernommen (Version aus der Datei zählt nicht)', M.of('besitz@example.com').profile.xp === 5 && (await S(p)).sv < 999);
    // Konto löschen
    await p.evaluate(() => { T.closeLayer(); T.acOpen(); }); await wait(p, 100); await cl(p, 'ac.del'); ok('Löschen: Bestätigung mit Export', await p.locator('.ac-sheet [data-act="lg.export"]').isVisible() && !!M.of('besitz@example.com')); await p.screenshot({ path: SHOT + 'loeschen.png' });
    M.down = 503; await cl(p, 'ac.dodel'); await until(p, () => !T.AC.busy && T.AC.msg); ok('Löschen bei Serverpause: Meldung, nichts verändert', await p.evaluate(() => T.acOn())); M.down = 0; const ng = await games(p), id = M.uid('besitz@example.com');
    await cl(p, 'ac.dodel'); await until(p, () => !T.acLink()); ok('Konto gelöscht: Server leer, Gerät behält Daten', !M.users[id] && !M.state[id] && !M.prof[id] && await games(p) === ng); const c1 = M.log.length; await play(p, 1); await wait(p, 400); ok('Danach kein Netzwerkaufruf mehr', M.log.length === c1);
    await p.context().close();
    // zweites Gerät eines gelöschten Kontos
    const g = await dev(), h = await dev(); await login(g, 'weg@example.com', { name: 'Weg1' }); await play(g, 1); await synced(g); await login(h, 'weg@example.com'); await cl(g, 'ac.del'); await cl(g, 'ac.dodel'); await until(g, () => !T.acLink()); await play(h, 1);
    ok('Konto anderswo gelöscht: abgemeldet, Daten bleiben', await until(h, () => T.AC.st === 'lost' || !T.acOn()) && await games(h) === 2); await g.context().close(); await h.context().close();
  }

  /* ================= Hinweis, Willkommen, Neuigkeiten ================= */
  {
    const p = await dev(); await seed(p); await p.evaluate(() => { T.getS().profile.lastBackupAt = Date.now(); T.getS().profile.backupN = T.careerGames(); T.commit(); T.go('home'); });
    ok('Hinweis nach ein paar Spielen', await p.locator('.ac-hint').count() === 1 && p.net.length === 0); await p.screenshot({ path: SHOT + 'hinweis.png' }); await cl(p, 'ac.nohint'); await p.reload(); await wait(p, 300); ok('Hinweis weggetippt: bleibt weg', await p.locator('.ac-hint').count() === 0); await p.context().close();
    const w = await dev({ url: URL1I }); await wait(w, 200); ok('Willkommen: Anmelden ohne Aufdrängen', await w.evaluate(() => T.getRoute()) === 'welcome' && await w.locator('.ac-welcome button').isVisible() && !await w.locator('.sheet').count()); await w.screenshot({ path: SHOT + 'willkommen.png' });
    await cl(w, 'ac.open'); await w.fill('#acMail', 'duo@example.com'); await cl(w, 'ac.send'); await toStep(w, 'code'); await w.fill('#acCode', M.codes['duo@example.com'].c); await cl(w, 'ac.verify'); await synced(w); await wait(w, 200);
    ok('Willkommen: nach dem Anmelden ist alles da, Onboarding entfällt', await w.evaluate(() => T.getRoute()) === 'home' && await games(w) > 100 && !w.errs.length); await w.context().close();
    const nw = await dev({ url: URL1I }); await seed(nw); await nw.evaluate(() => { T.getS().profile.news = 7; T.getS().profile.wk = ''; T.commit(); }); await nw.reload(); await wait(nw, 500); ok('„Was ist neu“: Konto, Phase I, J, K und neuer Name, nur das Neue', await nw.locator('.news-list li').count() === 8 && (await nw.locator('.news-list').innerText()).includes('Konto – freiwillig')); 
    ok('„Was ist neu“: Symbol vorhanden', await nw.evaluate(() => { const u = [...document.querySelectorAll('.news-list use')]; return u.length === 8 && u.every(x => !!document.querySelector(x.getAttribute('href'))); })); await nw.screenshot({ path: SHOT + 'neu.png' });
    await nw.reload(); await wait(nw, 500); ok('„Was ist neu“ kommt nicht noch einmal', await nw.locator('.news-list').count() === 0);
    await nw.evaluate(() => { T.getS().profile.news = 8; T.commit(); }); await nw.reload(); await wait(nw, 500); ok('„Was ist neu“ nach Konto-Neuigkeit (8): nur Phase I, J, K und neuer Name', await nw.locator('.news-list li').count() === 7 && !(await nw.locator('.news-list').innerText()).includes('Konto – freiwillig'));
    await nw.reload(); await wait(nw, 500); ok('„Was ist neu“ (8) genau einmal', await nw.locator('.news-list').count() === 0 && await nw.evaluate(() => T.getS().profile.news) === 12);
    await nw.evaluate(() => { T.closeLayer(); T.ACT.about(); }); await wait(nw, 100); ok('Datenschutztext passt zum Konto', (await nw.locator('.sheet').innerText()).includes('Supabase')); await nw.context().close();
  }

  /* ================= Layout ================= */
  {
    const bad = [], small = []; let n = 0;
    for (const locale of ['de-DE', 'en-GB']) for (const scheme of ['dark', 'light']) for (const vp of [[360, 640], [390, 844], [844, 390], [820, 1180]]) {
      const p = await dev({ locale, scheme, vp: { width: vp[0], height: vp[1] } }); await seed(p, { theme: scheme });
      const tag = `${locale.slice(0, 2)}_${scheme}_${vp[0]}`;
      await p.evaluate(() => { const d = T.acLoad(); T.acUpd(x => { x.pl = { e: 'ein.sehr.langer.name.mit.vielen.zeichen@eine-lange-domain.example.com', t: Date.now() }; x.links.main = { u: '00000000-0000-0000-0000-000000000001', e: 'ein.sehr.langer.name.mit.vielen.zeichen@eine-lange-domain.example.com', n: 'WWWWWWWWWWWWWWWWWWWW', d: 'abcdef', q: 0, f: 0, s: null, lost: 0 }; }); localStorage.setItem('oche.v1.prelink', '{}'); T.go('settings'); });
      for (const [st, msg] of [['mail', 'e.net'], ['code', 'e.code'], ['name', 'e.invalid'], ['data', ''], ['fail', 'e.net'], ['me', ''], ['out', ''], ['del', 'e.net'], ['wait', '']]) {
        await p.evaluate(([st, msg]) => { T.closeLayer(); T.openSheet('', 'x').classList.add('ac-sheet'); T.AC.step = st; T.AC.msg = msg; T.AC.note = ''; T.AC.busy = false; T.AC.warn = st === 'out'; T.AC.st = 'off'; document.querySelector('.sheet-body').innerHTML = T.acHtml(); }, [st, msg]); await wait(p, 330); n++;
        const r = await p.evaluate(() => { const s = document.querySelector('.sheet'), R = s.getBoundingClientRect(), o = []; if (document.documentElement.scrollWidth > innerWidth + 1) o.push('Seite breiter'); if (R.top < -1 || R.bottom > innerHeight + 1) o.push('Blatt außerhalb ' + Math.round(R.top) + '–' + Math.round(R.bottom));
          for (const e of s.querySelectorAll('.sheet-body *')) { const q = e.getBoundingClientRect(); if (q.width && (q.right > R.right + 1 || q.left < R.left - 1)) o.push('ragt raus: ' + e.className); if (e.matches('button, p, span, h2') && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline') o.push('Text abgeschnitten: ' + e.textContent.slice(0, 30)); }
          const b = s.querySelector('.sheet-body'), f = getComputedStyle(b); if (b.scrollHeight > b.clientHeight + 1 && !/auto|scroll/.test(f.overflowY + getComputedStyle(s).overflowY)) o.push('nicht scrollbar');
          const t = [...s.querySelectorAll('button, input')].filter(e => { const q = e.getBoundingClientRect(); return q.height < 43.5; }).map(e => e.textContent.slice(0, 20) + Math.round(e.getBoundingClientRect().height)); return { o: [...new Set(o)], t }; });
        if (r.o.length) bad.push(tag + ' ' + st + ': ' + r.o.slice(0, 2).join(', ')); if (r.t.length) small.push(tag + ' ' + st + ': ' + r.t.join());
        if (vp[0] === 360 && (locale === 'de-DE') === (scheme === 'dark') || vp[0] === 820 && st === 'me' && scheme === 'light') await p.screenshot({ path: `${SHOT}${tag}_${st}.png` });
      }
      await p.evaluate(() => { T.closeLayer(); T.go('settings'); }); await wait(p, 200); if (await p.evaluate(() => { const r = document.querySelector('.ac-row'), b = r.querySelector('button').getBoundingClientRect(); return b.right > innerWidth || document.documentElement.scrollWidth > innerWidth; })) bad.push(tag + ' Einstellungen'); if (vp[0] === 360) await p.screenshot({ path: `${SHOT}${tag}_einstellungen.png` });
      if (p.errs.length) bad.push(tag + ' ' + p.errs[0]); await p.context().close();
    }
    ok('Layout: kein Überlauf (DE/EN, Hell/Dunkel, 360×640 bis Tablet und quer)', !bad.length, bad.slice(0, 6).join(' | ') || n + ' Ansichten'); ok('Layout: Tippflächen ≥ 44 px', !small.length, small.slice(0, 4).join(' | '));
  }
  const errs = all.flatMap(p => p.errs); ok('Keine JS-Fehler', !errs.length, errs.slice(0, 3).join(' | ')); ok('Server: keine unsauberen Anfragen', !M.bad.length, [...new Set(M.bad)].join());
  await b.close(); if (!process.env.V) console.log(R.join('\n')); const f = R.filter(x => x.startsWith('FAIL')).length; console.log(`${R.length - f}/${R.length} bestanden`); process.exit(f ? 1 : 0);
})().catch(e => { if (!process.env.V) console.log(R.join('\n')); console.log('ABBRUCH', e); process.exit(2); });
