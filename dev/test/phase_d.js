// Phase D: Spielmodi – Cricket (Standard/Cut-Throat), Around the Clock (Varianten), Halve-It, Shanghai, Killer,
// Konter-Check, Doppel-Route, Bot-Leiter. Engine-Regeln je Modus inkl. Randfälle, Undo/Replay, strikte Parameter,
// UI-Flows (Start, Eingabe, Reload, Undo, Ergebnis, Korrektur), Bots, Profile (Ergebnis genau einmal), Gäste,
// Statistik je Modus, Trennung Training ↔ X01-Statistik, Hilfe & Regeln und eine UX-Matrix
// (360×640, 390×844, 768×1024, 844×390 × dunkel/hell, Farbenblind-Modus, Touch ≥ 44 px, Kontrast).
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const { out, DEV } = require('./env');
const { testHtml } = require('../qa/harness');
const R = []; const ok = (n, c, x = '') => R.push((c ? 'PASS ' : 'FAIL ') + n + (x !== '' ? ' – ' + x : ''));
const SHOT = out('phase_d');
const wait = (p, ms = 160) => p.waitForTimeout(ms);
const EXTRA = ['partyCfg', 'partyParams', 'PR', 'PARTY_MODES', 'PM_MIN', 'pmMax', 'konterCap', 'segNM', 'cleanGameCfg', 'partyAccepts', 'isParty', 'CR_T', 'HALVE_T',
  'ROUTE_TPL', 'BOT_LADDER', 'partyQP', 'cleanSm', 'cleanSession', 'mergeSm', 'curProf', 'profById', 'profKey', 'NEWS_VER', 'IS_ARTIFACT', 'pDispatch', 'routeTrainSm'];
const DEMO = require('../qa/demo');

