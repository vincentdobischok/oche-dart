// Phase E: Trainingsqualität – kalibrierte Level (Stichprobe mit eigenem Zufall), Bestandsschutz, Kompetenzprofil, Chance,
// Brücken-Übung, Block überspringen, Re-Einstufung, Meister-Modus, Einstufungstest (neu + laufender alter Test), Spracheingabe
// der PWA (nicht im Artifact), dazu die Korrekturen aus QA Phase D (Around the Clock, Konter-Check, Bot-Leiter).
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const { out, DEV, REPO, serveDir, APP_HTML } = require('./env');
const { testHtml } = require('../qa/harness');
const { load } = require('../tools/lvenv');
const R = []; const ok = (n, c, x = '') => R.push((c ? 'PASS ' : 'FAIL ') + n + (x !== '' ? ' – ' + x : ''));
const SHOT = out('phase_e');
const wait = (p, ms = 160) => p.waitForTimeout(ms);
const EXTRA = ['LEVEL_MAX', 'levelAvg', 'currentLevel', 'passedCount', 'lvl', 'placementLevel', 'cleanGameCfg', 'compProfile', 'levelChance', 'bridgeCfg', 'bridgeGoal', 'blockSkipStart', 'rerateStart',
  'partyCfg', 'partyQP', 'CLOCK_RULES', 'RECORDS', 'gameSnap', 'restoreGame', 'onSpeech', 'skipTo', 'openLevel', 'MASTER_K', 'NEWS_VER', 'favDouble', 'finishGame', 'dispatch', 'resultFix', 'COMP_T', 'go'];
const OLD = JSON.parse(fs.readFileSync(path.join(DEV, 'test/fixtures/levels_phase_d.json'), 'utf8'));

/* ================= Level-Daten (ohne Browser) ================= */
{
  const T = load(), L = T.LEVELS;
  ok('E1 300 Level, fortlaufend', L.length === 300 && L.every((l, i) => l.n === i + 1));
  const key = l => [l.type, l.pass.metric, l.pass.op, l.params.start ?? '', l.params.visits ?? '', l.params.target ?? '', l.params.run ?? ''].join('|');
  const bad = L.filter((l, i) => key(l) !== key({ ...OLD[i], params: OLD[i].params, pass: OLD[i].pass }));
  ok('E1 Typ, Messwert, Startwert, Ziel und Serie je Level unverändert (Bestwerte bleiben lesbar)', !bad.length, bad.slice(0, 3).map(l => l.n).join());
  ok('E1 nie weniger Darts als vorher (Treffer-Level)', L.every((l, i) => !['target_hits', 'double_hits', 'doubles_atc'].includes(l.type) || l.params.darts >= OLD[i].params.darts));
  const strict = l => { const s = l.pass.stars; return l.pass.op === '<=' ? s[0] > s[1] && s[1] > s[2] && s[2] > 0 : s[0] >= 1 && s[0] < s[1] && s[1] < s[2]; };
  const all = L.concat(Array.from({ length: 280 }, (_, i) => T.lvl(301 + i)));
  ok('E1/E3 Sterne streng gestaffelt und erreichbar', all.every(l => {
    if (l.type === 'boss') return l.params.stages.length === 3 && l.params.stages.every(s => s.type === 'checkout' ? s.pass.stars.join() === '1,1,1' : strict(s));
    if (!strict(l)) return false;
    const m = l.pass.stars[2], p = l.params;
    return l.type === 'checkout' ? m <= p.starts.length && p.starts.every(v => T.CHECKOUTS[v]) : l.type === 'score_total' ? m <= 180 * p.visits : l.type === 'bobs27' && l.pass.metric === 'roundsSurvived' ? m <= p.doubles.length
      : l.type === 'double_hits' ? m <= p.darts : l.type === 'doubles_atc' ? m <= 21 : l.type === 'score_streak' ? m <= p.maxVisits : true;
  }));
  ok('E1 Texte ohne Platzhalter', all.every(l => !/[{}]|undefined|NaN|lv\./.test(l.title + l.desc + (l.params.stages || []).map(s => s.title).join())));
  // Stichprobe: jedes 7. Level und jeder 5. Boss, eigener Zufall. Toleranz 4 Punkte für das Rauschen bei 1 000 Runden
  const miss = []; let n = 0;
  for (const l of L) {
    const b = l.type === 'boss';
    if (!(b ? l.n % 50 === 0 || l.n % 70 === 0 : l.n % 7 === 0)) continue;
    n++;
    const p = T.simChance(T.levelCfg(l.n), T.lvBot(T.levelAvg(l.n)), 1000, 777 + l.n)[0];
    if (p < (b ? .31 : .46) || p > (b ? .54 : .69)) miss.push(l.n + ':' + p.toFixed(2));
  }
  ok(`E1 Bestehenschance im Ziel (Stichprobe ${n} Level)`, !miss.length, miss.join(' '));
  // Gesamte Tabelle aus dem Report: Anteil im Ziel
  const rows = fs.readFileSync(path.join(DEV, 'docs/level-kalibrierung.csv'), 'utf8').trim().split('\n').slice(1).map(r => r.split(';'));
  const inR = rows.filter(r => { const p = +r[4]; return r[1] === 'boss' ? p >= 35 && p <= 50 : p >= 50 && p <= 65; }).length;
  ok('E1 Report passt zu den Level-Daten', rows.length === 580 && rows.every((r, i) => r[2].replace(/^"|"$/g, '').replace(/""/g, '"') === all[i].title));
  ok('E1 Report: mindestens 95 % aller Level im Zielbereich', inR / rows.length >= .95, inR + '/' + rows.length);
  ok('E3 Ziel-Ø steigt ohne Sprung bis 95', T.levelAvg(300) === 73 && Math.abs(T.levelAvg(301) - 73.1) < 1e-9 && T.levelAvg(520) === 95 && T.levelAvg(3000) === 95);
  let e = ''; for (let k = 581; k <= 3000; k++) { try { const l = T.lvl(k); if (l.n !== k || (k % 10 === 0) !== (l.type === 'boss') || (l.type === 'boss' && (k % 50 === 0) !== (l.params.stages[0].type === 'leg')) || /undefined|NaN/.test(JSON.stringify(l))) { e = k; break; } } catch (x) { e = k + ' ' + x.message; break; } }
  ok('E3 Level 581–3000 gültig', e === '', e);
  ok('E4 Startlevel: 45 → 101, Ø 90 → Meister-Modus, sehr hoch → gekappt', T.placementLevel(45) === 101 && T.placementLevel(90) > 300 && T.placementLevel(130) === 511, [45, 90, 130].map(T.placementLevel).join());
}

