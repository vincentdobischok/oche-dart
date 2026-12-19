// Demo-Stand für Tests (läuft im Browser über page.evaluate; braucht window.T aus qa/harness.js)
/* Demo-Stand: 40 Tage Training (wie dev/tools/shots.js), deterministisch */
module.exports = function DEMO(opts = {}) {
  const T = window.T, Rn = T.mulberry32(opts.seed || 5), ri = n => Math.floor(Rn() * n);
  const S = T.freshState(); S.profile.name = opts.name || 'Alex'; S.profile.ob = 1; S.profile.news = T.NEWS_VER;
  if (opts.theme) S.profile.settings.theme = opts.theme;
  if (opts.cb) S.profile.settings.cb = true;
  const DAY = 864e5, now = new Date(); now.setHours(12, 0, 0, 0);
  let lvl = 1;
  const play = c => { const st = T.mkState(c); let g = 0;
    while (!T.isDone(st, c) && g++ < 300) { const a = T.active(st, c), s = a.st; let ev;
      if (a.c.type === 'leg') { const pre = s.rem; if (pre <= 100 && T.CHECKOUTS[pre] && Rn() < .35) ev = { k: 'visit', s: pre, cd: 3, dd: 1 };
        else { let sc = Math.round(52 + (Rn() + Rn() - 1) * 35); if (T.IMPOSSIBLE_VISITS.includes(sc)) sc = 60; ev = sc >= pre - 1 ? { k: 'visit', s: 0, b: true, dd: 1 } : { k: 'visit', s: sc }; } }
      else if (a.c.type === 'bobs27') ev = { k: 'hpr', h: ri(3) };
      else if (a.c.params.input === 'hit_miss') ev = { k: 'hit', v: Rn() < .38 ? 'HIT' : 'MISS' };
      else if (a.c.params.input === 'hit_sdt') ev = { k: 'hit', v: ['S', 'S', 'T', 'MISS'][ri(4)] };
      else if (a.c.params.input === 'hit_bull') ev = { k: 'hit', v: ['BULL', '25', 'MISS'][ri(3)] };
      else if (a.c.type === 'quiz') ev = { k: 'ans', path: ['T20', 'D20'] };
      else { const t = T.dblTarget(s.rem); ev = { k: 'dart', seg: t && Rn() < .4 ? t : ['S20', 'T20', 'S5', 'S1'][ri(4)] }; }
      T.applyEv(st, ev, c); }
    return st; };
  for (let d = (opts.days || 40) - 1; d >= (opts.skipToday ? 1 : 0); d--) {
    if (d % 9 === 4) continue;
    for (let i = 0; i < 3; i++) {
      const c = i === 1 ? T.levelCfg(lvl) : T.freeCfg(i === 0 ? 'x01' : 'drill', i === 0 ? { start: 501 } : {});
      const st = play(c), v = T.isDone(st, c) ? T.metricOf(st, c) : null;
      let passed = null, stars = null;
      if (c.src === 'level') { stars = T.starsFor(c.pass, v); passed = stars > 0; const L = S.levels[c.n] || (S.levels[c.n] = { stars: 0, best: null, attempts: 0, fs: 0 }); L.attempts++; if (passed) { L.passed = true; L.stars = Math.max(L.stars, stars); L.best = v; L.passedAt = now - d * DAY; lvl++; } }
      S.sessions.push({ id: 'd' + d + i, ts: now.getTime() - d * DAY + i * 6e5, mode: c.src === 'level' ? 'level' : c.mode, n: c.n || null, t: c.title, sm: T.summarize(st.log, { lv: passed ? 1 : 0 }), v: [], res: { value: v, stars, passed, label: '', ab: 0 } });
      S.profile.xp += st.log.darts;
    }
  }
  S.profile.lastBackupAt = Date.now(); S.profile.backupN = S.sessions.length;
  S.updatedAt = Date.now();
  if (opts.strip) { for (const k of opts.strip) delete S.profile[k]; }
  localStorage.setItem('oche.v1', JSON.stringify(S));
  return S.sessions.length;
};
