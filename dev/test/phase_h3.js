// Phase H3: Freund mit eigenem Konto spielt auf dem Handy des Gastgebers mit. QR-Code, Rechnung (Vergleich mit einem mitspielenden Profil) für alle Spiele,
// manipulierte Angebote, Ablauf mit zwei Konten auf zwei Geräten, offline, Doppelsenden, Korrektur, Annahme auf zwei Geräten zugleich, Ablauf, falscher Code,
// widerrufene Freigabe, SQL fehlt, Artifact ohne Code, Layout. Server: Nachbau in mock_supabase.js; SQL und Rechte prüft sql_konten_h3.sh am echten PostgreSQL.
const { chromium } = require('playwright');
const { spawnSync } = require('child_process');
const crypto = require('crypto'), fs = require('fs'), path = require('path');
const { DEV, out } = require('./env');
const { testHtml } = require('../qa/harness');
const { mock } = require('./mock_supabase');
const R = []; const ok = (n, c, x = '') => { R.push((c ? 'PASS ' : 'FAIL ') + n + (x !== '' && x != null ? ' – ' + x : '')); if (process.env.V) console.log(R[R.length - 1]); };
const SHOT = out('phase_h3'), wait = (p, ms = 150) => p.waitForTimeout(ms);
const EXTRA = ['FR', 'FR_ACT', 'frLoad', 'frUpd', 'frPayload', 'frRead', 'frApply', 'frHas', 'frSync', 'frWake', 'frSend', 'frReplay', 'frLive', 'frUuid', 'frStart', 'frCard', 'qrMatrix', 'AC', 'acOn', 'acLink', 'acLoad', 'acSync', 'acBases', 'acOpen', 'I18N', 'PROF', 'PR', 'RECORDS',
  'freshState', 'migrate', 'canon', 'merge3', 'dispatch', 'finishGame', 'resultFix', 'startGame', 'startMatchFromSetup', 'go', 'closeLayer', 'commit', 'careerGames', 'periodSm', 'avgOf', 'dblPct', 'recordProfileMatch', 'recordProfileParty', 'createProfile', 'botAim', 'botThrow', 'calibrateBot', 'mulberry32',
  'poGuard', 'openPartySetup', 'openMatchSetup', 'cleanSession', 'cleanGameCfg', 'exportBackup', 'profKey', 'saveLocal', 'applyLang', 'chooseLang', 'applyTheme', 'uid', 'PARTY_MODES', 'VS_MODES', 'partyCfg', 'clockRule', 'playLast', 'switchProfile', 'gameDetailHtml', 'openSheet', 'emptySm', 'errLog'];
