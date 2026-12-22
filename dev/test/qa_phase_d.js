// QA Phase D: eigene Randfälle der Spielmodi (Regeln, Daten, Bots) plus Sichtcheck-Screenshots (nur mit SHOTS=1).
const { chromium } = require('playwright');
const { out } = require('./env');
const { testHtml } = require('../qa/harness');
const DEMO = require('../qa/demo');
const R = []; const ok = (n, c, x = '') => R.push((c ? 'PASS ' : 'FAIL ') + n + (!c && x !== '' ? ' – ' + x : ''));
const wait = (p, ms = 160) => p.waitForTimeout(ms);
const EXTRA = ['partyCfg', 'PR', 'PARTY_MODES', 'konterCap', 'partyAccepts', 'partyQP', 'CR_T', 'pDispatch', 'cleanSm', 'cleanGameCfg', 'curProf'];

(async () => {
  const URL = await testHtml(EXTRA);
  const b = await chromium.launch();
  const newPage = async (opts = {}) => {
    const ctx = await b.newContext({ locale: 'de-DE', viewport: { width: 390, height: 844 }, ...opts });
    const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
    await p.addInitScript(() => { window.__ocheBotDelay = 5; });
    await p.goto(URL); await wait(p, 350);
    await p.evaluate(DEMO, {}); await p.reload(); await wait(p, 450);
    return { ctx, p };
  };
  const waitRoute = async (p, r, ms = 15000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await p.evaluate(() => T.getRoute()) === r) return true; await wait(p, 60); } return false; };

  /* ---------- Regeln ---------- */
  {
    const { ctx, p } = await newPage();
    const E = await p.evaluate(() => {
      const T = window.T, o = [], ck = (n, c, x = '') => o.push([n, !!c, typeof x === 'string' ? x : JSON.stringify(x)]);
      const pl = n => [{ nm: 'Ich', k: 'me' }].concat(Array.from({ length: n - 1 }, (_, i) => ({ nm: 'G' + i, k: 'guest' })));
      const mk = (m, n, P = {}) => { const c = T.partyCfg(m, pl(n), { first: 0, ...P }); return { c, st: T.mkState(c) }; };
      const go = (g, ...s) => { for (const x of s) T.applyEv(g.st, typeof x === 'number' ? { k: 'visit', s: x } : { k: 'dart', seg: x }, g.c); return g; };
      const M3 = ['MISS', 'MISS', 'MISS'];
      const all = (g, i, except = []) => T.CR_T.forEach(t => { g.st.mk[i][t] = except.includes(t) ? 0 : 3; });

      // Cricket
      let g = mk('cricket', 3, { v: 'ct', rounds: 0 });
      all(g, 0); all(g, 1, [20]); all(g, 2, [20, 19]); g.st.pts = [50, 40, 90]; g.st.mk[2][20] = 3; g.st.cur = 2;
      go(g, 'S20');
      ck('Cut-Throat: fremder Wurf macht fertigen Spieler zum Führenden → Spiel endet sofort', g.st.done && g.st.win.join() === '0', [g.st.pts, g.st.win]);
      g = mk('cricket', 3, { rounds: 0 }); all(g, 0, [25]); all(g, 1, [25]); g.st.pts = [20, 20, 20]; go(g, 'BULL', '25');
      ck('Cricket: letzte Zahl bei Punktgleichstand → Sieg', g.st.done && g.st.win.join() === '0');
      g = mk('cricket', 3); g.st.mk[0][20] = 3; g.st.mk[1][20] = 3; go(g, 'T20');
      ck('Cricket: 3 Spieler, einer noch offen → Punkte', g.st.pts.join() === '60,0,0'); g.st.mk[2][20] = 3; go(g, 'T20');
      ck('Cricket: alle zu → keine Punkte', g.st.pts.join() === '60,0,0');
      g = mk('cricket', 2); g.st.mk[0][20] = 2; go(g, 'T20');
      ck('Cricket: Triple bei 2 Marks → 1 schließt, 2 punkten', g.st.mk[0][20] === 3 && g.st.pts[0] === 40, g.st.pts);
      g = mk('cricket', 2); g.st.mk[0][25] = 2; go(g, 'BULL');
      ck('Cricket: Bull bei 2 Marks → 25 Punkte', g.st.pts[0] === 25);
      g = mk('cricket', 2, { rounds: 0 }); all(g, 0, [15]); g.st.pts = [0, 10]; go(g, 'T15'); const d0 = g.st.done; go(g, 'S20');
      ck('Cricket: hinten geschlossen → weiter, Überholen gewinnt', !d0 && g.st.done && g.st.win.join() === '0', g.st.pts);

      // Around the Clock
      for (const [pr, seg, end] of [[18, 'T19', false], [19, 'T20', false], [19, 'S20', false], [17, 'T18', false]]) {
        g = mk('clock', 1, { v: 'any', skip: true }); g.st.prog[0] = pr; go(g, seg);
        ck(`Clock Überspringen ${seg} am Ende → Bull`, g.st.prog[0] === 20 && g.st.done === end, g.st.prog);
      }
      g = mk('clock', 1, { v: 'any', skip: true, bull: false }); g.st.prog[0] = 18; go(g, 'D19');
      ck('Clock Überspringen ohne Bull: D19 beendet', g.st.done && g.st.prog[0] === 20);
      g = mk('clock', 1, { v: 'triple' }); g.st.prog[0] = 20; go(g, '25'); const t1 = g.st.done; go(g, 'BULL');
      ck('Clock Triple: nur Bull 50 beendet', !t1 && g.st.done);
      g = mk('clock', 1, { v: 'double', skip: true }); go(g, 'D1');
      ck('Clock Doppel: Überspringen wirkungslos', g.st.prog[0] === 1);
      g = mk('clock', 1, { order: 'rnd' }); const back = T.cleanGameCfg(JSON.parse(JSON.stringify(g.c)));
      ck('Clock zufällig: Reihenfolge nach Speichern/Laden gleich', back && back.params.seq.join() === g.c.params.seq.join());
      const kc = mk('killer', 8).c, kb = T.cleanGameCfg(JSON.parse(JSON.stringify(kc)));
      ck('Killer: Zahlen nach Speichern/Laden gleich', kb && kb.params.nums.join() === kc.params.nums.join());

      // Halve-It
      g = go(mk('halveit', 1), 'S15', ...M3.slice(1), ...M3, ...M3, ...M3, ...M3, ...M3);
      ck('Halve-It: 15→8→4→2→1→1 (aufgerundet)', g.st.sc[0] === 1, g.st.sc);
      g = mk('halveit', 2); g.st.sc = [0, 0]; go(g, ...M3);
      ck('Halve-It: 0 halbiert bleibt 0, ohne „halbiert“', g.st.sc[0] === 0 && !g.st.lastV.half);
      g = mk('halveit', 1); g.st.rnd = 3; g.st.sc[0] = 10; go(g, 'BULL', 'MISS', 'MISS');
      ck('Halve-It: Bull zählt in der Doppel-Runde', g.st.sc[0] === 60, g.st.sc);

      // Shanghai
      g = mk('shanghai', 2); g.st.sc = [0, 99]; go(g, 'T1', 'S1', 'D1');
      ck('Shanghai: Sofortsieg trotz Rückstand, Reihenfolge egal', g.st.done && g.st.win.join() === '0');
      g = go(mk('shanghai', 2), 'S1', 'S1', 'T1');
      ck('Shanghai: S+S+T ist keins', !g.st.done && g.st.sc[0] === 5);
      g = go(mk('shanghai', 2), 'MISS', 'S1', 'D1', 'T1');
      ck('Shanghai: nicht über zwei Spieler/Aufnahmen', !g.st.done);

      // Killer
      const nums = [1, 2, 3];
      g = go(mk('killer', 3, { nums }), 'D1', 'D2', 'D2'); go(g, ...M3); go(g, ...M3); go(g, 'D2');
      ck('Killer: 3 Treffer → raus, Aufnahme läuft weiter', g.st.out[1] && g.st.cur === 0 && !g.st.done && g.st.vis.length === 1);
      go(g, 'MISS', 'MISS');
      ck('Killer: ausgeschiedener Spieler wird übersprungen', g.st.cur === 2, g.st.cur);
      go(g, 'D2', 'D1', 'D3'); 
      ck('Killer: Nicht-Killer nimmt kein Leben', g.st.lv.join() === '3,0,3' && g.st.kil[2], g.st.lv);
      go(g, 'D1', 'D1', 'D1');
      ck('Killer: eigenes Doppel 3× → selbst raus, Letzter gewinnt', g.st.done && g.st.win.join() === '2', g.st.win);

      // Konter-Check
      ck('Konter: Kappen 0/1/2/3/159/163/169/180', [0, 1, 2, 3, 159, 163, 169, 180].map(T.konterCap).join() === '2,2,2,3,158,161,167,170', [0, 1, 2, 3, 159, 163, 169, 180].map(T.konterCap));
      ck('Konter: Zuordnung 3 Spieler', go(mk('konter', 3), 100, 60, 41).st.tg.join() === '60,41,100');
      ck('Konter: Zuordnung 4 Spieler', go(mk('konter', 4), 100, 60, 41, 26).st.tg.join() === '60,41,26,100');
      g = go(mk('konter', 3, { first: 1 }), 100, 60, 41);
      ck('Konter: Zuordnung mit anderem Anwerfer', g.st.ss.join() === '41,100,60' && g.st.tg.join() === '100,60,41' && g.st.cur === 1, g.st.tg);
      g = go(mk('konter', 2), 0, 40); go(g, 'D20');
      const c1 = g.st.done || g.st.rnd > 1; go(g, 'D1');
      ck('Konter: Gleichstand 1 Dart → beide 1 Punkt; erst nach vollem Durchgang', !c1 && g.st.pts.join() === '1,1' && g.st.rnd === 2 && g.st.cur === 1, g.st.pts);
      g = go(mk('konter', 2), 40, 3); go(g, 'S2');
      ck('Konter: Rest 1 = Bust, Aufnahme endet, Rest bleibt, zählt volle 3 Darts (Phase E)', g.st.rem[0] === 3 && g.st.cur === 1 && g.st.cd[0] === 3);
      g = go(mk('konter', 2), 40, 20); go(g, 'S20');
      ck('Konter: 0 ohne Doppel = Bust', g.st.rem[0] === 20 && g.st.ok[0] === null);
      g = go(mk('konter', 2, { maxD: 6 }), 60, 60); go(g, ...M3, ...M3, ...M3, ...M3);
      ck('Konter: Dart-Limit ohne Checkout → Runde ohne Punkt', g.st.rnd === 2 && g.st.pts.join() === '0,0' && g.st.ph === 'score');
      g = go(mk('konter', 2, { maxD: 6 }), 60, 60); go(g, 'T20', ...M3, 'MISS', 'MISS'); 
      ck('Konter: nach frühem Bust bleibt das Limit bei 6 Darts', g.st.cd[0] <= 6 && g.st.rnd === 1, g.st.cd);
      g = go(mk('konter', 2, { fmt: 'ft', n: 3 }), 2, 2, 'D1', ...M3, 2, 2, ...M3, 'D1', 2, 2, 'D1', ...M3);
      ck('Konter First to 3: Ende beim 3. Punkt, Anwurf wechselt', g.st.done && g.st.win.join() === '0' && g.st.rnd === 3, [g.st.pts, g.st.rnd]);

      // Doppel-Route
      g = mk('droute', 2, { tpl: 'own', rounds: 5, routes: [['BULL']] }); go(g, 'BULL', '25');
      ck('Route Länge 1 (Bull): 1 Dart je Aufnahme, 25 = knapp', g.st.sc.join() === '1,0' && g.st.rnd === 2 && g.st.ta[1].BULL.join() === '1,0,1', g.st.ta);
      g = mk('droute', 1, { tpl: 'own', rounds: 5, routes: [['D1', 'D2', 'D3', 'D4', 'D5', 'BULL']] }); go(g, 'D1', 'D2', 'D3', 'D4', 'D5');
      const v5 = g.st.vis.length; go(g, 'BULL');
      ck('Route Länge 6: 6 Darts je Aufnahme', v5 === 5 && g.st.vis.length === 0 && g.st.sc[0] === 6 && g.st.rnd === 2);

      /* ---------- Bots: echte Würfe; jedes Spiel endet, Stärkerer gewinnt öfter ---------- */
      const rnd = T.mulberry32(42);
      const bot = avg => { const dq = Math.min(45, 4 + .33 * avg); return { nm: 'B' + avg, k: 'bot', avg, dq, ...T.calibrateBot(avg, dq) }; };
      const variants = [['cricket', { v: 'std', rounds: 0 }], ['cricket', { v: 'ct', rounds: 0 }], ['clock', { v: 'any' }], ['clock', { v: 'any', skip: true }], ['clock', { v: 'single' }], ['clock', { v: 'double' }], ['clock', { v: 'triple' }],
        ['halveit', {}], ['shanghai', { rounds: 7 }], ['killer', {}], ['konter', {}], ['droute', {}]];
      const info = [];
      for (const [m, P] of variants) {
        let w = [0, 0], darts = 0, maxE = 0, stuck = 0; const N = 60;
        for (let k = 0; k < N; k++) {
          const c = T.partyCfg(m, [bot(35), bot(80)], { ...P, first: k % 2 }), st = T.mkState(c); let i = 0;
          while (!st.done && i++ < 6000) { const a = T.PR[m].aim(st, c, st.cur, c.players[st.cur]); T.applyEv(st, { k: 'dart', seg: T.botThrow(a, c.players[st.cur], rnd).seg }, c); }
          if (!st.done) stuck++; else if (st.win.length === 1) w[st.win[0]]++;
          darts += i; maxE = Math.max(maxE, i);
        }
        info.push(`${m} ${JSON.stringify(P)}: ${w.join(':')}, Ø ${Math.round(darts / N)} Darts, max ${maxE}`);
        ck(`Bots ${m} ${JSON.stringify(P)}: endet immer, Ø 80 schlägt Ø 35 klar`, !stuck && w[1] > w[0] * 1.5, info[info.length - 1]);
      }
      // 4 schwache Bots, Cut-Throat ohne Limit und Killer mit 8
      for (const [m, P, n] of [['cricket', { v: 'ct', rounds: 0 }, 4], ['killer', { lives: 5 }, 8]]) {
        let mx = 0; for (let k = 0; k < 15; k++) { const c = T.partyCfg(m, Array.from({ length: n }, () => bot(20)), P), st = T.mkState(c); let i = 0; while (!st.done && i++ < 20000) T.applyEv(st, { k: 'dart', seg: T.botThrow(T.PR[m].aim(st, c, st.cur, c.players[st.cur]), c.players[st.cur], rnd).seg }, c); mx = Math.max(mx, i); }
        info.push(`${m} ${n} Bots Ø 20: max ${mx}`); ck(`Bots ${m} mit ${n} schwachen Bots endet`, mx < 20000, mx);
      }
      return { o, info };
    });
    E.o.forEach(([n, c, x]) => ok('QA-D ' + n, c, x));
    console.log(E.info.map(x => 'INFO ' + x).join('\n'));
    ok('QA-D Regeln: keine Fehler', !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }

  /* ---------- Daten: Bot gewinnt → Korrektur; X01-Werte; Merge; Abbruch ---------- */
  {
    const { ctx, p } = await newPage();
    const xv = () => p.evaluate(() => { const s = T.periodSm(null), S = T.getS(), r = {}; for (const k of ['fewest501', 'best501Avg', 'highVisit', 'highFinish', 'most180', 'bestF9', 'atcDarts']) r[k] = S.records[k] && S.records[k].v; const { d, q, xa, xh, ll, ...rest } = s; return JSON.stringify([T.avgOf(s), T.dblPct(s), T.coPct(s), rest, r]); });
    const before = await xv();
    const nS = () => p.evaluate(() => T.getS().sessions.filter(s => T.PARTY_MODES.includes(s.mode)).length);
    const start = (m, P, bot) => p.evaluate(([m, P, bot]) => {
      const pl = [{ nm: T.getS().profile.name || 'Ich', k: 'me' }];
      if (bot) pl.push({ nm: 'Bot', k: 'bot', avg: 100, dq: 45, ...T.calibrateBot(100, 45) }); else pl.push({ nm: 'Gast', k: 'guest' });
      T.startGame(T.partyCfg(m, pl, { first: 0, ...P }));
    }, [m, P, bot]);
    // Bot gewinnt alle Modi; „Letzte Eingabe korrigieren“ nimmt Bot-Darts und meinen letzten Dart zurück
    for (const [m, P] of [['cricket', {}], ['clock', { v: 'any', order: 'rnd' }], ['halveit', {}], ['shanghai', {}], ['killer', {}], ['konter', { n: 5 }], ['droute', { rounds: 5 }]]) {
      const n0 = await nS(); await start(m, P, true); await wait(p, 80);
      const play = async () => { for (let k = 0; k < 4000 && await p.evaluate(() => T.getRoute()) === 'game'; k++) {
        await p.evaluate(() => { const G = T.getG(); if (!G || G.finishing) return; if (G.ui.hold || G.cfg.players[G.st.cur].k === 'bot') { if (G.ui.hold) T.ACT['mp.fast'](); return; } T.pDispatch({ k: 'dart', seg: 'MISS' }); }); await wait(p, 12); } return waitRoute(p, 'result'); };
      const e1 = await play(), n1 = await nS();
      if (!e1) { console.log('ABBRUCH ' + m, await p.evaluate(() => T.getRoute() + ' ' + document.querySelector('#layer').textContent.slice(0, 200) + JSON.stringify(T.getG() && [T.getG().st.done, T.getG().events.length])), p.errs.join()); }
      const res = await p.evaluate(() => { const R = T.getRES(), e = R.game.events; let i = e.length; while (i && e[i - 1].bot) i--; return { win: R.st.win, keep: i - 1, seq: JSON.stringify(R.cfg.params) }; });
      await p.evaluate(() => T.ACT['res.fix']()); 
      const fx = await p.evaluate(() => { const G = T.getG(); return { ev: G.events.length, cur: G.st.cur, done: G.st.done, r: T.getRoute(), seq: JSON.stringify(G.cfg.params) }; });
      const n2 = await nS();
      await p.reload(); await wait(p, 300);
      const rl = await p.evaluate(() => { const G = T.getG(); return G ? { ev: G.events.length, seq: JSON.stringify(G.cfg.params) } : null; });
      ok(`QA-D ${m}: Bot gewinnt, Korrektur + Reload treu, genau 1 Eintrag`, e1 && res.win.join() === '1' && n1 === n0 + 1 && n2 === n0 && fx.ev === res.keep && fx.cur === 0 && !fx.done && fx.seq === res.seq && rl && rl.ev === fx.ev && rl.seq === fx.seq, JSON.stringify({ e1, win: res.win, n0, n1, n2, keep: res.keep, fx, rl }).slice(0, 400));
      await play(); const n3 = await nS();
      await p.reload(); await wait(p, 300);
      ok(`QA-D ${m}: nach Korrektur erneut beendet + Reload → genau 1 Eintrag`, n3 === n0 + 1 && await nS() === n3, n0 + ' ' + n3);
    }
    // 180er/T20-Serien im Konter und Cricket, danach Abbruch
    await start('konter', { n: 5 }, false); await p.evaluate(() => { [180, 180].forEach(s => T.pDispatch({ k: 'visit', s })); ['T20', 'T20', 'BULL'].forEach(seg => T.pDispatch({ k: 'dart', seg })); });
    const n0 = await nS(); await p.evaluate(() => { T.ACT['g.close'](); }); await wait(p, 200);
    await p.locator('#layer button:visible').filter({ hasText: /match beenden/i }).first().click(); await wait(p, 300);
    const l = await p.evaluate(() => { const s = T.getS().sessions, x = s[s.length - 1]; return { m: x.mode, ab: x.res.ab, q: x.sm.q, d: x.sm.d }; });
    ok('QA-D Abbruch: 1 Eintrag, kein Spiel/Sieg gezählt, Darts zählen', await nS() === n0 + 1 && l.ab === 1 && !l.q.ko_n && !l.q.ko_w && l.d === 6, JSON.stringify(l));
    const after = await xv();
    ok('QA-D X01-Ø, Doppelquote, Checkouts, 180er, Rekorde nach allen Modi unverändert', before === after, before + ' → ' + after);
    // migrate verlustfrei + idempotent, Merge
    const mg = await p.evaluate(() => {
      const S = T.getS(), J = x => JSON.stringify(x, (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort((a, b) => a[0] < b[0] ? -1 : 1)) : v), m1 = T.migrate(JSON.parse(J(S))), m2 = T.migrate(JSON.parse(J(m1)));
      const pick = s => J(s.sessions.filter(x => T.PARTY_MODES.includes(x.mode)).map(x => [x.id, x.sm.q, x.pg, x.res]));
      const tot = s => { T.setS(s); const r = T.PARTY_MODES.map(m => T.modeData([m]).sm.q); const r2 = T.PARTY_MODES.map(m => T.modeData([m]).sm.q); T.setS(S); return [J(r), J(r2)]; };
      const A = JSON.parse(J(m1)), B = JSON.parse(J(m1)); A.profile.lad = 3; B.profile.lad = 1; A.updatedAt = 1000; B.updatedAt = 2000;
      A.records.clk_a = { v: 40, ts: 1, prev: null }; B.records.clk_a = { v: 60, ts: 2, prev: null }; A.records.crMpr = { v: 3, ts: 1, prev: null }; B.records.crMpr = { v: 2, ts: 1, prev: null };
      const x = B.sessions.filter(s => s.mode === 'cricket').pop(); B.sessions.push({ ...JSON.parse(J(x)), id: 'neuB' }); A.sessions = A.sessions.filter(s => s.mode !== 'shanghai');
      const o1 = T.mergeStates(A, B), o2 = T.mergeStates(o1, B);
      // Verdichtung: Summen bleiben gleich
      const K = JSON.parse(J(m1)); K.sessions.forEach(s => { if (T.PARTY_MODES.includes(s.mode)) s.ts -= 200 * 864e5; }); const k0 = tot(K); T.compact(K, { keep: 0 }); const k1 = tot(K);
      const sortQ = a => J(JSON.parse(a).map(q => Object.entries(q || {}).sort()));
      const df = []; m1.sessions.forEach((x, i) => { const y = S.sessions.find(z => z.id === x.id); if (T.PARTY_MODES.includes(x.mode) && J([x.sm.q, x.pg, x.res]) !== J([y.sm.q, y.pg, y.res])) df.push(J([y.sm.q, y.pg, y.res]) + ' → ' + J([x.sm.q, x.pg, x.res])); });
      return { df, idemM: J(m1) === J(m2), same: pick(S) === pick(m1) && J(m1) === J(m2), twice: k0[0] === k0[1] && k1[0] === k1[1], agg: sortQ(k0[0]) === sortQ(k1[0]), left: K.sessions.length, k: [k0[0].slice(0, 200), k1[0].slice(0, 200)],
        lad: o1.profile.lad, clk: o1.records.clk_a.v, mpr: o1.records.crMpr.v, cr: o1.sessions.filter(s => s.mode === 'cricket').length - m1.sessions.filter(s => s.mode === 'cricket').length, sh: o1.sessions.filter(s => s.mode === 'shanghai').length === m1.sessions.filter(s => s.mode === 'shanghai').length, idem: o2.sessions.length === o1.sessions.length };
    });
    ok('QA-D migrate(): Modus-Sitzungen verlustfrei und idempotent', mg.same, mg.idemM + ' ' + mg.df.join(' | '));
    ok('QA-D Verdichten: Modus-Zähler bleiben gleich, mehrfaches Lesen verändert nichts', mg.twice && mg.agg, JSON.stringify(mg));
    ok('QA-D Cloud-Merge: Leiter max, Rekorde je Richtung, Sitzungen vereinigt', mg.lad === 3 && mg.clk === 40 && mg.mpr === 3 && mg.cr === 1 && mg.sh && mg.idem, JSON.stringify(mg));
    ok('QA-D Daten: keine Fehler', !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }

  /* ---------- Layout: Karten ohne Überlappung, aktuelles Ziel sichtbar markiert ---------- */
  for (const [w, h] of [[360, 640], [390, 844]]) {
    const { ctx, p } = await newPage({ viewport: { width: w, height: h } });
    for (const m of ['cricket', 'clock', 'halveit', 'shanghai', 'killer', 'konter', 'droute']) {
      const r = await p.evaluate(async m => {
        T.startGame(T.partyCfg(m, [{ nm: 'Alex', k: 'me' }, { nm: 'Robin', k: 'guest' }, { nm: 'Maximiliane', k: 'guest' }], { first: 0 }));
        if (m === 'konter') [120, 100, 60].forEach(s => T.pDispatch({ k: 'visit', s }));
        await new Promise(r => setTimeout(r, 350));
        const bx = e => e.getBoundingClientRect(), bad = [];
        document.querySelectorAll('.p-strip .pcard').forEach(c => { const [a, b, d] = ['.pn', '.pr', '.pm'].map(x => bx(c.querySelector(x))); if (a.bottom > b.top + 1 || b.bottom > d.top + 1 || d.bottom > bx(c).bottom) bad.push('Karte überlappt'); });
        const now = document.querySelector('.ck-track .now, .tg-chips .now'); if (now) { const s = getComputedStyle(now); if (s.backgroundColor === 'rgba(0, 0, 0, 0)') bad.push('Ziel ohne Markierung'); }
        const z = document.querySelector('.pzone'), k = document.querySelector('.deck'); if (z.scrollHeight > z.clientHeight + 1) bad.push('Zone läuft über ' + z.scrollHeight + '/' + z.clientHeight); if (bx(z).bottom > bx(k).top + 1) bad.push('Zone unter Deck');
        return bad;
      }, m);
      ok(`QA-D Layout ${m} ${w}×${h}`, !r.length, [...new Set(r)].join(', '));
    }
    await ctx.close();
  }

  /* ---------- Sichtcheck (nur SHOTS=1): je Modus Spiel + Ergebnis ---------- */
  if (process.env.SHOTS) {
    let i = 0;
    for (const m of ['cricket', 'clock', 'halveit', 'shanghai', 'killer', 'konter', 'droute', 'botlad']) for (const [w, h] of [[360, 640], [390, 844]]) {
      const dark = i++ % 2 === 0, { ctx, p } = await newPage({ viewport: { width: w, height: h } });
      await p.evaluate(d => { T.getS().profile.settings.theme = d ? 'dark' : 'light'; T.commit(); }, dark); await p.reload(); await wait(p, 300);
      const f = `${out('qa_d')}${m}-${w}`;
      if (m === 'botlad') { await p.evaluate(() => T.ACT['lad.open']()); await wait(p, 500); await p.screenshot({ path: f + '-game.png' }); await ctx.close(); continue; }
      await p.evaluate(m => {
        const pl = [{ nm: 'Alex', k: 'me' }, { nm: 'Robin', k: 'guest' }]; if (m !== 'clock') pl.push({ nm: 'Vereinsspieler', k: 'bot', avg: 45, dq: 19, ...T.calibrateBot(45, 19) });
        const c = T.partyCfg(m, pl, { first: 0, rounds: m === 'cricket' ? 15 : 5, n: 5 }); T.startGame(c);
      }, m);
      const step = () => p.evaluate(() => { const G = T.getG(); if (!G || G.finishing) return true; if (G.ui.hold || G.cfg.players[G.st.cur].k === 'bot') { if (G.ui.hold) T.ACT['mp.fast'](); return false; }
        const a = T.PR[G.cfg.mode].aim(G.st, G.cfg, G.st.cur, { avg: 60 }); T.pDispatch({ k: 'dart', seg: Math.random() < .55 ? a : 'MISS' }); return true; });
      for (let k = 0; k < 500; k++) { await step(); await wait(p, 15); if (k > 9 && await p.evaluate(() => { const G = T.getG(); return !G || (!G.ui.hold && G.st.cur === 0 && G.st.vis.length === 1 && (G.cfg.mode !== 'konter' || G.st.ph === 'check')); })) break; }
      await wait(p, 400); await p.screenshot({ path: f + '-game.png' });
      for (let k = 0; k < 3000 && await p.evaluate(() => T.getRoute()) === 'game'; k++) { await step(); await wait(p, 12); }
      await wait(p, 900); await p.screenshot({ path: f + '-result.png' }); await ctx.close();
    }
  }
  await b.close();
  console.log(R.join('\n'));
  const bad = R.filter(x => x.startsWith('FAIL')).length;
  console.log(`qa_phase_d: ${R.length - bad}/${R.length} bestanden`);
  process.exit(bad ? 1 : 0);
})().catch(e => { console.log(R.join('\n')); console.log('ABBRUCH ' + e.stack); process.exit(1); });