(async () => {
  const URL = await testHtml(EXTRA);
  const b = await chromium.launch();
  const newPage = async (opts = {}, url = URL, init) => {
    const ctx = await b.newContext({ locale: 'de-DE', viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, ...opts });
    const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') p.errs.push(m.text()); });
    await p.addInitScript(() => { window.__ocheBotDelay = 5; });
    if (init) await p.addInitScript(init);
    await p.goto(url); await wait(p, 350);
    return { ctx, p };
  };
  const sel = (a, arg) => (arg != null ? `[data-act="${a}"][data-arg="${arg}"]` : `[data-act="${a}"]`) + ':not(.scrim):visible';
  const act = async (p, a, arg) => { await p.locator(sel(a, arg)).first().click({ timeout: 8000 }); await wait(p, 130); };
  const S = p => p.evaluate(() => T.getS());
  const text = (p, s = '#view') => p.evaluate(s => (document.querySelector(s) || { textContent: '' }).textContent.replace(/\s+/g, ' '), s);
  const hits = async (p, n, h) => { for (let i = 0; i < n; i++) await p.evaluate(v => T.dispatch({ k: 'hit', v }), i < h ? 'HIT' : 'MISS'); await wait(p, 1100); };
  /* Stand mit Trainingsdaten: sc = Scoring-Ø, dq = Doppelquote in %, level = aktuelles Level */
  const seed = (p, o) => p.evaluate(o => {
    localStorage.clear();
    const s = T.freshState(), now = Date.now(); s.profile.ob = 1; s.profile.news = T.NEWS_VER; s.updatedAt = now;
    for (let i = 1; i < (o.level || 1); i++) s.levels[i] = { stars: 1, best: null, attempts: 1, fs: 0, passed: true, passedAt: now - 1e6 };
    if (o.sc) { const sm = T.emptySm(); sm.d = 300; sm.p = o.sc * 100; sm.pd = 300; sm.sv = 100; sm.avgS = o.sc * 100; sm.avgSd = 300; s.sessions.push({ id: 'a1', ts: now - 864e5, mode: 'score100', n: null, t: 'x', sm, v: [], res: { value: o.sc, stars: null, passed: null, label: '', ab: 0 }, tg: '20' }); }
    if (o.dq != null) { const sm = T.emptySm(); sm.d = 200; sm.dbl = { D16: [200, o.dq * 2] }; s.sessions.push({ id: 'a2', ts: now - 864e5, mode: 'drill', n: null, t: 'x', sm, v: [], res: { value: o.dq, stars: null, passed: null, label: '', ab: 0 } }); }
    if (o.patch) Object.assign(s.profile, o.patch);
    if (o.levels) for (const k in o.levels) s.levels[k] = o.levels[k];
    localStorage.setItem('oche.v1', JSON.stringify(s));
  }, o).then(() => p.reload()).then(() => wait(p, 450));

  /* ================= Bestandsschutz ================= */
  {
    const { ctx, p } = await newPage();
    const r = await p.evaluate(() => {
      const s = T.freshState(); s.profile.xp = 1234; s.records.clk_a = { v: 40, ts: 5, prev: null }; s.profile.placement = { avg: 45, d16: 20, start: 101, ts: 7 };
      for (let i = 1; i <= 300; i++) s.levels[i] = { stars: i % 4, best: i, attempts: 2, fs: 0, passed: i % 4 > 0, passedAt: 9 };
      const nl = x => JSON.stringify(Object.keys(x.levels).map(k => { const L = x.levels[k]; return [k, L.stars, L.best, L.attempts, !!L.passed, !!L.skipped, L.passed ? L.passedAt : 0]; }));
      const j = JSON.parse(JSON.stringify(s)), m = T.migrate(j), g = T.mergeStates(m, T.migrate(j));
      const o = T.migrate({ ...j, levels: { ...j.levels, 301: { stars: 2, passed: true }, 2999: { stars: 1 }, 3001: { stars: 3 }, x: {} }, profile: { ...j.profile, lad: 2, ladTs: 'x', ladU: [9, 'y'], reAt: -4, placement: { avg: 50, dbl: '<b>', dq: 5 } } });
      return { lv: nl(m) === nl(s), gl: nl(g) === nl(s), xp: m.profile.xp, rec: JSON.stringify(m.records), pl: JSON.stringify(m.profile.placement),
        k: Object.keys(o.levels).filter(k => k > 300).join(), pr: JSON.stringify([o.profile.ladTs, o.profile.ladU, o.profile.reAt, o.profile.placement.dbl]) };
    });
    ok('Bestand: Sterne, Freischaltung, XP, Rekorde, alte Einstufung unverändert (Laden und Cloud-Merge)', r.lv && r.gl && r.xp === 1234 && r.rec.includes('"clk_a":{"v":40') && r.pl === '{"avg":45,"d16":20,"start":101,"ts":7}', r.pl);
    ok('migrate: Meister-Level bis 3000, Müll verworfen', r.k === '301,2999' && r.pr === '[0,null,0,null]', r.k + ' ' + r.pr);
    // schlechteres Ergebnis nimmt keine Sterne weg
    await seed(p, { level: 2, levels: { 1: { stars: 3, best: 100, attempts: 1, fs: 0, passed: true, passedAt: 1 } } });
    const s1 = await p.evaluate(() => { T.startGame(T.levelCfg(1)); T.dispatch({ k: 'visit', s: 0 }); T.finishGame(false); return T.getS().levels[1]; });
    ok('Bestand: Fehlversuch nimmt weder Sterne noch Bestwert', s1.stars === 3 && s1.best === 100 && s1.passed, JSON.stringify(s1));
    await ctx.close();
  }

  /* ================= Kompetenzprofil, Chance ================= */
  {
    const { ctx, p } = await newPage();
    ok('E2 ohne Daten: keine Chance, kein Profil', await p.evaluate(() => T.levelChance(1) === null && !T.compProfile().sc.ok));
    await act(p, 'openLevel', '1');
    ok('E2 ohne Daten: Sheet ohne Chance-Zeile', (await p.locator('.sheet .chance').count()) === 0);
    const row = await p.evaluate(() => T.COMP_T.find(r => r[0] === 45));
    await seed(p, { level: 101, sc: row[1], dq: 18.85 });
    const c = await p.evaluate(() => T.compProfile());
    ok('E2 Profil: Scoring und Doppel eines 45er-Spielers ≈ Level 122', Math.abs(c.sc.n - 121) <= 3 && Math.abs(c.dq.n - 121) <= 6 && !c.tri.ok, `${c.sc.n} / ${c.dq.n}`);
    const ch = await p.evaluate(() => { const t0 = performance.now(), o = { a: T.levelChance(121).p, lo: T.levelChance(1).p, hi: T.levelChance(281).p, leg: T.levelChance(128).p, boss: T.levelChance(120).p }; o.ms = (performance.now() - t0) / 5; return o; });
    ok('E2 Chance: passendes Level 40–75 %, leichtes hoch, schweres niedrig', ch.a > .4 && ch.a < .75 && ch.lo > .8 && ch.hi < .1 && ch.leg > .35 && ch.leg < .8 && ch.boss > .2 && ch.boss < .65, JSON.stringify(ch));
    ok('E2 Chance rechnet schnell genug (< 120 ms je Level)', ch.ms < 120, ch.ms.toFixed(0) + ' ms');
    await act(p, 'openLevel', '101');
    const sh = await text(p, '.sheet');
    ok('E2 Sheet: Chance als Schätzung gekennzeichnet', /Deine Chance ≈ (\d+|unter 5|über 95) %/.test(sh) && sh.includes('Schätzung'), sh.match(/Deine Chance[^S]*/) + '');
    await act(p, 'closeSheet');
    await p.evaluate(() => T.go('stats')); await wait(p, 200);
    ok('E2 Statistik: Profil mit Level je Bereich und „zu wenig Daten“', /Dein Kompetenzprofil/.test(await text(p)) && (await p.locator('.cp-list li').count()) === 5 && (await p.locator('.cp-list li.few').count()) === 3);
    // Doppel-Level brauchen Doppel-Daten
    await seed(p, { level: 1, sc: 40 });
    ok('E2 Chance nur mit den nötigen Daten (Doppel-Level ohne Doppel-Daten: keine)', await p.evaluate(() => T.levelChance(1) !== null && T.levelChance(3) === null && T.levelChance(8) === null));
    ok('E2 keine Konsolenfehler', !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }

  /* ================= Brücken-Übung ================= */
  {
    const { ctx, p } = await newPage();
    const e = await p.evaluate(() => { const bad = []; for (let n = 1; n <= 320; n++) { const c = T.bridgeCfg(n); if (!c || c.src !== 'free' || !(c.br.goal >= 1) || !['drill', 'score100', 'random'].includes(c.mode) || (c.mode === 'drill' && c.br.goal > 30) || (c.mode === 'random' && c.br.goal > 10)) bad.push(n); } return bad; });
    ok('E2 Brücke für jedes Level gültig', !e.length, e.join());
    await seed(p, { level: 13, levels: { 13: { stars: 0, best: 0, attempts: 5, fs: 5 } } });
    const tgt = await p.evaluate(() => { T.startGame(T.levelCfg(13)); return T.lvl(13).params; });
    await hits(p, tgt.darts, 0);
    const v1 = await text(p);
    ok('E2 nach dem 6. Fehlversuch: Brücke angeboten', v1.includes('Brücken-Übung') && v1.includes(`30 Darts auf ${tgt.target}`));
    const st0 = await p.evaluate(() => JSON.stringify(T.lvl(13).pass));
    await act(p, 'bridge.go', '13');
    const g = await p.evaluate(() => ({ br: T.getG().cfg.br, t: T.getG().cfg.params.target }));
    ok('E2 Brücke startet die Übung aufs Level-Doppel', g.t === tgt.target && g.br.n === 13, JSON.stringify(g));
    await p.evaluate(() => T.dispatch({ k: 'hit', v: 'HIT' }));
    await p.reload(); await wait(p, 500);
    ok('E2 Brücke übersteht Reload', await p.evaluate(g => { const G = T.getG(); return !!G && G.cfg.br.n === 13 && G.cfg.br.goal === g && G.events.length === 1; }, g.br.goal));
    await hits(p, 29, g.br.goal);
    ok('E2 Brücke geschafft → zurück zum Level, Schwelle unverändert', (await text(p)).includes('Brücke geschafft') && (await p.locator(sel('startLevel', '13')).count()) === 1 && await p.evaluate(() => JSON.stringify(T.lvl(13).pass)) === st0);
    await act(p, 'startLevel', '13');
    ok('E2 Level läuft wieder', await p.evaluate(() => T.getG().cfg.n === 13));
    ok('E2 manipulierte Brücke verworfen', await p.evaluate(() => { const c = T.cleanGameCfg({ src: 'free', mode: 'drill', params: { target: 'D4', darts: 30 }, br: { n: '<b>', goal: 9 } }), d = T.cleanGameCfg({ src: 'free', mode: 'x01', params: { start: 501 }, br: { n: 3, goal: 9 } }); return c && !c.br && d && !d.br; }));
    // „Genau 5“ bietet noch nichts an
    await seed(p, { level: 13, levels: { 13: { stars: 0, best: 0, attempts: 5, fs: 5 } } });
    await act(p, 'openLevel', '13');
    ok('E2 nach 5 Fehlversuchen noch keine Brücke', (await p.locator('.sheet .bridge-card').count()) === 0);
    ok('E2 Brücke: keine Konsolenfehler', !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }

  /* ================= Block überspringen, Re-Einstufung ================= */
  {
    const { ctx, p } = await newPage();
    const L3 = { stars: 3, best: 1, attempts: 1, fs: 0, passed: true, passedAt: 1 };
    await seed(p, { level: 11, levels: { 11: L3, 12: L3 } });
    const d = await p.evaluate(() => { T.startGame(T.levelCfg(13)); return T.lvl(13).params.darts; });
    await hits(p, d, 9);
    ok('E2 3× drei Sterne beim ersten Versuch: Rest des Blocks überspringen', (await p.locator(sel('skipToRes', '21')).count()) === 1 && (await text(p)).includes('Level 14–20 überspringen'));
    await act(p, 'skipToRes', '21');
    const s = await S(p);
    ok('E2 Überspringen: weiter bei 21, 14–20 ohne Sterne', await p.evaluate(() => T.currentLevel()) === 21 && s.levels[14].skipped && s.levels[14].stars === 0 && s.levels[13].stars === 3 && !s.levels[13].skipped);
    await seed(p, { level: 11, levels: { 11: L3, 12: { ...L3, attempts: 2 } } });
    await p.evaluate(() => T.startGame(T.levelCfg(13))); await hits(p, d, 9);
    ok('E2 kein Angebot, wenn ein Level nicht im ersten Versuch kam', (await p.locator('[data-act="skipToRes"]').count()) === 0);

    const row = await p.evaluate(() => T.COMP_T.find(r => r[0] === 60));
    await seed(p, { level: 101, sc: row[1], dq: 23.8 });
    const st = await p.evaluate(() => T.rerateStart());
    ok('E4 Re-Einstufung: Ø 60 bei Level 101 → Angebot', st > 150 && st % 10 === 1 && (await p.locator('.rerate').count()) === 1, st);
    await p.screenshot({ path: SHOT + 'home-rerate.png' });
    await act(p, 'rerate.no');
    ok('E4 „Nicht jetzt“ blendet das Angebot aus (auch nach Reload)', (await p.locator('.rerate').count()) === 0 && (await p.reload(), await wait(p, 400), await p.locator('.rerate').count()) === 0);
    await seed(p, { level: 101, sc: row[1], dq: 10 });
    ok('E4 kein Angebot, wenn die Doppel nicht mithalten', await p.evaluate(() => T.rerateStart()) === 0);
    ok('E2/E4 keine Konsolenfehler', !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }

  /* ================= Meister-Modus ================= */
  {
    const { ctx, p } = await newPage();
    await seed(p, { level: 301 });
    ok('E3 nach Level 300: Karte „Meister-Modus“ mit Level 301', (await text(p, '.hero-card')).includes('Meister-Modus') && (await text(p, '.hero-card')).includes('301'));
    await p.evaluate(() => T.go('path')); await wait(p, 300);
    ok('E3 Pfad: Abschnitt 301–350 offen, Zähler bleibt /900', (await p.locator('#node-301').count()) === 1 && (await p.locator('#node-350').count()) === 1 && (await text(p, '.path-head')).includes('300 / 900'));
    await p.screenshot({ path: SHOT + 'path-master.png' });
    await p.locator('#node-301 button.hit').click(); await wait(p, 200); await act(p, 'startLevel', '301');
    const v = await p.evaluate(() => { const G = T.getG(), c = G.cfg; for (let i = 0; i < c.params.visits - 1; i++) T.dispatch({ k: 'visit', s: 180 }); return c.params.visits; });
    await p.reload(); await wait(p, 500);
    ok('E3 Meister-Level übersteht Reload', await p.evaluate(v => { const G = T.getG(); return !!G && G.cfg.n === 301 && G.events.length === v - 1; }, v));
    await p.evaluate(() => T.dispatch({ k: 'visit', s: 180 })); await wait(p, 1200);
    const s = await S(p);
    ok('E3 Level 301 geschafft und gespeichert, Sterne getrennt gezählt', s.levels[301] && s.levels[301].stars === 3 && await p.evaluate(() => T.totalStars() === 300 && T.totalStars(true) === 3 && T.currentLevel() === 302));
    ok('E3 „Weiter“ führt zu 302', (await p.locator(sel('res.next')).count()) === 1);
    ok('E3 keine Konsolenfehler', !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }

  /* ================= Einstufungstest ================= */
  {
    const { ctx, p } = await newPage();
    await seed(p, {});
    await act(p, 'setup', 'placement'); await p.screenshot({ path: SHOT + 'setup-placement.png' });
    await act(p, 'setOpt', 'target=D20'); await act(p, 'setupGo');
    ok('E4 Test: 2 Legs + 15 Darts auf das gewählte Doppel', await p.evaluate(() => { const s = T.getG().cfg.params.stages; return s.length === 3 && s[0].params.start === 501 && s[1].type === 'leg' && s[2].params.target === 'D20' && s[2].params.darts === 15; }));
    await p.evaluate(() => { for (const s of [100, 100, 100, 100, 61]) T.dispatch({ k: 'visit', s }); T.dispatch({ k: 'visit', s: 40, cd: 2, dd: 1 }); });   // 17 Darts
    await p.reload(); await wait(p, 500);
    ok('E4 Reload nach Leg 1', await p.evaluate(() => { const G = T.getG(); return !!G && G.st.si === 1 && G.cfg.params.target === 'D20'; }));
    await p.evaluate(() => { for (let i = 0; i < 10; i++) T.dispatch({ k: 'visit', s: 45 }); T.dispatch({ k: 'visit', s: 11 }); T.dispatch({ k: 'visit', s: 40, cd: 1, dd: 1 }); });   // 34 Darts
    await hits(p, 15, 6);
    const pl = (await S(p)).profile.placement, want = 1002 / 51 * 3;
    ok('E4 Ø über beide Legs, Quote auf D20', Math.abs(pl.avg - want) < 1e-6 && pl.dbl === 'D20' && pl.dq === 40 && pl.d16 === null, JSON.stringify(pl));
    ok('E4 Ergebnis zeigt Doppel und Startlevel', (await text(p)).includes('D20-Quote') && await p.evaluate(pl => pl.start === T.placementLevel(pl.avg), pl));
    ok('E4 Vorauswahl beim nächsten Test', await p.evaluate(() => T.favDouble()) === 'D20');
    // Laufender alter Test (1 Leg + 10 Darts D16) wird unverändert fortgesetzt
    const old = await p.evaluate(() => { const c = T.freeCfg('placement', { legacy: true }); T.startGame(c); T.dispatch({ k: 'visit', s: 100 }); const g = JSON.parse(localStorage.getItem('oche.v1.game')); return g.cfg.params.stages.length; });
    await p.reload(); await wait(p, 500);
    ok('E4 laufender Test aus Phase D bleibt 1 Leg + 10 Darts D16', old === 2 && await p.evaluate(() => { const G = T.getG(); return !!G && G.cfg.params.stages.length === 2 && G.cfg.params.stages[1].params.darts === 10 && G.st.subs[0].rem === 401; }));
    ok('E4 keine Konsolenfehler', !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }

  /* ================= Korrekturen aus QA Phase D ================= */
  {
    const { ctx, p } = await newPage();
    const r = await p.evaluate(() => {
      const me = [{ nm: 'Ich', k: 'me' }], out = {};
      const run = P => { const c = T.partyCfg('clock', me, { first: 0, ...P }), st = T.mkState(c); let g = 0; while (!T.isDone(st, c) && g++ < 99) { const t = c.params.seq[st.prog[0]]; T.applyEv(st, { k: 'dart', seg: t === 25 ? 'BULL' : (P.skip ? 'D' : 'S') + t }, c); } return T.partyQP(st, c, 0, false); };
      const a = run({ v: 'any', bull: true }), n = run({ v: 'any', bull: false }), k = run({ v: 'any', bull: true, skip: true });
      out.ck = [a.ck_fd_a_b, a.ck_fd_a, n.ck_fd_a_n, 'ck_fd_a_b' in n, k.ck_fd_a_bs, 'ck_fd_a_b' in k];
      const two = [{ nm: 'A', k: 'me' }, { nm: 'B', k: 'guest' }], c = T.partyCfg('konter', two, { first: 0, maxD: 9 }), st = T.mkState(c), go = l => l.forEach(s => T.applyEv(st, { k: 'dart', seg: s }, c));
      go(['S20', 'S20', 'MISS', 'S20', 'S20', 'MISS']);   // beide 40
      go(['T20']);                                         // A überwirft mit Dart 1
      out.ko = [st.cd[0], st.rem[0], st.pd[0], st.cur];
      go(['MISS', 'MISS', 'MISS', 'S1', 'T20']);           // B 3 Fehl, A überwirft mit Dart 2 der 2. Aufnahme
      out.ko2 = [st.cd[0], st.cd[1]];
      go(['D20']);                                         // B checkt mit Dart 4
      out.pts = st.pts.slice();
      return out;
    });
    ok('Around the Clock: Zähler getrennt nach Bull/Überspringen, Gesamtzähler bleibt', JSON.stringify(r.ck) === '[21,21,20,false,11,false]', JSON.stringify(r.ck));
    ok('Konter-Check: Bust zählt als volle 3 Darts', JSON.stringify(r.ko) === '[3,40,4,1]' && JSON.stringify(r.ko2) === '[6,3]' && JSON.stringify(r.pts) === '[0,1]', JSON.stringify([r.ko, r.ko2, r.pts]));
    // Rekord je Regel, alter Wert bleibt
    await seed(p, {});
    const rec = await p.evaluate(() => {
      const s = T.getS(); s.records.clk_a = { v: 19, ts: 1, prev: null };
      const play = P => { T.startGame(T.partyCfg('clock', [{ nm: 'Ich', k: 'me' }], { first: 0, v: 'any', ...P })); let g = 0; while (!T.isDone(T.getG().st, T.getG().cfg) && g++ < 60) { const G = T.getG(), t = G.cfg.params.seq[G.st.prog[0]]; T.dispatch({ k: 'dart', seg: t === 25 ? 'BULL' : 'S' + t }); } T.finishGame(false); };
      play({ bull: true }); play({ bull: false });
      const o = T.getS().records; return [o.clk_a.v, o.clk_a_b && o.clk_a_b.v, o.clk_a_n && o.clk_a_n.v, T.RECORDS.clk_a.label, T.RECORDS.clk_a_bs.label];
    });
    ok('Around the Clock: Bestwert je Regel, alter Bestwert bleibt stehen', rec[0] === 19 && rec[1] === 21 && rec[2] === 20 && /früher/.test(rec[3]) && /mit Bull \+ Überspringen/.test(rec[4]), rec.join(' | '));
    ok('Around the Clock: Merge nimmt den kleineren Wert je Regel', await p.evaluate(() => { const a = T.freshState(), b = T.freshState(); a.updatedAt = 5; b.updatedAt = 9; a.records.clk_a_bs = { v: 30, ts: 1, prev: null }; b.records.clk_a_bs = { v: 44, ts: 2, prev: null }; return T.mergeStates(a, b).records.clk_a_bs.v; }) === 30);
    // Bot-Leiter
    const lad = await p.evaluate(() => {
      const mk = o => { const s = T.freshState(); Object.assign(s.profile, o.p); s.updatedAt = o.t; return s; };
      const m = (a, b) => [T.mergeStates(mk(a), mk(b)).profile.lad, T.mergeStates(mk(b), mk(a)).profile.lad].join();
      const cloud = { t: 100, p: { lad: 3, ladTs: 90 } }, undone = { t: 200, p: { lad: 2, ladTs: 50, ladU: [3, 90] } };
      const again = T.mergeStates(mk(cloud), mk(undone));
      return { undo: m(cloud, undone), keep: again.profile.ladU.join(), twice: T.mergeStates(again, mk(cloud)).profile.lad, other: m({ t: 100, p: { lad: 3, ladTs: 95 } }, undone), higher: m({ t: 100, p: { lad: 4, ladTs: 99 } }, undone), old: m({ t: 100, p: { lad: 3 } }, { t: 200, p: { lad: 1 } }) };
    });
    ok('Bot-Leiter: zurückgenommener Sieg kommt über die Cloud nicht zurück', lad.undo === '2,2' && lad.keep === '3,90' && lad.twice === 2, JSON.stringify(lad));
    ok('Bot-Leiter: echte Siege anderer Geräte und alte Stände behalten die höhere Stufe', lad.other === '3,3' && lad.higher === '4,4' && lad.old === '3,3', JSON.stringify(lad));
    ok('QA-D-Korrekturen: keine Konsolenfehler', !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }

  /* ================= Spracheingabe ================= */
  {
    const art = fs.readFileSync(APP_HTML, 'utf8');
    ok('E5 Artifact ohne Spracherkennungs-Code', !/SpeechRecognition|webDictation|getUserMedia/.test(art));
    const src = path.join(DEV, 'dist', 'pwa-src.html');
    const pwa = await testHtml(EXTRA, src);
    const mock = () => {
      delete window.SpeechRecognition;
      window.webkitSpeechRecognition = class { constructor() { window.__rec = this; } start() { if (window.__recThrow) throw new Error('x'); window.__started = (window.__started || 0) + 1; } stop() { this.onend && this.onend(); } };
      window.__say = (...t) => { const r = window.__rec; r.onresult({ results: [t.map(x => ({ transcript: x }))] }); r.onend(); };
      window.__err = e => { const r = window.__rec; r.onerror({ error: e }); r.onend(); };
    };
    let { ctx, p } = await newPage({}, pwa, mock);
    await p.evaluate(() => T.startGame(T.freeCfg('x01', { start: 501 }))); await wait(p, 200);
    await act(p, 'g.mic');
    ok('E5 PWA: Taste startet die Erkennung (Deutsch, eine Äußerung)', await p.evaluate(() => window.__started === 1 && window.__rec.lang === 'de-DE' && window.__rec.continuous === false) && await p.locator('.mic-btn.on').count() === 1);
    await p.evaluate(() => window.__say('hundert vierzehn zig', 'hundertvierzig')); await wait(p, 250);
    ok('E5 passender Vorschlag wird eingetragen, Taste wieder aus', await p.evaluate(() => T.getG().st.rem) === 361 && await p.locator('.mic-btn.on').count() === 0);
    await act(p, 'g.mic'); await p.evaluate(() => window.__say('Blumenkohl')); await wait(p, 200);
    ok('E5 Unverständliches ändert nichts', await p.evaluate(() => T.getG().st.rem) === 361);
    await act(p, 'g.mic'); await act(p, 'g.mic');
    ok('E5 zweites Tippen beendet', await p.locator('.mic-btn.on').count() === 0);
    await act(p, 'g.mic'); await p.evaluate(() => window.__err('no-speech')); await wait(p, 150);
    ok('E5 „nichts gehört“ mit Hinweis, Taste bleibt', (await text(p, 'body')).includes('Nichts gehört') && await p.locator('.mic-btn').count() === 1);
    await p.screenshot({ path: SHOT + 'mic.png' });
    await p.evaluate(() => { window.__recThrow = 1; }); await act(p, 'g.mic');
    ok('E5 Startfehler wird abgefangen', (await text(p, 'body')).includes('Spracheingabe nicht verfügbar') && await p.locator('.mic-btn.on').count() === 0);
    await p.evaluate(() => { window.__recThrow = 0; }); await act(p, 'g.mic'); await p.evaluate(() => window.__err('service-not-allowed')); await wait(p, 200);
    ok('E5 Dienst gesperrt: Hinweis, Taste verschwindet, Spiel läuft weiter', await p.locator('.mic-btn').count() === 0 && await p.evaluate(() => T.getG().st.rem) === 361);
    ok('E5 keine Konsolenfehler', !p.errs.length, p.errs.join(' | '));
    await ctx.close();
    ({ ctx, p } = await newPage({}, pwa, () => { delete window.SpeechRecognition; delete window.webkitSpeechRecognition; }));
    await p.evaluate(() => T.startGame(T.freeCfg('x01', { start: 501 }))); await wait(p, 200);
    ok('E5 ohne Unterstützung: keine Taste, keine Fehler', await p.locator('.mic-btn').count() === 0 && !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }

  /* ================= UX-Matrix der neuen Ansichten ================= */
  for (const [w, h] of [[360, 640], [390, 844]]) for (const th of ['dark', 'light']) {
    const { ctx, p } = await newPage({ viewport: { width: w, height: h }, colorScheme: th });
    const tag = `${w}x${h}-${th}`;
    const check = async name => {
      await p.screenshot({ path: `${SHOT}${name}-${tag}.png` });
      const bad = await p.evaluate(() => { const o = []; const W = innerWidth;
        if (document.documentElement.scrollWidth > W) o.push('Seite breiter');
        for (const e of document.querySelectorAll('.comp-card *, .chance *, .bridge-card *, .rerate *, .var-chips button, .sheet .dbl-grid button')) { const r = e.getBoundingClientRect(); if (r.width && (r.right > W + 1 || r.left < -1) && !e.closest('.var-chips')) o.push(e.className + ' ragt raus'); }
        for (const e of document.querySelectorAll('.bridge-card button, .comp-card button, .rerate button, .var-chips button, .sheet .dbl-grid button')) { const r = e.getBoundingClientRect(); if (r.width && r.height < 43.5) o.push('Touch ' + e.dataset.act + ' ' + r.height.toFixed(0)); }
        return o; });
      ok(`UX ${name} ${tag}`, !bad.length, bad.slice(0, 4).join(', '));
    };
    const row = await p.evaluate(() => T.COMP_T.find(r => r[0] === 60));
    await seed(p, { level: 113, sc: row[1], dq: 23.8, levels: { 113: { stars: 0, best: 0, attempts: 7, fs: 7 } } });
    await p.evaluate(() => document.querySelector('.rerate').scrollIntoView({ block: 'center' })); await check('rerate');
    await act(p, 'openLevel', '113'); await wait(p, 300); await p.evaluate(() => document.querySelector('.sheet .chance').scrollIntoView({ block: 'center' })); await check('sheet');
    await act(p, 'bridge.go', '113'); await check('bridge-game');
    await p.evaluate(() => { for (let i = 0; i < 30; i++) T.dispatch({ k: 'hit', v: i % 2 ? 'HIT' : 'MISS' }); T.finishGame(false); }); await wait(p, 300);
    await p.evaluate(() => document.querySelector('.bridge-card').scrollIntoView({ block: 'center' })); await check('bridge-result');
    await p.evaluate(() => T.go('stats')); await wait(p, 200); await p.evaluate(() => document.querySelector('.comp-card').scrollIntoView({ block: 'center' })); await check('comp');
    await p.evaluate(() => { T.getS().records.clk_a = { v: 33, ts: 1, prev: null }; T.startGame(T.partyCfg('clock', [{ nm: 'Ich', k: 'me' }], { first: 0, v: 'any' })); T.dispatch({ k: 'dart', seg: 'S1' }); T.finishGame(true); T.go('stats'); T.ACT['statsTab'] && T.ACT['statsTab']('modes'); }); await wait(p, 250);
    if (await p.locator('[data-act="statsMode"][data-arg="clock"]').count()) { await act(p, 'statsMode', 'clock'); await p.evaluate(() => { const v = document.querySelector('.var-chips'); if (v) v.scrollIntoView({ block: 'center' }); }); }
    await check('clock-stats');
    ok(`UX Around-the-Clock-Regeln wählbar ${tag}`, await p.locator('[data-act="st.var"][data-arg="clockR=bs"]').count() === 1 && /Frühere Spiele/.test(await text(p)));
    await p.evaluate(() => T.go('home')); await wait(p, 150); await p.evaluate(() => T.ACT.setup('placement')); await wait(p, 300); await check('placement');
    // Level mit den meisten Darts (Treffer-Raster) auf kleinem Screen
    await p.evaluate(() => { let m = 1; for (let n = 1; n <= 300; n++) if (T.lvl(n).type === 'target_hits' && T.lvl(n).params.darts > (T.lvl(m).params.darts || 0)) m = n; T.startGame(T.levelCfg(m)); for (let i = 0; i < 20; i++) T.dispatch({ k: 'hit', v: i % 9 ? 'MISS' : 'HIT' }); }); await wait(p, 250); await check('many-darts');
    ok(`UX keine Konsolenfehler ${tag}`, !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }
  console.log(R.join('\n'));
  const f = R.filter(x => x.startsWith('FAIL')).length;
  console.log(`\n${R.length - f} ok, ${f} Fehler`);
  await b.close(); process.exit(f ? 1 : 0);
})().catch(e => { console.log(R.join('\n')); console.log('ABBRUCH', e.stack); process.exit(1); });
