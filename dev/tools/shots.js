// Erzeugt die Manifest-Screenshots (screenshots/home.png, game.png, stats.png; 390×844) aus dev/dist/artifact.html
// mit einem Demo-Stand (60 Tage Training). Aufruf: node dev/tools/shots.js
const { chromium } = require('playwright');
const path = require('path');
const { REPO } = require('../test/env');
const { testHtml } = require('../qa/harness');
(async () => {
  const URL = await testHtml();
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, colorScheme: 'dark', hasTouch: true, isMobile: true });
  const p = await ctx.newPage();
  await p.goto(URL); await p.waitForTimeout(300);
  await p.evaluate(() => {
    const T = window.T, Rn = T.mulberry32(5), ri = n => Math.floor(Rn() * n);
    const S = T.freshState(); S.profile.name = 'Alex'; S.profile.settings.theme = 'dark';
    const DAY = 864e5, now = new Date(); now.setHours(19, 0, 0, 0);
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
    for (let d = 59; d >= 0; d--) {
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
    localStorage.setItem('oche.v1', JSON.stringify(S));
  });
  await p.reload(); await p.waitForTimeout(500);
  const dir = path.join(REPO, 'screenshots') + path.sep;
  await p.screenshot({ path: dir + 'home.png' });
  await p.evaluate(() => { T.startGame(T.freeCfg('x01', { start: 501 })); });
  await p.waitForTimeout(300);
  for (const v of ['140', '140', '140']) { await p.locator(`[data-act="g.chip"][data-arg="${v}"]:visible`).first().tap(); await p.waitForTimeout(700); }
  await p.locator('[data-act="g.mode"][data-arg="dart"]').tap(); await p.waitForTimeout(250);
  await p.screenshot({ path: dir + 'game.png' });
  await p.evaluate(() => { localStorage.removeItem('oche.v1.game'); });
  await p.reload(); await p.waitForTimeout(400);
  await p.locator('[data-act="nav"][data-arg="stats"]:visible').first().tap(); await p.waitForTimeout(600);
  await p.screenshot({ path: dir + 'stats.png' });
  await b.close();
  console.log('Screenshots in ' + dir);
})();
