// Werkzeug (nicht in run_all): erzeugt einen realistischen 2-Jahres-Stand (täglich trainiert) über die echte Engine + finishGame-ähnliche Session-Struktur + compact().
const { chromium } = require('playwright'); const { testHtml } = require('./harness'); const fs = require('fs'); const { out } = require('../test/env');
(async () => {
  const DAYS = +(process.argv[2] || 730);
  const b = await chromium.launch(); const p = await b.newPage({ locale: 'de-DE' }); await p.goto(await testHtml()); await p.waitForTimeout(300);
  const res = await p.evaluate((DAYS) => {
    const T = window.T, R = T.mulberry32(42), ri = n => Math.floor(R() * n);
    const S = T.freshState(); T.setS(S); S.profile.name = 'Test';
    const now = Date.now(), t0 = now - DAYS * 864e5;
    let lvlN = 1, compactMs = 0, maxSize = 0;
    function play(cfg) {
      const st = T.mkState(cfg); let guard = 0;
      while (!T.isDone(st, cfg) && guard++ < 400) {
        const a = T.active(st, cfg), ac = a.c, s = a.st; let ev;
        if (ac.type === 'leg') {
          const pre = s.rem;
          if (pre <= 170 && T.CHECKOUTS[pre] && R() < .25) { const cds = T.coDartOptions(pre); ev = { k: 'visit', s: pre, cd: cds[ri(cds.length)], dd: 1 }; }
          else { let sc = Math.max(0, Math.min(180, Math.round(45 + (R() + R() + R() - 1.5) * 40))); if (T.IMPOSSIBLE_VISITS.includes(sc)) sc = 60; if (sc > pre || pre - sc === 1) ev = { k: 'visit', s: 0, b: true, dd: 1 }; else { const m = T.dblMaxFor({ pre, s: sc }); ev = { k: 'visit', s: sc, dd: m >= 1 ? ri(m + 1) : 0 }; } }
        } else if (ac.type === 'bobs27') ev = { k: 'hpr', h: ri(3) };
        else if (ac.params.input === 'hit_miss') ev = { k: 'hit', v: R() < .3 ? 'HIT' : 'MISS' };
        else if (ac.params.input === 'hit_sdt') ev = { k: 'hit', v: ['S', 'S', 'T', 'MISS'][ri(4)] };
        else if (ac.params.input === 'hit_bull') ev = { k: 'hit', v: ['BULL', '25', 'MISS'][ri(3)] };
        else if (ac.type === 'quiz') ev = { k: 'ans', path: ['T20', 'D20'] };
        else if (ac.type === 'checkout' || ac.params.input === 'dart') { const t = T.dblTarget(s.rem); ev = { k: 'dart', seg: t && R() < .5 ? t : ['S20', 'T20', 'S1', 'MISS', 'S19'][ri(5)] }; }
        else { let sc = Math.round(45 + (R() - .5) * 60); ev = { k: 'visit', s: sc }; }
        T.applyEv(st, ev, cfg);
      }
      return st;
    }
    for (let d = 0; d < DAYS; d++) {
      const day = t0 + d * 864e5 + 18 * 36e5;
      const plan = [T.freeCfg('x01', { start: 501 }), T.freeCfg('x01', { start: 501 }), T.levelCfg(Math.min(lvlN, 300)), T.freeCfg(['drill', 'bobs', 'atc', 'ladder', 'score100', 'random'][d % 6])];
      plan.forEach((c, i) => {
        const st = play(c), log = st.log, sm = T.summarize(log, {}), value = T.isDone(st, c) ? T.metricOf(st, c) : null;
        let passed = null, stars = null;
        if (c.src === 'level') { stars = T.starsFor(c.pass, value); passed = stars > 0; const L = S.levels[c.n] || (S.levels[c.n] = { stars: 0, best: null, attempts: 0, fs: 0 }); L.attempts++; if (passed) { L.passed = true; L.stars = Math.max(L.stars, stars); L.passedAt = day; lvlN++; } }
        S.sessions.push({ id: 'x' + d + '_' + i, ts: day + i * 6e5, mode: c.src === 'level' ? 'level' : c.mode, n: c.n || null, t: c.title, sm,
          v: log.sv.map(v => { const o = { s: v.s, d: v.d }; if (v.r != null) o.r = v.r; if (v.b) o.b = 1; if (v.g) o.g = v.g; return o; }),
          res: { value, stars, passed, label: 'x', ab: 0 }, ...(c.src === 'level' ? { lt: c.ltype } : {}) });
        S.profile.xp += log.darts;
        const t1 = performance.now(); T.compact(); compactMs = Math.max(compactMs, performance.now() - t1);
      });
    }
    S.updatedAt = now;
    const json = JSON.stringify(S);
    return { json, sessions: S.sessions.length, agg: Object.keys(S.agg).length, levelsPassed: lvlN - 1, compactMsMax: compactMs };
  }, DAYS);
  const f = out('genstate') + `state_${DAYS}.json`; fs.writeFileSync(f, res.json); console.log(f);
  console.log({ days: DAYS, bytes: res.json.length, sessions: res.sessions, agg: res.agg, levelsPassed: res.levelsPassed, compactMsMaxUnthrottled: res.compactMsMax.toFixed(1) });
  await b.close();
})();
