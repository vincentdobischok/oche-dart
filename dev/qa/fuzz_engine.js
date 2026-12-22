// Engine-Fuzz (feste Seeds 1–3, je 10 000 Schritte; Aufruf: node qa/fuzz_engine.js [seed] [steps]): zufällige, UI-plausible Eingabefolgen inkl. Undo (Replay) gegen Invarianten.
const { chromium } = require('playwright');
const { testHtml } = require('./harness');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ locale: 'de-DE' });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(await testHtml(['x01DartPreview', 'partyCfg', 'partyAccepts', 'PR', 'PARTY_MODES', 'PM_MIN', 'pmMax'])); await p.waitForTimeout(300);
  const SEEDS = process.argv[2] ? [+process.argv[2]] : [1, 2, 3], STEPS = +(process.argv[3] || 10000);
  let bad = 0;
  for (const SEED of SEEDS) {
  const res = await p.evaluate(({ SEED, STEPS }) => {
    Math.random = window.T.mulberry32(SEED + 99991);   // feste Seeds auch für Zufalls-Checkouts
    const T = window.T, R = T.mulberry32(SEED), ri = n => Math.floor(R() * n), pick = a => a[ri(a.length)];
    const ALL = ['MISS', '25', 'BULL'].concat(...Array.from({ length: 20 }, (_, i) => ['S' + (i + 1), 'D' + (i + 1), 'T' + (i + 1)]));
    const finds = []; let steps = 0, games = 0, party = 0, undos = 0, replayChecks = 0;
    const add = (kind, msg, ctx) => { if (finds.length < 60) finds.push({ kind, msg, ...ctx }); };
    function legInv(s, c, ctx) {
      const dOut = c.params.doubleOut !== false;
      if (!(s.rem >= 0)) add('inv', 'Rest negativ/NaN: ' + s.rem, ctx);
      if (dOut && s.rem === 1) add('inv', 'Rest 1 bei Double-Out', ctx);
      if (s.checked && s.rem !== 0) add('inv', 'checked aber rem ' + s.rem, ctx);
      const vd = s.visits.reduce((a, v) => a + v.d, 0);
      if (s.darts !== vd + s.vd) add('inv', `Darts ${s.darts} != Summe Aufnahmen ${vd} + offen ${s.vd}`, ctx);
      if (s.vd < 0 || s.vd > 2) add('inv', 'vd ' + s.vd, ctx);
      const scored = s.visits.reduce((a, v) => a + (v.b ? 0 : v.s), 0);
      const pend = s.vd ? s.vStart - s.rem : 0;
      if (c.params.start - scored - pend !== s.rem) add('inv', `Rest ${s.rem} != Start ${c.params.start} − ${scored} − offen ${pend}`, ctx);
      if (s.visits.some(v => !v.b && !v.co && v.s > 180)) add('inv', 'Aufnahme > 180', ctx);
    }
    function inv(st, c, ctx) {
      const lg = st.log;
      if (!Number.isFinite(lg.darts) || lg.darts < 0) add('inv', 'log.darts ' + lg.darts, ctx);
      if (lg.coL > lg.coD && c.type !== 'match') add('inv', `coL ${lg.coL} > coD ${lg.coD}`, ctx);
      for (const [t, h] of lg.dbl) if (t && !/^(D([1-9]|1\d|20)|BULL)$/.test(t)) add('inv', 'dbl-Ziel ' + t, ctx);
      const sm = T.summarize(lg); for (const k in sm) if (typeof sm[k] === 'number' && !Number.isFinite(sm[k])) add('inv', 'summary NaN ' + k, ctx);
      if (c.type === 'leg') legInv(st, c, ctx);
      if (c.type === 'match') {
        st.pl.forEach((s, i) => legInv(s, st.lc, { ...ctx, pl: i }));
        if (st.cur < 0 || st.cur >= st.n) add('inv', 'cur ' + st.cur, ctx);
        if (st.done && st.winner == null) add('inv', 'done ohne Sieger', ctx);
        const ms = T.matchStats(st, c); ms.forEach(m => { if (m.avg != null && !(m.avg >= 0 && m.avg <= 180)) add('inv', 'Match-Ø ' + m.avg, ctx); });
        const myDarts = st.hist.filter(h => c.players[h.pi].k === 'me').reduce((a, h) => a + h.d, 0) + (c.players[st.cur].k === 'me' ? st.pl[st.cur].vd : 0);
        if (c.players.some(p => p.k === 'me') && myDarts !== lg.darts) add('inv', `Match: log.darts ${lg.darts} != Darts lt. Historie ${myDarts}`, ctx);
      }
      if (c.type === 'multi') st.subs.forEach((s, i) => { const sc = c.params.stages[i]; if (sc.type === 'leg') legInv(s, sc, { ...ctx, stage: i }); });
      if (c.type === 'checkout' && !(st.rem >= 2 || st.i >= st.starts.length)) add('inv', 'Checkout-Rest ' + st.rem, ctx);
      if (c.type === 'party') {   // Phase D: neue Modi
        if (lg.sv.length || lg.dbl.length || lg.coD || lg.coL) add('inv', 'Party-Modus schreibt X01-Werte (sv/dbl/co)', ctx);
        const me = c.players.findIndex(p => p.k === 'me');
        if (me >= 0 && lg.darts !== st.pd[me]) add('inv', `Party: log.darts ${lg.darts} != pd ${st.pd[me]}`, ctx);
        if (st.cur < 0 || st.cur >= st.n || (!st.done && st.out[st.cur])) add('inv', 'Party: cur ' + st.cur, ctx);
        if (st.done && !(Array.isArray(st.win) && st.win.length && st.win.every(i => !st.out[i]))) add('inv', 'Party: done ohne gültigen Sieger', ctx);
        if (st.vis.length >= 6) add('inv', 'Party: Aufnahme > 6 Darts', ctx);
        const m = T.PR[c.mode].value(st, c, 0); if (m != null && !Number.isFinite(m)) add('inv', 'Party-Wert ' + m, ctx);
        if (c.mode === 'killer' && st.lv.some(v => v < 0)) add('inv', 'Killer: Leben < 0', ctx);
        if (c.mode === 'konter' && st.rem.some(v => v < 0 || v === 1)) add('inv', 'Konter: Rest ' + st.rem, ctx);
        if (c.mode === 'clock' && st.prog.some(v => v > c.params.seq.length)) add('inv', 'ATC: Fortschritt > Länge', ctx);
      }
    }
    function genEv(G) {
      if (G.cfg.type === 'party') {
        const c = G.cfg, st = G.st, p = c.players[st.cur], bot = p.k === 'bot';
        let ev;
        if (c.mode === 'konter' && st.ph === 'score' && st.vis.length === 0 && !bot && R() < .5) ev = { k: 'visit', s: R() < .05 ? pick([163, 181, -1, 2.5]) : ri(181) };
        else { const aim = T.PR[c.mode].aim(st, c, st.cur, p) || 'T20'; ev = { k: 'dart', seg: R() < .5 ? aim : pick(ALL) }; if (bot) { ev.bot = 1; ev.x = ri(200) - 100; ev.y = ri(200) - 100; } }
        return T.partyAccepts(st, ev, c) ? ev : null;   // UI: ungültige Eingabe → Fehlermeldung, kein Event
      }
      const c = G.cfg; let a = T.active(G.st, c), ac = a.c, s = a.st;
      const isBot = c.type === 'match' && c.players[G.st.cur].k === 'bot';
      const inp = ac.type === 'quiz' ? 'quiz' : ac.type === 'bobs27' ? 'hpr' : ac.params.input || 'visit';
      if (ac.type === 'leg') {
        const pre = s.rem, opened = s.opened !== false, dOut = ac.params.doubleOut !== false;
        if (isBot || G.dart) {                 // Dart-für-Dart wie dartToken()
          let seg = pick(ALL);
          const t = T.dblTarget(pre); if (t && R() < .4) seg = t; else if (pre > 60 && R() < .5) seg = pick(['T20', 'T19', 'S20', 'S1', 'S5']);
          if (isBot) return { k: 'dart', seg, bot: 1 };
          const pv = T.x01DartPreview(s, seg, ac);
          if (pv.ends && pv.cand >= 1) { const h = pv.hit ? 1 : 0; return { k: 'dart', seg, dd: ri(pv.cand + 1) }; }
          return { k: 'dart', seg };
        }
        // Summe wie submitVisit()
        let sc = (pre <= 170 && T.CHECKOUTS[pre] && R() < .3) ? pre : ri(181);
        if (T.IMPOSSIBLE_VISITS.includes(sc)) sc = 60;
        if (!dOut) {
          const ev = { k: 'visit', s: sc };
          if (R() < .03 || sc > pre) { ev.b = true; ev.s = 0; } else if (sc === pre) ev.cd = 1 + ri(3);
          return ev;
        }
        const ev = { k: 'visit', s: sc };
        let bust = R() < .03 || sc > pre || pre - sc === 1;
        if (bust) { ev.b = true; ev.s = 0; const m = T.dblMaxFor({ pre, bust: true, opened }); if (m >= 1) ev.dd = ri(m + 1); return ev; }
        if (sc === pre) {
          const cds = T.CHECKOUTS[pre] && opened ? T.coDartOptions(pre) : [];
          if (!cds.length) return null;   // UI: Fehlermeldung, kein Event
          ev.cd = pick(cds); ev.dd = 1 + ri(T.dblMaxFor({ pre, co: true, cd: ev.cd })); return ev;
        }
        const m = T.dblMaxFor({ pre, s: sc, opened }); if (m >= 1) ev.dd = ri(m + 1);
        return ev;
      }
      if (inp === 'quiz') { const n = 1 + ri(3); return { k: 'ans', path: Array.from({ length: n }, () => pick(ALL)) }; }
      if (inp === 'hpr') return { k: 'hpr', h: ri(4) };
      if (inp === 'hit_miss') return { k: 'hit', v: R() < .4 ? 'HIT' : 'MISS' };
      if (inp === 'hit_sdt') return { k: 'hit', v: pick(['S', 'D', 'T', 'MISS']) };
      if (inp === 'hit_bull') return { k: 'hit', v: pick(['BULL', '25', 'MISS']) };
      if (inp === 'dart' || ac.type === 'checkout') { const t = T.dblTarget(s.rem); return { k: 'dart', seg: t && R() < .4 ? t : pick(ALL) }; }
      if (G.dart) return { k: 'dart', seg: pick(ALL) };
      let sc = ri(181); if (T.IMPOSSIBLE_VISITS.includes(sc)) sc = 26; return { k: 'visit', s: sc };
    }
    function newGame() {
      const r = R(); let cfg;
      if (r < .3) cfg = T.freeCfg('x01', { start: pick([301, 501, 701]) });
      else if (r < .55) {
        const n = 2 + ri(7), players = Array.from({ length: n }, (_, i) => i === 0 ? { nm: 'Du', k: 'me' } : R() < .4 ? { nm: 'Bot' + i, k: 'bot', avg: 20 + ri(91) } : { nm: 'G' + i, k: 'guest' });
        for (let i = players.length - 1; i > 0; i--) { const j = ri(i + 1); [players[i], players[j]] = [players[j], players[i]]; }
        cfg = T.cleanMatchCfg({ mode: 'mp', players, params: { start: pick([301, 501, 701]), dOut: R() < .85, dIn: R() < .2, fmt: pick(['bo', 'ft']), legs: 1 + ri(3), sets: pick([0, 0, 3]), first: ri(n) } });
      } else if (r < .75) {   // Phase D: Spielmodi mit Gästen/Bots
        const mode = pick(T.PARTY_MODES), n = T.PM_MIN[mode] + ri(Math.min(5, T.pmMax(mode)) - T.PM_MIN[mode] + 1);
        const players = Array.from({ length: n }, (_, i) => i === 0 ? { nm: 'Du', k: 'me' } : R() < .4 ? { nm: 'Bot' + i, k: 'bot', avg: 20 + ri(91), sig: 20, sigD: 10 } : { nm: 'G' + i, k: 'guest' });
        cfg = T.partyCfg(mode, players, { first: ri(n), v: pick(['std', 'ct', 'any', 'single', 'double', 'triple']), skip: R() < .5, bull: R() < .8, order: pick(['up', 'down', 'rnd']), rounds: pick([0, 5, 7, 10, 15, 20]), lives: pick([3, 5]), fmt: pick(['rounds', 'ft']), n: pick([3, 5, 10]), maxD: pick([6, 9, 12]), tpl: pick(['std', 'd18', 'own']), routes: R() < .5 ? [[pick(['D20', 'D1', 'BULL']), 'D10']] : [['X']] });
      } else if (r < .9) cfg = T.levelCfg(1 + ri(T.LEVELS.length));
      else cfg = T.freeCfg(pick(['atc', 'drill', 'bobs', 'ladder', 'random', 'score100', 'quiz', 'warmup', 'placement']));
      if (cfg.type === 'leg' && R() < .2) cfg.params.doubleIn = true;
      const G = { cfg, events: [], dart: R() < .5 };
      G.st = T.mkState(cfg); games++; if (cfg.type === 'party') party++;
      return G;
    }
    const replay = G => { const st = T.mkState(G.cfg); for (const e of G.events) T.applyEv(st, e, G.cfg); return st; };
    const ser = st => JSON.stringify(st, (k, v) => k === 'last' || k === 'lastV' ? undefined : v);
    let G = newGame(), prevSer = ser(G.st), stuck = 0;
    while (steps < STEPS) {
      steps++;
      const ctx = { seed: SEED, step: steps, cfg: G.cfg.src === 'level' ? 'L' + G.cfg.n + '/' + G.cfg.ltype : (G.cfg.mode + '/' + G.cfg.type + (G.cfg.params.start ? '/' + G.cfg.params.start : '')), dart: G.dart, nev: G.events.length };
      try {
        if (G.events.length && R() < .1) {           // Undo
          const before = G.events.slice(0, -1);
          G.events.pop(); G.st = replay(G); undos++;
          if (G.prev && G.prev.n === G.events.length && G.prev.s !== ser(G.st)) add('undo', 'Undo ≠ Zustand vor dem Event', ctx);
          G.prev = null;
        } else {
          const ev = genEv(G);
          if (!ev) { if (++stuck > 50) { G = newGame(); stuck = 0; } continue; }
          stuck = 0;
          G.prev = { n: G.events.length, s: ser(G.st) };
          G.events.push(ev); T.applyEv(G.st, ev, G.cfg);
        }
        inv(G.st, G.cfg, ctx);
        if (R() < .05) { replayChecks++; if (ser(replay(G)) !== ser(G.st)) add('replay', 'inkrementell ≠ Replay', { ...ctx, events: JSON.stringify(G.events).slice(-400) }); }
        if (T.isDone(G.st, G.cfg)) {
          const m = T.metricOf(G.st, G.cfg);
          if (m != null && !Number.isFinite(m)) add('inv', 'Metrik ' + m, ctx);
          if (G.cfg.pass) T.starsFor(G.cfg.pass, m);
          G = newGame();
        } else if (G.events.length > (G.cfg.type === 'match' ? 3000 * G.cfg.players.length : 3000)) { /* Matches mit bis zu 8 Spielern und Sets sind lang */ add('hang', 'Spiel endet nicht nach 3000 Events', { ...ctx, p: JSON.stringify(G.cfg.params), n: G.cfg.players && G.cfg.players.length, legW: JSON.stringify(G.st.legW), setW: JSON.stringify(G.st.setW), legNo: G.st.legNo }); G = newGame(); }
      } catch (e) { add('exception', e.message + ' @ ' + (e.stack || '').split('\n')[1], { ...ctx, events: JSON.stringify(G.events).slice(-600), cfgFull: JSON.stringify(G.cfg).slice(0, 600) }); G = newGame(); }
    }
    return { steps, games, party, undos, replayChecks, finds };
  }, { SEED, STEPS });
  console.log(JSON.stringify({ seed: SEED, ...res, finds: undefined }));
  const seen = new Set();
  for (const f of res.finds) { const k = f.kind + f.msg.replace(/\d+/g, '#'); if (seen.has(k)) continue; seen.add(k); console.log(JSON.stringify(f)); }
  bad += res.finds.length;
  }
  if (errs.length) console.log('pageerrors', errs.slice(0, 5));
  await b.close();
  console.log(bad || errs.length ? 'FAIL Engine-Fuzz: ' + bad + ' Funde, ' + errs.length + ' pageerrors' : 'PASS Engine-Fuzz (Seeds ' + SEEDS.join(',') + ')');
  process.exit(bad || errs.length ? 1 : 0);
})();
