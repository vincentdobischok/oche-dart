// Regression A2 (T2): Match-Spielstand mit Dart-für-Dart-Antwort dd:0 → nach Reload muss dd erhalten bleiben
// (früher verwarf cleanEvents das Feld und erfand Doppelversuche).
const { chromium } = require('playwright'); const { testHtml } = require('./harness');
(async () => {
  const URL = await testHtml();
  const b = await chromium.launch(); const p = await b.newPage({ locale: 'de-DE' }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(URL); await p.waitForTimeout(300);
  const cfg = { mode: 'mp', players: [{ nm: 'Du', k: 'me' }, { nm: 'Anna', k: 'guest' }], params: { start: 301, dOut: true, fmt: 'bo', legs: 3, sets: 0, first: 0 } };
  const events = [{ k: 'visit', s: 100 }, { k: 'visit', s: 0 }, { k: 'visit', s: 100 }, { k: 'visit', s: 0 }, { k: 'visit', s: 61 }, { k: 'visit', s: 0 }, { k: 'dart', seg: 'S20' }, { k: 'dart', seg: 'S10' }, { k: 'dart', seg: 'S5', dd: 0 }];
  const live = await p.evaluate(({ cfg, events }) => { const T = window.T, c = T.cleanMatchCfg(cfg), st = T.mkState(c); for (const e of events) T.applyEv(st, e, c);
    localStorage.setItem('oche.v1.game', JSON.stringify({ ver: 1, cfg: c, events, mode: 'dart', manual: true, t0: Date.now() })); return { dbl: JSON.stringify(st.logs[0].dbl), coD: st.logs[0].coD }; }, { cfg, events });
  await p.reload(); await p.waitForTimeout(500);
  const after = await p.evaluate(() => { const T = window.T, G = T.getG(); return G && { lastEv: JSON.stringify(G.events[G.events.length - 1]), dbl: JSON.stringify(G.st.logs[0].dbl), coD: G.st.logs[0].coD }; });
  const R = [];
  const ok = (n, c, x = '') => R.push((c ? 'PASS ' : 'FAIL ') + n + (x ? ' – ' + x : ''));
  ok('Spiel nach Reload da', !!after);
  ok('dd:0 bleibt erhalten', after && after.lastEv === JSON.stringify({ k: 'dart', seg: 'S5', dd: 0 }), after && after.lastEv);
  ok('Doppelquote unverändert', after && after.dbl === live.dbl && after.coD === live.coD, JSON.stringify({ live, after }));
  ok('keine pageerrors', !errs.length, errs.join(' | '));
  console.log(R.join('\n')); await b.close();
  process.exit(R.some(x => x.startsWith('FAIL')) ? 1 : 0);
})();
