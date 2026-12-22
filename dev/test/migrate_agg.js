// A5/A8: alte Spielstände (1 Tag, 2 Jahre, 5 Jahre im Format vor Phase A) laden → Aggregate verlustfrei verdichtet,
// Kennzahlen identisch, Stand < 300 KB, commit() < 20 ms. Dazu mergeStates (Tabs/Cloud) und Cloud-Zusammenführung (T10).
const { chromium } = require('playwright');
const { testHtml } = require('../qa/harness');
const R = []; const ok = (n, c, x = '') => R.push((c ? 'PASS ' : 'FAIL ') + n + (x !== '' ? ' – ' + x : ''));
const EXTRA = ['mergeSm', 'emptySm', 'mergeX', 'sessX', 'streakInfo', 'addDays'];

/* Läuft im Browser: erzeugt einen Stand im alten Format mit der alten compact()-Logik (60 Rohsessions, Tagesaggregate als volle
   emptySm-Objekte, lokal 400-KB-Grenze), dazu ein paar Altschlüssel ohne Modus. */
function genOld({ DAYS, seed }) {
  const T = window.T, Rn = T.mulberry32(seed), ri = n => Math.floor(Rn() * n);
  const S = T.freshState();
  delete S.days; delete S.sq; delete S.resetAt; delete S.profile.settings.wake;
  for (const k of ['lastBackupAt', 'backupN', 'backupSnooze', 'hintInstall']) delete S.profile[k];
  S.profile.name = 'Alt';
  const DAY = 864e5, today = new Date(); today.setHours(18, 0, 0, 0);
  const t0 = today.getTime() - (DAYS - 1) * DAY;
  function play(cfg) {
    const st = T.mkState(cfg); let guard = 0;
    while (!T.isDone(st, cfg) && guard++ < 400) {
      const a = T.active(st, cfg), ac = a.c, s = a.st; let ev;
      if (ac.type === 'leg') {
        const pre = s.rem;
        if (pre <= 170 && T.CHECKOUTS[pre] && Rn() < .3) { const cds = T.coDartOptions(pre); ev = { k: 'visit', s: pre, cd: cds[ri(cds.length)], dd: 1 }; }
        else { let sc = Math.max(0, Math.min(180, Math.round(45 + (Rn() + Rn() + Rn() - 1.5) * 40))); if (T.IMPOSSIBLE_VISITS.includes(sc)) sc = 60;
          if (sc > pre || pre - sc === 1) ev = { k: 'visit', s: 0, b: true, dd: 1 }; else { const m = T.dblMaxFor({ pre, s: sc }); ev = { k: 'visit', s: sc, dd: m >= 1 ? ri(m + 1) : 0 }; } }
      } else if (ac.type === 'bobs27') ev = { k: 'hpr', h: ri(3) };
      else if (ac.params.input === 'hit_miss') ev = { k: 'hit', v: Rn() < .3 ? 'HIT' : 'MISS' };
      else if (ac.params.input === 'hit_sdt') ev = { k: 'hit', v: ['S', 'S', 'T', 'MISS'][ri(4)] };
      else if (ac.params.input === 'hit_bull') ev = { k: 'hit', v: ['BULL', '25', 'MISS'][ri(3)] };
      else if (ac.type === 'quiz') ev = { k: 'ans', path: ['T20', 'D20'] };
      else if (ac.type === 'checkout' || ac.params.input === 'dart') { const t = T.dblTarget(s.rem); ev = { k: 'dart', seg: t && Rn() < .5 ? t : ['S20', 'T20', 'S1', 'MISS', 'S19'][ri(5)] }; }
      else ev = { k: 'visit', s: Math.round(45 + (Rn() - .5) * 60) };
      T.applyEv(st, ev, cfg);
    }
    return st;
  }
  function oldCompact() {
    let keep = 60;
    const squash = () => { while (S.sessions.length > keep) {
      const s = S.sessions.shift(), k = T.dayKey(s.ts) + '|' + s.mode, old = S.agg[k];
      const a = T.mergeSm(old ? T.mergeSm(T.emptySm(), old) : T.emptySm(), s.sm);
      a.x = T.mergeX(old && old.x ? { ...old.x } : null, T.sessX(s)); S.agg[k] = a; } };
    squash();
    while (JSON.stringify(S).length > 400 * 1024 && keep > 10) { keep = Math.floor(keep * .7); squash(); }
  }
  const MODES = ['drill', 'bobs', 'atc', 'ladder', 'score100', 'random', 'level'];
  let lvl = 1, id = 0;
  for (let d = 0; d < DAYS; d++) {
    if (DAYS > 1 && Rn() < .12) continue;                       // Ruhetage → Streak-Lücken
    const ts = t0 + d * DAY, n = 1 + ri(3);
    for (let i = 0; i < n; i++) {
      const mode = i === 0 ? 'x01' : MODES[ri(MODES.length)];
      const c = mode === 'level' ? T.levelCfg(Math.min(lvl, 300)) : T.freeCfg(mode, mode === 'x01' ? { start: 501 } : {});
      const st = play(c), done = T.isDone(st, c), value = done ? T.metricOf(st, c) : null;
      let passed = null, stars = null;
      if (mode === 'level') { stars = T.starsFor(c.pass, value); passed = stars > 0; if (passed) lvl++; }
      const sm = T.summarize(st.log, { lv: passed ? 1 : 0 });
      S.sessions.push({ id: 's' + (id++), ts: ts + i * 6e5, mode, n: c.n || null, t: c.title, sm, v: [], res: { value, stars, passed, label: 'x', ab: done ? 0 : 1 } });
      S.profile.xp += st.log.darts;
      oldCompact();
    }
  }
  // Altschlüssel ohne Modus (ganz frühe Versionen)
  for (const k of Object.keys(S.agg).slice(0, 5)) if (k.endsWith('|x01')) { S.agg[k.slice(0, 10)] = S.agg[k]; delete S.agg[k]; }
  S.updatedAt = Date.now() - 1000;
  return S;
}

