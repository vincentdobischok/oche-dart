// QA Phase E: laufende Level aus einer Version mit anderen Schwellen, „Letzte Eingabe korrigieren“ und Cloud/andere Tabs, Einstufung beim
// Zusammenführen, Reload mitten in Meister-Level/Brücke/Einstufung, Spracheingabe-Fehlerfälle, kein Mikrofon-Code im Artifact, neue Ansichten klein.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const { out, DEV, REPO, APP_HTML } = require('./env');
const { testHtml } = require('../qa/harness');
const R = []; const ok = (n, c, x = '') => R.push((c ? 'PASS ' : 'FAIL ') + n + (x !== '' ? ' – ' + x : ''));
const SHOT = out('qa_phase_e');
const wait = (p, ms = 160) => p.waitForTimeout(ms);
const EXTRA = ['LEVEL_MAX', 'NEWS_VER', 'levelAvg', 'currentLevel', 'passedCount', 'lvl', 'cleanGameCfg', 'compProfile', 'levelChance', 'bridgeCfg', 'gameSnap', 'restoreGame', 'finishGame', 'dispatch', 'resultFix', 'skipTo', 'openLevel', 'go',
  'isUnlocked', 'chanceHtml', 'compCard', 'rerateStart', 'cloud', 'undo', 'initCloud', 'streakInfo', 'createProfile', 'switchProfile', 'saveGame'];
const OLD = JSON.parse(fs.readFileSync(path.join(DEV, 'test/fixtures/levels_phase_d.json'), 'utf8'));
const PHB = JSON.parse(fs.readFileSync(path.join(DEV, 'test/fixtures/phaseb_state.json'), 'utf8'));
const oldCfg = n => { const L = OLD[n - 1]; return { src: 'level', n, type: L.type === 'boss' ? 'multi' : L.type, ltype: L.type, boss: L.type === 'boss', title: L.title, desc: L.desc, params: L.params, pass: L.pass }; };
/* Cloud-Attrappe: Dokument liegt in localStorage „mock“; __noPush = offline beim Hochladen */
const CLOUD = `window.__ocheBotDelay = 5; window.claude = { use: async n => n === 'user' ? { id: async () => 'u' } : n === 'db' ? { doc: () => ({
  get: async () => { const m = localStorage.getItem('mock'); return m ? { exists: true, data: () => JSON.parse(m) } : { exists: false, data: () => null }; },
  set: async o => { if (window.__noPush) throw new Error('offline'); localStorage.setItem('mock', JSON.stringify(o)); } }) } : null };`;

