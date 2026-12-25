// QA Phase H3 (unabhängig von phase_h3.js): Zahlen mit eigenem Zähler nachgerechnet, alle Spiele gegen ein mitspielendes Profil, Gastgeber und andere unverändert,
// zufällig verfälschte Angebote, Annahme bei zwei Tabs, vollem Speicher, Import/Reset, Profil- und Kontowechsel, Abfragen, Leiste unten, Layout quer und klein, Screenreader.
const { chromium } = require('playwright');
const { spawnSync } = require('child_process');
const fs = require('fs'), path = require('path');
const { DEV, out } = require('./env');
const { testHtml } = require('../qa/harness');
const { mock } = require('./mock_supabase');
const R = []; const ok = (n, c, x = '') => { R.push((c ? 'PASS ' : 'FAIL ') + n + (x !== '' && x != null ? ' – ' + x : '')); if (process.env.V) console.log(R[R.length - 1]); };
const SHOT = out('qa_phase_h3'), wait = (p, ms = 150) => p.waitForTimeout(ms);
const EXTRA = ['FR', 'FR_ACT', 'frLoad', 'frUpd', 'frPayload', 'frRead', 'frApply', 'frHas', 'frSync', 'frWake', 'frReplay', 'frUuid', 'frOpen', 'AC', 'acOn', 'acLoad', 'acSync', 'acBases', 'acOpen', 'PROF', 'PR', 'freshState', 'migrate', 'canon', 'dispatch', 'finishGame', 'resultFix', 'startGame', 'go', 'closeLayer',
  'periodSm', 'avgOf', 'f9Of', 'dblPct', 'recordProfileMatch', 'recordProfileParty', 'createProfile', 'switchProfile', 'botAim', 'botThrow', 'calibrateBot', 'mulberry32', 'openPartySetup', 'profKey', 'partyCfg', 'clockRule', 'VS_MODES', 'gameDetailHtml', 'exportBackup', 'openSheet', 'errLog', 'acForget', 'summarize'];