/* Kennzahlen, die nach der Migration identisch sein müssen */
function metrics() {
  const T = window.T, S = T.getS();
  const norm = sm => JSON.parse(JSON.stringify(T.mergeSm(T.emptySm(), sm)));
  const modes = ['x01', 'drill', 'bobs', 'atc', 'ladder', 'score100', 'random', 'level'];
  const md = {}; for (const m of modes) { const r = T.modeData([m]); md[m] = { sm: norm(r.sm), x: r.x }; }
  const days = {}; const dm = T.dayMap();
  for (const k in dm) days[k] = [dm[k].d || 0, dm[k].lv || 0];
  for (const k in (S.days || {})) { const o = days[k] || (days[k] = [0, 0]); o[0] += S.days[k][0]; o[1] += S.days[k][1]; }
  const games = S.sessions.length + Object.values(S.agg).reduce((a, g) => a + ((g.x && g.x.n) || 0), 0);
  const last30 = norm(T.periodSm(T.addDays(T.dayKey(), -29)));
  return { all: norm(T.periodSm(null)), md, days, si: T.streakInfo(), games, last30, xp: S.profile.xp };
}

function diff(a, b, path = '') {
  if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(a)) ? null : `${path}: ${a} ≠ ${b}`;
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { const r = diff(a[k], b[k], path + '.' + k); if (r) return r; }
    return null;
  }
  return a === b ? null : `${path}: ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`;
}

