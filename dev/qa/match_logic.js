// Match-Engine (Multiplayer/Bots) direkt geprüft: Double-In/Out, Bust, Legs/Sets, Anwurf, Undo/Replay, Bot-Regeln
const { chromium } = require('playwright');
const results = []; const ok = (n, c, x = '') => results.push((c ? 'PASS ' : 'FAIL ') + n + (x ? ' – ' + x : ''));
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ locale: 'de-DE' });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(await require('./harness').testHtml()); await p.waitForTimeout(400);
  const r = await p.evaluate(() => {
    const { mkState, applyEv, summarize, matchStats, botAim, botThrow, calibrateBot, mulberry32, CHECKOUTS, segVal, isDbl } = window.T;
    const R = {};
    const cfg = (o = {}, n = 2) => ({ type: 'match', players: Array.from({ length: n }, (_, i) => ({ nm: 'P' + i, k: i ? 'guest' : 'me' })),
      params: { start: 501, dOut: true, dIn: false, fmt: 'bo', legs: 3, sets: 0, first: 0, ...o } });
    const run = (c, evs) => { const st = mkState(c); for (const e of evs) applyEv(st, e, c); return st; };
    const D = s => ({ k: 'dart', seg: s }), V = (s, x = {}) => ({ k: 'visit', s, ...x });
    // Double-In (Dart für Dart): erst ab dem Doppel zählen, auch mitten in der Aufnahme
    let c = cfg({ dIn: true });
    let st = run(c, [D('S20'), D('D10'), D('S20')]);
    R.dIn1 = [st.pl[0].rem, st.hist[0].s, st.pl[0].opened];                 // 461, 40
    st = run(c, [D('T20'), D('T20'), D('T20')]);
    R.dIn0 = [st.pl[0].rem, st.hist[0].s, !!st.hist[0].b, st.cur];        // 501, 0, false, 1
    st = run(c, [D('S1'), D('S1'), D('BULL')]);
    R.dInBull = st.pl[0].rem;                                             // 451
    // Double-In Summen-Modus
    st = run(c, [V(0), V(0), V(60)]);
    R.dInVisit = [st.pl[0].rem, st.pl[0].opened, st.pl[1].opened];        // 501 false, P1: rem 501 (Aufnahme 0) …
    // Bust setzt die ganze Aufnahme zurück
    c = cfg({ start: 301 });
    st = run(c, [V(180), V(0), V(71), V(0)]);                             // P0: 301 → 121 → 50
    const before = st.pl[0].rem;
    st = run(c, [V(180), V(0), V(71), V(0), D('S20'), D('S20'), D('S20')]);
    R.bust = [before, st.pl[0].rem, st.hist[st.hist.length - 1].b, st.cur]; // 50, 50, true, 1
    st = run(c, [V(180), V(0), V(71), V(0), D('S20'), D('S20'), D('S10')]); // 50 → 0 ohne Doppel
    R.bust0 = [st.pl[0].rem, st.legW[0]];
    st = run(c, [V(180), V(0), V(71), V(0), D('S20'), D('S20'), D('D5')]);
    R.co = [st.legW[0], st.legNo, st.cur];                               // Leg 2, Anwurf P1
    // Leg-/Set-Spiel: Sieger-Folge vorgeben, Anwerfer pro Leg protokollieren
    function playMatch(c, winners) {
      const st = mkState(c); const starters = [], evs = [];
      let li = 0, guard = 0;
      while (!st.done && li < winners.length && guard++ < 5000) {
        if (st.pl.every(x => x.visits.length === 0)) { if (starters.length === li) starters.push(st.cur); }
        const w = winners[li], rem = st.pl[st.cur].rem;
        let ev;
        if (st.cur === w) ev = rem <= 170 && CHECKOUTS[rem] ? V(rem, { cd: 3, dd: 1 }) : V(Math.min(180, rem - 40));
        else ev = V(0);
        const legBefore = st.legWins.length;
        applyEv(st, ev, c); evs.push(ev);
        if (st.legWins.length > legBefore) li++;
      }
      return { st, starters, evs };
    }
    let m = playMatch(cfg({ legs: 3 }), [0, 1, 0, 1]);
    R.bo3 = [m.st.done, m.st.winner, m.st.legWins.length, m.starters.join('')];          // true 0 3 '010'
    m = playMatch(cfg({ legs: 3, first: 1 }), [1, 1, 0]);
    R.bo3b = [m.st.done, m.st.winner, m.st.legWins.length, m.starters.join('')];         // true 1 2 '10'
    m = playMatch(cfg({ fmt: 'ft', legs: 2 }), [1, 0, 0, 1]);
    R.ft2 = [m.st.done, m.st.winner, m.st.legWins.length];                               // true 0 3
    m = playMatch(cfg({ legs: 1 }, 3), [2]);
    R.one3 = [m.st.done, m.st.winner, m.st.legWins.length];
    m = playMatch(cfg({ fmt: 'ft', legs: 3 }, 3), [0, 1, 2, 0, 1, 2, 0]);
    R.ft3p = [m.st.done, m.st.winner, m.st.legWins.length, m.starters.join('')];        // starters 0120120
    // Sets: Best of 3 Sets, je Best of 3 Legs; Set 1: 2 Legs (A,A) → Set 2 Anwurf B
    m = playMatch(cfg({ legs: 3, sets: 3 }), [0, 0, 1, 0, 1, 1, 0, 0]);
    R.sets = [m.st.done, m.st.winner, m.st.setW.join(':'), m.st.legWins.length, m.starters.join('')];
    // Set1: A A (Starter 0,1) · Set2: B A B (Starter 1,0,1) · Set3: … Starter 0
    // Undo/Replay über Leg- und Set-Grenzen: jeder Präfix muss identisch neu aufbauen
    const c2 = cfg({ legs: 3, sets: 3 }); const full = playMatch(c2, [0, 0, 1, 0, 1, 1, 0, 0]);
    let same = true;
    for (let k = 0; k <= full.evs.length; k++) {
      const a = run(c2, full.evs.slice(0, k));
      const inc = mkState(c2); for (const e of full.evs.slice(0, k)) applyEv(inc, e, c2);
      const sig = s => JSON.stringify([s.cur, s.legNo, s.setNo, s.legW, s.setW, s.pl.map(x => x.rem), s.legWins, s.done]);
      if (sig(a) !== sig(inc)) same = false;
    }
    R.replay = same;
    // Undo: Ereignis entfernen ergibt exakt den früheren Zustand (über Grenzen)
    const sigAt = k => { const s = run(c2, full.evs.slice(0, k)); return JSON.stringify([s.cur, s.legNo, s.setNo, s.legW, s.setW, s.pl.map(x => x.rem)]); };
    const idx = full.evs.length - 1;
    R.undoEnd = sigAt(idx) === sigAt(idx); // trivial; echte Grenzen unten
    let boundaryOk = true;
    { const s = mkState(c2); const snaps = [];
      for (const e of full.evs) { snaps.push(JSON.stringify([s.cur, s.legNo, s.setNo, s.legW, s.setW, s.pl.map(x => x.rem)])); applyEv(s, e, c2); }
      for (let k = 0; k < full.evs.length; k++) if (sigAt(k) !== snaps[k]) boundaryOk = false; }
    R.undoBoundary = boundaryOk;
    // Nur eigene Würfe im eigenen Log
    { const c3 = cfg({ start: 301, legs: 1 }, 3); const s = run(c3, [V(100), V(180), V(180), V(100), V(60), V(60), V(101, { cd: 3, dd: 1 })]);
      const sm = summarize(s.log); const ms = matchStats(s, c3);
      R.own = [sm.d, sm.p, ms[0].d, ms[1].d, s.logs[0] === s.log, s.logs[1] !== s.log, s.done]; }
    // Bots: viele simulierte Legs, Regeln prüfen
    let viol = [], legs = 0, dInOk = true;
    for (const [dIn, dOut] of [[false, true], [true, true], [true, false], [false, false]]) {
      const c4 = { type: 'match', players: [{ nm: 'A', k: 'bot' }, { nm: 'B', k: 'bot' }], params: { start: 301, dOut, dIn, fmt: 'ft', legs: 15, sets: 0, first: 0 } };
      const bots = [calibrateBot(45, null), calibrateBot(85, null)];
      const s = mkState(c4); const rnd = mulberry32(5 + dIn * 2 + dOut); let g = 0;
      while (!s.done && g++ < 20000) {
        const ls = s.pl[s.cur], pi = s.cur, preRem = ls.rem, preOpen = ls.opened, preVd = ls.vd;
        const aim = botAim(ls.rem, 3 - ls.vd, { dOut, dIn, opened: ls.opened });
        const t = botThrow(aim, bots[pi], rnd);
        const nh = s.hist.length; const nl = s.legWins.length;
        applyEv(s, { k: 'dart', seg: t.seg, bot: 1 }, c4);
        if (s.legWins.length > nl) { legs++; const h = s.hist[s.hist.length - 1]; if (dOut && !isDbl(h.g[h.g.length - 1])) viol.push('Checkout ohne Doppel ' + h.g); continue; }
        const now = s.pl[pi];
        if (now.rem < 0 || (dOut && now.rem === 1)) viol.push('Rest ' + now.rem);
        if (dIn && !preOpen && !isDbl(t.seg) && now.rem !== preRem && s.hist.length === nh) dInOk = false;
        if (s.hist.length > nh) { const h = s.hist[s.hist.length - 1]; if (h.b && s.pl[pi].rem !== h.pre) viol.push('Bust ohne Reset'); }
      }
      if (!s.done) viol.push('Match ohne Ende ' + dIn + dOut);
    }
    R.bots = [viol.slice(0, 5), legs, dInOk];
    // Kalibrierung blockiert nicht
    const t0 = performance.now(); for (let a = 20; a <= 110; a += 3) calibrateBot(a + 0.3, null); R.calMs = performance.now() - t0;
    return R;
  });
  ok('Double-In: Zählung erst ab Doppel (S20 D10 S20 → 461)', r.dIn1[0] === 461 && r.dIn1[1] === 40 && r.dIn1[2], JSON.stringify(r.dIn1));
  ok('Double-In: ohne Doppel bleibt 501, kein Bust, Wechsel', r.dIn0[0] === 501 && r.dIn0[1] === 0 && !r.dIn0[2] && r.dIn0[3] === 1, JSON.stringify(r.dIn0));
  ok('Double-In: Bull öffnet', r.dInBull === 451, r.dInBull);
  ok('Double-In Summe: 0 öffnet nicht, erste Punkte öffnen', r.dInVisit[0] === 441 && r.dInVisit[1] === true && r.dInVisit[2] === false, JSON.stringify(r.dInVisit));
  ok('Bust setzt ganze Aufnahme zurück', r.bust[0] === 50 && r.bust[1] === 50 && r.bust[2] && r.bust[3] === 1, JSON.stringify(r.bust));
  ok('Rest 0 ohne Doppel = Bust', r.bust0[0] === 50 && r.bust0[1] === 0, JSON.stringify(r.bust0));
  ok('Checkout → Leg 2, Anwurf wechselt', r.co[0] === 1 && r.co[1] === 2 && r.co[2] === 1, JSON.stringify(r.co));
  ok('Best of 3: endet nach 3. Leg, Anwurf 0-1-0', r.bo3.join() === 'true,0,3,010', JSON.stringify(r.bo3));
  ok('Best of 3: 2:0 endet nach 2 Legs', r.bo3b.join() === 'true,1,2,10', JSON.stringify(r.bo3b));
  ok('First to 2: endet beim 2. Sieg', r.ft2.join() === 'true,0,3', JSON.stringify(r.ft2));
  ok('1 Leg, 3 Spieler', r.one3.join() === 'true,2,1', JSON.stringify(r.one3));
  ok('First to 3, 3 Spieler: Anwurf rotiert', r.ft3p.join() === 'true,0,7,0120120', JSON.stringify(r.ft3p));
  ok('Sets: Bo3 Sets, Anwurf je Set wechselnd', r.sets.join() === 'true,0,2:1,8,01' + '101' + '010', JSON.stringify(r.sets));
  ok('Replay deterministisch', r.replay);
  ok('Undo über Leg-/Set-Grenzen = exakter Vorzustand', r.undoBoundary);
  ok('Nur eigene Würfe im eigenen Log', r.own[0] === 9 && r.own[1] === 301 && r.own[2] === 9 && r.own[4] && r.own[5] && r.own[6], JSON.stringify(r.own));
  ok('Bots halten Bust/Double-In/Out ein', r.bots[0].length === 0 && r.bots[2] && r.bots[1] >= 40, JSON.stringify(r.bots));
  ok('Bot-Kalibrierung sofort (31 Stärken < 50 ms)', r.calMs < 50, r.calMs.toFixed(1) + ' ms');
  ok('keine Fehler', errs.length === 0, errs.join('|'));
  console.log(results.join('\n')); await b.close();
  process.exitCode = results.some(x => x.startsWith('FAIL')) ? 1 : 0;
})();