/* Unabhängige Vorlage: SHA-256 der Matrix aus der Python-Bibliothek „qrcode“ (Fehlerkorrektur M, Byte-Modus, beste Maske laut dieser App) */
const QR = require('./fixtures/h3_qr.json');
(async () => {
  const M = await mock(), b = await chromium.launch(), all = [];
  const cfg = path.join(SHOT, 'cfg.json'); fs.writeFileSync(cfg, JSON.stringify({ url: M.url, key: M.key }));
  const r0 = spawnSync('python3', [path.join(DEV, 'tools/build.py'), '--out', path.join(SHOT, 'artifact.html')], { env: { ...process.env, OCHE_ACCT_CONFIG: cfg }, encoding: 'utf8' });
  ok('Build', r0.status === 0, r0.stderr.trim().slice(0, 200));
  { const h = fs.readFileSync(path.join(SHOT, 'artifact.html'), 'utf8'), x = /friend_|frHost|frRead|qrMatrix|oche\.acct|'ac\.fr|\.fr-|'fr\.|fr-slot|frKeep|konten_h3/.exec(h); ok('Artifact: kein Code für Freunde oder QR', !x, x && x[0]); }
  { const s = ['friend.js', 'qr.js'].map(f => fs.readFileSync(path.join(DEV, 'src', f), 'utf8')).join('\n'); ok('Client: kein fremder Server, kein alert/confirm/prompt, kein <a download>', !/https?:\/\/|\b(alert|confirm|prompt)\(|<a [^>]*download|import\(/.test(s)); }
  const URL1 = await testHtml(EXTRA, path.join(SHOT, 'pwa-src.html'));

  const tab = async (ctx, o = {}) => {
    const p = await ctx.newPage(); p.errs = []; p.net = []; all.push(p);
    p.on('pageerror', e => p.errs.push(e.message)); p.on('dialog', d => { p.errs.push('Dialog'); d.dismiss(); });
    p.on('request', r => { const u = r.url(); if (!u.startsWith(URL1.slice(0, 22)) && !u.startsWith(M.url) && !/^https:\/\/fonts\.(googleapis|gstatic)\.com\/|^(blob|data):/.test(u)) p.net.push(u); });
    await p.addInitScript(() => { window.__ocheSyncDelay = 120; window.__ocheSyncRetry = 400; window.__ocheBotDelay = 5; window.__ocheFriendPoll = 150; });
    await p.goto(o.url || URL1); await wait(p, 300); return p;
  };
  const dev = async (o = {}) => tab(await b.newContext({ locale: o.locale || 'de-DE', viewport: o.vp || { width: 390, height: 844 }, colorScheme: o.scheme || 'dark', reducedMotion: 'reduce' }), o);
  /* Doppeltipp-Schutz der App: zwischen zwei Annahmen wie ein Mensch warten */
  const cl = async (p, a, arg) => { if (a === 'fr.yes' || a === 'fr.ok') await wait(p, 600); return p.locator(`[data-act="${a}"]${arg != null ? `[data-arg="${arg}"]` : ''}:not(.scrim):visible`).first().click({ timeout: 6000 }); };
  const until = async (p, f, arg, ms = 8000) => { try { await p.waitForFunction(f, arg, { timeout: ms, polling: 40 }); return true; } catch (e) { return false; } };
  const synced = p => until(p, () => T.AC.st === 'ok' && !T.AC.run && !T.AC.timer && T.acBases(T.PROF.cur).b.some(x => x.v === T.getS().sv && x.s.updatedAt === T.getS().updatedAt));
  const pull = async p => { await p.evaluate(() => T.acSync({ pull: true })); return synced(p); };
  const login = async (p, mail, name) => {
    await p.evaluate(() => { T.closeLayer(); T.go('settings'); }); await cl(p, 'ac.open'); await p.fill('#acMail', mail); await cl(p, 'ac.send'); await until(p, () => T.AC.step === 'code' && !T.AC.busy);
    await p.fill('#acCode', M.codes[mail].c); await cl(p, 'ac.verify');
    if (name) { await until(p, () => T.AC.step === 'name' && !T.AC.busy); await p.fill('#acName', name); await cl(p, 'ac.setname'); }
    await until(p, () => T.acOn() && T.AC.step === 'me'); await synced(p); await p.evaluate(() => { T.closeLayer(); T.go('home'); });
  };
  const text = p => p.evaluate(() => document.querySelector('#layer').innerText + '\n' + document.querySelector('#view').innerText);
  const sync = p => p.evaluate(() => T.frSync({ ask: true }));
  /* Setup öffnen, Gast-Freund per Code dazuholen */
  const hostCode = async (h, gm = 'x01') => { await h.evaluate(gm => { T.closeLayer(); T.openPartySetup(gm); }, gm); await cl(h, 'fr.host'); await until(h, () => T.FR.code); return h.evaluate(() => T.FR.code.c); };
  const join = async (f, c) => { await f.evaluate(() => { T.closeLayer(); T.go('play', { pick: true }); document.querySelector('.toast')?.remove(); }); await wait(f, 320); await cl(f, 'fr.join'); await f.fill('#frIn', c); await wait(f, 320); await cl(f, 'fr.check'); await until(f, () => !T.FR.busy && (T.FR.view === 'confirm' || T.FR.note)); };
  const pair = async (h, f, gm) => { const c = await hostCode(h, gm); await join(f, c); await cl(f, 'fr.ok'); await until(f, () => T.FR.view === 'joined'); await until(h, () => T.getMPS().players.some(p => p.fr)); await f.evaluate(() => T.closeLayer()); return c; };
  /* Match vom Setup aus zu Ende spielen: Darts wie von Bots (fester Zufall), menschliche Eingabe-Arten; stop = vor dem Abschluss anhalten */
  const PLAY = `(function(seed, skill, stop){ const rn = T.mulberry32(seed), cb = [T.calibrateBot(skill[0], 35), T.calibrateBot(skill[1], 35)];
    for (let k = 0; k < 6000 && T.getG() && !T.getG().st.done; k++) { const G = T.getG(), c = G.cfg, st = G.st, i = st.cur, b = cb[Math.min(i, 1)], bot = c.players[i].k === 'bot' ? { bot: 1 } : {}; G.ui.hold = null;
      if (c.type === 'match') { const L = st.pl[i]; if (!bot.bot && L.vd === 0 && L.rem > 170 && rn() < .5) { let s = 0, r = L.rem; for (let j = 0; j < 3; j++) { const v = T.botThrow('T20', b, rn).seg; s += T.segVal(v); } T.dispatch({ k: 'visit', s }); } else T.dispatch({ k: 'dart', seg: T.botThrow(T.botAim(L.rem, 3 - L.vd, { dOut: c.params.dOut !== false, dIn: c.params.dIn, opened: L.opened }), b, rn).seg, ...bot, ...(!bot.bot && rn() < .2 ? { nd: 1 } : {}) }); }
      else if (c.mode === 'bobs' && !bot.bot) T.dispatch({ k: 'hpr', h: rn() < .5 ? 0 : rn() < .7 ? 1 : 2 }); else if ((c.mode === 'drill' || c.mode === 'atc') && !bot.bot) T.dispatch({ k: 'hit', v: rn() < .4 ? 'HIT' : 'MISS' });
      else if (c.mode === 'score100' && !bot.bot && rn() < .5 && !st.vis.length) T.dispatch({ k: 'visit', s: [26, 45, 60, 100, 140, 180, 85][Math.floor(rn() * 7)] });
      else T.dispatch({ k: 'dart', seg: T.botThrow(T.PR[c.mode].aim(st, c, i, { avg: 60 }), b, rn).seg, ...bot }); }
    const d = T.getG().st.done; if (!d) return JSON.stringify([T.getG().st.cur, T.getG().events.length, T.getG().events.slice(-3), T.getG().cfg.title]); if (!stop) T.finishGame(false); return d; })`;
  const play = (p, seed = 1, skill = [60, 60]) => p.evaluate(`${PLAY}(${seed}, ${JSON.stringify(skill)})`);
  const sessH3 = p => p.evaluate(() => T.getS().sessions.filter(s => s.id.startsWith('h3-')));
  const opts = (p, o) => p.evaluate(o => { Object.assign(T.getMPS(), o); T.render(); }, o);

  /* ================= QR ================= */
  {
    const p = await dev();
    const r = await p.evaluate(L => L.map(x => T.qrMatrix(x)), QR.map(x => x.t)), h = m => crypto.createHash('sha256').update(m.map(x => x.join('')).join('\n')).digest('hex');
    ok('QR: gleich wie eine unabhängige Bibliothek (Versionen 1–10)', r.every((m, i) => m && h(m) === QR[i].h), r.map((m, i) => (m && h(m) === QR[i].h ? '' : QR[i].t.length)).filter(Boolean).join());
    ok('QR: zu langer Text → kein Bild statt eines falschen', await p.evaluate(() => T.qrMatrix('x'.repeat(214)) === null));

    /* ================= Rechnung: genau wie ein mitspielendes Profil ================= */
    const mode = await p.evaluate(PLAY => {
      const play = eval(PLAY), res = [], dump = {}; const S0 = T.getS(); S0.profile.name = 'Wirt_1'; T.commit();
      const pid = T.createProfile('Fritz'); const cfgs = [];
      const pl = n => [{ nm: 'Wirt_1', k: 'me' }, { nm: 'Fritz', k: 'guest' }].concat([{ nm: 'Gustl', k: 'guest' }, { nm: 'Bot · Liga', k: 'bot', avg: 60, dq: 30, my: false, ...T.calibrateBot(60, 30) }].slice(0, n - 2));
      for (const [start, dOut, dIn, fmt, legs, sets, n] of [[501, true, false, 'ft', 2, 0, 2], [301, true, true, 'bo', 3, 0, 3], [701, false, false, 'ft', 1, 0, 2], [501, true, false, 'ft', 2, 3, 2], [301, false, true, 'ft', 3, 0, 4]])
        cfgs.push({ src: 'free', mode: 'mp', type: 'match', free: true, title: start + ' · ' + n + ' Spieler', players: pl(n), params: { start, dOut, dIn, fmt, legs, sets, first: 0, input: 'visit' } });
      const P = { cricket: [{}, { v: 'ct' }], clock: [{}, { v: 'double', bull: false }, { v: 'any', skip: true, order: 'rnd' }], shanghai: [{}], halveit: [{}], killer: [{}], konter: [{}, { fmt: 'ft', n: 3 }], droute: [{}], bobs: [{}], drill: [{ target: 'D10' }], atc: [{}], ladder: [{}], random: [{}], score100: [{ target: 19 }, { visits: 10 }] };
      for (const m in P) for (const x of P[m]) for (const n of [2, 3]) cfgs.push(T.partyCfg(m, pl(n), { ...x, first: 0 }));
      const cmp = [];
      cfgs.forEach((cfg, ci) => { for (let seed = 1; seed <= 6; seed++) for (const i of [1]) {
        T.setS(T.freshState()); T.getS().profile.ob = 1; T.getS().profile.name = 'Wirt_1';
        T.startGame(JSON.parse(JSON.stringify(cfg))); { const pr = play(seed * 7 + ci, seed % 2 ? [75, 55] : [45, 80]); if (pr !== true) { cmp.push(cfg.mode + ': nicht fertig ' + pr); T.finishGame(true); continue; } }
        const R = T.getRES(), c = R.cfg, k = c.mode + (seed === 1 ? '' : ''), D = JSON.parse(JSON.stringify(T.frPayload(R, i))); (dump[c.mode] || (dump[c.mode] = [])).length < 2 && dump[c.mode].push(D);
        localStorage.setItem(T.profKey(pid), JSON.stringify({ ...T.freshState(), profile: { ...T.freshState().profile, name: 'Fritz', ob: 1 } }));
        const R2 = { ...R, cfg: { ...c, players: c.players.map((p, j) => j === i ? { nm: p.nm, k: 'prof', pid } : p) } }; if (c.type === 'match') R2.match = R.match.map((m, j) => j === i ? { ...m, k: 'prof' } : m);
        (c.type === 'match' ? T.recordProfileMatch : T.recordProfileParty)(R2, i);
        const want = JSON.parse(localStorage.getItem(T.profKey(pid))), W = want.sessions[0];
        const F = T.freshState(); F.profile.ob = 1; F.profile.name = 'Fritz'; T.setS(F);
        const X = T.frRead(D, 'Wirt_1'); if (!X) { cmp.push(`${c.mode} #${ci}/${seed}: abgelehnt`); if (cmp.length < 3) window.__bad = D; continue; }
        const id = T.frUuid(); T.frApply(id, Date.now(), X); T.frApply(id, Date.now(), X);
        const s = T.getS(), G = s.sessions[0], z = x => T.canon(x), rec = r => { const o = {}; for (const k in r) if (k !== 'longestStreak') o[k] = r[k].v; return z(o); }, me = L => L.find(p => p.k === 'me');
        const strip = m => ({ ...me(m), ...(me(m).v ? {} : {}) }), w2 = T.cleanSession(W);
        const df = []; if (s.sessions.length !== 1) df.push('Anzahl ' + s.sessions.length); if (z(G.sm) !== z(w2.sm)) df.push('sm'); if (z(G.v) !== z(w2.v)) df.push('v'); if (R.st.win && R.st.win.length > 1 && !R.st.win.includes(i)) w2.res.passed = false;   // wie im eigenen Match
        if (z(G.res) !== z(w2.res)) df.push('res ' + z(G.res) + z(w2.res)); if (G.mode !== w2.mode || G.t !== w2.t || G.tg !== w2.tg || G.mf !== w2.mf) df.push('Kopf');
        if (c.type === 'party') { const v = T.PR[c.mode].value(R.st, c, i), k = c.mode === 'clock' && v != null ? 'clk_' + T.clockRule(c.params) : c.mode === 'cricket' && R.st.nv[i] >= 5 ? 'crMpr' : c.mode === 'halveit' ? 'halveit' : ''; if (k && v > 0) want.records[k] = { v }; }   // wie im eigenen Match (finishParty)
        if (rec(s.records) !== rec(want.records)) df.push('Rekorde ' + rec(s.records) + rec(want.records)); if (z(s.lastTrain) !== z(want.lastTrain)) df.push('lastTrain');
        if (w2.mp ? z(strip(G.mp)) !== z(strip(w2.mp)) || G.mp.map(x => x.legs + '/' + x.sets + '/' + x.w + x.nm).join() !== w2.mp.map(x => x.legs + '/' + x.sets + '/' + x.w + x.nm).join() : z(strip(G.pg.pl)) !== z(strip(w2.pg.pl)) || G.pg.v !== w2.pg.v || G.pg.dr !== w2.pg.dr) df.push('Tabelle ' + z(G.mp || G.pg) + z(w2.mp || w2.pg));
        if (s.profile.xp || Object.keys(s.levels).length || Object.keys(s.vs.guests).length || Object.keys(s.vsg.guests).length || Object.keys(s.vs.bots).length) df.push('XP/Level/Bilanz');
        if (/"avg"|"v":\[/.test(JSON.stringify(D.pl))) df.push('Daten anderer Spieler');
        if (df.length) cmp.push(`${c.mode} #${ci}/${seed}: ${df.join('; ').slice(0, 500)}`);
      } });
      return { cmp, dump, n: cfgs.length * 6, bad: window.__bad };
    }, PLAY);
    ok(`Alle Spiele (${Object.keys(mode.dump).length} Modi, ${mode.n} Matches): gleiche Statistik und Rekorde wie ein mitspielendes Profil, 0 XP, einmal gezählt`, !mode.cmp.length && Object.keys(mode.dump).length === 14, mode.cmp.slice(0, 5).join(' | '));
    if (process.env.DUMP) { fs.writeFileSync(path.join(__dirname, 'fixtures/h3_payloads.json'), JSON.stringify([].concat(...Object.values(mode.dump))) + '\n'); if (mode.bad) fs.writeFileSync(path.join(SHOT, 'bad.json'), JSON.stringify(mode.bad)); }

    /* ================= Manipulierte Angebote ================= */
    const mp = mode.dump.mp[0], by = m => mode.dump[m][0];
    const bad = { 'Version 2': [mp, d => { d.v = 2; }], 'unbekanntes Spiel': [mp, d => { d.m = 'level'; }], 'Level': [mp, d => { d.m = 'constructor'; }], 'Aufnahme höher': [mp, d => { d.sv[0][0] = 180; delete d.sv[0][4]; }], 'Aufnahme gestrichen': [mp, d => { d.sv.splice(1, 1); }], 'mehr Darts': [mp, d => { d.d += 3; }], 'weniger Darts': [mp, d => { d.d -= 3; }],
      'Rest passt nicht': [mp, d => { d.sv[1][2] = 300; }], 'Summe passt nicht zu den Darts': [mp, d => { d.sv[0] = [100, 3, d.st, 0, ['S1', 'S1', 'S1']]; }], 'Doppel-Treffer dazu': [mp, d => { d.dbl.push(['D20', 1]); }], 'Doppel-Fehlwurf dazu': [mp, d => { d.dbl.push(['D20', 0]); }], 'Checkouts erfunden': [mp, d => { d.co[0] += 1; }], 'Chancen erfunden': [mp, d => { d.co[2] += 5; }], 'High Finish 170': [mp, d => { d.fin[0] = 170; }],
      'Sieger vertauscht': [mp, d => { d.w = [d.w[0] ? 0 : 1]; }], 'Legs erfunden': [mp, d => { d.pl[d.me].l += 1; }], 'ohne Gastgeber': [mp, d => { d.pl[0].k = 'guest'; }], 'zweimal ich': [mp, d => { d.pl[0].k = 'me'; }], 'Startzahl 100': [mp, d => { d.st = 100; }], 'Text statt Liste': [mp, d => { d.sv = 'x'; }], 'null': [mp, d => { d.pl[0] = null; }], 'NaN': [mp, d => { d.d = 'NaN'; }], 'unmögliche Aufnahme 179': [mp, d => { d.sv[0] = [179, 3, d.st, 0]; }],
      'Cricket mit X01-Würfen': [by('cricket'), d => { d.sv = [[180, 3, null, 0]]; }], 'Cricket mit Doppelquote': [by('cricket'), d => { d.dbl = [['D20', 1]]; }], 'Cricket mit Checkouts': [by('cricket'), d => { d.co = [1, 1, 1, 0]; d.fin = [170]; }], 'Cricket MPR 9': [by('cricket'), d => { d.val = 9; }], 'Cricket fremder Zähler': [by('cricket'), d => { d.q.ck_n_a = 1; }], 'Cricket 5 Spiele': [by('cricket'), d => { d.q.cr_n = 5; }], 'Cricket Zähler riesig': [by('cricket'), d => { d.q.cr_mk_std = 1e6; }],
      'Clock-Rekord 1': [by('clock'), d => { d.val = 1; }], 'Bob’s-Score erfunden': [by('bobs'), d => { d.val = 1437; }], 'Bob’s Doppel vertauscht': [by('bobs'), d => { d.dbl[0][0] = 'BULL'; }], 'Doppel-Runde 21 Darts': [by('atc'), d => { d.val = 21; }], 'Drill-Quote erfunden': [by('drill'), d => { d.val = 100; }], '100 Darts: Ø erfunden': [by('score100'), d => { d.val = 180; }], '100 Darts: Aufnahme mit Rest': [by('score100'), d => { d.sv[0][2] = 501; }], 'Halve-It-Score erfunden': [by('halveit'), d => { d.val += 500; }], 'Leiter ohne Checkout': [by('ladder'), d => { d.val = 170; d.fin = []; d.co = [0, d.dbl.length, 0, 0]; d.dbl.forEach(x => { x[1] = 0; }); }], '__proto__ als Zähler': [by('cricket'), d => { d.q = JSON.parse('{"__proto__":{"x":1},"cr_n":1}'); }] };
    const L = Object.entries(bad).map(([n, [d, f]]) => { const x = JSON.parse(JSON.stringify(d)); f(x); return [n, JSON.stringify(x)]; });
    const br = await p.evaluate(L => L.filter(([n, x]) => T.frRead(JSON.parse(x), 'Wirt_1') !== null).map(x => x[0]).concat([null, 5, 'x', [], {}, { v: 1 }].filter(x => T.frRead(x, 'Wirt_1') !== null).map(String), T.frRead(JSON.parse(L[0][1].replace('"v":2', '"v":1')), '<b>') ? ['Name des Gastgebers'] : []), L);
    ok(`Manipulierte Angebote: ${L.length + 7} Fälle verworfen, X01-Ø und Doppelquote nicht verfälschbar`, !br.length, br.join(', '));
    const x = await p.evaluate(d => { d.t = '<img src=x onerror=1>'; d.f = '<b>x</b>'; d.pl[0].nm = '<i>'; const X = T.frRead(d, 'Wirt_1'); T.setS(T.freshState()); T.getS().profile.ob = 1; T.FR.offers = []; if (!X) return 'verworfen'; T.frApply(T.frUuid(), Date.now(), X); const e = document.createElement('div'); e.innerHTML = T.gameDetailHtml(T.getS().sessions[0]); return e.querySelectorAll('img,i:not([class]),b:not([class])').length + JSON.stringify(T.getS().sessions[0]).replace(/[^<>]/g, ''); }, JSON.parse(JSON.stringify(mp)));
    ok('HTML in Texten: weder gespeichert noch ausgeführt', x === '0', x);
    await p.context().close();
  }

  /* ================= Zwei Konten, zwei Geräte ================= */
  const h = await dev(), f = await dev(), f2 = await dev();
  await login(h, 'wirt@example.com', 'Wirt_1'); await login(f, 'fritz@example.com', 'Fritz'); await login(f2, 'fritz@example.com');
  const g0 = await f.evaluate(() => T.careerGames());
  {
    const c = await hostCode(h);
    ok('Gastgeber: 8 Ziffern, QR, Restzeit, Hinweis fürs iPhone', /^\d{8}$/.test(c) && await h.evaluate(() => !!document.querySelector('.fr-qr svg.qr') && /9:5\d|10:00/.test(document.querySelector('#frLeft').textContent) && /iPhone/.test(document.querySelector('.fr-sheet').innerText)));
    await h.screenshot({ path: SHOT + 'code.png' });
    await join(f, '1234'); ok('Zu kurzer Code: Hinweis, keine Anfrage', /8 Ziffern/.test(await text(f)) && !M.n('friend_check'));
    await f.fill('#frIn', String((+c + 1) % 1e8).padStart(8, '0')); await cl(f, 'fr.check'); await until(f, () => T.FR.note);
    ok('Falscher Code: verständliche Meldung', /falsch, abgelaufen/.test(await text(f)));
    await f.fill('#frIn', c.slice(0, 4) + ' ' + c.slice(4)); await cl(f, 'fr.check'); await until(f, () => T.FR.view === 'confirm');
    ok('Freund sieht vor dem Bestätigen den Benutzernamen des Gastgebers', /Bei Wirt_1 mitspielen/i.test(await text(f))); await f.screenshot({ path: SHOT + 'bestaetigen.png' });
    ok('Vor dem Bestätigen: noch niemand im Match', await h.evaluate(() => T.getMPS().players.length === 1) && M.fr.grants.length === 0);
    await cl(f, 'fr.ok'); await until(f, () => T.FR.view === 'joined'); await until(h, () => T.getMPS().players.length === 2);
    ok('Gastgeber: Freund steht mit Benutzername in der Liste', await h.evaluate(() => { const p = T.getMPS().players[1]; return p.nm === 'Fritz' && !!p.fr && /Freund mit Konto/.test(document.querySelector('.plist').innerText) && !document.querySelector('.fr-sheet'); }));
    await wait(h, 100); await h.screenshot({ path: SHOT + 'setup.png' });
    const n1 = M.log.length; await wait(h, 900); ok('Nach dem Beitritt: keine weiteren Abfragen', M.log.length === n1, M.log.slice(n1).map(e => e.p).join());
    const ls = await h.evaluate(() => { let o = ''; for (let i = 0; i < localStorage.length; i++) o += localStorage.getItem(localStorage.key(i)); return o; }), tk = Object.values(M.sess).filter(s => s.uid === M.uid('fritz@example.com')).flatMap(s => [s.cur, ...Object.keys(s.at)]);
    ok('Gerät des Gastgebers: weder E-Mail noch Konto-ID noch Token des Freundes', !ls.includes('fritz@example') && !ls.includes(M.uid('fritz@example.com')) && !tk.some(t => ls.includes(t)));
    await f.evaluate(() => T.closeLayer());

    // Match 1
    await opts(h, { legs: 1, startMode: 'fix' }); await cl(h, 'mp.start'); const fo = await h.evaluate(() => T.getG().cfg.players[1].fo);
    ok('Laufendes Match übersteht ein Neuladen samt Freigabe', !!fo && await h.evaluate(() => { const c = T.cleanGameCfg(JSON.parse(JSON.stringify(T.getG().cfg))); return c.players[1].fo === T.getG().cfg.players[1].fo && c.players[1].fr === T.getG().cfg.players[1].fr; }));
    ok('Vor dem Ende: kein Angebot', !M.fr.offers[fo]);
    await play(h, 3, [40, 85]); await until(h, () => T.frLoad().o[T.getRES().cfg.players[1].fo].s === 'ok');
    ok('Nach dem Match: Angebot beim Server, Zeile auf dem Ergebnis', M.fr.offers[fo].state === 'open' && await until(h, () => /Fritz kann das Match jetzt in DartPath übernehmen/.test(document.querySelector('#view').innerText)));
    await h.screenshot({ path: SHOT + 'ergebnis.png' });
    const hs = await h.evaluate(() => { const s = T.getS(), x = s.sessions[s.sessions.length - 1]; return { n: T.careerGames(), g: s.vs.guests.Fritz.n, me: x.mp[1], v: s.v }; });
    ok('Statistik des Gastgebers wie mit jedem Gast', hs.n === 1 && hs.g === 1 && hs.me.k === 'guest');
    const body = M.log.filter(e => e.p.includes('friend_offer')).map(e => e.b).join('');
    ok('Gesendet: nur Würfe des Freundes, nichts aus dem Spielstand des Gastgebers', !/wirt@|"xp"|sessions|"avg"/.test(body) && JSON.parse(body).p_data.sv.length === hs.me.v.length);
    await sync(f); await f.evaluate(() => { T.closeLayer(); T.go('home'); });
    ok('Freund: Startseite zeigt das offene Match mit Gegner, Ergebnis und Ø', await f.evaluate(a => { const x = document.querySelector('.fr-card').innerText; return /gegen Wirt_1/.test(x) && /(Sieg|Niederlage).*1/.test(x) && x.includes(a.toFixed(1).replace('.', ',')); }, hs.me.avg), await f.evaluate(() => document.querySelector('.fr-card')?.innerText.replace(/\n/g, ' ')));
    await f.screenshot({ path: SHOT + 'offen.png' });
    ok('Vor dem Annehmen zählt nichts', await f.evaluate(() => T.careerGames()) === g0);
    await cl(f, 'fr.yes'); await until(f, () => T.getS().sessions.some(s => s.id.startsWith('h3-')));
    const s1 = (await sessH3(f))[0];
    ok('Angenommen: Match in der Statistik, gleiche Werte wie beim Gastgeber, Karte weg', s1.id === 'h3-' + fo && s1.res.value === hs.me.avg && s1.mp[1].v.join() === hs.me.v.join() && s1.mp[1].dq === hs.me.dq && await until(f, () => !document.querySelector('.fr-card')), JSON.stringify(s1.res));
    ok('Angenommen: keine XP, keine Level', await f.evaluate(() => T.getS().profile.xp === 0 && !Object.keys(T.getS().levels).length));
    await synced(f); await pull(f2); ok('Zweites Gerät des Freundes: genau einmal', (await sessH3(f2)).length === 1);
    const d = await f.evaluate(() => { T.go('stats'); T.openSheet(T.gameDetailHtml(T.getS().sessions[0]), 'x'); return document.querySelector('#layer .sheet').innerText; }); ok('Details im Verlauf: ohne „undefined“ oder „NaN“', !/undefined|NaN/.test(d) && /Wirt_1/.test(d)); await wait(f); await f.screenshot({ path: SHOT + 'details.png' }); await f.evaluate(() => { T.closeLayer(); T.go('home'); });

    // Revanche: neue Kennung, dieselbe Freigabe; Annahme auf zwei Geräten zugleich
    await cl(h, 'mp.rematch'); const fo2 = await h.evaluate(() => T.getG().cfg.players[1].fo); await play(h, 9, [80, 60]); await until(h, () => T.frLoad().o[T.getRES().cfg.players[1].fo].s === 'ok');
    ok('Revanche: eigenes Angebot, kein neuer Code nötig', fo2 !== fo && M.fr.offers[fo2].state === 'open' && M.fr.grants.length === 1);
    await sync(f); await sync(f2); for (const p of [f, f2]) await p.evaluate(() => T.go('home')); M.delay = 150;
    await Promise.all([cl(f, 'fr.yes'), cl(f2, 'fr.yes')]); await until(f, () => T.careerGames() === 2); await until(f2, () => T.careerGames() === 2); M.delay = 0;
    await synced(f); await synced(f2); await pull(f); await pull(f2); await pull(f);
    const c1 = await f.evaluate(() => T.canon({ ...T.getS(), sv: 0, updatedAt: 0 })), c2 = await f2.evaluate(() => T.canon({ ...T.getS(), sv: 0, updatedAt: 0 }));
    ok('Zugleich auf zwei Geräten angenommen: überall genau einmal, gleicher Stand', (await sessH3(f)).length === 2 && (await sessH3(f2)).length === 2 && c1 === c2 && M.of('fritz@example.com').sessions.length === 2);
    ok('… Darts und XP nicht doppelt', await f.evaluate(() => { const s = T.getS(); return T.periodSm(null).d === s.sessions.reduce((a, x) => a + x.sm.d, 0) && s.profile.xp === 0; }));
  }
  /* ================= Korrektur und Zurücknehmen ================= */
  {
    await cl(h, 'mp.rematch'); const id = await h.evaluate(() => T.getG().cfg.players[1].fo); await play(h, 21); await until(h, () => T.frLoad().o[T.getRES().cfg.players[1].fo].s === 'ok');
    const d1 = JSON.stringify(M.fr.offers[id].data); await sync(f); await f.evaluate(() => T.go('home'));
    await h.evaluate(() => T.resultFix()); await until(h, () => Object.values(T.frLoad().o).every(x => x.s !== 'q'));
    ok('Korrektur: Angebot sofort zurückgenommen', M.fr.offers[id].state === 'withdrawn' && M.fr.offers[id].data == null);
    await cl(f, 'fr.yes'); await until(f, () => !T.FR.busy); ok('Zurückgenommenes annehmen: Hinweis, zählt nicht', (await sessH3(f)).length === 2 && /gibt es nicht mehr/.test(await text(f)));
    await h.evaluate(() => { for (let j = 0; j < 3; j++) T.dispatch({ k: 'dart', seg: 'MISS' }); }); await play(h, 5); await until(h, () => T.frLoad().o[T.getRES().cfg.players[1].fo].s === 'ok');
    ok('Danach zu Ende gespielt: dasselbe Angebot, neue Fassung', M.fr.offers[id].state === 'open' && M.fr.offers[id].rev === 3 && JSON.stringify(M.fr.offers[id].data) !== d1, JSON.stringify([M.fr.offers[id].state, M.fr.offers[id].rev, JSON.stringify(M.fr.offers[id].data) !== d1]));
    await sync(f); await f.evaluate(() => T.go('home')); const v = M.fr.offers[id]; v.rev++;   // Korrektur, während der Freund noch die alte Fassung sieht
    await cl(f, 'fr.yes'); await until(f, () => !T.FR.busy && T.FR.offers[0] && T.FR.offers[0].rev === 4); ok('Zwischendurch korrigiert: alte Fassung wird nicht übernommen, neue erscheint', (await sessH3(f)).length === 2 && /korrigiert/.test(await text(f)));
    await cl(f, 'fr.yes'); await until(f, () => T.careerGames() === 3); ok('Neue Fassung angenommen', (await sessH3(f)).length === 3);
    v.rev = 3; await h.evaluate(() => T.resultFix()); await until(h, () => /schon übernommen/.test(document.querySelector('#layer').innerText)); ok('Korrektur nach der Annahme: Gastgeber erfährt es, beim Freund bleibt es bei einem Match', M.fr.offers[id].state === 'accepted' && /zählt nur bei dir/.test(await text(h)));
    await h.evaluate(() => T.dispatch({ k: 'dart', seg: 'MISS' })); await play(h, 6); await wait(h, 200); ok('… und das Ergebnis sagt es ebenfalls', /hat das Match schon übernommen/.test(await text(h)) && M.fr.offers[id].state === 'accepted'); await pull(f);
    // Abbruch
    await cl(h, 'mp.rematch'); const ab = await h.evaluate(() => { T.dispatch({ k: 'visit', s: 60 }); const x = T.getG().cfg.players[1].fo; T.finishGame(true); return x; }); await wait(h, 200); ok('Abgebrochen: kein Angebot, kurzer Hinweis', !M.fr.offers[ab] && /Abgebrochene Matches/.test(await text(h)));
  }
  /* ================= Offline, verlorene Antwort, Neuladen ================= */
  {
    await cl(h, 'mp.rematch'); const id = await h.evaluate(() => T.getG().cfg.players[1].fo); await h.context().setOffline(true); await play(h, 31); await wait(h, 300);
    ok('Offline: Ergebnis wartet auf dem Gerät', !M.fr.offers[id] && /sobald du online bist/.test(await text(h)));
    await h.context().setOffline(false); M.dropAfter = e => e.p.includes('friend_offer'); await h.reload(); await wait(h, 700); await h.evaluate(() => T.frSync({ ask: true })); await until(h, () => Object.values(T.frLoad().o).every(x => x.s !== 'q'));
    ok('Nach dem Neuladen nachgesendet; Antwort verloren → noch einmal, trotzdem nur ein Angebot', M.fr.offers[id].state === 'open' && M.log.filter(e => e.p.includes('friend_offer') && e.b.includes(id)).length >= 2 && Object.values(M.fr.offers).filter(o => o.state === 'open').length === 1);
    await sync(f); await f.evaluate(() => T.go('home')); await f.context().setOffline(true); await cl(f, 'fr.yes'); await until(f, () => !T.FR.busy);
    ok('Offline angenommen: vorgemerkt, noch nicht gezählt', (await sessH3(f)).length === 3 && /sobald du online bist/.test(await text(f)));
    await f.context().setOffline(false); M.dropAfter = e => e.p.includes('friend_answer'); await f.reload(); await wait(f, 600); await f.evaluate(() => T.frSync({ ask: true })); await until(f, () => T.careerGames() === 4);
    ok('Wieder online: genau einmal eingetragen, auch nach verlorener Antwort', (await sessH3(f)).length === 4 && await f.evaluate(() => T.frLoad().y.length === 0));
    // Annahme wartet, solange ein Spiel läuft oder das Ergebnis offen ist
    await h.evaluate(() => { T.go('play'); T.playLast(); }); ok('„Nochmal wie zuletzt“: Freund ist wieder als Freund dabei', await h.evaluate(() => !!T.getG().cfg.players.find(p => p.nm === 'Fritz').fo)); const id2 = await h.evaluate(() => T.getG().cfg.players.find(p => p.fr).fo); await play(h, 33); await until(h, () => Object.values(T.frLoad().o).every(x => x.s !== 'q'));
    await f.evaluate(i => { T.frUpd(d => { d.y.push({ i, r: 1 }); }); T.startGame({ src: 'free', mode: 'mp', type: 'match', free: true, title: '301 · 2 Spieler', players: [{ nm: 'Fritz', k: 'me' }, { nm: 'Anna', k: 'guest' }], params: { start: 301, dOut: true, dIn: false, fmt: 'ft', legs: 1, sets: 0, first: 0, input: 'visit' } }); }, id2); await sync(f); await wait(f, 200);
    const n4 = (await sessH3(f)).length; await play(f, 2); await sync(f); await wait(f, 200); const n5 = (await sessH3(f)).length; await f.evaluate(() => T.go('home')); await until(f, () => T.getS().sessions.filter(s => s.id.startsWith('h3-')).length === 5);
    ok('Während Spiel und Ergebnis wird nichts eingerechnet, danach genau einmal', n4 === 4 && n5 === 4 && (await sessH3(f)).length === 5 && await f.evaluate(() => T.careerGames()) === 6);
    await synced(f); await pull(f2); ok('Alle Geräte gleich', (await sessH3(f2)).length === 5 && await f2.evaluate(() => T.careerGames()) === 6);
  }
  /* ================= Ablehnen, Widerruf, Ablauf ================= */
  {
    await h.evaluate(() => { T.go('home'); T.openPartySetup('cricket'); T.getMPS().players.length = 1; T.render(); }); ok('Bestätigter Freund: im nächsten Setup mit einem Tipp dabei', await h.locator('[data-act="fr.add"]').count() === 1); await cl(h, 'fr.add'); await opts(h, { startMode: 'fix' }); await cl(h, 'mp.start'); const id = await h.evaluate(() => T.getG().cfg.players[1].fo); await play(h, 41, [50, 70]); await until(h, () => T.frLoad().o[T.getRES().cfg.players[1].fo].s === 'ok'); await h.screenshot({ path: SHOT + 'cricket.png' });
    const a0 = await f.evaluate(() => { const s = T.periodSm(null); return [T.avgOf(s), JSON.stringify(T.dblPct(s))]; }); await sync(f); await f.evaluate(() => T.go('home')); await cl(f, 'fr.yes'); await until(f, () => T.getS().sessions.some(s => s.mode === 'cricket')); const a1 = await f.evaluate(() => { const s = T.periodSm(null); return [T.avgOf(s), JSON.stringify(T.dblPct(s)), s.q.cr_n]; });
    ok('Cricket: zählt im Modus, X01-Ø und Doppelquote unverändert', a0[0] === a1[0] && a0[1] === a1[1] && a1[2] === 1 && M.fr.offers[id].state === 'accepted');
    await cl(h, 'p.again'); const no = await h.evaluate(() => T.getG().cfg.players[1].fo); await play(h, 43); await until(h, () => T.frLoad().o[T.getRES().cfg.players[1].fo].s === 'ok'); await sync(f); await f.evaluate(() => T.go('home')); const n = await f.evaluate(() => T.careerGames()); await cl(f, 'fr.no'); await wait(f); ok('Ablehnen fragt nach', /Match ablehnen/i.test(await text(f))); await f.locator('#layer .dlg .btn.danger').click(); await until(f, () => !T.FR.offers.length);
    ok('Abgelehnt: gelöscht, zählt nicht', M.fr.offers[no].state === 'declined' && M.fr.offers[no].data == null && await f.evaluate(() => T.careerGames()) === n);
    await f.evaluate(() => { T.acOpen(); }); await cl(f, 'fr.open'); await until(f, () => T.FR.in.length && !T.FR.run); await wait(f, 100); ok('Übersicht: wer Ergebnisse schicken darf, mit „Beenden“', /Wirt_1/.test(await text(f)) && /Kein|kein Match/.test(await text(f))); await f.screenshot({ path: SHOT + 'uebersicht.png' }); await cl(f, 'fr.end'); await until(f, () => !T.FR.in.length); await f.evaluate(() => T.closeLayer());
    await cl(h, 'p.again'); const rv = await h.evaluate(() => T.getG().cfg.players[1].fo); await play(h, 44); await until(h, () => T.frLoad().o[T.getRES().cfg.players[1].fo].s === 'revoked'); ok('Freigabe vom Freund beendet: nichts kommt an, Gastgeber sieht warum', !M.fr.offers[rv] && await until(h, () => /hat die Freigabe beendet/.test(document.querySelector('#view').innerText)));
    await sync(h); await h.evaluate(() => { T.go('home'); T.openPartySetup('x01'); T.getMPS().players = T.getMPS().players.slice(0, 1); T.render(); }); ok('Danach: Freund nicht mehr zum Antippen als Konto', await h.locator('[data-act="fr.add"]').count() === 0);
    // abgelaufene Freigabe auf dem Gerät: startet als normaler Gast
    await pair(h, f, 'x01'); await h.evaluate(() => { T.frUpd(d => { for (const k in d.g) d.g[k].t = Date.now() - 1; }); T.render(); }); ok('Abgelaufene Freigabe: in der Liste sichtbar', /Freigabe abgelaufen/.test(await text(h))); await cl(h, 'mp.start'); ok('… Match läuft als normaler Gast', await h.evaluate(() => { const p = T.getG().cfg.players.find(x => x.nm === 'Fritz'); T.finishGame(true); return p.k === 'guest' && !p.fr && !p.fo; }));
    // Code-Ablauf
    M.codeTtl = 1; const c = await hostCode(h).catch(() => ''); await h.evaluate(() => { if (T.FR.code) T.FR.code.x = Date.now() + 300; }); await until(h, () => T.FR.note === 'fr.e.old'); const n2 = M.log.length; await wait(h, 700); ok('Code abgelaufen: Hinweis und „Neuer Code“, keine Abfragen mehr', /abgelaufen/.test(await text(h)) && await h.locator('.fr-sheet [data-act="fr.code"]').count() === 1 && M.log.length === n2); M.codeTtl = 0;
    await wait(f, 900); await join(f, c || '00000000'); ok('Freund mit abgelaufenem Code: abgewiesen', /falsch, abgelaufen/.test(await text(f)));
    await cl(h, 'fr.code'); await until(h, () => T.FR.code); const c2 = await h.evaluate(() => T.FR.code.c); await join(h, c2).catch(() => {}); ok('Eigener Code: klare Meldung', /dein eigener Code/.test(await text(h))); await h.evaluate(() => { T.closeLayer(); T.go('home'); });
    const n3 = M.log.length; await wait(h, 900); ok('Dialog geschlossen: keine Dauerabfragen', M.log.length === n3, M.log.slice(n3).map(e => e.p).join());
    for (let i = 0; i < 12; i++) await f.evaluate(async i => { T.FR.typed = '0000000' + i % 10; const e = document.querySelector('#frIn'); if (e) e.value = T.FR.typed; await T.FR_ACT['fr.check'](); }, i); await until(f, () => T.FR.note === 'fr.e.rate'); ok('Durchprobieren: nach 10 Versuchen gesperrt', /Zu viele Versuche/.test(await text(f))); M.fr.tries = {}; await f.evaluate(() => T.closeLayer());
  }
  /* ================= Manipulierter Server ================= */
  {
    const n = await f.evaluate(() => T.careerGames()); M.fail = e => e.p.endsWith('friend_sync') ? [200, { ok: true, now: Date.now(), n: 3, offers: [{ id: 'x', rev: 1, host: 'Wirt_1', at: 1, data: {} }, { id: '10000000-0000-4000-8000-000000000001', rev: 1, host: '<img src=x>', at: Date.now(), data: {} }, { id: '10000000-0000-4000-8000-000000000002', rev: 1, host: 'Wirt_1', at: Date.now(), data: { v: 1, m: 'mp', sv: [[180, 3, 501, 0]], d: 9999 } }], in: [{ g: 'x', host: '<b>', until: 9e15 }, null], out: 'x' }] : null;
    await sync(f); await f.evaluate(() => { T.go('home'); }); const r = await f.evaluate(() => ({ o: T.FR.offers.length, x: document.querySelectorAll('.fr-card img, [data-act="fr.yes"]').length, t: document.querySelector('.fr-card').innerText, i: T.FR.in.length })); ok('Unsinn vom Server: nur ablehnen möglich, nichts ausgeführt', r.o === 1 && r.x === 0 && /nicht lesbar/.test(r.t) && r.i === 0, JSON.stringify(r)); M.fail = null; await sync(f); ok('… und nichts gezählt', await f.evaluate(() => T.careerGames()) === n);
  }
  /* ================= Link ================= */
  {
    const c = await hostCode(h), u = await h.evaluate(c => location.href.split(/[?#]/)[0] + '#m=' + c, c);
    const l = await tab(f.context(), { url: u }); await until(l, () => T.FR.view === 'confirm'); ok('Link angemeldet: gleich zur Bestätigung, Code aus der Adresse entfernt', !(await l.url()).includes(c) && /Bei Wirt_1 mitspielen/i.test(await text(l))); ok('Code steht nie in einer Server-Adresse', !M.log.some(e => (e.p + e.s).includes(c) || JSON.stringify(e.h).includes(c))); await l.close(); await f.evaluate(() => localStorage.removeItem('oche.acct.m'));
    const n = await dev({ url: u }); await until(n, () => T.FR.view === 'joinlogin'); ok('Link ohne Anmeldung: Code groß, Hinweis auf die installierte App, Anmelden', (await text(n)).includes(c.slice(0, 4) + ' ' + c.slice(4)) && /installiert/.test(await text(n)) && !(await n.url()).includes(c)); await n.screenshot({ path: SHOT + 'link-abgemeldet.png' });
    await cl(n, 'ac.open'); await n.fill('#acMail', 'neu@example.com'); await cl(n, 'ac.send'); await until(n, () => T.AC.step === 'code' && !T.AC.busy); await n.fill('#acCode', M.codes['neu@example.com'].c); await cl(n, 'ac.verify'); await until(n, () => T.AC.step === 'name' && !T.AC.busy); await n.fill('#acName', 'Neuling'); await cl(n, 'ac.setname'); await until(n, () => T.FR.view === 'confirm'); ok('Nach der Anmeldung geht es mit dem Code weiter', /Bei Wirt_1 mitspielen/i.test(await text(n))); await cl(n, 'fr.ok'); await until(h, () => T.getMPS().players.some(p => p.nm === 'Neuling')); ok('… und der Neue steht beim Gastgeber', await h.evaluate(() => T.getMPS().players.some(p => p.nm === 'Neuling' && p.fr)));
    // Gleicher Name wie der Gastgeber
    await h.evaluate(() => { const s = T.getS(); s.profile.name = 'Neuling'; T.commit(); T.openMatchSetup('mp'); }); await cl(h, 'fr.add'); ok('Gleicher Name wie der Gastgeber: mit Zusatz', await h.evaluate(() => T.getMPS().players[1].nm === 'Neuling (2)')); await h.evaluate(() => { T.getS().profile.name = 'Wirt_1'; T.commit(); T.go('home'); });
    // Freund löscht/wechselt nichts beim Gastgeber: Abmelden entfernt den Einstieg, Daten bleiben getrennt
    await n.evaluate(() => { T.closeLayer(); T.acOpen(); }); await cl(n, 'ac.out'); await cl(n, 'ac.outwipe'); await until(n, () => !T.acOn()); ok('Abmelden mit Löschen: auch die Freigaben-Daten sind weg', await n.evaluate(() => !Object.keys(localStorage).some(k => k.startsWith('oche.acct.h.')))); await n.context().close();
  }
  /* ================= SQL fehlt ================= */
  {
    M.noFriend = true; const p = await dev(); await login(p, 'ohne@example.com', 'Ohne_1'); await wait(p, 300); ok('SQL fehlt: Start ohne Fehler und ohne Meldung', !p.errs.length && !(await p.locator('.fr-card').count()) && !(await p.locator('.toast').filter({ hasText: 'eingerichtet' }).count()) && await p.evaluate(() => T.errLog ? T.errLog().length === 0 : true).catch(() => true));
    const n = M.n('friend_'); await p.reload(); await wait(p, 600); await p.evaluate(() => { T.go('play'); T.go('home'); T.frWake(); }); await wait(p, 300); ok('SQL fehlt: danach keine Anfragen mehr von selbst', M.n('friend_') === n, M.n('friend_') - n + '');
    await p.evaluate(() => T.openPartySetup('x01')); await cl(p, 'fr.host'); await until(p, () => T.FR.note); ok('SQL fehlt: ruhige Meldung im Dialog, keine Wiederholung', /noch nicht eingerichtet/.test(await text(p)) && !p.errs.length); const m = M.n('friend_'); await wait(p, 600); ok('… und keine Dauerabfrage', M.n('friend_') === m); await p.screenshot({ path: SHOT + 'sql-fehlt.png' });
    ok('SQL fehlt: der Abgleich läuft normal weiter', await p.evaluate(() => { T.closeLayer(); T.getS().profile.goal = 'play'; T.commit(); return true; }) && await synced(p));
    M.noFriend = false; await cl(p, 'fr.host'); await until(p, () => T.FR.code); ok('SQL nachgeholt: sofort nutzbar', await p.evaluate(() => /^\d{8}$/.test(T.FR.code.c) && T.frLoad().no === 0)); await p.context().close();
  }
  /* ================= Ohne Konto, Export, ältere Version ================= */
  {
    const p = await dev(); const n = M.log.length; await p.evaluate(() => T.openPartySetup('x01')); await cl(p, 'fr.host'); ok('Ohne Konto: Erklärung und Anmelden, keine Anfrage', /beide angemeldet/.test(await text(p)) && M.log.length === n && !p.net.length); await p.context().close();
    const e = await h.evaluate(() => JSON.stringify(T.getS())); ok('Spielstand: keine Freigabe-, Angebots- oder Code-Daten, Format unverändert', !/"fr"|"fo"|oche\.acct/.test(e) && M.log.filter(x => x.p.endsWith('save_state')).every(x => JSON.parse(x.b).p_data.v === 1));
  }
  /* ================= Layout ================= */
  for (const [w, hh, loc, sch, big] of [[320, 568, 'de-DE', 'dark', 1], [320, 568, 'en-US', 'light', 0], [390, 844, 'de-DE', 'light', 0], [820, 1180, 'en-US', 'dark', 0]]) {
    const p = await dev({ vp: { width: w, height: hh }, locale: loc, scheme: sch }), bad = [];
    const chk = async n => { await wait(p, 200); if (big) await p.evaluate(() => { const E = [...document.querySelectorAll('#view *, #layer *')].filter(e => !e.closest('svg') && !e.dataset.gr), z = E.map(e => parseFloat(getComputedStyle(e).fontSize)); E.forEach((e, i) => { e.style.fontSize = z[i] * 1.3 + 'px'; e.dataset.gr = 1; }); });
      const x = await p.evaluate(() => { const o = [], W = innerWidth; if (document.documentElement.scrollWidth > W) o.push('Seite breiter'); const root = document.querySelector('#layer .sheet') || document.querySelector('.fr-card') || document.querySelector('#view');   // Startseite: nur die neue Karte

        for (const e of root.querySelectorAll('button, p, b, small, span, h2, svg.qr, input')) { const r = e.getBoundingClientRect(); if (!r.width || !e.offsetParent && e.tagName !== 'svg') continue; const s = getComputedStyle(e); if (r.right > W + 1 || r.left < -1) o.push('raus: ' + e.className + ' ' + e.textContent.slice(0, 20)); if (e.scrollWidth > e.clientWidth + 1 && e.clientWidth && s.overflow === 'visible' && s.display !== 'inline') o.push('Überlauf: ' + e.tagName + ' ' + e.textContent.trim().slice(0, 24)); if (e.tagName === 'BUTTON' && r.height < 43.5) o.push('klein: ' + e.textContent.trim().slice(0, 20)); }
        return o; }); x.forEach(y => bad.push(n + ' ' + y)); await p.screenshot({ path: `${SHOT}l-${w}-${loc.slice(0, 2)}-${n}.png` }); };
    await login(p, `l${w}${loc.slice(0, 2)}@example.com`, `Layout_Name_${w}_${loc.slice(0, 2)}`.slice(0, 20)); await p.evaluate(() => { document.querySelector('.toast')?.remove(); });
    await hostCode(p); await chk('code'); const code = await p.evaluate(() => T.FR.code.c); M.fr.tries = {}; await join(f, code); await cl(f, 'fr.ok'); await until(p, () => T.getMPS().players.length === 2); await chk('setup'); await f.evaluate(() => T.closeLayer());
    await opts(p, { legs: 1, startMode: 'fix' }); await cl(p, 'mp.start'); await play(p, 3); await until(p, () => /Fritz/.test(document.querySelector('[data-fr]')?.innerText || '')); await chk('ergebnis');
    await f.evaluate(() => { T.openPartySetup('x01'); T.getMPS().players.length = 1; }); const c2 = await hostCode(f); await join(p, c2); await chk('bestaetigen'); await cl(p, 'fr.ok'); await until(p, () => T.FR.view === 'joined'); await chk('dabei');
    await until(f, () => T.getMPS().players.length === 2); await opts(f, { legs: 1, startMode: 'fix' }); await f.evaluate(() => { T.getMPS().players.push({ nm: 'MMMMMMMMMMMMMMMMMMMM', k: 'guest' }); T.render(); }); await cl(f, 'mp.start'); await play(f, 4); await until(f, () => Object.values(T.frLoad().o).every(x => x.s !== 'q'));
    await cl(f, 'mp.rematch'); await play(f, 5); await until(f, () => Object.values(T.frLoad().o).every(x => x.s !== 'q')); await f.evaluate(() => T.go('home')); await sync(p); await p.evaluate(() => { T.closeLayer(); T.go('home'); }); await chk('start'); await cl(p, 'fr.open'); await until(p, () => !T.FR.run); await chk('liste');
    ok(`[${w}×${hh} ${loc} ${sch}${big ? ' 130 %' : ''}] nichts abgeschnitten oder zu klein`, !bad.length, bad.slice(0, 6).join(' | ')); if (loc === 'en-US') { const t = await text(p); ok(`[${w}] Englisch ohne deutsche Reste`, !/übernehmen|Freund|gegen |Sieg|Niederlage/i.test(t), (/übernehmen|Freund|gegen |Sieg|Niederlage/i.exec(t) || [''])[0]); }
    await p.context().close();
  }
  { const k = await h.evaluate(() => { const a = Object.keys(T.I18N.de).filter(k => k.startsWith('ac.fr.')).sort(), b = Object.keys(T.I18N.en).filter(k => k.startsWith('ac.fr.')).sort(); return a.join() === b.join() && a.length > 60; }); ok('Texte: Deutsch und Englisch vollständig', k); }
  ok('Keine Fehler in der Konsole, keine fremden Server', all.every(p => !p.errs.length && !p.net.length), all.flatMap(p => p.errs.concat(p.net)).slice(0, 5).join(' | '));
  ok('Server: jede Anfrage mit Publishable Key, nie als Bearer', !M.bad.length, M.bad.slice(0, 3).join());
  await b.close(); M.close();
  if (!process.env.V) console.log(R.join('\n')); const fl = R.filter(x => x.startsWith('FAIL')).length; console.log(`${R.length} Prüfungen, ${fl ? fl + ' FEHLER' : 'alle bestanden'}`); process.exit(fl ? 1 : 0);
})().catch(e => { console.log(R.join('\n')); console.log('ABBRUCH ' + (e && e.stack || e)); process.exit(1); });