(async () => {
  const URL = await testHtml(EXTRA);
  const b = await chromium.launch();
  for (const [DAYS, label] of [[1, '1 Tag'], [730, '2 Jahre'], [1825, '5 Jahre']]) {
    const ctx = await b.newContext({ locale: 'de-DE', viewport: { width: 390, height: 844 } }); const p = await ctx.newPage();
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(URL); await p.waitForTimeout(300);
    const before = await p.evaluate(({ genSrc, metSrc, DAYS }) => {
      const genOld = eval('(' + genSrc + ')'), metrics = eval('(' + metSrc + ')');
      const old = genOld({ DAYS, seed: 7 + DAYS });
      const raw = JSON.stringify(old);
      window.T.setS(JSON.parse(raw));
      const m = metrics();
      localStorage.setItem('oche.v1', raw);
      return { m, bytes: raw.length, sessions: old.sessions.length, agg: Object.keys(old.agg).length };
    }, { genSrc: genOld.toString(), metSrc: metrics.toString(), DAYS });
    await p.reload(); await p.waitForTimeout(400);
    const after = await p.evaluate(({ metSrc }) => {
      const metrics = eval('(' + metSrc + ')'), T = window.T, S = T.getS();
      const m = metrics();
      const sparse = Object.values(S.agg).every(a => Object.values(a).every(v => v !== 0));
      const months = Object.keys(S.agg).filter(k => k.length < 10 || k[7] === '|').length;
      const cut = T.addDays(T.dayKey(), -90);
      const oldDayKeys = Object.keys(S.agg).filter(k => !(k.length < 10 || k[7] === '|') && k.slice(0, 10) < cut).length;
      // commit()-Dauer (A5: < 20 ms)
      const ts = []; for (let i = 0; i < 8; i++) { const t = performance.now(); T.commit(); ts.push(performance.now() - t); }
      ts.sort((a, b) => a - b);
      const stored = localStorage.getItem('oche.v1');
      const t1 = performance.now(); T.render(); const renderMs = performance.now() - t1;
      return { m, bytes: JSON.stringify(S).length, storedBytes: stored.length, sessions: S.sessions.length, agg: Object.keys(S.agg).length, sparse, months, oldDayKeys, commitMed: ts[4], commitMax: ts[7], renderMs, home: document.querySelector('#view').innerText.length };
    }, { metSrc: metrics.toString() });
    const info = `${(before.bytes / 1024).toFixed(0)} KB → ${(after.bytes / 1024).toFixed(0)} KB, Aggregate ${before.agg} → ${after.agg}`;
    ok(`${label}: alle Werte gesamt gleich`, !diff(before.m.all, after.m.all), diff(before.m.all, after.m.all) || info);
    ok(`${label}: Werte je Modus gleich`, !diff(before.m.md, after.m.md), diff(before.m.md, after.m.md) || '');
    ok(`${label}: Kalender (Darts/Level je Tag) gleich`, !diff(before.m.days, after.m.days), diff(before.m.days, after.m.days) || Object.keys(after.m.days).length + ' Tage');
    ok(`${label}: Streak gleich`, !diff(before.m.si, after.m.si), JSON.stringify(after.m.si));
    ok(`${label}: Anzahl Spiele gleich`, before.m.games === after.m.games, before.m.games + ' / ' + after.m.games);
    ok(`${label}: letzte 30 Tage gleich`, !diff(before.m.last30, after.m.last30), diff(before.m.last30, after.m.last30) || '');
    ok(`${label}: XP gleich`, before.m.xp === after.m.xp);
    ok(`${label}: Aggregate sparse`, after.sparse);
    ok(`${label}: keine Tagesschlüssel älter als 90 Tage`, after.oldDayKeys === 0, after.months + ' Monatsschlüssel');
    ok(`${label}: Stand < 300 KB`, after.storedBytes < 300 * 1024, info);
    ok(`${label}: commit() < 20 ms`, after.commitMed < 20, `Median ${after.commitMed.toFixed(1)} ms, max ${after.commitMax.toFixed(1)} ms`);
    ok(`${label}: Startseite rendert`, after.home > 50, `render ${after.renderMs.toFixed(1)} ms`);
    ok(`${label}: keine Fehler`, !errs.length, errs.join(' | '));
    await ctx.close();
  }

  /* ---------- mergeStates (T10/T19) ---------- */
  {
    const ctx = await b.newContext({ locale: 'de-DE' }); const p = await ctx.newPage(); await p.goto(URL); await p.waitForTimeout(300);
    const r = await p.evaluate(({ genSrc }) => {
      const T = window.T, genOld = eval('(' + genSrc + ')');
      const base = T.migrate(genOld({ DAYS: 200, seed: 3 })); T.compact(base);
      const clone = x => T.migrate(JSON.parse(JSON.stringify(x)));
      const tot = st => { T.setS(st); return JSON.parse(JSON.stringify(T.periodSm(null))); };
      const games = st => st.sessions.length + Object.values(st.agg).reduce((a, g) => a + ((g.x && g.x.n) || 0), 0);
      const mk = (id, ts, d) => { const sm = T.emptySm(); sm.d = d; sm.p = d * 10; sm.pd = d; return { id, ts, mode: 'x01', n: null, t: '501', sm, v: [], res: { value: 50, stars: null, passed: null, label: 'x', ab: 0 } }; };
      const now = Date.now(), out = {};
      const baseT = tot(base), baseG = games(base);
      // 1) beide Seiten spielen getrennt → Vereinigung
      const A = clone(base), B = clone(base);
      A.sessions.push(mk('a1', now - 5000, 30)); A.updatedAt = now - 4000;
      B.sessions.push(mk('b1', now - 3000, 21)); B.updatedAt = now - 2000;
      A.levels[1] = { stars: 3, best: 200, attempts: 5, fs: 0, passed: true, passedAt: now - 9000 };
      B.levels[1] = { stars: 1, best: 120, attempts: 2, fs: 0, passed: true, passedAt: now - 8000 };
      const M = T.mergeStates(A, B);
      out.union = M.sessions.some(s => s.id === 'a1') && M.sessions.some(s => s.id === 'b1');
      out.unionD = tot(M).d - baseT.d; out.unionG = games(M) - baseG;
      out.lvl = M.levels[1];
      // 2) eine Seite hat ältere Sessions schon verdichtet → nicht doppelt zählen
      const C = clone(base); for (let i = 0; i < 70; i++) C.sessions.push(mk('c' + i, now - 100000 + i * 100, 9)); C.updatedAt = now - 1000;
      const D = clone(C); T.compact(D, { keep: 20 }); D.updatedAt = now;
      const M2 = T.mergeStates(C, D), M3 = T.mergeStates(D, C);
      out.noDouble = [tot(C).d, tot(D).d, tot(M2).d, tot(M3).d];
      out.noDoubleG = [games(C), games(M2), games(M3)];
      // 3) Zurückgesetzt nach dem letzten Stand der anderen Seite → nur der neue Stand
      const E = clone(base), F = T.freshState(); F.profile.name = 'Neu'; F.resetAt = now + 10; F.updatedAt = now + 10; E.updatedAt = now;
      const M4 = T.mergeStates(E, F);
      out.reset = M4.sessions.length === 0 && Object.keys(M4.agg).length === 0 && M4.profile.name === 'Neu';
      // 4) Zusammenführen ist stabil (zweimal = einmal)
      out.idem = JSON.stringify(T.mergeStates(M, B).agg) === JSON.stringify(M.agg) && T.mergeStates(M, B).sessions.length === M.sessions.length;
      return out;
    }, { genSrc: genOld.toString() });
    ok('merge: Sessions beider Seiten vereinigt', r.union && r.unionD === 51 && r.unionG === 2, `+${r.unionD} Darts, +${r.unionG} Spiele`);
    ok('merge: Level bester Stand', r.lvl.stars === 3 && r.lvl.best === 200 && r.lvl.attempts === 5 && r.lvl.passedAt < Date.now() - 8500, JSON.stringify(r.lvl));
    ok('merge: verdichtete Sessions nicht doppelt', new Set(r.noDouble).size === 1 && new Set(r.noDoubleG).size === 1, JSON.stringify(r.noDouble) + ' ' + JSON.stringify(r.noDoubleG));
    ok('merge: Zurücksetzen gewinnt', r.reset);
    ok('merge: stabil bei Wiederholung', r.idem);
    await ctx.close();
  }

  /* ---------- Cloud: lokal und Cloud haben je eigene Spiele → zusammenführen + hochladen (T10) ---------- */
  {
    const ctx = await b.newContext({ locale: 'de-DE' }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    const now = Date.now();
    const sess = (id, ts, d) => ({ id, ts, mode: 'x01', n: null, t: '501', sm: { d, p: d * 10, pd: d }, v: [], res: { value: 50, stars: null, passed: null, label: 'x', ab: 0 } });
    const local = { v: 1, updatedAt: now - 5000, profile: { name: 'Lokal', xp: 100, settings: {} }, levels: { 1: { passed: true, stars: 1, attempts: 1, fs: 0 } }, sessions: [sess('L1', now - 6000, 33)], agg: {}, records: {}, tipsShown: {}, lastTrain: {} };
    const remote = { v: 1, updatedAt: now - 1000, profile: { name: 'Cloud', xp: 300, settings: {} }, levels: { 2: { passed: true, stars: 2, attempts: 1, fs: 0 } }, sessions: [sess('R1', now - 2000, 45)], agg: {}, records: {}, tipsShown: {}, lastTrain: {} };
    await p.addInitScript(({ local, remote }) => {
      if (!sessionStorage.getItem('seeded')) { localStorage.setItem('oche.v1', JSON.stringify(local)); sessionStorage.setItem('seeded', '1'); }
      window.__sets = [];
      window.claude = { use: async n => {
        if (n === 'user') return { id: async () => 'u1' };
        if (n === 'db') return { doc: () => ({ get: async () => ({ exists: true, data: () => ({ v: 1, updatedAt: remote.updatedAt, data: JSON.stringify(remote) }) }), set: async o => { window.__sets.push(o); } }) };
        return null; } };
    }, { local, remote });
    await p.goto(URL); await p.waitForTimeout(800);
    const r = await p.evaluate(() => { const S = window.T.getS(); return { ids: S.sessions.map(s => s.id).sort().join(','), xp: S.profile.xp, lv: Object.keys(S.levels).sort().join(','), sets: window.__sets.length,
      pushed: window.__sets.length ? JSON.parse(window.__sets[window.__sets.length - 1].data).sessions.map(s => s.id).sort().join(',') : '', stored: JSON.parse(localStorage.getItem('oche.v1')).sessions.length }; });
    ok('Cloud: lokale und Cloud-Spiele zusammengeführt', r.ids === 'L1,R1' && r.lv === '1,2' && r.xp === 300, JSON.stringify(r));
    ok('Cloud: Ergebnis hochgeladen', r.sets === 1 && r.pushed === 'L1,R1', r.sets + ' Uploads');
    ok('Cloud: lokal gespeichert', r.stored === 2);
    ok('Cloud: keine Fehler', !errs.length, errs.join(' | '));
    await ctx.close();
  }
  await b.close();
  console.log(R.join('\n'));
  const f = R.filter(x => x.startsWith('FAIL')).length;
  console.log(f ? `FEHLER: ${f}` : `ALLE PASS (${R.length})`);
  process.exit(f ? 1 : 0);
})();
