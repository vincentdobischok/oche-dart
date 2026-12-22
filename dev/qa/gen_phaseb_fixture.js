// Werkzeug (nicht in run_all): erzeugt mit einem ALTEN Build (vor Phase C) einen echten Nutzerstand als Fixture
// für dev/test/qa_phase_c.js. Gespielt wird über die echten Funktionen des alten Builds (startGame → dispatch → finishGame),
// danach werden die Sessions über 200 Tage verteilt und mit dem alten compact() verdichtet (Aggregate wie bei Bestandsnutzern).
// Aufruf: node qa/gen_phaseb_fixture.js <alter-build/artifact.html>   (z. B. aus `git worktree add /tmp/old 7882b53` + tools/build.py)
const { chromium } = require('playwright'); const { testHtml } = require('./harness'); const fs = require('fs'), path = require('path');
(async () => {
  const OLD = path.resolve(process.argv[2] || '');
  if (!fs.existsSync(OLD)) { console.log('Pfad zum alten Build fehlt'); process.exit(2); }
  const b = await chromium.launch(); const p = await b.newPage({ locale: 'de-DE' });
  await p.goto(await testHtml(['dispatch', 'finishGame', 'clearBotTimers', 'saveGame', 'clearGame'], OLD)); await p.waitForTimeout(400);
  const res = await p.evaluate(() => {
    const T = window.T, R = T.mulberry32(7), ri = n => Math.floor(R() * n);
    const S = T.getS(); S.profile.name = 'Alt'; S.profile.xp = 0;
    function evFor(a) {
      const ac = a.c, s = a.st;
      if (ac.type === 'leg') {
        const pre = s.rem;
        if (pre <= 170 && T.CHECKOUTS[pre] && R() < .3) { const cds = T.coDartOptions(pre); return { k: 'visit', s: pre, cd: cds[ri(cds.length)], dd: 1 }; }
        let sc = Math.max(0, Math.min(180, Math.round(45 + (R() + R() + R() - 1.5) * 40))); if (T.IMPOSSIBLE_VISITS.includes(sc)) sc = 60;
        if (R() < .03) sc = 180;
        if (sc > pre || pre - sc === 1) return { k: 'visit', s: 0, b: true, dd: 1 };
        const m = T.dblMaxFor({ pre, s: sc }); return { k: 'visit', s: sc, dd: m >= 1 ? ri(m + 1) : 0 };
      }
      if (ac.type === 'bobs27') return { k: 'hpr', h: ri(3) };
      if (ac.params.input === 'hit_miss') return { k: 'hit', v: R() < .3 ? 'HIT' : 'MISS' };
      if (ac.params.input === 'hit_sdt') return { k: 'hit', v: ['S', 'S', 'T', 'MISS'][ri(4)] };
      if (ac.params.input === 'hit_bull') return { k: 'hit', v: ['BULL', '25', 'MISS'][ri(3)] };
      if (ac.type === 'quiz') return { k: 'ans', path: ['T20', 'D20'] };
      if (ac.type === 'checkout' || ac.params.input === 'dart') { const t = T.dblTarget(s.rem); return { k: 'dart', seg: t && R() < .5 ? t : ['S20', 'T20', 'S1', 'MISS', 'S19'][ri(5)] }; }
      return { k: 'visit', s: Math.round(45 + (R() - .5) * 60) };
    }
    function play(cfg) {
      T.startGame(cfg); let guard = 0;
      while (T.getG() && !T.isDone(T.getG().st, T.getG().cfg) && guard++ < 600) {
        const G = T.getG();
        if (G.cfg.type === 'match') {
          const pi = G.st.cur, pl = G.cfg.players[pi], ls = G.st.pl[pi];
          if (pl.k === 'bot') {
            const aim = T.botAim(ls.rem, 3 - ls.vd, { dOut: G.cfg.params.dOut !== false, dIn: G.cfg.params.dIn, opened: ls.opened });
            const t = T.botThrow(aim, pl, R); G.ui.hold = null; T.dispatch({ k: 'dart', seg: t.seg, bot: 1, x: t.x, y: t.y }); G.ui.hold = null; T.clearBotTimers();
          } else { const a = { c: { type: 'leg', params: G.cfg.params }, st: ls }; G.ui.hold = null; T.dispatch(evFor(a)); G.ui.hold = null; T.clearBotTimers(); }
        } else { G.ui.ask = null; T.dispatch(evFor(T.active(G.st, G.cfg))); }
      }
      const G = T.getG(); if (G) { clearTimeout(G.finishing); G.finishing = null; T.finishGame(false); }
      // Session zeitlich einordnen (vor dem nächsten compact(), damit Tages- und Monatsaggregate entstehen)
      const ss = T.getS().sessions, last = ss[ss.length - 1]; idx++;
      if (last) last.ts = NOW - Math.round((TOTAL - idx) * 200 / TOTAL) * DAY - 3600e3;
    }
    const TOTAL = 93, NOW = Date.now(), DAY = 864e5; let idx = 0;
    let n = 0;
    for (let i = 0; i < 70; i++) { play(T.freeCfg('x01', { start: 501 })); n++; }
    for (let l = 1; l <= 14; l++) { play(T.levelCfg(l)); n++; }
    for (const m of ['atc', 'bobs', 'score100', 'ladder']) { try { play(T.freeCfg(m, {})); n++; } catch (e) { /* Modus nicht vorhanden */ } }
    const bot = T.calibrateBot(55, null);
    for (let i = 0; i < 3; i++) { play(T.cleanMatchCfg({ mode: 'bot', players: [{ nm: 'Alt', k: 'me' }, { nm: 'Bot · Ø 55', k: 'bot', avg: 55, dq: bot.dq || 25, sig: bot.sig, sigD: bot.sigD }], params: { start: 501, dOut: true, fmt: 'bo', legs: 3, sets: 0, first: i % 2 } })); n++; }
    for (let i = 0; i < 2; i++) { play(T.cleanMatchCfg({ mode: 'mp', players: [{ nm: 'Alt', k: 'me' }, { nm: 'Kim', k: 'guest' }, { nm: 'Jo', k: 'guest' }], params: { start: 301, dOut: true, fmt: 'bo', legs: 1, sets: 0, first: 0 } })); n++; }
    // Abschluss mit dem alten compact()
    const S2 = T.getS(), now = NOW;
    for (const k in S2.levels) if (S2.levels[k].passedAt) S2.levels[k].passedAt = now - (20 - +k) * DAY;
    T.compact(); T.commit();
    // laufendes Bot-Match (Spielstand des alten Builds) für den Fortsetzen-Test
    T.startGame(T.cleanMatchCfg({ mode: 'bot', players: [{ nm: 'Alt', k: 'me' }, { nm: 'Bot · Ø 55', k: 'bot', avg: 55, dq: 25, sig: bot.sig, sigD: bot.sigD }], params: { start: 501, dOut: true, fmt: 'bo', legs: 3, sets: 0, first: 0 } }));
    T.dispatch({ k: 'visit', s: 60, dd: 0 }); T.clearBotTimers();
    const game = localStorage.getItem('oche.v1.game');
    T.clearBotTimers();
    return { n, state: localStorage.getItem('oche.v1'), game, sessions: S2.sessions.length, agg: Object.keys(S2.agg).length };
  });
  await b.close();
  const f = path.join(__dirname, '..', 'test', 'fixtures', 'phaseb_state.json');
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, JSON.stringify({ build: '7882b53 (Phase B)', state: JSON.parse(res.state), game: JSON.parse(res.game) }));
  console.log('Spiele', res.n, 'Sessions', res.sessions, 'Aggregate', res.agg, '→', f, Math.round(fs.statSync(f).size / 1024) + ' KB');
})();
