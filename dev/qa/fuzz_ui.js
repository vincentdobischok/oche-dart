// UI-Fuzz: echte Klicks auf Spiel-Tasten, Dialoge, Undo; 501 / Multiplayer / Level. Timer beschleunigt.
const { chromium } = require('playwright'); const { testHtml } = require('./harness');
(async () => {
  const SEED = +(process.argv[2] || 1), STEPS = +(process.argv[3] || 4000);
  const b = await chromium.launch(); const ctx = await b.newContext({ locale: 'de-DE', viewport: { width: 390, height: 844 }, hasTouch: true });
  await ctx.addInitScript(() => { let x = 123456789; Math.random = () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return (x >>> 0) / 4294967296; }; });   // deterministischer Zufall (Bot-Würfe, Zufalls-Checkouts)
  await ctx.addInitScript(() => { const st = window.setTimeout.bind(window); window.setTimeout = (f, d, ...a) => st(f, Math.min(+d || 0, 4), ...a); });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message + ' | ' + (e.stack || '').split('\n').slice(1, 3).join(' '))); p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await p.goto(await testHtml(['partyCfg', 'PARTY_MODES', 'VS_MODES', 'PM_MIN', 'pmMax', 'isParty'])); await p.waitForTimeout(400);
  const res = await p.evaluate(async ({ SEED, STEPS }) => {
    const T = window.T, R = T.mulberry32(SEED), ri = n => Math.floor(R() * n), pick = a => a[ri(a.length)];
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const finds = [], add = (k, m, c) => { if (finds.length < 40) finds.push({ k, m, ...c }); };
    let games = 0, party = 0, finished = 0, steps = 0, undos = 0, answers = 0;
    function start() {
      const r = R(); let cfg;
      if (r < .35) cfg = T.freeCfg('x01', { start: pick([301, 501]) });
      else if (r < .7) {
        const n = 2 + ri(4), players = Array.from({ length: n }, (_, i) => i === 0 ? { nm: 'Du', k: 'me' } : R() < .4 ? { nm: 'Bot' + i, k: 'bot', avg: 20 + ri(91) } : { nm: 'Gast' + i, k: 'guest' });
        cfg = T.cleanMatchCfg({ mode: 'mp', players, params: { start: pick([301, 501]), dOut: R() < .85, dIn: R() < .15, fmt: 'bo', legs: 1 + ri(3), sets: 0, first: ri(n) } });
      } else if (r < .85) {   // Phase D: Spielmodi (Gäste, Bots)
        const mode = pick(T.PARTY_MODES.concat(T.VS_MODES)), n = T.PM_MIN[mode] + ri(Math.min(4, T.pmMax(mode)) - T.PM_MIN[mode] + 1);
        const players = Array.from({ length: n }, (_, i) => { if (i === 0) return { nm: 'Du', k: 'me' }; if (R() < .4) { const avg = 20 + ri(91), cb = T.calibrateBot(avg, null); return { nm: 'Bot' + i, k: 'bot', avg, sig: cb.sig, sigD: cb.sigD }; } return { nm: 'Gast' + i, k: 'guest' }; });
        cfg = T.partyCfg(mode, players, { first: ri(n), rounds: pick([5, 7, 10]), n: pick([3, 5]), fmt: pick(['rounds', 'ft']), maxD: 6 });
        party++;
      } else cfg = T.levelCfg(1 + ri(T.LEVELS.length));
      T.startGame(cfg); games++;
    }
    const W = { 'p.inp': 0.3, 'help': 0.1, 'g.undo': 3, 'g.del': 2, 'g.close': 0.15, 'g.mode': 1, nav: 0.2 };
    function candidates() {
      const dlg = document.querySelector('#layer .dlg');
      if (dlg) return Array.from(dlg.querySelectorAll('button:not(:disabled)'));
      // Doppel-Abfrage als Inline-Zeile über dem gesperrten Tastenfeld: beantworten oder zurück
      const row = document.querySelector('.deck .dbl-row');
      if (row) return Array.from(row.querySelectorAll('button:not(:disabled)')).concat(Array.from(document.querySelectorAll('.deck [data-back]')));
      if (document.querySelector('#layer .sheet')) return Array.from(document.querySelectorAll('#layer .sheet [data-act]:not(:disabled)'));
      return Array.from(document.querySelectorAll('#view [data-act]:not(:disabled)')).filter(e => e.offsetParent !== null && !/^(g\.mic)$/.test(e.dataset.act));
    }
    function check(c) {
      const v = document.querySelector('#view');
      if (!v || !v.innerHTML.trim()) add('white', 'leerer #view', c);
      const txt = v.innerText;
      if (/\bNaN\b|undefined|\[object/.test(txt)) add('text', 'NaN/undefined im UI: ' + (txt.match(/.{0,30}(NaN|undefined|\[object).{0,20}/) || [''])[0], c);
      if (T.isParty() && T.getRoute() === 'game') { const G = T.getG(), st = G.st; if (st.cur < 0 || st.cur >= st.n || (!st.done && st.out[st.cur])) add('state', 'Party cur ' + st.cur, c); if (!st.subs && (G.st.log.sv.length || G.st.log.dbl.length)) add('state', 'Party schreibt X01-Werte', c); return; }
      for (const el of v.querySelectorAll('.rest, .pr, .bz-rest')) { const t = el.textContent.trim(); if (t && !/^\d+$/.test(t)) add('rest', 'Rest-Anzeige "' + t + '"', c); else if (+t > 1001) add('rest', 'Rest ' + t, c); }
      const G = T.getG();
      if (G && T.getRoute() === 'game') {
        try { const a = T.active(G.st, G.cfg); if (a.st && a.st.rem != null && (a.st.rem < 0 || (a.c.params.doubleOut !== false && a.st.rem === 1))) add('state', 'rem ' + a.st.rem, c); } catch (e) { add('exc', 'active(): ' + e.message, c); }
      }
    }
    start();
    while (steps < STEPS) {
      steps++;
      const route = T.getRoute(), c = { seed: SEED, step: steps, route };
      if (route !== 'game') {
        if (route === 'result') finished++;
        if (R() < .3 && document.querySelector('[data-act="res.again"]')) document.querySelector('[data-act="res.again"]').click(); else start();
        await sleep(2); check(c); continue;
      }
      const G = T.getG(); c.cfg = G.cfg.src === 'level' ? 'L' + G.cfg.n : G.cfg.mode + (G.cfg.params.start || '');
      const cs = candidates();
      if (!cs.length) { await sleep(8); continue; }   // Bot am Zug o. ä.
      // gewichtete Auswahl
      const w = cs.map(e => W[e.dataset.act] ?? (e.dataset.act ? 1 : 1.5));
      let x = R() * w.reduce((a, b) => a + b, 0), el = cs[cs.length - 1];
      for (let i = 0; i < cs.length; i++) { x -= w[i]; if (x <= 0) { el = cs[i]; break; } }
      c.act = el.dataset.act || el.dataset.dd && 'dd' + el.dataset.dd || el.dataset.cd && 'cd' + el.dataset.cd || el.textContent.trim().slice(0, 15);
      if (/undo|del/.test(el.dataset.act || '')) undos++;
      if (el.closest('.dbl-row')) answers++;
      try { el.click(); } catch (e) { add('exc', e.message, c); }
      await sleep(R() < .1 ? 12 : 1);
      check(c);
    }
    return { steps, games, party, finished, undos, answers, finds };
  }, { SEED, STEPS });
  console.log(JSON.stringify({ ...res, finds: res.finds.length }));
  const seen = new Set(); for (const f of res.finds) { const k = f.k + f.m.replace(/\d+/g, '#'); if (!seen.has(k)) { seen.add(k); console.log(JSON.stringify(f)); } }
  console.log('pageerrors:', errs.length); [...new Set(errs)].slice(0, 8).forEach(e => console.log('  ', e));
  await b.close();
  if (!res.answers) res.finds.push({ k: 'dq', m: 'Inline-Doppel-Abfrage nie beantwortet' });
  const bad = res.finds.length + errs.length;
  console.log(bad ? 'FAIL UI-Fuzz: ' + res.finds.length + ' Funde, ' + errs.length + ' Fehler' : 'PASS UI-Fuzz (Seed ' + SEED + ', ' + res.steps + ' Schritte, ' + res.games + ' Spiele)');
  process.exit(bad ? 1 : 0);
})();