(async () => {
  const URL = await testHtml(EXTRA);
  const b = await chromium.launch();
  const newPage = async (opts = {}) => {
    const ctx = await b.newContext({ locale: 'de-DE', viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, ...opts });
    const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') p.errs.push(m.text()); });
    await p.addInitScript(() => { window.__ocheBotDelay = 5; });
    await p.goto(URL); await wait(p, 350);
    return { ctx, p };
  };
  const sel = (a, arg) => (arg != null ? `[data-act="${a}"][data-arg="${arg}"]` : `[data-act="${a}"]`) + ':not(.scrim):visible';
  const act = async (p, a, arg) => { if (a === 'nav' && !(await p.locator(sel(a, arg)).count())) { await p.evaluate(arg => T.ACT.nav(arg), arg); await wait(p, 320); return; } try { await p.locator(sel(a, arg)).first().click({ timeout: 8000 }); } catch (e) { await p.screenshot({ path: SHOT + 'FEHLER.png' }); throw e; } await wait(p, a === 'nav' || a === 'mp.gm' ? 320 : 120); };   // nach dem Wechsel außerhalb des Doppel-Tipp-Schutzes (300 ms) tippen
  const route = p => p.evaluate(() => T.getRoute());
  const S = p => p.evaluate(() => T.getS());
  const view = p => p.evaluate(() => document.querySelector('#view').textContent.replace(/\s+/g, ' '));
  const demo = async (p, o = {}) => { await p.evaluate(DEMO, o); await p.reload(); await wait(p, 450); };
  const waitRoute = async (p, r, ms = 8000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await route(p) === r) return true; await wait(p, 100); } return false; };

  /* ================= Engine ================= */
  {
    const { ctx, p } = await newPage();
    const E = await p.evaluate(() => {
      const T = window.T, out = [];
      const ck = (n, c, x = '') => out.push([n, !!c, String(x)]);
      const pl = n => [{ nm: 'Ich', k: 'me' }].concat(Array.from({ length: n - 1 }, (_, i) => ({ nm: 'G' + (i + 1), k: 'guest' })));
      const mk = (mode, n, P = {}) => { const c = T.partyCfg(mode, pl(n), Object.assign({ first: 0 }, P)); return { c, st: T.mkState(c) }; };
      const go = (g, segs) => { for (const s of segs) T.applyEv(g.st, typeof s === 'string' ? { k: 'dart', seg: s } : s, g.c); return g; };

      // ---- Cricket
      let g = go(mk('cricket', 2), ['T20', 'T20', 'S20']);
      ck('Cricket: 3 Marks schließen, Überschuss punktet (Standard)', g.st.mk[0][20] === 3 && g.st.pts[0] === 80 && g.st.eff[0] === 7 && g.st.cur === 1, JSON.stringify([g.st.pts, g.st.eff]));
      go(g, ['T20', 'MISS', 'MISS', 'T20']);
      ck('Cricket: geschlossene Zahl (beide zu) punktet nicht', g.st.pts[0] === 80 && g.st.eff[0] === 7, g.st.pts[0]);
      ck('Cricket: Bull = 2 Marks, 25 = 1 Mark', (() => { const h = go(mk('cricket', 2), ['BULL', '25']); return h.st.mk[0][25] === 3 && h.st.pts[0] === 0; })());
      ck('Cricket: andere Zahlen zählen nicht', (() => { const h = go(mk('cricket', 2), ['T14', 'D1', 'MISS']); return h.st.eff[0] === 0 && h.st.nv[0] === 1; })());
      g = go(mk('cricket', 3, { v: 'ct' }), ['T20', 'T20', 'S20']);
      ck('Cut-Throat: Überschuss geht an alle, die offen haben', g.st.pts[0] === 0 && g.st.pts[1] === 80 && g.st.pts[2] === 80, JSON.stringify(g.st.pts));
      // Sieg: alles zu + Punkte vorn
      g = mk('cricket', 2, { rounds: 0 });
      const all = ['T20', 'T19', 'T18', 'T17', 'T16', 'T15', 'BULL', '25'];
      go(g, [all[0], all[1], all[2], 'MISS', 'MISS', 'MISS', all[3], all[4], all[5], 'MISS', 'MISS', 'MISS', all[6], all[7]]);
      ck('Cricket: alles zu + nicht hinten → Sieg sofort (auch mitten in der Aufnahme)', g.st.done && g.st.win.join() === '0' && g.st.vis.length === 0, JSON.stringify(g.st.win));
      g = mk('cricket', 2, { rounds: 0 });
      go(g, ['MISS', 'MISS', 'MISS', 'T20', 'T20', 'T20']);                  // G1: 120 Punkte
      go(g, all.slice(0, 3)); go(g, ['MISS', 'MISS', 'MISS']); go(g, all.slice(3, 6)); go(g, ['MISS', 'MISS', 'MISS']); go(g, ['BULL', '25']);
      ck('Cricket: alles zu, aber hinten → weiter (muss punkten)', !g.st.done, JSON.stringify(g.st.pts));
      g = mk('cricket', 2, { rounds: 15 });
      for (let r = 0; r < 15; r++) go(g, ['T20', 'MISS', 'MISS', 'MISS', 'MISS', 'MISS']);
      ck('Cricket: Rundenlimit → Punkte entscheiden', g.st.done && g.st.win.join() === '0' && g.st.rnd === 15, g.st.rnd + ' ' + JSON.stringify(g.st.win));
      g = mk('cricket', 2, { rounds: 15 });
      for (let r = 0; r < 15; r++) go(g, ['MISS', 'MISS', 'MISS', 'MISS', 'MISS', 'MISS']);
      ck('Cricket: Rundenlimit bei Gleichstand → Unentschieden', g.st.done && g.st.win.length === 2);
      g = mk('cricket', 2, { rounds: 15 }); go(g, ['S20', 'MISS', 'MISS', 'S20', 'S19', 'MISS']);
      for (let r = 1; r < 15; r++) go(g, Array(6).fill('MISS'));
      ck('Cricket: Gleichstand Punkte → mehr Marks gewinnt', g.st.win.join() === '1', JSON.stringify(g.st.win));
      ck('Cricket: MPR = Marks/Aufnahmen', (() => { const h = go(mk('cricket', 2), ['T20', 'T19', 'S18', 'MISS', 'MISS', 'MISS', 'T20', 'MISS', 'MISS']); return T.PR.cricket.value(h.st, h.c, 0) === 5; })());

      // ---- Around the Clock
      g = go(mk('clock', 1, { v: 'single' }), ['D1', 'T1', 'S1', 'S2']);
      ck('ATC Single: nur Single zählt', g.st.prog[0] === 2, g.st.prog[0]);
      g = go(mk('clock', 1, { v: 'double' }), ['S1', 'D1', 'D3', 'D2']);
      ck('ATC Doppel: nur Doppel zählt', g.st.prog[0] === 2, g.st.prog[0]);
      g = go(mk('clock', 1, { v: 'triple' }), ['S1', 'D1', 'T1']);
      ck('ATC Triple: nur Triple zählt', g.st.prog[0] === 1);
      g = go(mk('clock', 1, { v: 'any' }), ['D1', 'T2', 'S3', 'S5']);
      ck('ATC Einzel: S/D/T zählen je 1 Feld', g.st.prog[0] === 3);
      g = go(mk('clock', 1, { v: 'any', skip: true }), ['T1', 'D4', 'S6']);
      ck('ATC Überspringen: D +2, T +3', g.st.prog[0] === 6, g.st.prog[0]);
      g = mk('clock', 1, { v: 'any', skip: true }); g.st.prog[0] = 18;   // Ziel 19
      go(g, ['T19']);
      ck('ATC Überspringen: nie übers Bull hinaus', g.st.prog[0] === 20 && !g.st.done && g.c.params.seq[20] === 25, g.st.prog[0]);
      go(g, ['25']);
      ck('ATC: Bull (Einzel) beendet, Darts gezählt', g.st.done && g.st.fin[0] === 2 && T.PR.clock.value(g.st, g.c, 0) === 2);
      g = mk('clock', 1, { v: 'double' }); g.st.prog[0] = 20; go(g, ['25', 'BULL']);
      ck('ATC Doppel: am Ende nur Bull (50)', g.st.done && g.st.fin[0] === 2);
      g = mk('clock', 1, { v: 'any', bull: false });
      ck('ATC ohne Bull: 20 Ziele', g.c.params.seq.length === 20 && g.c.params.seq.join() === Array.from({ length: 20 }, (_, i) => i + 1).join());
      g = mk('clock', 1, { order: 'down' });
      ck('ATC rückwärts: 20 → 1, Bull am Ende', g.c.params.seq[0] === 20 && g.c.params.seq[19] === 1 && g.c.params.seq[20] === 25);
      g = mk('clock', 1, { order: 'rnd' });
      ck('ATC zufällig: jede Zahl genau einmal, Bull am Ende', g.c.params.seq.slice(0, 20).slice().sort((a, b) => a - b).join() === Array.from({ length: 20 }, (_, i) => i + 1).join() && g.c.params.seq[20] === 25);
      g = mk('clock', 2, { v: 'any', bull: false }); g.st.prog[1] = 19;
      go(g, ['MISS', 'MISS', 'MISS', 'S20']);
      ck('ATC mehrere Spieler: Erster durch gewinnt', g.st.done && g.st.win.join() === '1');
      ck('ATC: Trefferquote je Zahl (Training)', (() => { const h = go(mk('clock', 1), ['S1', 'MISS', 'S2']); return h.st.ta[0][1].join() === '1,1' && h.st.ta[0][2].join() === '2,1'; })());

      // ---- Halve-It
      ck('Halve-It: Ziele 15, 16, Doppel, 17, 18, Triple, 19, 20, Bull', T.HALVE_T.join() === '15,16,D,17,18,T,19,20,B');
      g = go(mk('halveit', 1), ['S15', 'T15', 'S1']);
      ck('Halve-It: Treffer zählen mit Wert', g.st.sc[0] === 60, g.st.sc[0]);
      go(g, ['S1', 'S2', 'MISS']);
      ck('Halve-It: keine Treffer → halbiert', g.st.sc[0] === 30 && g.st.lastV.half);
      go(g, ['D7', 'MISS', 'S20']);
      ck('Halve-It: Doppel-Runde: jedes Doppel', g.st.sc[0] === 44, g.st.sc[0]);
      go(g, ['S17', 'MISS', 'MISS']); go(g, ['S1', 'S1', 'S1']);
      ck('Halve-It: ungerade halbiert = aufgerundet', g.st.sc[0] === 31, g.st.sc[0]);
      go(g, ['T5', 'S20', 'D20']);
      ck('Halve-It: Triple-Runde: jedes Triple', g.st.sc[0] === 46, g.st.sc[0]);
      go(g, ['S19', 'MISS', 'MISS']); go(g, ['S20', 'MISS', 'MISS']); go(g, ['25', 'BULL', 'MISS']);
      ck('Halve-It: Bull-Runde 25/50, Ende nach 9 Runden', g.st.done && g.st.sc[0] === 160, g.st.sc[0]);
      g = go(mk('halveit', 1), ['MISS', 'MISS', 'MISS']);
      ck('Halve-It: 0 bleibt 0', g.st.sc[0] === 0 && !g.st.lastV.half);

      // ---- Shanghai
      g = go(mk('shanghai', 2), ['S1', 'D1', 'T1']);
      ck('Shanghai: S+D+T der Rundenzahl = Sofortsieg', g.st.done && g.st.win.join() === '0' && g.st.sh[0] === 1 && g.st.sc[0] === 6);
      g = go(mk('shanghai', 1), ['T1', 'T1', 'S2']);
      ck('Shanghai: nur die Rundenzahl zählt', g.st.sc[0] === 6 && !g.st.done);
      g = mk('shanghai', 2, { rounds: 7 });
      for (let r = 1; r <= 7; r++) go(g, ['S' + r, 'MISS', 'MISS', 'MISS', 'MISS', 'MISS']);
      ck('Shanghai: nach 7 Runden höchster Stand', g.st.done && g.st.win.join() === '0' && g.st.sc[0] === 28);
      g = go(mk('shanghai', 1), ['D1', 'T1', 'S1']);
      ck('Shanghai: Reihenfolge egal', g.st.done && g.st.sh[0] === 1);

      // ---- Killer
      g = mk('killer', 3, { lives: 3 });
      const nums = g.c.params.nums;
      ck('Killer: verschiedene Zahlen 1–20', new Set(nums).size === 3 && nums.every(n => n >= 1 && n <= 20));
      go(g, ['D' + nums[1], 'D' + nums[0], 'MISS']);
      ck('Killer: fremdes Doppel ohne Killer-Status zählt nicht, eigenes → Killer', g.st.lv[1] === 3 && g.st.kil[0] && g.st.kd[0] === 2, JSON.stringify(g.st.lv));
      go(g, ['MISS', 'MISS', 'MISS', 'MISS', 'MISS', 'MISS']);
      go(g, ['D' + nums[1], 'D' + nums[1], 'D' + nums[1]]);
      ck('Killer: Killer nimmt Leben, 0 Leben → raus', g.st.lv[1] === 0 && g.st.out[1] && g.st.cur === 2, g.st.cur);
      go(g, ['MISS', 'MISS', 'MISS']);
      ck('Killer: Ausgeschiedene werden übersprungen', g.st.cur === 0);
      go(g, ['D' + nums[1], 'D' + nums[0], 'MISS']);
      ck('Killer: Doppel eines Ausgeschiedenen zählt nicht, eigenes Doppel als Killer → −1', g.st.lv[0] === 2 && g.st.self[0] === 1);
      go(g, ['MISS', 'MISS', 'MISS']);
      go(g, ['D' + nums[2], 'D' + nums[2], 'D' + nums[2]]);
      ck('Killer: Letzter übrig gewinnt', g.st.done && g.st.win.join() === '0' && g.st.kills[0] === 6);
      g = mk('killer', 2, { lives: 3 }); { const d = 'D' + g.c.params.nums[0]; go(g, [d, d, d, 'MISS', 'MISS', 'MISS', d]); }
      ck('Killer: eigene Leben verspielt → raus, Gegner gewinnt', g.st.done && g.st.win.join() === '1' && g.st.out[0]);

      // ---- Konter-Check
      ck('Konter: Kappen (Bogey → nächster checkbarer Wert, >170 → 170, <2 → 2)', T.konterCap(169) === 167 && T.konterCap(180) === 170 && T.konterCap(1) === 2 && T.konterCap(0) === 2 && T.konterCap(100) === 100 && T.konterCap(159) === 158, [T.konterCap(169), T.konterCap(159)].join());
      g = mk('konter', 2, { maxD: 9, n: 10 });
      go(g, [{ k: 'visit', s: 100 }]);
      ck('Konter: Scoring-Aufnahme als Summe', g.st.ss[0] === 100 && g.st.cur === 1 && g.st.ph === 'score');
      ck('Konter: unmögliche Summe abgelehnt', !T.partyAccepts(g.st, { k: 'visit', s: 163 }, g.c) && !T.partyAccepts(g.st, { k: 'visit', s: 181 }, g.c) && !T.partyAccepts(g.st, { k: 'visit', s: 1.5 }, g.c));
      go(g, ['T20', 'S20', 'S1']);
      ck('Konter: Darts summiert, dann Check-Phase über Kreuz', g.st.ph === 'check' && g.st.tg[0] === 81 && g.st.tg[1] === 100 && g.st.cur === 0, JSON.stringify([g.st.tg, g.st.cur]));
      ck('Konter: Summe in der Check-Phase abgelehnt', !T.partyAccepts(g.st, { k: 'visit', s: 60 }, g.c));
      go(g, ['T20', 'S1', 'D10']);
      ck('Konter: Check mit Double-Out (81 in 3 Darts)', g.st.ok[0] === 3 && g.st.cur === 1);
      go(g, ['T20', 'S20', 'S20']);
      ck('Konter: Bust → Rest wie vor der Aufnahme', g.st.rem[1] === 100 && g.st.cur === 1 && g.st.cd[1] === 3, JSON.stringify([g.st.rem, g.st.cur, g.st.cd]));
      go(g, ['T20', 'D20']);
      ck('Konter: weniger Darts gewinnt nicht automatisch – 5 Darts vs. 3 → Punkt für 3', g.st.pts[0] === 1 && g.st.pts[1] === 0 && g.st.rnd === 2 && g.st.ph === 'score' && g.st.cur === 1, JSON.stringify([g.st.pts, g.st.rnd, g.st.cur]));
      g = mk('konter', 2, { maxD: 6, n: 5 });
      go(g, [{ k: 'visit', s: 60 }, { k: 'visit', s: 60 }]);
      go(g, ['S1', 'S1', 'S1', 'MISS', 'MISS', 'MISS', 'S1', 'S1', 'S1']);
      ck('Konter: Darts-Limit beendet den Versuch, Gegner checkt weiter', g.st.cd[0] === 6 && g.st.cur === 1 && g.st.ph === 'check', JSON.stringify([g.st.cd, g.st.cur]));
      go(g, ['S20', 'D20']);
      ck('Konter: Punkt an den Einzigen, der checkt', g.st.pts.join() === '0,1');
      g = mk('konter', 2, { maxD: 6, n: 5 }); go(g, [{ k: 'visit', s: 40 }, { k: 'visit', s: 40 }, 'D20', 'D20']);
      ck('Konter: gleich viele Darts → beide punkten', g.st.pts.join() === '1,1');
      g = mk('konter', 2, { fmt: 'ft', n: 3, maxD: 6 });
      for (let i = 0; i < 200 && !g.st.done; i++) go(g, [g.st.ph === 'score' && g.st.vis.length === 0 ? { k: 'visit', s: 40 } : g.st.cur === 0 ? 'D20' : 'MISS']);
      ck('Konter: First to 3', g.st.done && g.st.win.join() === '0' && g.st.pts[0] === 3, JSON.stringify(g.st.pts));
      g = mk('konter', 3, { maxD: 6 }); go(g, [{ k: 'visit', s: 10 }, { k: 'visit', s: 20 }, { k: 'visit', s: 30 }]);
      ck('Konter 3 Spieler: jeder checkt den Score des Nächsten', g.st.tg.join() === '20,30,10');

      // ---- Doppel-Route
      g = mk('droute', 1, { rounds: 4 });
      go(g, ['D20', 'S10', 'D5']);
      ck('Route Runde A: D20→D10→D5, 1 Punkt je Treffer', g.st.sc[0] === 2 && g.st.ta[0].D10.join() === '1,0,1');
      go(g, ['D16', 'D8', 'MISS']);
      ck('Route Runde B: D16→D8→D4 (abwechselnd)', g.st.sc[0] === 4 && g.st.ta[0].D4.join() === '1,0,0');
      g = mk('droute', 1, { tpl: 'own', routes: [['D18', 'D9', 'BULL']], rounds: 5 });
      ck('Route eigene: 3 Darts je Aufnahme', T.PR.droute.dpv(g.st, g.c, 0) === 3 && g.c.params.routes.length === 1);
      go(g, ['D18', 'D9', 'BULL']);
      ck('Route: Bull als Doppel', g.st.sc[0] === 3);
      for (let r = 0; r < 4; r++) go(g, ['MISS', 'MISS', 'MISS']);
      ck('Route: Ende nach Runden', g.st.done);

      // ---- Strikte Parameter
      const pp = T.partyParams('killer', { nums: [5, 5, 99], lives: 7 }, 3);
      ck('Parameter: Killer-Zahlen/Leben bereinigt', new Set(pp.nums).size === 3 && pp.lives === 3);
      const pr = T.partyParams('droute', { tpl: 'own', routes: [['D20', 'T20', 'X', 'D1', 'D2', 'D3', 'D4', 'D5', 'D6']] }, 1);
      const pr2 = T.partyParams('droute', { tpl: 'own', routes: [['D20', 'BULL']] }, 1);
      ck('Parameter: ungültige eigene Route → Standard, gültige bleibt', pr.tpl === 'std' && JSON.stringify(pr.routes) === JSON.stringify(T.ROUTE_TPL.std) && pr2.tpl === 'own' && JSON.stringify(pr2.routes) === '[["D20","BULL"]]', JSON.stringify([pr, pr2]));
      const pc = T.partyParams('clock', { seq: [1, 1, 2, 'x'], v: 'evil' }, 1);
      ck('Parameter: ATC-Reihenfolge/Variante bereinigt', pc.seq.length === 21 && pc.v === 'any');
      ck('cleanGameCfg: unbekannter Modus/zu viele Spieler verworfen', T.cleanGameCfg({ type: 'party', mode: 'evil', players: [{ nm: 'a', k: 'me' }], params: {} }) == null
        && T.cleanGameCfg({ ...T.partyCfg('konter', pl(2), {}), players: pl(6) }) == null && T.cleanGameCfg({ ...T.partyCfg('killer', pl(1), {}) }) == null
        && !!T.cleanGameCfg(JSON.parse(JSON.stringify(T.partyCfg('cricket', pl(2), {})))));

      // ---- Undo/Replay-Treue und Statistik-Trennung (alle Modi, zufällige Eingaben)
      const rnd = T.mulberry32(7), ALL = ['MISS', '25', 'BULL'].concat(...Array.from({ length: 20 }, (_, i) => ['S' + (i + 1), 'D' + (i + 1), 'T' + (i + 1)]));
      let rbad = [], sbad = [], games = 0;
      for (const mode of T.PARTY_MODES) for (let n = T.PM_MIN[mode]; n <= Math.min(4, T.pmMax(mode)); n++) for (let k = 0; k < 4; k++) {
        const c = T.partyCfg(mode, pl(n), { first: k % n }), st = T.mkState(c), evs = [];
        for (let i = 0; i < 1500 && !T.isDone(st, c); i++) {
          const aim = T.PR[mode].aim(st, c, st.cur, null) || 'T20';
          const ev = mode === 'konter' && st.ph === 'score' && st.vis.length === 0 && rnd() < .5 ? { k: 'visit', s: Math.floor(rnd() * 181) } : { k: 'dart', seg: rnd() < .45 ? aim : ALL[Math.floor(rnd() * ALL.length)] };
          if (!T.partyAccepts(st, ev, c)) continue;
          evs.push(ev); T.applyEv(st, ev, c);
        }
        games++;
        if (!T.isDone(st, c)) rbad.push(mode + '/' + n + ' endet nicht');
        const st2 = T.mkState(c); evs.forEach(e => T.applyEv(st2, e, c));
        if (JSON.stringify(st2) !== JSON.stringify(st)) rbad.push(mode + '/' + n + ' Replay ≠');
        const st3 = T.mkState(c); evs.slice(0, -1).forEach(e => T.applyEv(st3, e, c));
        if (T.isDone(st3, c) && mode !== 'konter') rbad.push(mode + '/' + n + ' vor letztem Event schon fertig');
        const log = st.log, sm = T.summarize(log);
        if (log.sv.length || log.dbl.length || (log.co && log.co.length) || sm.avg != null && sm.avg !== 0 || sm.dA) sbad.push(mode + ': ' + JSON.stringify({ sv: log.sv.length, dbl: log.dbl.length, avg: sm.avg, dA: sm.dA }));
        if (log.darts !== st.pd[0]) sbad.push(mode + ': Darts ' + log.darts + ' ≠ ' + st.pd[0]);
      }
      ck(`Undo/Replay: ${games} Zufallsspiele enden und rechnen identisch nach`, !rbad.length, rbad.slice(0, 5).join(' | '));
      ck('Neue Modi schreiben nie Aufnahmen/Doppel/Checkouts (X01-Ø/Doppelquote unverfälscht)', !sbad.length, sbad.slice(0, 3).join(' | '));
      // q-Zähler: Präfixe, Abbruch zählt keine Spiele
      const c = T.partyCfg('clock', pl(1), {}), st = T.mkState(c); T.applyEv(st, { k: 'dart', seg: 'S1' }, c);
      const qa = T.partyQP(st, c, 0, true), qf = T.partyQP(st, c, 0, false);
      ck('Statistik-Zähler: Präfix je Modus, abgebrochen zählt kein Spiel', Object.keys(qf).every(k => k.startsWith('ck_')) && qf.ck_n_a === 1 && !('ck_n_a' in qa) && qa.ck_x_a_1_h === 1, JSON.stringify(qa));
      const cs = T.cleanSm({ n: 1, d: 3, q: { ok_1: 5, 'BAD KEY': 3, neg: -1, big: 1e12, s: 'x' } });
      ck('cleanSm: q strikt (Schlüssel, Werte)', cs.q && cs.q.ok_1 === 5 && !('BAD KEY' in cs.q) && !('neg' in cs.q) && cs.q.big === 1e9 && !('s' in cs.q), JSON.stringify(cs.q));
      return out;
    });
    E.forEach(([n, c, x]) => ok('D-Engine ' + n, c, c ? '' : x));
    ok('D-Engine keine Fehler', !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }

  /* ================= UI: Cricket gegen Gast – Start, Eingabe, Reload, Undo, Ergebnis, Korrektur ================= */
  {
    const { ctx, p } = await newPage();
    await demo(p);
    const x01Before = await p.evaluate(() => { const S = T.getS(), pm = T.periodSm(S, 'all'); return JSON.stringify({ a: pm && pm.avg, d: pm && pm.dA, h: pm && pm.dH }); }).catch(() => null);
    const cnt = async m => (await S(p)).sessions.filter(x => x.mode === m).length; const nSess = await cnt('cricket');
    await act(p, 'setup', 'cricket');
    ok('D-UI Kachel Cricket → Spielen mit Modus Cricket', await route(p) === 'play' && await p.locator('.gm-bar[data-gm="cricket"]').count() === 1);
    await p.screenshot({ path: SHOT + 'setup-cricket.png' });
    await p.fill('#mpName', 'Robin'); await act(p, 'mp.add');
    await act(p, 'pm.opt', 'v=std'); await act(p, 'mp.opt', 'startMode=fix');
    await act(p, 'mp.start'); await wait(p, 300);
    ok('D-UI Cricket startet', await route(p) === 'game' && await p.evaluate(() => T.isParty() && T.getG().cfg.mode === 'cricket' && T.getG().cfg.players.length === 2));
    await p.screenshot({ path: SHOT + 'game-cricket.png' });
    await act(p, 'g.mult', 'T'); await act(p, 'g.num', '20'); await act(p, 'g.mult', 'T'); await act(p, 'g.num', '20'); await act(p, 'g.tok', 'MISS');
    ok('D-UI Cricket: Treffer über Tasten', await p.evaluate(() => T.getG().st.pts[0] === 60 && T.getG().st.cur === 1));
    await p.reload(); await wait(p, 450);
    ok('D-UI Reload mitten im Spiel: Stand bleibt', await route(p) === 'game' && await p.evaluate(() => T.getG().st.pts[0] === 60 && T.getG().st.cur === 1 && T.getG().events.length === 3));
    await act(p, 'g.undo');
    ok('D-UI Undo nimmt letzten Dart zurück', await p.evaluate(() => T.getG().events.length === 2 && T.getG().st.cur === 0 && T.getG().st.vis.length === 2));
    await act(p, 'p.miss');
    ok('D-UI „Rest daneben“ beendet die Aufnahme', await p.evaluate(() => T.getG().st.cur === 1 && T.getG().events.length === 3));
    // Robin: daneben; ich schließe alles (Tasten)
    for (let i = 0; i < 3; i++) await act(p, 'g.tok', 'MISS');
    const seq = [['T', '19'], ['T', '18'], ['T', '17'], null, ['T', '16'], ['T', '15'], ['tok', '25'], null, ['tok', 'BULL']];
    for (const s of seq) {
      if (!s) { for (let i = 0; i < 3; i++) await act(p, 'g.tok', 'MISS'); continue; }
      if (s[0] === 'tok') await act(p, 'g.tok', s[1]); else { await act(p, 'g.mult', s[0]); await act(p, 'g.num', s[1]); }
    }
    ok('D-UI Cricket gewonnen → Ergebnis', await waitRoute(p, 'result'), await route(p));
    await wait(p, 300);
    await p.screenshot({ path: SHOT + 'result-cricket.png' });
    const v = await view(p);
    ok('D-UI Ergebnis: Sieg, Tabelle, MPR, Hinweis Trennung', v.includes('Gewonnen') && v.includes('Robin') && v.includes('MPR') && (await p.locator('.result.m-cricket').count()) === 1 && v.includes('X01'), v.slice(0, 200));
    let s = await S(p);
    const last = s.sessions[s.sessions.length - 1];
    ok('D-UI Sitzung genau einmal mit Modus, q-Zählern und Spielern', (await cnt('cricket')) === nSess + 1 && last.mode === 'cricket' && last.sm.q && last.sm.q.cr_n === 1 && last.sm.q.cr_w === 1 && last.pg && last.pg.pl.length === 2 && last.res.passed === true, JSON.stringify([last && last.sm.q, last.mode, last.pg, last.res, s.sessions.length, nSess]));
    ok('D-UI Sitzung ohne Aufnahmen/Doppel (X01-Werte unverändert)', !last.sm.sv && !(last.sm.avg > 0) && !last.sm.dA, JSON.stringify(last.sm).slice(0, 200));
    await p.reload(); await wait(p, 450);
    ok('D-UI Reload nach Ergebnis: nicht doppelt gezählt', (await cnt('cricket')) === nSess + 1 && await route(p) !== 'game', (await cnt('cricket')) + ' ' + nSess + ' ' + await route(p));
    const x01After = await p.evaluate(() => { const S = T.getS(), pm = T.periodSm(S, 'all'); return JSON.stringify({ a: pm && pm.avg, d: pm && pm.dA, h: pm && pm.dH }); }).catch(() => null);
    ok('D-UI X01-Ø und Doppelquote unverändert', x01Before === x01After, x01Before + ' → ' + x01After);
    // Korrektur nach Ergebnis
    await act(p, 'nav', 'play'); await act(p, 'mp.gm', 'cricket'); await p.fill('#mpName', 'Robin'); await act(p, 'mp.add'); await act(p, 'mp.opt', 'startMode=fix');
    await act(p, 'mp.start'); await wait(p, 300);
    await p.evaluate(() => { const c = T.getG().cfg; for (const t of ['T20', 'T19', 'T18', 'MISS', 'MISS', 'MISS', 'T17', 'T16', 'T15', 'MISS', 'MISS', 'MISS', 'BULL', 'BULL', 'MISS', 'MISS', 'MISS', 'MISS']) T.pDispatch({ k: 'dart', seg: t }); });
    await p.evaluate(() => { T.pDispatch({ k: 'dart', seg: 'BULL' }); });   // Robin dran? → dann ich
    await waitRoute(p, 'result', 3000);
    if (await route(p) !== 'result') { await p.evaluate(() => { for (let i = 0; i < 6 && T.getRoute() === 'game'; i++) T.pDispatch({ k: 'dart', seg: 'BULL' }); }); await waitRoute(p, 'result', 3000); }
    const n2 = await cnt('cricket');
    await act(p, 'res.fix'); await wait(p, 300);
    ok('D-UI „Letzte Eingabe korrigieren“ nimmt Ergebnis zurück', await route(p) === 'game' && (await cnt('cricket')) === n2 - 1, await route(p) + ' ' + (await cnt('cricket')) + ' ' + n2);
    await p.evaluate(() => { T.ACT['g.close'](); }); await wait(p, 200); const dl = p.locator('.dlg .btn.danger'); if (await dl.count()) { await dl.click(); await wait(p, 400); }
    ok('D-UI Cricket keine Fehler', !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }

  /* ================= UI: Solo-Modi aus Training, Statistik je Modus, Training-Heatmap ================= */
  {
    const { ctx, p } = await newPage();
    await demo(p);
    await act(p, 'nav', 'train');
    ok('D-UI Training: 4 Spielmodi solo erreichbar', (await p.locator('[data-act="p.solo"]').count()) === 4);
    await p.screenshot({ path: SHOT + 'train.png', fullPage: true });
    const solo = { clock: ['S1', 'S2'], halveit: ['S15', 'MISS', 'MISS'], shanghai: ['S1', 'D1', 'MISS'], droute: ['D20', 'MISS', 'D5'] };
    for (const m of Object.keys(solo)) {
      await act(p, 'nav', 'train'); await act(p, 'p.solo', m);
      ok(`D-UI ${m}: Training öffnet Spielen solo`, await route(p) === 'play' && await p.evaluate(m => T.getG ? true : true, m) && (await p.locator('.gm-bar[data-gm="' + m + '"]').count()) === 1);
      await act(p, 'mp.start'); await wait(p, 250);
      ok(`D-UI ${m}: Spiel läuft`, await route(p) === 'game' && await p.evaluate(m => T.getG().cfg.mode === m && T.getG().cfg.players.length === 1, m));
      for (const s of solo[m]) await act(p, 'p.seg', s);
      await p.screenshot({ path: SHOT + 'game-' + m + '.png' });
      // Rest automatisch fertig spielen
      await p.evaluate(() => { let k = 0; while (T.getRoute() === 'game' && T.getG() && !T.getG().st.done && k++ < 500) { const G = T.getG(); T.pDispatch({ k: 'dart', seg: T.PR[G.cfg.mode].aim(G.st, G.cfg, G.st.cur, null) }); } });
      ok(`D-UI ${m}: Ergebnis`, await waitRoute(p, 'result'));
      await wait(p, 200); await p.screenshot({ path: SHOT + 'result-' + m + '.png' });
    }
    await act(p, 'nav', 'stats'); await act(p, 'statsTab', 'modes'); await wait(p, 250);
    const v = await view(p);
    ok('D-UI Statistik „Pro Modus“: Gruppen der neuen Modi', ['Around the Clock', 'Halve-It', 'Shanghai', 'Doppel-Route'].every(x => v.includes(x)), v.slice(0, 300));
    await p.screenshot({ path: SHOT + 'stats-modes.png', fullPage: true });
    const s = await S(p);
    ok('D-UI Bestwert ATC als Rekord (Phase E: je Regel)', s.records.clk_a_b && s.records.clk_a_b.v > 0);
    await act(p, 'statsTab', 'over'); await wait(p, 250);
    if (await p.locator(sel('st.heat', 'train')).count()) {
      await act(p, 'st.heat', 'train'); await wait(p, 250);
      ok('D-UI Doppel-Heatmap: Umschalter Training zeigt Route-Treffer getrennt', (await view(p)).includes('Training') && await p.evaluate(() => { const t = T.routeTrainSm(T.getS()); return !!t; }));
      await p.screenshot({ path: SHOT + 'stats-heat-train.png' });
    } else ok('D-UI Doppel-Heatmap: Umschalter Training vorhanden', false);
    ok('D-UI Solo keine Fehler', !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }

  /* ================= UI: Bots (Killer, Konter-Check, Shanghai) ================= */
  {
    const { ctx, p } = await newPage();
    await demo(p);
    for (const m of ['killer', 'konter', 'shanghai', 'halveit', 'clock', 'cricket', 'droute']) {
      await act(p, 'nav', 'play'); await act(p, 'mp.gm', m);
      await p.evaluate(() => { const M = T.getS && null; });
      // Bot hinzufügen
      await act(p, 'mp.botSheet', '-1'); await act(p, 'mp.botOk');
      const n = await p.evaluate(() => document.querySelectorAll('[data-act="mp.del"]').length);
      await act(p, 'mp.start'); await wait(p, 250);
      if (await p.locator('.sheet [data-act="mp.bull"]').count()) await act(p, 'mp.bull', '0');
      ok(`D-Bot ${m}: Spiel mit Bot startet`, await route(p) === 'game' && await p.evaluate(() => T.getG().cfg.players.some(x => x.k === 'bot')), 'Spieler ' + n);
      let botShot = false;
      for (let k = 0; k < 600 && await route(p) === 'game'; k++) {
        const st = await p.evaluate(() => { const G = T.getG(); if (!G) return null; const c = G.cfg, s = G.st; return { bot: c.players[s.cur].k === 'bot' || !!G.ui.hold, done: s.done, fin: !!G.finishing }; });
        if (!st || st.done || st.fin) { await wait(p, 300); continue; }
        if (st.bot) { if (!botShot && m === 'konter') { await p.screenshot({ path: SHOT + 'game-konter-bot.png' }); botShot = true; } await wait(p, 40); continue; }
        await p.evaluate(() => { const G = T.getG(), c = G.cfg, s = G.st; const a = T.PR[c.mode].aim(s, c, s.cur, null); const r = Math.random();
          if (c.mode === 'konter' && s.ph === 'score' && s.vis.length === 0) T.pDispatch({ k: 'visit', s: 45 + Math.floor(r * 60) });
          else T.pDispatch({ k: 'dart', seg: r < .55 ? a : 'MISS' }); });
        if (m === 'konter' && k === 6) await p.screenshot({ path: SHOT + 'game-konter.png' });
        if (m === 'killer' && k === 2) await p.screenshot({ path: SHOT + 'game-killer.png' });
      }
      ok(`D-Bot ${m}: Spiel endet mit Ergebnis`, await waitRoute(p, 'result'), await route(p));
      const g = await p.evaluate(() => { const s = T.getS(), l = s.sessions[s.sessions.length - 1]; return { mode: l.mode, pl: l.pg && l.pg.pl.map(x => x.k).join(','), bot: (T.getRES() && T.getRES().game.events.filter(e => e.bot).length) || 0, xy: (T.getRES() && T.getRES().game.events.filter(e => e.bot && e.x != null).length) || 0 }; });
      ok(`D-Bot ${m}: Bot wirft auf echter Geometrie (x/y), Ergebnis gespeichert`, g.mode === m && g.bot > 0 && g.xy === g.bot && /bot/.test(g.pl), JSON.stringify(g));
      if (m === 'killer') await p.screenshot({ path: SHOT + 'result-killer.png' });
      if (m === 'konter') await p.screenshot({ path: SHOT + 'result-konter.png' });
      // Bot wieder entfernen für nächsten Modus
      await act(p, 'nav', 'play'); await act(p, 'mp.gm', m);
      while (await p.locator('[data-act="mp.del"]:visible').count() > 0) { await p.locator('[data-act="mp.del"]:visible').last().click(); await wait(p, 100); }
    }
    // Bot-Zielwahl sinnvoll
    const aims = await p.evaluate(() => {
      const pl = [{ nm: 'B', k: 'bot', avg: 60 }, { nm: 'G', k: 'guest' }];
      const c1 = T.partyCfg('killer', pl, { first: 0 }), s1 = T.mkState(c1);
      const a1 = T.PR.killer.aim(s1, c1, 0, pl[0]);
      s1.kil[0] = true; const a2 = T.PR.killer.aim(s1, c1, 0, pl[0]);
      const c2 = T.partyCfg('konter', pl, { first: 0 }), s2 = T.mkState(c2);
      const a3 = T.PR.konter.aim(s2, c2, 0, pl[0]);
      s2.ph = 'check'; s2.rem[0] = 40; const a4 = T.PR.konter.aim(s2, c2, 0, pl[0]);
      const c3 = T.partyCfg('cricket', pl, { first: 0 }), s3 = T.mkState(c3); const a5 = T.PR.cricket.aim(s3, c3, 0, pl[0]);
      return { a1, a2, own: 'D' + c1.params.nums[0], opp: 'D' + c1.params.nums[1], a3, a4, a5 };
    });
    ok('D-Bot Zielwahl: Killer erst eigenes Doppel, dann Gegner; Konter T20 / Checkout-Doppel; Cricket T20', aims.a1 === aims.own && aims.a2 === aims.opp && aims.a3 === 'T20' && aims.a4 === 'D20' && aims.a5 === 'T20', JSON.stringify(aims));
    ok('D-Bot keine Fehler', !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }

  /* ================= UI: Profile – Ergebnis genau einmal je Profil (auch nach Reload/Korrektur) ================= */
  {
    const { ctx, p } = await newPage();
    await demo(p);
    await act(p, 'prof.open'); await act(p, 'prof.new'); await p.fill('#profName', 'Kim'); await act(p, 'prof.create'); await wait(p, 400);
    await act(p, 'prof.open'); await act(p, 'prof.switch', 'main'); await wait(p, 400);
    const kid = await p.evaluate(() => JSON.parse(localStorage.getItem('oche.profiles')).list.find(x => x.nm === 'Kim').id);
    await act(p, 'nav', 'play'); await act(p, 'mp.gm', 'shanghai'); await act(p, 'mp.addProf', kid); await act(p, 'mp.opt', 'startMode=fix');
    await act(p, 'mp.start'); await wait(p, 250);
    await p.evaluate(() => { for (let i = 0; i < 42 && T.getRoute() === 'game'; i++) { const G = T.getG(); T.pDispatch({ k: 'dart', seg: G.st.cur === 0 ? 'S' + G.st.rnd : 'MISS' }); } });
    ok('D-Prof Shanghai mit Profil endet', await waitRoute(p, 'result'));
    const kimS = () => p.evaluate(k => JSON.parse(localStorage.getItem('oche.v1.p.' + k)), kid);
    let ks = await kimS();
    const kl = ks.sessions.filter(x => x.mode === 'shanghai');
    ok('D-Prof Ergebnis genau einmal in Kims Profil (als Niederlage, eigene Sicht)', kl.length === 1 && kl[0].res.passed === false && kl[0].pg.pl.find(x => x.k === 'me').nm === 'Kim' && kl[0].sm.q.sh_g_7 === 1, JSON.stringify(kl.map(x => x.res)));
    await p.reload(); await wait(p, 450);
    ks = await kimS();
    ok('D-Prof Reload: weiterhin genau einmal', ks.sessions.filter(x => x.mode === 'shanghai').length === 1 && (await S(p)).sessions.filter(x => x.mode === 'shanghai').length === 1);
    // Korrektur nimmt Kims Eintrag zurück
    await act(p, 'nav', 'play'); await act(p, 'mp.gm', 'shanghai'); await act(p, 'mp.addProf', kid); await act(p, 'mp.opt', 'startMode=fix'); await act(p, 'mp.start'); await wait(p, 250);
    await p.evaluate(() => { for (let i = 0; i < 42 && T.getRoute() === 'game'; i++) { const G = T.getG(); T.pDispatch({ k: 'dart', seg: G.st.cur === 0 ? 'S' + G.st.rnd : 'MISS' }); } });
    await waitRoute(p, 'result');
    ok('D-Prof zweites Spiel: 2 Einträge', (await kimS()).sessions.filter(x => x.mode === 'shanghai').length === 2);
    await act(p, 'res.fix'); await wait(p, 300);
    ok('D-Prof Korrektur: Kims Eintrag zurückgenommen', (await kimS()).sessions.filter(x => x.mode === 'shanghai').length === 1);
    await p.evaluate(() => { const G = T.getG(); T.pDispatch({ k: 'dart', seg: 'MISS' }); });
    await waitRoute(p, 'result');
    ok('D-Prof nach Korrektur erneut beendet: wieder genau 2', (await kimS()).sessions.filter(x => x.mode === 'shanghai').length === 2 && (await S(p)).sessions.filter(x => x.mode === 'shanghai').length === 2);
    ok('D-Prof keine Fehler', !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }

  /* ================= Konter-Check UI (Checkout-Hilfe Profi + Alternative), Doppel-Route eigene Route, Bot-Leiter, Hilfe ================= */
  {
    const { ctx, p } = await newPage();
    await demo(p);
    await act(p, 'nav', 'play'); await act(p, 'mp.gm', 'konter');
    ok('D-UI Konter braucht 2 Spieler (Start gesperrt mit Grund)', await p.locator('[data-act="mp.start"]').isDisabled() && (await view(p)).includes('2'));
    await p.fill('#mpName', 'Robin'); await act(p, 'mp.add'); await act(p, 'mp.opt', 'startMode=fix');
    await act(p, 'mp.start'); await wait(p, 250);
    await p.screenshot({ path: SHOT + 'game-konter-score.png' });
    await act(p, 'p.inp', 'visit');
    for (const d of '100') await act(p, 'g.digit', d); await act(p, 'g.ok');
    for (const d of '163') await act(p, 'g.digit', d); await act(p, 'g.ok');
    ok('D-UI Konter: unmögliche Summe abgelehnt', await p.evaluate(() => T.getG().st.cur === 1 && T.getG().st.ph === 'score'));
    for (let i = 0; i < 3; i++) await act(p, 'g.del');
    await act(p, 'g.undo');
    ok('D-UI Konter: Undo der Summe', await p.evaluate(() => T.getG().st.cur === 0 && T.getG().events.length === 0));
    for (const d of '100') await act(p, 'g.digit', d); await act(p, 'g.ok');
    for (const d of '81') await act(p, 'g.digit', d); await act(p, 'g.ok');
    ok('D-UI Konter: Check-Phase', await p.evaluate(() => T.getG().st.ph === 'check' && T.getG().st.cur === 0));
    const v = await view(p);
    ok('D-UI Konter: Checkout-Hilfe Profi + Alternative', v.includes('Checke 81') && (await p.locator('.co-help, .co-card, .co-route, [class*="co-"]').count()) > 0 && /T19|T15|S19|T17/.test(v), v.slice(0, 220));
    await p.screenshot({ path: SHOT + 'game-konter-check.png' });
    await p.reload(); await wait(p, 450);
    ok('D-UI Konter: Reload in der Check-Phase', await p.evaluate(() => T.getG().st.ph === 'check' && T.getG().st.tg.join() === '81,100'));
    await p.evaluate(() => { T.ACT['g.close'](); }); await wait(p, 200); const dl = p.locator('.dlg .btn.danger'); if (await dl.count()) { await dl.click(); await wait(p, 400); }
    // Doppel-Route eigene
    await act(p, 'nav', 'play'); await act(p, 'mp.gm', 'droute');
    while (await p.locator('[data-act="mp.del"]:visible').count() > 0) { await p.locator('[data-act="mp.del"]:visible').last().click(); await wait(p, 100); }
    await act(p, 'pm.opt', 'tpl=own');
    ok('D-UI Route eigene: ohne Doppel gesperrt', await p.locator('[data-act="mp.start"]').isDisabled());
    await act(p, 'pm.rtAdd', 'D18'); await act(p, 'pm.rtAdd', 'D9'); await act(p, 'pm.rtAdd', 'BULL');
    await p.screenshot({ path: SHOT + 'setup-route-own.png' });
    await act(p, 'mp.start'); await wait(p, 250);
    ok('D-UI Route eigene startet mit D18→D9→Bull', await p.evaluate(() => JSON.stringify(T.getG().cfg.params.routes) === '[["D18","D9","BULL"]]'));
    await p.screenshot({ path: SHOT + 'game-droute.png' });
    await p.evaluate(() => { T.ACT['g.close'](); }); await wait(p, 200); const dl2 = p.locator('.dlg .btn.danger'); if (await dl2.count()) { await dl2.click(); await wait(p, 400); }
    // Bot-Leiter
    await act(p, 'nav', 'home'); await act(p, 'setup', 'botlad');
    ok('D-UI Bot-Leiter: 6 Stufen, erste offen', (await p.locator('.lad-step, .lad-row, [data-act="lad.go"]').count()) >= 1 && (await view(p)).includes('Kalle'));
    await p.screenshot({ path: SHOT + 'setup-botlad.png', fullPage: true });
    await act(p, 'lad.go', '0'); await wait(p, 300);
    ok('D-UI Bot-Leiter: Stufe 1 startet X01-Match gegen Kalle', await route(p) === 'game' && await p.evaluate(() => T.getG().cfg.lad === 0 && T.getG().cfg.players[1].nm === 'Kalle Kreide'));
    await p.evaluate(() => { T.ACT['g.close'](); }); await wait(p, 200); const dl3 = p.locator('.dlg .btn.danger'); if (await dl3.count()) { await dl3.click(); await wait(p, 400); }
    // Hilfe & Regeln
    await act(p, 'nav', 'home'); await p.evaluate(() => T.ACT.nav('settings')); await wait(p, 250);
    const missing = [];
    for (const m of ['cricket', 'clock', 'halveit', 'shanghai', 'killer', 'konter', 'droute', 'botlad']) {
      const b2 = p.locator(sel('help', m)); if (!(await b2.count())) { missing.push(m + ':Zeile'); continue; }
      await b2.first().click(); await wait(p, 200);
      const tx = await p.evaluate(() => (document.querySelector('.sheet') || {}).textContent || '');
      if (tx.length < 120) missing.push(m + ':' + tx.length);
      if (m === 'konter') await p.screenshot({ path: SHOT + 'help-konter.png' });
      await act(p, 'closeSheet');
    }
    ok('D-UI Hilfe & Regeln: Regeltext je Modus', !missing.length, missing.join(', '));
    ok('D-UI Konter/Route/Leiter keine Fehler', !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }

  /* ================= Artifact-Regeln, Datenmodell ================= */
  {
    const src = ['modes.js', 'ui8.js'].map(f => fs.readFileSync(path.join(DEV, 'src', f), 'utf8')).join('\n');
    ok('D Artifact: kein alert/confirm/prompt/download/Mikrofon im neuen Code', !/\b(alert|confirm|prompt)\s*\(|\bdownload\s*=|getUserMedia|SpeechRecognition/.test(src.replace(/\/\*[\s\S]*?\*\//g, '')));
    ok('D Datenmodell: Schlüssel oche.v1 unverändert', /'oche\.v1'/.test(fs.readFileSync(path.join(DEV, 'src', 'core.js'), 'utf8')));
    const { ctx, p } = await newPage();
    const fx = fs.readFileSync(path.join(DEV, 'test', 'fixtures', 'phaseb_state.json'), 'utf8');
    const r = await p.evaluate(fx => { const a = JSON.parse(fx); const m = T.migrate(JSON.parse(fx)); const m2 = T.migrate(JSON.parse(JSON.stringify(m)));
      return { n: (a.sessions || []).length === m.sessions.length, lad: m.profile.lad === 0, idem: JSON.stringify(m) === JSON.stringify(m2) }; }, fx);
    ok('D Fixture Phase B: verlustfrei, lad=0, migrate idempotent', r.n && r.lad && r.idem, JSON.stringify(r));
    const r2 = await p.evaluate(() => { const m = T.migrate({ v: 1, profile: { lad: 99 }, levels: {}, sessions: [{ id: 'x', ts: Date.now(), mode: 'cricket', sm: { n: 1, d: 9, q: { cr_n: 1, 'x y': 2 } }, res: {}, pg: { v: 'a', pl: [{ nm: '<b>', k: 'evil', w: 5, v: 'x', d: -1 }], dr: 3 } }] });
      const s = m.sessions[0]; return { lad: m.profile.lad, q: JSON.stringify(s.sm.q), pg: JSON.stringify(s.pg) }; });
    ok('D migrate: Leiter-Stufe begrenzt, q/pg strikt', r2.lad === 6 && r2.q === '{"cr_n":1}' && !/evil/.test(r2.pg), JSON.stringify(r2));
    await ctx.close();
  }

  /* ================= UX-Matrix ================= */
  const SIZES = [[360, 640], [390, 844], [768, 1024], [844, 390]];
  for (const [w, h] of SIZES) for (const theme of ['dark', 'light']) for (const cb of (w === 390 ? [false, true] : [false])) {
    const tag = `${w}x${h}-${theme}${cb ? '-cb' : ''}`;
    const mobile = Math.min(w, h) < 500;
    const { ctx, p } = await newPage({ viewport: { width: w, height: h }, colorScheme: theme, hasTouch: mobile, isMobile: mobile });
    await demo(p, { theme, cb, name: 'WWWWWWWWWWWWWWWWWWWW' });
    const shot = w === 360 || w === 390 || w === 844;
    const check = async (n) => {
      await wait(p, 150);
      if (shot) await p.screenshot({ path: SHOT + 'ux-' + tag + '-' + n + '.png' });
      const r = await p.evaluate(() => {
        const v = document.querySelector('#view'), W = innerWidth;
        const over = Math.max(document.documentElement.scrollWidth - W, v.scrollWidth - v.clientWidth);
        const vis = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
        const small = Array.from(document.querySelectorAll('#view button, #layer button, #view summary')).filter(e => vis(e))
          .filter(e => { const r = e.getBoundingClientRect(); return r.height < 43.5 || r.width < 43.5; })
          .map(e => (e.dataset.act || e.className || e.textContent.trim()).slice(0, 20) + ':' + Math.round(e.getBoundingClientRect().width) + 'x' + Math.round(e.getBoundingClientRect().height));
        const clip = [];
        document.querySelectorAll('.pcard, .gm-bar, .gm-line, .gm-hero > .gh-tx, .key, .tile, .lad-step, .train-item, .mode-tile, .p-target').forEach(c => {
          if (!vis(c)) return;
          const cr = c.getBoundingClientRect();
          c.querySelectorAll('*').forEach(e => { const r = e.getBoundingClientRect(); if (!r.width || !r.height) return; if (r.left < cr.left - 1 || r.right > cr.right + 1) clip.push((c.className + ' > ' + e.tagName + ' "' + e.textContent.trim().slice(0, 14) + '"').slice(0, 80)); });
        });
        document.querySelectorAll('.p-tbl tbody th').forEach(th => { const nm = th.querySelector('.nm-t'); if (nm && nm.getBoundingClientRect().right > th.getBoundingClientRect().right + 1) clip.push('p-tbl Name überlappt'); });
        // Bedienbarkeit: Deck vollständig im Viewport (Spiel)
        const deck = document.querySelector('.deck .key:last-of-type, .p-deck');
        const offs = Array.from(document.querySelectorAll('.p-deck button, .deck button')).filter(vis).filter(e => e.getBoundingClientRect().bottom > innerHeight + 1).length;
        return { over, small: [...new Set(small)], clip: [...new Set(clip)].slice(0, 5), offs, deck: !!deck };
      });
      ok(`[${tag}] ${n}: kein Overflow`, r.over <= 0, String(r.over));
      ok(`[${tag}] ${n}: Touch ≥ 44 px`, !r.small.length, r.small.join(', '));
      ok(`[${tag}] ${n}: nichts abgeschnitten`, !r.clip.length, r.clip.join(' | '));
      if (/^game/.test(n)) ok(`[${tag}] ${n}: Tasten im Bild`, r.offs === 0, String(r.offs));
    };
    await check('home');
    await act(p, 'nav', 'play'); await check('auswahl'); await act(p, 'mp.gm', 'x01'); await p.fill('#mpName', 'MMMMMMMMMMMMMMMMMMMM'); await act(p, 'mp.add'); await act(p, 'play.pick'); await act(p, 'mp.gm', 'cricket'); await check('setup-cricket');
    const games = [['cricket', 'game-cricket'], ['clock', 'game-clock'], ['halveit', 'game-halveit'], ['shanghai', 'game-shanghai'], ['killer', 'game-killer'], ['konter', 'game-konter'], ['droute', 'game-droute']];
    for (const [m, n] of games) {
      await act(p, 'nav', 'play'); await act(p, 'mp.gm', m); if (await p.locator(sel('mp.opt', 'startMode=fix')).count()) await act(p, 'mp.opt', 'startMode=fix'); else console.log('INFO kein startMode', tag, m, await p.evaluate(() => document.querySelectorAll('[data-act="mp.del"]').length)); await act(p, 'mp.start'); await wait(p, 250);
      if (m === 'konter') { await act(p, 'p.inp', 'visit'); await check('game-konter-score'); for (const d of '81') await act(p, 'g.digit', d); await act(p, 'g.ok'); for (const d of '100') await act(p, 'g.digit', d); await act(p, 'g.ok'); }
      if (m === 'halveit') await p.evaluate(() => { for (let i = 0; i < 12; i++) T.pDispatch({ k: 'dart', seg: 'S16' }); });   // Doppel-Runde: volle Tastatur
      await check(n);
      if (m === 'killer' || m === 'cricket') {
        await p.evaluate(() => { const G = T.getG(); let k = 0; while (!G.st.done && k++ < 400) T.pDispatch({ k: 'dart', seg: T.PR[G.cfg.mode].aim(G.st, G.cfg, G.st.cur, null) }); });
        await waitRoute(p, 'result'); await wait(p, 200); await check('result-' + m);
        continue;
      }
      await p.evaluate(() => { T.ACT['g.close'](); }); await wait(p, 200); const dl = p.locator('.dlg .btn.danger'); if (await dl.count()) { await dl.click(); await wait(p, 400); }
    }
    await act(p, 'nav', 'play'); await act(p, 'mp.gm', 'botlad'); await check('setup-botlad');
    await act(p, 'nav', 'stats'); await act(p, 'statsTab', 'modes'); await check('stats-modes');
    await act(p, 'nav', 'train'); await check('train');
    ok(`[${tag}] keine Fehler`, !p.errs.length, p.errs.join(' | '));
    await ctx.close();
  }

  /* ---------- Kontrast der neuen Modusfarben (beide Themes) ---------- */
  {
    const { ctx, p } = await newPage();
    const res = await p.evaluate(() => {
      const lum = c => { const m = c.match(/\d+(\.\d+)?/g).map(Number); const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(m[0]) + .7152 * f(m[1]) + .0722 * f(m[2]); };
      const cr = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
      const col = (v, prop = 'color') => { const e = document.createElement('div'); e.style[prop] = `var(${v})`; document.body.appendChild(e); const c = getComputedStyle(e)[prop]; e.remove(); return c; };
      const out = [];
      for (const th of ['dark', 'light']) {
        document.documentElement.setAttribute('data-theme', th);
        const s1 = col('--surface-1', 'backgroundColor'), bg = col('--bg', 'backgroundColor');
        for (const m of ['party', 'konter', 'route']) {
          out.push([th + ' m-' + m + ' auf Fläche', cr(col('--m-' + m), col('--m-' + m + '-soft', 'backgroundColor'))]);
          out.push([th + ' m-' + m + ' auf Karte', cr(col('--m-' + m), s1)]);
          out.push([th + ' m-' + m + ' auf Grund', cr(col('--m-' + m), bg)]);
        }
      }
      return out.map(([n, v]) => [n, Math.round(v * 100) / 100]);
    });
    const bad = res.filter(([, v]) => v < 4.5);
    ok('D Kontrast ≥ 4,5:1 der neuen Modusfarben (beide Themes)', !bad.length, bad.map(x => x.join(' ')).join(', '));
    await ctx.close();
  }

  await b.close();
  const fails = R.filter(r => r.startsWith('FAIL'));
  console.log(R.join('\n'));
  console.log(`\n${R.length - fails.length}/${R.length} bestanden`);
  process.exit(fails.length ? 1 : 0);
})().catch(e => { console.log('ABBRUCH ' + (e && e.stack || e)); process.exit(1); });