/* Eigener Zähler für X01 (ohne Code der App). Wirft Dart für Dart und führt Buch. → {ev, tally} */
function ownMatch(rnd, o) {
  const val = s => s === 'MISS' ? 0 : s === '25' ? 25 : s === 'BULL' ? 50 : { S: 1, D: 2, T: 3 }[s[0]] * +s.slice(1), any = () => 'SDT'[Math.floor(rnd() * 3)] + (1 + Math.floor(rnd() * 20));
  const n = o.n, T = Array.from({ length: n }, () => ({ pts: 0, d: 0, f9p: 0, f9d: 0, s180: 0, s140: 0, s100: 0, tries: 0, hits: 0, hf: 0, hv: 0, legs: 0, best: 0, visits: 0, chances: 0 })), ev = [];
  let starter = 0;
  for (let leg = 0; ; leg++) {
    const rem = Array(n).fill(o.start), dl = Array(n).fill(0), vl = Array(n).fill(0); let i = starter, won = -1;
    while (won < 0) {
      const t = T[i], pre = rem[i]; let r = pre, tr = 0, bust = false, co = false; const g = [];
      if (o.co.has(pre)) t.chances++;
      for (let k = 0; k < 3 && !bust && !co; k++) {
        const one = r === 50 || (r <= 40 && r % 2 === 0), dbl = r === 50 ? 'BULL' : 'D' + r / 2; let s, aimed = false;
        if (one && r === 40 && rnd() < .4) s = rnd() < .8 ? 'S20' : 'S5';                      // absichtlich aufs Single: kein Doppelversuch
        else if (one) { aimed = true; s = rnd() < .38 ? dbl : rnd() < .5 ? 'MISS' : r === 50 ? '25' : 'S' + r / 2; }
        else if (r <= 60 && r % 2) s = rnd() < .8 ? 'S' + (r <= 41 ? 1 : r - 40) : 'S' + (1 + Math.floor(rnd() * 20));
        else s = rnd() < .45 ? 'T20' : rnd() < .6 ? 'S20' : any();
        if (aimed) tr++;
        g.push(s); r -= val(s);
        if (r === 0 && (s[0] === 'D' || s === 'BULL')) co = true; else if (r <= 1) bust = true;
        if (co && !aimed) tr++;                                                                // Checkout ist immer ein Doppel-Treffer
      }
      const sc = bust ? 0 : pre - r;
      if (!bust) rem[i] = r;
      t.d += g.length; dl[i] += g.length; vl[i]++; t.visits++; t.pts += sc; if (vl[i] <= 3) { t.f9p += sc; t.f9d += g.length; }
      if (sc === 180) t.s180++; if (sc >= 140) t.s140++; if (sc >= 100) t.s100++; t.hv = Math.max(t.hv, sc); t.tries += tr;
      const dd = tr - (co ? 1 : 0); g.forEach((s, k) => ev.push({ k: 'dart', seg: s, ...(k === g.length - 1 ? { dd } : {}) }));
      if (co) { t.hits++; t.hf = Math.max(t.hf, pre); t.legs++; t.best = t.best ? Math.min(t.best, dl[i]) : dl[i]; won = i; }
      i = (i + 1) % n;
    }
    if (T[won].legs >= o.legs) return { ev, tally: T, win: won };
    starter = (starter + 1) % n;
  }
}
const rng = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
/* Mit drei Darts und Doppel-Aus checkbar (selbst berechnet) */
const CO = (() => { const D = [50], S = [0, 25, 50]; for (let i = 1; i <= 20; i++) { D.push(2 * i); S.push(i, 2 * i, 3 * i); } const s = new Set(); for (const a of S) for (const b of S) for (const d of D) s.add(a + b + d); return s; })();
(async () => {
  const M = await mock(), b = await chromium.launch(), all = [];
  const cfg = path.join(SHOT, 'cfg.json'); fs.writeFileSync(cfg, JSON.stringify({ url: M.url, key: M.key }));
  const r0 = spawnSync('python3', [path.join(DEV, 'tools/build.py'), '--out', path.join(SHOT, 'artifact.html')], { env: { ...process.env, OCHE_ACCT_CONFIG: cfg }, encoding: 'utf8' });
  ok('Build', r0.status === 0, r0.stderr.trim().slice(0, 200));
  const URL1 = await testHtml(EXTRA, path.join(SHOT, 'pwa-src.html'));
  const tab = async (ctx, o = {}) => {
    const p = await ctx.newPage(); p.errs = []; all.push(p);
    p.on('pageerror', e => p.errs.push(e.message)); p.on('dialog', d => { p.errs.push('Dialog'); d.dismiss(); });
    await p.addInitScript(() => { window.__ocheSyncDelay = 120; window.__ocheSyncRetry = 400; window.__ocheBotDelay = 5; window.__ocheFriendPoll = 150; });
    await p.goto(o.url || URL1); await wait(p, 300); return p;
  };
  const dev = async (o = {}) => tab(await b.newContext({ locale: o.locale || 'de-DE', viewport: o.vp || { width: 390, height: 844 }, colorScheme: o.scheme || 'dark', reducedMotion: o.motion || 'reduce' }), o);
  const cl = async (p, a, arg) => { if (a === 'fr.yes' || a === 'fr.ok') await wait(p, 600); return p.locator(`[data-act="${a}"]${arg != null ? `[data-arg="${arg}"]` : ''}:not(.scrim):visible`).first().click({ timeout: 6000 }); };
  const until = async (p, f, arg, ms = 8000) => { try { await p.waitForFunction(f, arg, { timeout: ms, polling: 40 }); return true; } catch (e) { return false; } };
  const synced = p => until(p, () => T.AC.st === 'ok' && !T.AC.run && !T.AC.timer && T.acBases(T.PROF.cur).b.some(x => x.v === T.getS().sv && x.s.updatedAt === T.getS().updatedAt));
  const login = async (p, mail, name) => {
    await p.evaluate(() => { T.closeLayer(); T.go('settings'); }); await cl(p, 'ac.open'); await p.fill('#acMail', mail); await cl(p, 'ac.send'); await until(p, () => T.AC.step === 'code' && !T.AC.busy);
    await p.fill('#acCode', M.codes[mail].c); await cl(p, 'ac.verify');
    if (name) { await until(p, () => T.AC.step === 'name' && !T.AC.busy); await p.fill('#acName', name); await cl(p, 'ac.setname'); }
    await until(p, () => T.acOn() && T.AC.step === 'me'); await synced(p); await p.evaluate(() => { T.closeLayer(); T.go('home'); });
  };
  const text = p => p.evaluate(() => document.querySelector('#layer').innerText + '\n' + document.querySelector('#view').innerText);
  const sync = p => p.evaluate(() => T.frSync({ ask: true }));
  const h3 = p => p.evaluate(() => T.getS().sessions.filter(s => s.id.startsWith('h3-')).length);
  /* Fertiges Match des Gastgebers als Angebot in den Server legen (echter Weg: startGame → dispatch → finishGame) */
  const PLAYERS = `(n, fi) => { const L = [{ nm: 'Wirt_1', k: 'me' }, { nm: 'Gustl', k: 'guest' }, { nm: 'Bot · Liga', k: 'bot', avg: 60, dq: 30, my: false, ...T.calibrateBot(60, 30) }].slice(0, n - 1); L.splice(fi, 0, { nm: 'Fritz', k: 'guest' }); return L; }`;
  const PLAY = `(seed, avg) => { const rn = T.mulberry32(seed), cb = T.calibrateBot(avg, 35); for (let k = 0; k < 9000 && !T.getG().st.done; k++) { const G = T.getG(), c = G.cfg, st = G.st, i = st.cur, bot = c.players[i].k === 'bot', bt = bot ? { bot: 1 } : {}; G.ui.hold = null;
      if (c.type === 'match') { const L = st.pl[i]; T.dispatch({ k: 'dart', seg: T.botThrow(T.botAim(L.rem, 3 - L.vd, { dOut: c.params.dOut !== false, dIn: c.params.dIn, opened: L.opened }), cb, rn).seg, ...bt }); }
      else if (c.mode === 'bobs' && !bot) T.dispatch({ k: 'hpr', h: Math.floor(rn() * rn() * 4) }); else if ((c.mode === 'drill' || c.mode === 'atc') && !bot) T.dispatch({ k: 'hit', v: rn() < .35 ? 'HIT' : 'MISS' });
      else T.dispatch({ k: 'dart', seg: T.botThrow(T.PR[c.mode].aim(st, c, i, { avg: 60 }), cb, rn).seg, ...bt }); } return !!T.getG().st.done; }`;

  /* ================= X01 mit eigenem Zähler ================= */
  {
    const p = await dev(); const games = [];
    for (let s = 1; s <= 80; s++) { const n = 2 + s % 3, start = [301, 501, 701][s % 3 === 0 ? 0 : s % 5 === 0 ? 2 : 1], legs = 1 + s % 4; games.push({ n, start, legs, fi: s % n, ...ownMatch(rng(s * 97), { n, start, legs, co: CO }) }); }
    const res = await p.evaluate(({ games, PLAYERS }) => {
      const pl = eval(PLAYERS), out = [], pid = T.createProfile('Fritz');
      const three = F => { T.setS(F); const s = T.periodSm(null); return { avg: T.avgOf(s), f9: T.f9Of(s), dq: s, rec: Object.fromEntries(Object.entries(F.records).filter(([k]) => k !== 'longestStreak').map(([k, x]) => [k, x.v])), sess: F.sessions[0] }; };
      for (const g of games) {
        const S0 = T.freshState(); S0.profile.ob = 1; S0.profile.name = 'Wirt_1'; T.setS(S0);
        const P = pl(g.n, g.fi).map(x => x.k === 'bot' ? { nm: 'Otto', k: 'guest' } : x);
        T.startGame({ src: 'free', mode: 'mp', type: 'match', free: true, title: g.start + ' · ' + g.n + ' Spieler', players: P, params: { start: g.start, dOut: true, dIn: false, fmt: 'ft', legs: g.legs, sets: 0, first: 0, input: 'visit' } });
        for (const e of g.ev) T.dispatch(e); if (!T.getG().st.done) { out.push(null); T.finishGame(true); continue; }
        T.finishGame(false); const RR = T.getRES(), D = JSON.parse(JSON.stringify(T.frPayload(RR, g.fi)));
        const F = T.freshState(); F.profile.ob = 1; F.profile.name = 'Fritz'; T.setS(F); const X = T.frRead(D, 'Wirt_1'); if (!X) { out.push('abgelehnt'); continue; } T.frApply(T.frUuid(), Date.now(), X); const a = three(T.getS());
        localStorage.setItem(T.profKey(pid), JSON.stringify({ ...T.freshState(), profile: { ...T.freshState().profile, name: 'Fritz', ob: 1 } }));
        const c = RR.cfg, R2 = { ...RR, cfg: { ...c, players: c.players.map((p, j) => j === g.fi ? { nm: p.nm, k: 'prof', pid } : p) }, match: RR.match.map((m, j) => j === g.fi ? { ...m, k: 'prof' } : m) }; T.recordProfileMatch(R2, g.fi); const b = three(T.migrate(JSON.parse(localStorage.getItem(T.profKey(pid)))));
        const same = T.canon([a.avg, a.f9, a.dq, a.rec]) === T.canon([b.avg, b.f9, b.dq, b.rec]); out.push({ avg: a.avg, f9: a.f9, sm: a.sess.sm, rec: a.rec, won: a.sess.res.passed, mp: a.sess.mp[g.fi], same });
      }
      return out;
    }, { games, PLAYERS });
    const bad = [], eq = (a, c) => Math.abs((a || 0) - (c || 0)) < 1e-6; let nosc = 0;
    res.forEach((r, k) => { const g = games[k], t = g.tally[g.fi]; if (!r || r === 'abgelehnt') { bad.push(k + ' ' + r); return; }
      const da = r.sm.xa + Object.values(r.sm.dbl).reduce((s, x) => s + x[0], 0), dh = r.sm.xh + Object.values(r.sm.dbl).reduce((s, x) => s + x[1], 0), e = []; nosc += t.tries;
      if (!eq(r.avg, t.pts / t.d * 3)) e.push(`Ø ${r.avg} statt ${t.pts / t.d * 3}`); if (da !== t.tries || dh !== t.hits) e.push(`Doppel ${dh}/${da} statt ${t.hits}/${t.tries}`); if (r.sm.coL !== t.hits || r.sm.hf !== t.hf || r.sm.coC !== t.chances) e.push(`Checkout ${r.sm.coL} ${r.sm.hf} ${r.sm.coC} statt ${t.hits} ${t.hf} ${t.chances}`);
      if (r.sm.d !== t.d || r.sm.p !== t.pts || r.sm.legs !== t.legs || r.sm.h180 !== t.s180 || r.sm.h140 !== t.s140 || r.sm.h100 !== t.s100) e.push('Summen'); if (!eq(r.mp.f9, Math.round(t.f9p / t.f9d * 300) / 100)) e.push(`F9 ${r.mp.f9} statt ${t.f9p / t.f9d * 3}`);
      if (!eq(r.rec.highVisit, t.hv) || !eq(r.rec.highFinish, t.hf) || !eq(r.rec.most180, t.s180) || (g.start === 501 ? !eq(r.rec.fewest501, t.best) : r.rec.fewest501 || r.rec.bestF9)) e.push('Rekorde ' + JSON.stringify(r.rec)); if (r.won !== (g.win === g.fi)) e.push('Sieg'); if (!r.same) e.push('anders als mitspielendes Profil');
      if (e.length) bad.push(`#${k} ${e.join(', ')}`); });
    ok(`X01: ${games.length} Matches mit eigenem Zähler (Rest 40 mit absichtlicher S20 ohne Doppelversuch): Ø, First 9, Doppelquote, Checkouts, Rekorde stimmen`, !bad.length && nosc > 200, bad.slice(0, 4).join(' | '));

    /* ================= Alle Spiele ================= */
    const all14 = await p.evaluate(async ({ PLAYERS, PLAY }) => {
      const pl = eval(PLAYERS), play = eval(PLAY), bad = [], modes = new Set(), dump = {}, pid = T.PROF.list.find(x => x.id !== 'main').id; let N = 0;
      const P = { mp: [{ start: 501, dOut: true, dIn: false, fmt: 'ft', legs: 2, sets: 0 }, { start: 301, dOut: true, dIn: true, fmt: 'ft', legs: 1, sets: 3 }, { start: 301, dOut: false, dIn: false, fmt: 'bo', legs: 3, sets: 0 }], cricket: [{}, { v: 'ct' }, { v: 'nop' }], clock: [{}, { v: 'triple' }, { v: 'single', bull: false }], shanghai: [{}], halveit: [{}], killer: [{}], konter: [{}], droute: [{}], bobs: [{}], drill: [{ target: 'D20', darts: 15 }], atc: [{}], ladder: [{}], random: [{}], score100: [{ target: 20 }, { target: 19, visits: 10 }] };
      const strip = (S, t) => T.canon({ ...S, updatedAt: 0, sv: 0, sessions: S.sessions.map(s => ({ ...s, id: 0, ts: 0 })), records: Object.fromEntries(Object.entries(S.records).map(([k, r]) => [k, r.v])), days: 0, vs: JSON.parse(JSON.stringify(S.vs).replace(/"ts":\d+/g, '"ts":0')), vsg: JSON.parse(JSON.stringify(S.vsg).replace(/"ts":\d+/g, '"ts":0')), undone: 0 }).replace(/\d{13}/g, '0');
      for (const m in P) for (const x of P[m]) for (const [n, fi] of [[2, 0], [2, 1], [3, 2], [4, 1]]) for (let seed = 1; seed <= 2; seed++) {
        { const c = new MessageChannel(); await new Promise(r => { c.port1.onmessage = r; c.port2.postMessage(0); }); c.port1.close(); }   // Pause je Partie: Ohne sie räumt der Browser nicht auf, der Speicher läuft voll und der Test hängt
        const mk = L => m === 'mp' ? { src: 'free', mode: 'mp', type: 'match', free: true, title: x.start + ' · ' + n + ' Spieler', players: L, params: { ...x, first: 0, input: 'visit' } } : T.partyCfg(m, L, { ...x, first: 0 });
        const rs = Math.random, run = L => { const r0 = T.mulberry32(seed * 31 + n); Math.random = r0; const S0 = T.freshState(); S0.profile.ob = 1; S0.profile.name = 'Wirt_1'; T.setS(S0); T.startGame(JSON.parse(JSON.stringify(mk(L)))); const d = play(seed * 1009 + n, 40 + seed * 14); Math.random = rs; T.finishGame(!d); return d; };
        const L = pl(n, fi); if (!run(L)) { bad.push(m + ' nicht fertig'); continue; } N++;
        const host = strip(T.getS()), RR = T.getRES(), D = JSON.parse(JSON.stringify(T.frPayload(RR, fi))); modes.add(D.m); (dump[D.m] = dump[D.m] || []).length < 3 && dump[D.m].push(D);
        // Gastgeber: dasselbe Match mit Freund (fr/fo) wie mit normalem Gast
        const L2 = L.map((p, i) => i === fi ? { ...p, fr: '10000000-0000-4000-8000-000000000001', fo: '10000000-0000-4000-8000-000000000002' } : p); run(L2); { const h2 = strip(T.getS()); if (h2 !== host) { let q = 0; while (h2[q] === host[q]) q++; bad.push(`${m}: Statistik des Gastgebers anders: ${host.slice(q - 60, q + 60)} ≠ ${h2.slice(q - 30, q + 60)}`); } }
        const c = RR.cfg, i = fi; localStorage.setItem(T.profKey(pid), JSON.stringify({ ...T.freshState(), profile: { ...T.freshState().profile, name: 'Fritz', ob: 1 } }));
        const R2 = { ...RR, cfg: { ...c, players: c.players.map((p, j) => j === i ? { nm: p.nm, k: 'prof', pid } : p) } }; if (RR.match) R2.match = RR.match.map((q, j) => j === i ? { ...q, k: 'prof' } : q);
        (c.type === 'match' ? T.recordProfileMatch : T.recordProfileParty)(R2, i); const W = T.migrate(JSON.parse(localStorage.getItem(T.profKey(pid))));
        const F = T.freshState(); F.profile.ob = 1; F.profile.name = 'Fritz'; T.setS(F); const X = T.frRead(D, 'Wirt_1'); if (!X) { bad.push(m + ': abgelehnt'); continue; } T.frApply(T.frUuid(), Date.now(), X);
        const S = T.getS(), st = Y => { T.setS(Y); const s = T.periodSm(null); return T.canon([s, T.avgOf(s), T.dblPct(s), Y.sessions[0].v, Y.sessions[0].res.value, Y.sessions[0].res.label]); }, a = st(S), w = st(W); T.setS(S);
        if (a !== w) bad.push(`${m} n${n} i${fi} s${seed}: ${a.slice(0, 200)} ≠ ${w.slice(0, 200)}`);
        for (const k in W.records) if (k !== 'longestStreak' && (!S.records[k] || S.records[k].v !== W.records[k].v)) bad.push(`${m}: Rekord ${k} fehlt oder falsch`);
        for (const k in S.records) if (k !== 'longestStreak' && !W.records[k] && !/^(clk_|crMpr$|halveit$)/.test(k)) bad.push(`${m}: Rekord ${k} zu viel`);   // diese drei wie im eigenen Match (finishParty)
      }
      return { bad, n: N, modes: modes.size, dump };
    }, { PLAYERS, PLAY });
    ok(`Alle Spiele (${all14.modes} Modi, ${all14.n} Partien, Freund an jeder Position): Zahlen wie ein mitspielendes Profil, Gastgeber wie mit normalem Gast`, all14.modes === 14 && !all14.bad.length, all14.bad.slice(0, 4).join(' | '));

    /* ================= Zufällig verfälschte Angebote ================= */
    const rnd = rng(4711), pool = [null, true, -1, -0, .5, 1e308, -1e308, 1e21, 999999, 2 ** 53, '', 'abc', '1e999', '9', '<img src=x onerror=window.__x=1>', '__proto__', [], [[]], {}, { __proto__: null, constructor: 1 }, [1, 2, 3, 4], { length: 5 }], muts = [];
    const L = Object.values(all14.dump).flat();
    for (let k = 0; k < 3000; k++) {
      const d = JSON.parse(JSON.stringify(L[Math.floor(rnd() * L.length)]));
      for (let m = 1 + Math.floor(rnd() * 2); m > 0; m--) { let o = d, dep = 0; for (;;) { const ks = Object.keys(o); if (!ks.length) break; const q = ks[Math.floor(rnd() * ks.length)]; if (o[q] && typeof o[q] === 'object' && (rnd() < .75 || !dep)) { o = o[q]; dep++; continue; } const r = rnd(); if (r < .5) o[q] = pool[Math.floor(rnd() * pool.length)]; else if (r < .8 && typeof o[q] === 'number') o[q] += [1, -1, 3, 60, 180, 1000][Math.floor(rnd() * 6)]; else if (r < .9) { if (Array.isArray(o)) o.splice(+q, 1); else delete o[q]; } else if (Array.isArray(o)) o.push(JSON.parse(JSON.stringify(o[q]))); break; } }
      muts.push(JSON.stringify(d));
    }
    muts.push(...L.slice(0, 5).map(d => JSON.stringify(d).replace('"v":1,', '"v":1,"zz":{"__proto__":{"polluted":1}},').replace(/"q":\{(?!\})/, '"q":{"__proto__":{"polluted":1},')), ...L.slice(0, 5).map(d => JSON.stringify(d).replace(/^\{/, '{"__proto__":{"polluted":1},')));
    const fz = await p.evaluate(async muts => { let acc = 0, nr = 0; const bad = []; const div = document.createElement('div');
      for (const x of muts) { let X; if (nr++ % 50 === 0) { const c = new MessageChannel(); await new Promise(r => { c.port1.onmessage = r; c.port2.postMessage(0); }); c.port1.close(); } const D = JSON.parse(x); try { X = T.frRead(D, 'Wirt_1'); } catch (e) { bad.push('wirft: ' + e.message); continue; } if (!X) continue; acc++;
        const F = T.freshState(); F.profile.ob = 1; F.profile.name = 'Fritz'; T.setS(F); try { T.frApply(T.frUuid(), Date.now(), X); const s = T.getS(), sm = T.periodSm(null), av = T.avgOf(sm), j = JSON.stringify(s); div.innerHTML = T.gameDetailHtml(s.sessions[0]);
          if (av != null && !(av >= 0 && av <= 180)) bad.push('Ø ' + av); let a = sm.xa || 0, h = sm.xh || 0; for (const k in sm.dbl) { a += sm.dbl[k][0]; h += sm.dbl[k][1]; } if (h > a || a > sm.d) bad.push('Doppel'); if (sm.hv > 180 || sm.hf > 180) bad.push('hv/hf'); (function walk(o) { for (const k in o) if (typeof o[k] === 'number') { if (!isFinite(o[k])) bad.push('nicht endlich: ' + k); } else if (o[k] && typeof o[k] === 'object') walk(o[k]); })(s); if (/[<>]/.test(j)) bad.push('HTML gespeichert');
          for (const k in s.records) if (!(s.records[k].v > 0 && s.records[k].v < 1e5)) bad.push('Rekord ' + k); if (div.querySelector('img,script') || /undefined|NaN/.test(div.textContent)) bad.push('Anzeige ' + (/.{12}(undefined|NaN).{12}/.exec(div.textContent) || [''])[0]); if (T.canon(T.migrate(JSON.parse(j)).sessions) !== T.canon(s.sessions)) bad.push('nach dem Laden anders'); if (s.profile.xp) bad.push('XP'); }
        catch (e) { bad.push('Einrechnen wirft: ' + e.message); } }
      if (({}).polluted || window.__x) bad.push('verschmutzt'); return { acc, bad: [...new Set(bad)] }; }, muts);
    const one = await p.evaluate(D => { const T1 = (m, f) => { const L = D[m].filter(d => { const x = JSON.parse(JSON.stringify(d)); if (!T.frRead(x, 'Wirt_1')) return true; f(x); return T.frRead(x, 'Wirt_1') !== null; }); return L.length ? [m] : []; }, up = (re, n) => d => { const k = Object.keys(d.q).find(k => re.test(k)); d.q[k] += n; };
      return [].concat(T1('droute', up(/_h$/, 40)), T1('droute', d => { d.val += 5; }), T1('clock', up(/_a_\d+_h$|_[sdt]_\d+_h$/, 40)), T1('halveit', up(/_a$/, 60)), T1('shanghai', d => { d.val = 1560; }), T1('konter', d => { d.val += 9; }), T1('konter', up(/_s1s$/, 1800)), T1('killer', d => { d.val = 5000; }), T1('killer', d => { d.q.kl_kl = d.d + 1; })); }, all14.dump);
    ok('Party-Spiele: mehr Treffer als Versuche oder erfundenes Ergebnis wird verworfen', !one.length, one.join());
    ok(`${muts.length} zufällig verfälschte Angebote: kein Absturz, nichts Unmögliches, kein HTML, Prototyp sauber (${fz.acc} noch gültig)`, !fz.bad.length && fz.acc < muts.length / 2, fz.bad.slice(0, 6).join(' | '));
    await p.context().close();
    globalThis.DUMP = all14.dump;
  }

  /* ================= Angebote direkt beim Server ================= */
  const { DUMP } = globalThis, f = await dev(); await login(f, 'fritz@example.com', 'Fritz');
  const host = 'aaaaaaaa-0000-4000-8000-000000000001', uid = M.uid('fritz@example.com'); M.users[host] = 'wirt@example.com'; M.prof[host] = 'Wirt_1'; M.fr = M.fr || { codes: [], grants: [], offers: {}, tries: {} };
  let oc = 0; const offer = (m = 'mp', o = {}) => { const id = `20000000-0000-4000-8000-${String(++oc).padStart(12, '0')}`; M.fr.offers[id] = { id, host, friend: uid, rev: 1, state: 'open', at: Date.now() - 1000 + oc, data: DUMP[m][oc % DUMP[m].length], ...o }; return id; };
  const show = async p => { await sync(p); await p.evaluate(() => { T.closeLayer(); T.go('home'); }); };
  {
    // zwei Tabs desselben Geräts, Doppel-Tipp
    const f2 = await tab(f.context()); offer(); await show(f); await show(f2); await wait(f, 600); M.delay = 80;
    await Promise.all([f.locator('[data-act="fr.yes"]').dblclick(), f2.locator('[data-act="fr.yes"]').dblclick()]); await until(f, () => T.getS().sessions.length); await until(f2, () => T.getS().sessions.length); M.delay = 0; await wait(f, 500); await f2.close(); await f.reload(); await wait(f, 500); await synced(f);
    ok('Zwei Tabs, Doppel-Tipp: genau einmal, auch im Konto', await h3(f) === 1 && M.of('fritz@example.com').sessions.length === 1, `${await h3(f)}/${M.of('fritz@example.com').sessions.length}`);

    // Speicher voll beim Annehmen
    const id = offer('cricket'); await show(f); await f.evaluate(() => { let n = 4e5, i = 0; while (n > 0) { try { localStorage.setItem('zz' + i++, 'x'.repeat(n)); } catch (e) { n = Math.floor(n / 2); } } });
    await f.context().route('**/rpc/save_state', r => r.abort()); await cl(f, 'fr.yes'); await until(f, () => T.getS().sessions.some(s => s.id.startsWith('h3-') && s.mode === 'cricket')); await wait(f, 300);
    const st = await f.evaluate(id => ({ store: T.getStore(), y: T.frLoad().y.length, disk: (localStorage.getItem('oche.v1') || '').includes('h3-' + id) }), id);
    ok('Voller Speicher: Match gespeichert oder weiter zum Nachholen vorgemerkt', st.disk || (st.store === 'broken' && st.y === 1), JSON.stringify(st));
    await f.evaluate(() => { Object.keys(localStorage).filter(k => k.startsWith('zz')).forEach(k => localStorage.removeItem(k)); }); await f.context().unroute('**/rpc/save_state'); await sync(f); await f.evaluate(() => { T.getS().profile.goal = 'play'; T.commit(); }); await synced(f); await f.reload(); await wait(f, 500);
    ok('… danach genau einmal, Vormerkung erledigt', await h3(f) === 2 && await until(f, () => !T.frLoad().y.length), `${await h3(f)}`);

    // Speicher nimmt gar nichts mehr an: Vormerkung bleibt, das Match kommt über das Konto zurück
    const idx = offer('shanghai'); await show(f); await f.evaluate(() => { Storage.prototype.setItem = () => { throw new DOMException('voll', 'QuotaExceededError'); }; }); await cl(f, 'fr.yes'); await until(f, () => T.getS().sessions.some(s => s.mode === 'shanghai'));
    const brk = await f.evaluate(() => [T.getStore(), T.frLoad().y.length].join()); await until(f, () => T.AC.st === 'ok', null, 4000); await wait(f, 500); await f.reload(); await until(f, () => T.getS().sessions.some(s => s.mode === 'shanghai'));
    ok('Speicher nimmt nichts an: noch vorgemerkt, nach dem Neuladen genau einmal aus dem Konto', brk === 'broken,1' && await f.evaluate(i => T.getS().sessions.filter(s => s.id === 'h3-' + i).length, idx) === 1 && await h3(f) === 3, brk); await synced(f);

    // Reset nach der Übernahme: kommt nicht zurück, auch wenn dieselbe Annahme wiederholt wird; Import eines Backups zählt nicht doppelt
    const bak = await f.evaluate(() => JSON.stringify(T.getS())); await synced(f); await f.evaluate(() => { T.closeLayer(); T.go('settings'); });
    await f.evaluate(async b => { const s = T.migrate(JSON.parse(b)); s.resetAt = Date.now(); s.sv = T.getS().sv; T.setS(s); T.commit(); T.frUpd(d => { d.y = s.sessions.map(x => ({ i: x.id.slice(3), r: 1 })); }); await T.frSync({ ask: true }); }, bak);
    ok('Import nach der Übernahme, Annahme wiederholt: nichts doppelt', await h3(f) === 3 && await f.evaluate(() => !T.frLoad().y.length)); await synced(f);
    // Reihenfolge und Datum: Match liegt zwischen anderen
    ok('Partien bleiben nach Zeit sortiert', await f.evaluate(() => T.getS().sessions.every((s, i, a) => !i || a[i - 1].ts <= s.ts)));

    // Anfrage läuft, Profil wechselt
    const id3 = offer('halveit'); await show(f); const pid = await f.evaluate(() => T.createProfile('Zweit')); M.delay = 400; await wait(f, 600); const ck = f.locator('[data-act="fr.yes"]').click(); await wait(f, 150); await f.evaluate(id => T.switchProfile(id), pid); await ck; await wait(f, 1500); M.delay = 0;
    const other = await f.evaluate(() => ({ n: T.getS().sessions.length, o: T.FR.offers.length, c: document.querySelectorAll('.fr-card').length, cur: T.PROF.cur })); await f.evaluate(() => T.switchProfile('main')); await until(f, () => T.getS().sessions.some(s => s.mode === 'halveit')); await wait(f, 300);
    ok('Profilwechsel während der Annahme: anderes Profil leer, danach genau einmal im richtigen', other.n === 0 && !other.o && !other.c && other.cur === pid && await f.evaluate(i => T.getS().sessions.filter(s => s.id === 'h3-' + i).length, id3) === 1, JSON.stringify(other)); await synced(f);
    ok('Freigaben und Warteschlange je Profil getrennt', await f.evaluate(p => !localStorage.getItem('oche.acct.h.' + p) || !JSON.parse(localStorage.getItem('oche.acct.h.' + p)).u, pid));

    // Abmelden mit offener Annahme, wieder anmelden
    offer('bobs'); await show(f); await f.context().route('**/rpc/friend_answer', async r => { await r.fetch().catch(() => {}); await r.abort(); }); await cl(f, 'fr.yes'); await until(f, () => !T.FR.busy); const n0 = await h3(f); await f.context().unroute('**/rpc/friend_answer'); await f.evaluate(() => { T.closeLayer(); T.acOpen(); }); await cl(f, 'ac.out'); await cl(f, 'ac.outkeep'); await until(f, () => !T.acOn()); const q0 = M.log.length; await f.evaluate(() => { T.go('play'); T.go('home'); T.frWake(); }); await wait(f, 400);
    ok('Abgemeldet: keine Anfragen, keine Karte', M.log.length === q0 && !(await f.locator('.fr-card').count()), M.log.slice(q0).map(e => e.p).join()); await login(f, 'fritz@example.com'); await until(f, () => T.getS().sessions.some(s => s.mode === 'bobs'), null, 5000);
    ok('Antwort verloren, abgemeldet, wieder angemeldet: genau einmal', await h3(f) === n0 + 1, `${n0} → ${await h3(f)}`);
    // Anderes Konto im selben Profil sieht nichts davon
    const g = await dev(); await login(g, 'gerda@example.com', 'Gerda'); offer('atc'); await sync(g); ok('Anderes Konto sieht fremde Angebote nicht', await g.evaluate(() => !T.FR.offers.length)); await g.context().close(); await show(f); await cl(f, 'fr.yes'); await wait(f, 400);
  }
  /* ================= Gastgeber: Kontowechsel, Abmelden während des Matches ================= */
  {
    const h = await dev(); await login(h, 'wirt2@example.com', 'Wirt_2'); const hid = M.uid('wirt2@example.com'), g = '30000000-0000-4000-8000-000000000001'; M.fr.grants.push({ id: g, code: 'x', host: hid, friend: uid, at: Date.now() - 1000, until: Date.now() + 36e5, rev: false }); await sync(h);
    ok('Gastgeber kennt nur Benutzername und Ende der Freigabe', await h.evaluate(g => JSON.stringify(Object.keys(T.frLoad().g[g]).sort()) === '["n","o","t"]' && T.frLoad().g[g].n === 'Fritz', g));
    const start = () => h.evaluate(g => { T.closeLayer(); T.startGame({ src: 'free', mode: 'mp', type: 'match', free: true, title: '301 · 2 Spieler', players: [{ nm: 'Wirt_2', k: 'me' }, { nm: 'Fritz', k: 'guest', fr: g }], params: { start: 301, dOut: true, dIn: false, fmt: 'ft', legs: 1, sets: 0, first: 0, input: 'visit' } }); return T.getG().cfg.players[1].fo; }, g);
    const end = () => h.evaluate(P => { eval(P)(5, 60); T.finishGame(false); }, PLAY);
    const fo = await start(); ok('Match mit Freund bekommt eine Kennung', !!fo); M.sess = Object.fromEntries(Object.entries(M.sess).filter(([, s]) => s.uid !== hid)); await end(); await wait(h, 500);   // Anmeldung läuft während des Matches ab
    ok('Anmeldung endet während des Matches: Ergebnis wartet, Match gespeichert', !M.fr.offers[fo] && await h.evaluate(fo => T.getS().sessions.length === 1 && T.frLoad().o[fo].s === 'q', fo) && /sobald du online bist/.test(await text(h)));
    await login(h, 'wirt2@example.com'); await sync(h); ok('… nach dem Anmelden kommt es an', M.fr.offers[fo] && M.fr.offers[fo].state === 'open');
    // Neuer Angemeldeter im selben Profil darf Wartendes nicht senden
    await h.context().setOffline(true); const f3 = await start(); await end(); await h.evaluate(() => { const d = JSON.parse(localStorage.getItem('oche.acct')); d.links.main.u = 'bbbbbbbb-0000-4000-8000-000000000009'; localStorage.setItem('oche.acct', JSON.stringify(d)); T.AC.mem = null; }); await h.context().setOffline(false); await sync(h); await wait(h, 300);
    ok('Anderes Konto im selben Profil: Wartendes des vorigen wird nicht gesendet', !M.fr.offers[f3] && await h.evaluate(() => !Object.keys(T.frLoad().o).length));
    await h.context().close();
  }
  /* ================= Abfragehäufigkeit ================= */
  {
    await sync(f); const n = M.n('friend_'); for (let i = 0; i < 12; i++) await f.evaluate(i => { T.go(['home', 'path', 'play', 'train', 'stats', 'home'][i % 6]); document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('online')); }, i); await wait(f, 500);
    ok('Hin und her wechseln: keine zusätzlichen Abfragen', M.n('friend_') === n, `${M.n('friend_') - n}`);
  }
  /* ================= Leiste unten ================= */
  for (const motion of ['reduce', 'no-preference']) {
    const p = await dev({ motion }); const bad = [];
    for (const r of ['play', 'home', 'path', 'home', 'stats', 'play', 'train', 'home']) { const x = await p.evaluate(r => { T.go(r); const a = [...document.querySelectorAll('#nav button')], on = a.filter(b => b.getAttribute('aria-current')), col = a.map(b => getComputedStyle(b).color), c = col.filter(x => x !== col[(a.indexOf(on[0]) + 1) % 5]); return { on: on.map(b => b.dataset.arg).join(), lit: c.length === 1 && c[0] === col[a.indexOf(on[0])] }; }, r); if (x.on !== r || !x.lit) bad.push(r + ':' + JSON.stringify(x)); }
    ok(`Leiste unten zeigt sofort den richtigen Tab (Bewegung: ${motion})`, !bad.length, bad.join(' ')); await p.context().close();
  }
  /* ================= Layout, Tastatur, Screenreader ================= */
  for (const [w, hh, loc, sch, z] of [[320, 568, 'de-DE', 'light', 1.3], [568, 320, 'de-DE', 'dark', 1], [844, 390, 'en-US', 'light', 1.3], [768, 1024, 'de-DE', 'light', 1.3], [1180, 820, 'en-US', 'dark', 1]]) {
    const p = await dev({ vp: { width: w, height: hh }, locale: loc, scheme: sch }), bad = [], tag = `${w}x${hh}-${loc.slice(0, 2)}`, mail = `q${w}@example.com`; await login(p, mail, `Ein_langer_Name_${w}`); const me = M.uid(mail);
    const chk = async n => { await wait(p, 200); if (z > 1) await p.evaluate(z => { const E = [...document.querySelectorAll('#view *, #layer *')].filter(e => !e.closest('svg') && !e.dataset.gr), q = E.map(e => parseFloat(getComputedStyle(e).fontSize)); E.forEach((e, i) => { e.style.fontSize = q[i] * z + 'px'; e.dataset.gr = 1; }); }, z); await p.screenshot({ path: `${SHOT}${tag}-${n}.png` });
      (await p.evaluate(() => { const o = [], W = innerWidth, sh = document.querySelector('#layer .sheet, #layer .dlg'), root = sh || document.querySelector('.fr-card, .fr-line, .plist') || document.querySelector('#view'); if (document.documentElement.scrollWidth > W) o.push('Seite breiter');
        if (sh) { const r = sh.getBoundingClientRect(); if (r.top < -1 || r.bottom > innerHeight + 1) o.push('Blatt ragt raus'); if (!sh.getAttribute('aria-label') || sh.getAttribute('aria-modal') !== 'true') o.push('Blatt ohne Namen'); if (!sh.contains(document.activeElement)) o.push('Fokus nicht im Blatt'); const bd = sh.querySelector('.sheet-body') || sh; if (bd.scrollHeight > bd.clientHeight + 1 && !/auto|scroll/.test(getComputedStyle(bd).overflowY + getComputedStyle(sh).overflowY)) o.push('nicht scrollbar'); }
        for (const e of root.querySelectorAll('button, input, p, b, small, span, h2, svg.qr')) { const r = e.getBoundingClientRect(); if (!r.width) continue; if (r.right > W + 1 || r.left < -1) o.push('raus: ' + e.textContent.slice(0, 20)); if (/BUTTON|INPUT/.test(e.tagName) && (r.height < 43.5 || r.width < 43.5)) o.push(`klein ${Math.round(r.width)}×${Math.round(r.height)}: ` + (e.textContent || e.id).slice(0, 20)); if (e.scrollWidth > e.clientWidth + 1 && e.clientWidth && getComputedStyle(e).display !== 'inline') o.push('Überlauf: ' + e.textContent.trim().slice(0, 24)); if (/BUTTON/.test(e.tagName) && !(e.textContent.trim() || e.getAttribute('aria-label'))) o.push('Knopf ohne Namen'); if (e.tagName === 'INPUT' && !(e.labels && e.labels.length) && !e.getAttribute('aria-label')) o.push('Feld ohne Namen'); }
        const L = document.querySelector('#frLeft'); if (L && L.getAttribute('aria-live') !== 'off') o.push('Restzeit wird jede Sekunde vorgelesen'); return [...new Set(o)]; })).forEach(x => bad.push(n + ' ' + x)); };
    await p.evaluate(() => { document.querySelector('.toast')?.remove(); T.openPartySetup('x01'); }); await cl(p, 'fr.host'); await until(p, () => T.FR.code); await wait(p); await chk('code'); const c = await p.evaluate(() => T.FR.code.c);
    ok(`[${tag}] Code vorlesbar als einzelne Ziffern`, await p.evaluate(c => document.querySelector('.fr-num [role="img"]').getAttribute('aria-label') === c.split('').join(' '), c));
    await p.keyboard.press('Escape'); await wait(p, 100); const esc = await p.evaluate(() => !document.querySelector('#layer .sheet') && document.activeElement && document.activeElement.dataset.act === 'fr.host'); if (!esc) bad.push('Escape: Blatt zu, Fokus zurück');
    await p.evaluate(() => T.go('play', { pick: true })); await wait(p, 400); await cl(p, 'fr.join'); await wait(p, 100); await chk('eingabe'); await p.fill('#frIn', '99999999'); await p.keyboard.press('Enter'); await until(p, () => T.FR.note); await chk('falsch'); if (!await p.evaluate(() => { const i = document.querySelector('#frIn'); return i.getAttribute('aria-invalid') === 'true' && document.getElementById(i.getAttribute('aria-describedby')).getAttribute('role') === 'alert'; })) bad.push('Fehler nicht am Feld');
    M.fr.codes.push({ id: 'c' + w, host, code: '1234' + String(w).padStart(4, '0'), x: Date.now() + 6e5 }); await p.fill('#frIn', '1234' + String(w).padStart(4, '0')); await wait(p, 400); await p.keyboard.press('Enter'); await until(p, () => T.FR.view === 'confirm'); await chk('bestaetigen'); await cl(p, 'fr.ok'); await until(p, () => T.FR.view === 'joined'); await wait(p); await p.evaluate(() => T.closeLayer());
    offer('mp', { friend: me }); offer('killer', { friend: me }); offer('mp', { friend: me, data: { v: 9 } }); await show(p); await wait(p); await p.evaluate(() => { document.querySelector('.toast')?.remove(); document.querySelector('.fr-card').scrollIntoView(); }); await chk('start'); await cl(p, 'fr.open'); await until(p, () => !T.FR.run && T.FR.at); await wait(p, 200); await chk('liste');
    await p.evaluate(() => { const e = document.querySelector('#layer [data-act="fr.no"]'); e.scrollIntoView(); }); await wait(p, 600); await p.locator('#layer [data-act="fr.no"]').first().click({ timeout: 5000 }); await wait(p, 200); await chk('ablehnen'); await p.locator('#layer .dlg .btn').first().click(); await wait(p, 300); if (!await p.locator('.fr-sheet').count()) bad.push('Abbrechen: Liste nicht wieder da');
    if (loc === 'en-US') { const t = await text(p), m = /übernehmen|ablehnen|Freund|gegen |Sieg|Niederlage|Aufnahme|Uhr\b|undefined|ac\.fr/i.exec(t); if (m) bad.push('Englisch: ' + m[0]); }
    ok(`[${tag} ${sch} ×${z}] nichts abgeschnitten, Ziele ≥ 44 px, Fokus und Namen`, !bad.length, bad.slice(0, 8).join(' | ')); await p.context().close();
  }
  /* ================= Nur PWA ================= */
  { const h = fs.readFileSync(path.join(SHOT, 'artifact.html'), 'utf8'), x = /friend_(code|sync|offer|join)|FR_ACT|frHost|frPayload|qrSvg|qrMatrix|fr\.(host|yes|join)|fr-(slot|card|code|qr|line|pick)|konten_h3|ACCT_CFG|oche\.acct|\b(alert|confirm|prompt)\(|<a [^>]*\bdownload\b|getUserMedia|supabase/i.exec(h); ok('Artifact: kein Konto-, Freund- oder QR-Code, kein alert/confirm/prompt, kein <a download>, kein Mikrofon', !x, x && h.slice(x.index - 30, x.index + 40)); }
  ok('Keine Fehler in der Konsole', all.every(p => !p.errs.length), all.flatMap(p => p.errs).slice(0, 5).join(' | '));
  ok('Server: jede Anfrage mit Publishable Key, nie als Bearer', !M.bad.length, M.bad.slice(0, 3).join());
  await b.close(); M.close();
  if (!process.env.V) console.log(R.join('\n')); const fl = R.filter(x => x.startsWith('FAIL')).length; console.log(`${R.length} Prüfungen, ${fl ? fl + ' FEHLER' : 'alle bestanden'}`); process.exit(fl ? 1 : 0);
})().catch(e => { console.log(R.join('\n')); console.log('ABBRUCH ' + (e && e.stack || e)); process.exit(1); });