(async () => {
  const URL = await testHtml(EXTRA), PWA = await testHtml(EXTRA, path.join(REPO, 'index.html'));
  const b = await chromium.launch();
  const newPage = async (opts = {}, init, url = URL) => {
    const ctx = await b.newContext({ locale: 'de-DE', viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, ...opts });
    const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') p.errs.push(m.text()); });
    if (init) await p.addInitScript(init);
    await p.goto(url); await wait(p, 350);
    return { ctx, p };
  };
  const text = (p, s = '#view') => p.evaluate(s => (document.querySelector(s) || { textContent: '' }).textContent.replace(/\s+/g, ' '), s);
  const click = async (p, a, arg) => { await p.locator((arg != null ? `[data-act="${a}"][data-arg="${arg}"]` : `[data-act="${a}"]`) + ':not(.scrim):visible').first().click({ timeout: 8000 }); await wait(p, 200); };
  /* Stand: Level bis n−1 bestanden, optional Trainingsdaten und Level-Overrides */
  const seed = async (p, o) => { await p.evaluate(o => {
    localStorage.clear();
    const s = T.freshState(), now = Date.now(); s.profile.ob = 1; s.profile.news = T.NEWS_VER; s.updatedAt = now - 5000;
    for (let i = 1; i < (o.level || 1); i++) s.levels[i] = { stars: o.stars || 1, best: null, attempts: 1, fs: 0, passed: true, passedAt: now - 1e6 };
    if (o.data) {
      const a = T.emptySm(); Object.assign(a, { d: 300, p: 6000, pd: 300, sv: 100, avgS: 6000, avgSd: 300 }); s.sessions.push({ id: 'a1', ts: now - 864e5, mode: 'score100', n: null, t: 'x', sm: a, v: [], res: { value: 60, stars: null, passed: null, label: '', ab: 0 }, tg: '20' });
      const d = T.emptySm(); d.d = 200; d.dbl = { D16: [200, 50] }; s.sessions.push({ id: 'a2', ts: now - 864e5, mode: 'drill', n: null, t: 'x', sm: d, v: [], res: { value: 25, stars: null, passed: null, label: '', ab: 0 } });
    }
    Object.assign(s.levels, o.levels || {}); Object.assign(s.profile, o.profile || {});
    localStorage.setItem('oche.v1', JSON.stringify(s));
  }, o); await p.reload(); await wait(p, 400); };

  /* ================= Alter Stand und laufendes altes Level ================= */
  {
    const { ctx, p } = await newPage();
    const m = await p.evaluate(s => { const o = T.migrate(JSON.parse(JSON.stringify(s))), lv = x => JSON.stringify(Object.keys(x.levels).map(k => [k, x.levels[k].stars, !!x.levels[k].passed, !!x.levels[k].skipped, x.levels[k].best, x.levels[k].attempts]));
      const rec = x => JSON.stringify(Object.keys(x.records).sort().map(k => [k, x.records[k].v])); return { lv: lv(o) === lv(s), xp: o.profile.xp === s.profile.xp, rec: rec(o) === rec(s), n: o.sessions.length === s.sessions.length }; }, PHB.state);
    ok('Phase-B-Stand: Sterne, Freischaltung, XP, Rekorde, Verlauf unverändert', m.lv && m.xp && m.rec && m.n, JSON.stringify(m));
    // 501/170-Leg: altes Limit 33 Darts, neues 23. 27 Darts geworfen → muss weiterlaufen und genau ein Leg zählen
    const load = async (n, events) => { await seed(p, { level: n }); await p.evaluate(g => localStorage.setItem('oche.v1.game', JSON.stringify(g)), { ver: 1, cfg: oldCfg(n), events, mode: 'visit', manual: false, t0: 1 }); await p.reload(); await wait(p, 400); };
    const legN = OLD.find(l => l.type === 'leg').n, max = OLD[legN - 1].params.maxDarts;
    await load(legN, [60, 60, 10, 10, 0, 0, 0, 0, 0].map(s => ({ k: 'visit', s, dd: 0 })));
    const g1 = await p.evaluate(() => { const G = T.getG(); return G && { max: G.cfg.params.maxDarts, d: G.st.darts, legs: G.st.log.legs.length, rem: G.st.rem }; });
    ok('laufendes altes Leg-Level: altes Dart-Limit gilt weiter', !!g1 && g1.max === max && g1.d === 27 && g1.legs === 0 && g1.rem === 30, JSON.stringify(g1));
    if (g1) { await p.evaluate(() => { T.dispatch({ k: 'visit', s: 30, cd: 3, dd: 1 }); }); await wait(p, 1200); }
    const s1 = await p.evaluate(n => { const s = T.getS(), x = s.sessions[s.sessions.length - 1]; return { L: s.levels[n], legs: x && x.sm.legs + x.sm.ll }; }, legN);
    ok('laufendes altes Leg-Level: Sterne nach alter Regel, ein Leg in der Statistik', s1.L && s1.L.stars === 2 && s1.legs === 1, JSON.stringify(s1));
    const coN = OLD.find(l => l.type === 'checkout').n, st0 = OLD[coN - 1].params.starts;
    await load(coN, [{ k: 'dart', seg: 'MISS', dd: 0 }]);
    const g2 = await p.evaluate(() => T.getG() && { starts: T.getG().cfg.params.starts, rem: T.getG().st.rem });
    ok('laufendes altes Checkout-Level: gleiche Zahlen wie begonnen', !!g2 && g2.starts.join() === st0.join() && g2.rem === st0[0], JSON.stringify(g2));
    await p.evaluate(() => { T.finishGame(true); }); await wait(p, 200);
    ok('nach Abbruch: neuer Versuch mit neuen Zahlen', await p.evaluate(n => { T.ACT['res.again'](); return JSON.stringify(T.getG().cfg.params) === JSON.stringify(T.lvl(n).params); }, coN));
    const c = await p.evaluate(({ a, all }) => {
      const same = x => JSON.stringify(x), cl = (c, b = true) => T.cleanGameCfg(c, b), cur = same(T.levelCfg(a.n)), mod = f => { const c = JSON.parse(JSON.stringify(a)); f(c); return same(cl(c)) === cur; };
      return { all: all.filter(c => { const r = cl(c); return same(r.params) !== same(c.params) && JSON.stringify(Object.entries(r.params).sort()) !== JSON.stringify(Object.entries(c.params).sort()) || same(r.pass.stars) !== same(c.pass.stars); }).map(c => c.n), fresh: same(cl(a, false)) === cur,
        bad: [mod(c => { c.params.starts = ['<b>']; }), mod(c => { c.params.starts = []; }), mod(c => { c.params.dartsEach = 1e9; }), mod(c => { c.pass.stars = [0, 0, 0]; }), mod(c => { c.pass.stars = 'x'; }), mod(c => { delete c.params; }), mod(c => { c.type = 'leg'; })],
        html: (() => { const c = JSON.parse(JSON.stringify(a)); c.title = '<img src=x>'; return cl(c).title; })() };
    }, { a: oldCfg(coN), all: OLD.map(l => oldCfg(l.n)) });
    ok('alle 300 alten Level lassen sich wie begonnen fortsetzen', !c.all.length, c.all.slice(0, 5).join());
    ok('ohne Eingaben oder mit ungültigen Werten gilt die Level-Tabelle', c.fresh && c.bad.every(Boolean) && !/[<>]/.test(c.html), JSON.stringify(c.bad) + c.html);
    ok('keine Konsolenfehler (alte Stände)', !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }

  /* ================= Letzte Eingabe korrigieren: Cloud und andere Tabs ================= */
  for (const offline of [true, false]) {
    const tag = offline ? 'offline' : 'sofort neu geladen';
    const { ctx, p } = await newPage({}, CLOUD);
    await seed(p, { level: 1 }); await wait(p, 300);
    await p.evaluate(() => { T.startGame(T.levelCfg(1)); T.dispatch({ k: 'visit', s: 180 }); }); await wait(p, 900);
    await p.evaluate(() => { if (T.getRoute() !== 'result') T.finishGame(false); }); await wait(p, 2400);
    const cl = await p.evaluate(() => JSON.parse(JSON.parse(localStorage.mock).data));
    ok(`Cloud (${tag}): Partie war hochgeladen`, cl.sessions.length === 1 && cl.levels[1].stars === 3);
    if (offline) await p.evaluate(() => { window.__noPush = 1; });
    await p.evaluate(() => T.resultFix()); await wait(p, offline ? 2300 : 50);
    await p.reload(); await wait(p, 900);
    const a = await p.evaluate(() => { const s = T.getS(); return { n: s.sessions.length, L: s.levels[1] || null, xp: s.profile.xp, rec: Object.keys(s.records).length, g: !!T.getG(), m: JSON.parse(JSON.parse(localStorage.mock).data).sessions.length }; });
    ok(`Cloud (${tag}): zurückgenommene Partie, Sterne, XP und Rekorde kommen nicht zurück, Cloud bereinigt`, a.n === 0 && !a.L && a.xp === 0 && a.rec === 0 && a.g && a.m === 0, JSON.stringify(a));
    await p.evaluate(() => { T.dispatch({ k: 'visit', s: 26 }); }); await wait(p, 900); await p.evaluate(() => { if (T.getRoute() !== 'result') T.finishGame(false); }); await wait(p, 2400);
    await p.reload(); await wait(p, 800);
    const z = await p.evaluate(() => { const s = T.getS(), m = JSON.parse(JSON.parse(localStorage.mock).data); return [s.sessions.length, s.levels[1].stars, s.levels[1].attempts, m.sessions.length].join(); });
    ok(`Cloud (${tag}): korrigierte Partie zählt genau einmal`, z === '1,1,1,1', z);
    ok(`Cloud (${tag}): keine Fehler`, !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }
  {
    const { ctx, p } = await newPage();
    const r = await p.evaluate(() => {
      const mk = (at, ids) => { const s = T.freshState(); s.updatedAt = at; s.sessions = ids.map((id, i) => ({ id, ts: 1e12 + i, mode: 'x01', n: null, t: 'x', sm: T.emptySm(), v: [], res: { value: 1, stars: null, passed: null, label: '', ab: 0 } })); return s; };
      const ids = s => s.sessions.map(x => x.id).join(), o = {};
      const other = mk(500, ['a', 'weg', 'neu']), me = mk(400, ['a']); me.undone = [['weg', 300]];
      o.div = [ids(T.mergeStates(me, other)), ids(T.mergeStates(other, me))];
      o.keep = JSON.stringify(T.mergeStates(me, other).undone);
      o.mig = JSON.stringify(T.migrate({ ...mk(1, []), undone: [['x', 5], ['y', 'z'], 7, ['<b>'.repeat(30), 1]] }).undone);
      // Meister-Level, Angebot, Einstufung: in beide Richtungen
      const A = mk(100, []), B = mk(200, []);
      A.levels[301] = { stars: 3, best: 300, attempts: 2, fs: 0, passed: true, passedAt: 5 }; B.levels[301] = { stars: 1, best: 250, attempts: 1, fs: 0, passed: true, passedAt: 6 }; B.levels[302] = { stars: 0, best: 2, attempts: 7, fs: 7 };
      A.profile.reAt = 50; A.profile.placement = { avg: 60, d16: null, dbl: 'D8', dq: 30, start: 201, ts: 90 }; B.profile.placement = { avg: 40, d16: 20, start: 81, ts: 10 };
      o.m = [T.mergeStates(A, B), T.mergeStates(B, A)].map(x => [x.levels[301].stars, x.levels[301].best, x.levels[302].fs, x.profile.reAt, x.profile.placement.dbl, x.profile.placement.start].join());
      return o;
    });
    ok('Zusammenführen mit weitergespieltem Gerät: nur die zurückgenommene Partie fehlt', r.div.join('|') === 'a,neu|a,neu' && r.keep === '[["weg",300]]' && r.mig === '[["x",5]]', JSON.stringify(r));
    ok('Meister-Level, Angebot und neuere Einstufung in beide Richtungen', r.m.every(x => x === '3,300,7,50,D8,201'), r.m.join(' | '));
    // Anderer Tab speichert während des Spiels, danach Korrektur: dessen Partie bleibt
    await seed(p, { level: 1 });
    const p2 = await ctx.newPage(); await p2.goto(URL); await wait(p2, 300);
    await p.evaluate(() => T.startGame(T.levelCfg(1)));
    await p2.evaluate(() => { T.startGame(T.freeCfg('drill', { target: 'D16', darts: 1 })); T.dispatch({ k: 'hit', v: 'HIT' }); if (T.getRoute() !== 'result') T.finishGame(false); }); await wait(p, 500);
    await p.evaluate(() => { T.dispatch({ k: 'visit', s: 100 }); if (T.getRoute() !== 'result') T.finishGame(false); T.resultFix(); }); await wait(p, 200);
    ok('Korrektur verwirft keine Partie aus einem anderen Tab', await p.evaluate(() => T.getS().sessions.map(s => s.mode).join()) === 'drill', await p.evaluate(() => T.getS().sessions.map(s => s.mode).join()));
    await ctx.close();
  }

  /* ================= Reload mitten in Meister-Level, Brücke, Einstufung; Brücke/Skip und Korrektur ================= */
  {
    const { ctx, p } = await newPage();
    await seed(p, { level: 301, stars: 3, data: true });
    ok('Meister: aktuelles Level 301, 900/900 Sterne, 302 gesperrt', await p.evaluate(() => T.currentLevel() === 301 && T.totalStars() === 900 && T.isUnlocked(301) && !T.isUnlocked(302)));
    await p.evaluate(() => { T.startGame(T.levelCfg(301)); T.dispatch({ k: 'visit', s: 100 }); }); await p.reload(); await wait(p, 400);
    ok('Meister-Level übersteht Reload', await p.evaluate(() => { const G = T.getG(); return !!G && G.cfg.n === 301 && G.events.length === 1; }));
    await p.evaluate(() => { T.dispatch({ k: 'visit', s: 180 }); T.dispatch({ k: 'visit', s: 180 }); if (T.getRoute() !== 'result') T.finishGame(false); }); await wait(p, 300);
    ok('Meister-Sterne zählen getrennt', await p.evaluate(() => T.totalStars() === 900 && T.totalStars(true) === 3 && T.passedCount() === 300 && T.currentLevel() === 302));
    await p.evaluate(() => { T.startGame(T.freeCfg('placement', { target: 'D8' })); T.dispatch({ k: 'visit', s: 180 }); T.dispatch({ k: 'visit', s: 180 }); T.dispatch({ k: 'visit', s: 141, cd: 3, dd: 1 }); T.dispatch({ k: 'visit', s: 60 }); }); await p.reload(); await wait(p, 400);
    const pl = await p.evaluate(() => { const G = T.getG(); return G && [G.cfg.params.stages.length, G.cfg.params.target, G.st.si, G.events.length].join(); });
    ok('Einstufung übersteht Reload im zweiten Leg', pl === '3,D8,1,4', pl);
    await p.evaluate(() => T.finishGame(true)); await wait(p, 150);
    // Rest 40, S20 getroffen, Antwort 0 aufs Doppel → kein Doppelversuch in der Einstufung
    const dq = await p.evaluate(() => { T.startGame(T.freeCfg('placement', { target: 'D16' })); const d = e => T.dispatch(e); d({ k: 'visit', s: 180 }); d({ k: 'visit', s: 180 }); d({ k: 'visit', s: 101 }); for (const seg of ['S20', 'MISS']) d({ k: 'dart', seg }); d({ k: 'dart', seg: 'MISS', dd: 0 }); return JSON.stringify(T.getG().st.log.dbl); });
    ok('Einstufung: bewusstes S20 bei Rest 40 ist kein Doppelversuch', dq === '[]', dq);
    await p.evaluate(() => T.finishGame(true)); await wait(p, 150);
    // sechster Fehlversuch → Brücke; Korrektur nimmt sie zurück
    await seed(p, { level: 13, data: true, levels: { 13: { stars: 0, best: 0, attempts: 5, fs: 5 } } });
    const lose = () => p.evaluate(() => { T.startGame(T.levelCfg(13)); const k = T.getG().cfg.params.darts; for (let i = 0; i < k; i++) T.dispatch({ k: 'hit', v: 'MISS' }); if (T.getRoute() !== 'result') T.finishGame(false); });
    await lose(); await wait(p, 200);
    const b1 = (await text(p)).includes('Brücken-Übung');
    await p.evaluate(() => T.resultFix()); await wait(p, 200);
    ok('Brücke nach 6 Fehlversuchen; Korrektur setzt auf 5 zurück', b1 && await p.evaluate(() => T.getS().levels[13].fs === 5 && T.getG().events.length === T.getG().cfg.params.darts - 1));
    // Block überspringen: Korrektur nimmt Angebot zurück, übersprungene Level bleiben spielbar
    await seed(p, { level: 6, stars: 3, data: true });
    await p.evaluate(() => { T.startGame(T.levelCfg(6)); const c = T.getG().cfg.params; for (let i = 0; i < c.visits; i++) T.dispatch({ k: 'visit', s: 180 }); if (T.getRoute() !== 'result') T.finishGame(false); }); await wait(p, 250);
    const off = await text(p);
    ok('Skip-Angebot nennt den Boss und den Bereich 7–10', /samt Boss/.test(off) && /Level 7–10 überspringen/.test(off));
    await p.evaluate(() => { T.resultFix(); T.undo(); T.dispatch({ k: 'visit', s: 0 }); T.dispatch({ k: 'visit', s: 0 }); if (T.getRoute() !== 'result') T.finishGame(false); }); await wait(p, 200);
    ok('Skip-Angebot nach Korrektur mit weniger Sternen weg', !/samt Boss/.test(await text(p)));
    await p.evaluate(() => T.skipTo(11)); await wait(p, 150);
    ok('Hinweis nennt nur die wirklich übersprungenen Level', /Level 7–10 übersprungen/.test(await text(p, 'body')));
    ok('übersprungene Level sind spielbar und ohne Sterne', await p.evaluate(() => T.currentLevel() === 11 && T.isUnlocked(8) && T.getS().levels[10].skipped && !T.getS().levels[10].stars));
    ok('keine Konsolenfehler (Reload, Brücke, Skip)', !p.errs.length, p.errs.join(' | '));
    // Export → Import (JSON über migrate) und Profilwechsel
    const io = await p.evaluate(() => { const s = T.getS(); s.levels[305] = { stars: 2, best: 3, attempts: 4, fs: 0, passed: true, passedAt: 9 }; s.profile.reAt = 77; s.profile.placement = { avg: 60, d16: null, start: 201, ts: 90, dbl: 'D8', dq: 30 }; s.undone = [['z', 9]];
      const st = o => JSON.stringify(o, (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map(k => [k, v[k]])) : v), a = st(T.migrate(JSON.parse(JSON.stringify(s)))), b = st(T.migrate(JSON.parse(a))); return a === b && a.includes('"305"') && a.includes('"undone":[["z",9]]') && a.includes('"D8"'); });
    ok('Export/Import behält Meister-Level, Einstufung und Angebot', io);
    const pr = await p.evaluate(async () => { T.commit(); const id = T.createProfile('Zwei', 1), o = [T.levelChance(1) != null]; const pid = typeof id === 'string' ? id : id && id.id; await T.switchProfile(pid); o.push(T.levelChance(1) != null, T.currentLevel()); T.startGame(T.levelCfg(1)); T.finishGame(true); await T.switchProfile('main'); o.push(T.levelChance(1) != null, T.currentLevel(), localStorage.getItem('oche.v1') != null, Object.keys(localStorage).filter(k => k.startsWith('oche.v1.p.')).length); return o.join(); });
    ok('Profilwechsel: Chance und Fortschritt je Profil getrennt', pr === 'true,false,1,true,11,true,1', pr);
    // Chance und Profil: leer und mit Daten für viele Level sinnvoll
    const ch = await p.evaluate(() => { const bad = []; for (const n of [1, 10, 17, 50, 100, 150, 241, 300, 301, 580, 3000]) { const h = T.chanceHtml(n); if (/NaN|undefined|≈ (0|100) %|Infinity/.test(h) || !/Deine Chance/.test(h)) bad.push(n); } T.setS(T.freshState()); return { bad, e: [T.chanceHtml(1), T.compCard(), T.rerateStart()].join('') }; });
    ok('Chance nie NaN/0/100, bei leerem Profil keine Schätzung', !ch.bad.length && ch.e === '0', JSON.stringify(ch));
    await ctx.close();
  }

  /* ================= Spracheingabe ================= */
  {
    const h = fs.readFileSync(APP_HTML, 'utf8');
    const bad = [/SpeechRecognition/i, /getUserMedia/, /webDictation/, /(^|[^.\w])(alert|confirm|prompt)\(/m, /<a[^>]*\sdownload/i, /\.download\s*=/].filter(r => r.test(h));
    ok('Artifact ohne Spracherkennung, Mikrofon, alert/confirm/prompt, Download-Link', !bad.length || !/artifact\.html$/.test(APP_HTML), bad.join(' '));
    const { ctx, p } = await newPage({}, `window.SpeechRecognition = window.webkitSpeechRecognition = function () { window.__r = this; this.start = () => { if (window.__throw) throw new Error('x'); }; this.stop = () => { this.onend && this.onend(); }; };`, PWA);
    await seed(p, { level: 1 }); await p.evaluate(() => T.startGame(T.levelCfg(1))); await wait(p);
    const mic = () => p.locator('.mic-btn').click();
    const res = [];
    for (const e of ['no-speech', 'network', 'not-allowed', 'aborted']) { await mic(); res.push(await p.locator('.mic-btn.on').count()); await p.evaluate(e => { __r.onerror({ error: e }); __r.onend(); }, e); res.push(await p.locator('.mic-btn.on').count()); }
    ok('PWA: Mikrofon-Taste geht nach jedem Fehler wieder aus', res.join('') === '10101010', res.join(''));
    await p.evaluate(() => { window.__throw = 1; }); await mic(); ok('PWA: Start schlägt fehl → Taste aus', await p.locator('.mic-btn.on').count() === 0);
    await p.evaluate(() => { window.__throw = 0; }); await mic(); await p.evaluate(() => { __r.onresult({ results: [[{ transcript: 'hundert' }]] }); __r.onend(); }); await wait(p, 200);
    ok('PWA: Ergebnis wird eingetragen', await p.evaluate(() => (T.getG() ? T.getG().events.length : T.getS().sessions.length) === 1));
    const pe = p.errs.filter(x => !/MIME type/.test(x));   // Test-Server liefert sw.js nicht aus
    ok('PWA: keine Konsolenfehler', !pe.length, pe.join(' | '));
    await ctx.close();
  }

  /* ================= Neue Ansichten auf kleinen Screens ================= */
  for (const [w, h] of [[360, 640], [390, 844]]) for (const scheme of ['dark', 'light']) {
    const { ctx, p } = await newPage({ viewport: { width: w, height: h }, colorScheme: scheme }), tag = `${w}-${scheme}`, bad = [];
    const check = async name => { await wait(p, 350); await p.screenshot({ path: SHOT + name + '-' + tag + '.png', fullPage: false });
      const x = await p.evaluate(() => { const o = [], vw = innerWidth; if (document.documentElement.scrollWidth > vw + 1) o.push('overflow');
        for (const e of document.querySelectorAll('.chance *, .bridge-card *, .rerate *, .comp-card *, .crit li, .hero-card *, .lock-note, .task-box *')) { const r = e.getBoundingClientRect(); if (!r.width) continue; if (r.right > vw + 1 || r.left < -1) o.push('raus ' + e.className); const cs = getComputedStyle(e); if (cs.overflowX === 'hidden' && e.scrollWidth > e.clientWidth + 1) o.push('gekürzt ' + (e.className || e.tagName)); }
        for (const e of document.querySelectorAll('.bridge-card button, .rerate button, .comp-card button, .hero-acts button')) { const r = e.getBoundingClientRect(); if (r.height && r.height < 43.5) o.push('klein ' + e.textContent + r.height); }
        for (const e of document.querySelectorAll('.bridge-card button')) if (e.scrollWidth > e.clientWidth || (() => { const g = document.createRange(); g.selectNodeContents(e); const a = g.getBoundingClientRect(), b = e.getBoundingClientRect(); return a.right > b.right - 6 || a.left < b.left + 6; })()) o.push('Text am Rand ' + e.textContent);
        const box = q => { const e = document.querySelector(q); return e && e.getBoundingClientRect(); }, tk = box('.task'), dk = box('.deck');
        if (tk && dk) for (const q of ['.visit .entry', '.visit .tally', '.visit .hint.bad']) { const r = box(q); if (r && r.height && (r.top < tk.bottom - 1 || r.bottom > dk.top + 1 || r.left < 0 || r.right > vw)) o.push('überlappt ' + q); }
        return [...new Set(o)]; }); if (x.length) bad.push(name + ': ' + x.slice(0, 3).join(', ')); };
    await seed(p, { level: 41, data: true, levels: { 41: { stars: 0, best: 1, attempts: 6, fs: 6 } } });
    await p.evaluate(() => { document.querySelector('.rerate')?.scrollIntoView({ block: 'center' }); }); await check('start-rerate');
    await p.evaluate(() => T.openLevel(41)); await check('sheet-bruecke');
    await p.evaluate(() => { const e = document.querySelector('.sheet .bridge-card'); if (e) e.scrollIntoView({ block: 'end' }); }); await check('sheet-bruecke-unten');
    await p.evaluate(() => { T.ACT.closeSheet(); T.go('stats'); }); await wait(p, 200); await p.evaluate(() => document.querySelector('.comp-card')?.scrollIntoView({ block: 'start' })); await check('profil');
    await p.evaluate(() => { T.startGame(T.bridgeCfg(41)); }); await check('bruecke-spiel');
    await p.evaluate(() => { for (let i = 0; i < 3; i++) T.dispatch({ k: 'visit', s: 180 }); }); await wait(p, 1500); for (const d of '181') await p.keyboard.press(d); await p.keyboard.press('Enter'); await check('summe-voll');
    await p.evaluate(() => { T.startGame(T.levelCfg(1)); }); await check('level1');
    await p.evaluate(() => { T.startGame(T.bridgeCfg(41)); });
    await p.evaluate(() => { const G = T.getG(); for (let i = 0; i < 40 && T.getRoute() === 'game' && T.getG(); i++) T.dispatch(G.cfg.mode === 'drill' ? { k: 'hit', v: 'MISS' } : { k: 'visit', s: 41 }); if (T.getRoute() !== 'result') T.finishGame(false); }); await wait(p, 900); await check('bruecke-ergebnis');
    await seed(p, { level: 6, stars: 3 });
    await p.evaluate(() => { T.startGame(T.levelCfg(6)); for (let i = 0; i < T.lvl(6).params.visits; i++) T.dispatch({ k: 'visit', s: 180 }); if (T.getRoute() !== 'result') T.finishGame(false); }); await wait(p, 900); await p.evaluate(() => document.querySelector('.bridge-card')?.scrollIntoView({ block: 'center' })); await check('skip-ergebnis');
    await seed(p, { level: 301, stars: 3, data: true }); await check('meister-start');
    await p.evaluate(() => T.go('path')); await check('meister-pfad');
    await p.evaluate(() => T.openLevel(301)); await check('meister-sheet');
    await p.evaluate(() => { T.ACT.closeSheet(); T.ACT.setup('placement'); }); await check('einstufung');
    ok(`Ansichten ${tag}: nichts abgeschnitten oder zu klein, keine Fehler`, !bad.length && !p.errs.length, bad.concat(p.errs).join(' | '));
    await ctx.close();
  }
  console.log(R.join('\n'));
  const f = R.filter(x => x.startsWith('FAIL')).length;
  console.log(`\n${R.length - f} ok, ${f} Fehler`);
  await b.close(); process.exit(f ? 1 : 0);
})().catch(e => { console.log(R.join('\n')); console.log('ABBRUCH', e.stack); process.exit(1); });
